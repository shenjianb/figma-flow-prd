/* Shared document rules; no AI or network services. */
(function(scope){
 const defaultBitmapRules=['Room_Online','Menu','Item_Avatar','原型','位图-*'];
 function normalizeBitmapRules(value){return Array.isArray(value)?[...new Set(value.filter(v=>typeof v==='string').map(v=>v.trim()).filter(Boolean))]:defaultBitmapRules.slice();}
 function box(n,origin){const b=n.absoluteBoundingBox;if(!b)return null;return {x:b.x-origin.x,y:b.y-origin.y,width:b.width,height:b.height};}
 function union(a,b){if(!a)return b;if(!b)return a;const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y};}
 function numeric(s){const v=String(s||'').normalize('NFKC').trim();return /^\d+(?:\.\d+)?$/.test(v)?Number(v):Infinity;}
 function mark(n){try{return n.getPluginData('section-publisher-render');}catch{return '';}}
 function isBitmap(n,rules){const flag=mark(n);return flag==='bitmap'||(flag!=='text'&&rules.some(rule=>rule==='原型'?n.type==='FRAME'&&n.name===rule:rule.endsWith('*')?n.name.startsWith(rule.slice(0,-1)):n.name===rule));}
 function scan(root,options={}){
  const rules=normalizeBitmapRules(options.bitmapRules);
  if(root.type!=='SECTION')throw Error('请选择一个 Section 后再导出。');
  const origin=root.absoluteBoundingBox,doc={version:1,name:root.name,sectionId:root.id,width:root.width,height:root.height,texts:[],anchors:[],candidates:[],navigation:[],warnings:[],fonts:[]};
  const entries=[],byId=new Map(),fontKeys=new Map();
  function walk(n,visible,inBitmap){visible=visible&&n.visible!==false;const entry={node:n,id:n.id,svgId:'sp_'+entries.length};entries.push(entry);byId.set(n.id,entry);
   const bitmap=visible&&!inBitmap&&isBitmap(n,rules),b=box(n,origin);
   // Include invisible anchors, but never render their text.
   if(b)doc.anchors.push({id:n.id,name:n.name,text:n.type==='TEXT'?n.characters:null,bounds:b,visible});
   if(bitmap){let render;try{render=n.absoluteRenderBounds;}catch{}const rb=render?{x:render.x-origin.x,y:render.y-origin.y,width:render.width,height:render.height}:b;doc.candidates.push({id:n.id,svgId:entry.svgId,name:n.name,bounds:union(b,rb)});}
   if(visible&&!inBitmap&&!bitmap&&n.type==='TEXT'){
    const segments=n.getStyledTextSegments(['hyperlink','fontName','fontSize','fontWeight','listOptions','indentation']);
    const paragraphs=[];let at=0;for(const text of n.characters.split('\n')){const s=segments.find(s=>s.start<=at&&s.end>at);if(text&&s&&s.listOptions&&s.listOptions.type!=='NONE')paragraphs.push({text,type:s.listOptions.type,size:s.fontSize,indent:s.indentation});at+=text.length+1;}
    doc.texts.push({id:n.id,svgId:entry.svgId,text:n.characters,bounds:b,paragraphs,links:segments.filter(s=>s.hyperlink).map(s=>({text:s.characters,start:s.start,end:s.end,target:s.hyperlink})),fonts:segments.map(s=>s.fontName.family)});
    for(const s of segments){const weight=Number(s.fontWeight)||Number(s.fontName.variationSettings&&s.fontName.variationSettings.wght)||(/bold/i.test(s.fontName.style)?700:400),style=/italic|oblique/i.test(s.fontName.style)?'italic':'normal';const key=JSON.stringify([s.fontName.family,weight,style]);if(!fontKeys.has(key))fontKeys.set(key,{family:s.fontName.family,weight,style,text:'',nodeIds:[]});fontKeys.get(key).text+=s.characters;if(!fontKeys.get(key).nodeIds.includes(n.id))fontKeys.get(key).nodeIds.push(n.id);}
   }
   if('children'in n)for(const c of n.children)walk(c,visible,inBitmap||bitmap);
  }walk(root,true,false);doc.fonts=[...fontKeys.values()];
  function regions(n){if(!('children'in n)||n.visible===false)return;let group=null;
   for(const c of n.children){if(c.visible===false)continue;
    if(c.name.startsWith('导航1级-')&&c.type==='TEXT'){group={id:c.id,number:'',title:c.characters,level:0,bounds:box(c,origin),moduleBounds:box(c,origin)};doc.navigation.push(group);continue;}
    if(c.name==='瀑布容器(FlowLayout)'){
     if(group)group.moduleBounds=union(group.moduleBounds,box(c,origin));const items=[];
     function modules(m){if(m.visible===false||isBitmap(m,rules))return;if(m.name.startsWith('导航2级-')&&'children'in m){const title=m.children.find(t=>t.name==='标题'&&t.type==='TEXT'&&t.visible!==false),number=m.children.find(t=>t.name==='序号'&&t.type==='TEXT'&&t.visible!==false);if(title){if(!group)doc.warnings.push('未匹配导航父级：'+title.characters);else{const label=number?number.characters:'';if(!Number.isFinite(numeric(label)))doc.warnings.push('序号为空或不是数字，已排至末尾：'+title.characters);items.push({moduleId:m.parent.id,dependencies:JSON.parse(m.parent.getSharedPluginData('flow.prd','dependencies')||'[]'),members:m.parent.findAll(t=>t.type==='TEXT'||t.type==='FRAME').map(t=>t.id),id:m.id,number:label,title:title.characters,level:1,groupId:group.id,bounds:box(m,origin),moduleBounds:box(m.parent,origin)});}}else doc.warnings.push('导航2级容器缺少“标题”文字：'+m.name);return;}
      if('children'in m)for(const t of m.children)modules(t);
     }modules(c);items.sort((a,b)=>numeric(a.number)-numeric(b.number));const seen=new Set();for(const item of items){const v=numeric(item.number);if(Number.isFinite(v)&&seen.has(v))doc.warnings.push('同组序号重复：'+group.title+' / '+item.number);seen.add(v);}doc.navigation.push(...items);
    }else regions(c);
   }
  }regions(root);
  return {doc,entries,byId};
 }
 async function snapshot(root,api,options={},progress=()=>{},cancelled=()=>false){
  const state=scan(root,options),doc=state.doc,originalSelection=api.currentPage.selection.slice();let clone=null,marker=null;const temporaryIds=[];
  const check=()=>{if(cancelled())throw Error('已取消导出。');};
  doc.fileKey=options.fileKey||api.fileKey||'';doc.imageCompression=options.imageCompression==='lossy'?'lossy':'lossless';doc.exportedAt=new Date().toISOString();doc.bitmaps=[];
  try{
   check();progress('准备字体与导出副本',5);
   // Renaming text in the temporary clone requires its fonts in Figma.
   const textIds=new Set(doc.texts.map(t=>t.id));const fonts=new Map();for(const e of state.entries){if(textIds.has(e.id))for(const s of e.node.getStyledTextSegments(['fontName']))fonts.set(JSON.stringify(s.fontName),s.fontName);}
   for(const font of fonts.values()){check();await api.loadFontAsync(font);}
   clone=root.clone();temporaryIds.push(clone.id);
   function rename(a,b){b.name=state.byId.get(a.id).svgId;temporaryIds.push(b.id);if(isBitmap(a,normalizeBitmapRules(options.bitmapRules))||a.visible===false)return;if('children'in a){if(!('children'in b)||a.children.length!==b.children.length)throw Error('副本结构与源文档不一致，已停止导出。');for(let i=0;i<a.children.length;i++)rename(a.children[i],b.children[i]);}}rename(root,clone);
   marker=api.createRectangle();temporaryIds.push(marker.id);clone.appendChild(marker);marker.name='sp_export_origin';marker.resize(1,1);marker.x=0;marker.y=0;marker.fills=[{type:'SOLID',color:{r:1,g:0,b:1}}];
   progress('导出可选择的文字与布局',15);check();
   doc.svg=await clone.exportAsync({format:'SVG_STRING',svgOutlineText:false,svgIdAttribute:true,contentsOnly:true,useAbsoluteBounds:true});
   // Raster images use the originals; node IDs remain tied to the source file.
   for(let i=0;i<doc.candidates.length;i++){check();const c=doc.candidates[i],node=state.byId.get(c.id).node;progress('导出图片 '+(i+1)+' / '+doc.candidates.length,20+Math.round(i/Math.max(doc.candidates.length,1)*55));const scale=Number(options.imageScale)===1?1:2;const bytes=await node.exportAsync({format:'PNG',contentsOnly:true,useAbsoluteBounds:true,constraint:{type:'SCALE',value:scale}});doc.bitmaps.push({id:c.id,svgId:c.svgId,bounds:c.bounds,scale,data:api.base64Encode(bytes)});}
   const anchors=new Set(doc.anchors.map(a=>a.id));doc.references=[];
   for(const text of doc.texts)for(const link of text.links){const target=link.target;if(target.type==='NODE'&&!anchors.has(target.value)&&!doc.references.some(r=>r.id===target.value)){let name='其他节点',section='';try{let n=await api.getNodeByIdAsync(target.value);if(n){name=n.name;while(n&&n.type!=='PAGE'){if(n.type==='SECTION')section=n.name;n=n.parent;}}}catch{}doc.references.push({id:target.value,name:section||name,url:doc.fileKey?'https://www.figma.com/design/'+doc.fileKey+'?node-id='+encodeURIComponent(target.value):'',kind:'node'});}}
   progress('打包字体和离线页面',80);check();return {doc,temporaryIds};
  }finally{if(clone&&!clone.removed)clone.remove();else if(marker&&!marker.removed)marker.remove();try{api.currentPage.selection=originalSelection.filter(n=>!n.removed);}catch{}}
 }
 scope.PublisherCore={scan,snapshot,numeric,defaultBitmapRules,normalizeBitmapRules};
})(typeof globalThis!=='undefined'?globalThis:this);

/* HideTarget bindings live on the existing Frame, never on its target. */
(function(scope){
 const key='section-publisher-follow-target',epsilon=.02;
 function read(node){try{const value=node.getPluginData(key);if(!value)return null;try{return JSON.parse(value)||{invalid:true};}catch{return {invalid:true};}}catch{return null;}}
 function pageOf(node){while(node&&node.type!=='PAGE')node=node.parent;return node;}
 function contains(parent,node){for(let n=node;n;n=n.parent)if(n.id===parent.id)return true;return false;}
 function rect(node){const b=node.absoluteBoundingBox;if(!b||!['x','y','width','height'].every(k=>Number.isFinite(b[k]))||b.width<=0||b.height<=0)throw Error('图层没有有效的边界，无法计算跟随位置。');return {...b};}
 function editable(anchor,mode){
  if(!anchor||anchor.removed||anchor.type!=='FRAME')throw Error('请选中现有的 HideTarget Frame。');
  for(let n=anchor;n;n=n.parent)if(n.type==='INSTANCE')throw Error('HideTarget 本身须放在实例外部；跟随目标可以在实例内部。');
  // Never change auto-layout participation or reparent a node silently.
  for(let n=anchor.parent;n&&['GROUP','BOOLEAN_OPERATION'].includes(n.type);n=n.parent)if(n.type==='BOOLEAN_OPERATION')throw Error('请将 HideTarget 放在布尔运算容器外部。');
  let parent=anchor.parent;while(parent&&['GROUP','BOOLEAN_OPERATION'].includes(parent.type))parent=parent.parent;
  if(parent&&parent.layoutMode&&parent.layoutMode!=='NONE'&&anchor.layoutPositioning!=='ABSOLUTE')throw Error('HideTarget 位于自动布局中，请先将它设为“忽略自动布局 / 绝对定位”，再绑定。');
  if(mode==='range'&&anchor.layoutMode&&anchor.layoutMode!=='NONE')throw Error('范围跟随需要 HideTarget 自身为普通 Frame；可以改用“跟随位置”。');
 }
 function pair(anchor,target,mode){
  editable(anchor,mode);
  if(!target||target.removed||!('absoluteBoundingBox'in target)||['PAGE','DOCUMENT'].includes(target.type))throw Error('请选择要跟随的文字、图片或其他内容图层。');
  if(!pageOf(anchor)||pageOf(anchor).id!==pageOf(target)?.id)throw Error('HideTarget 与目标需要位于同一页面，可以分属不同容器。');
  if(contains(anchor,target)||contains(target,anchor))throw Error('HideTarget 与目标不能互为父子或祖先，避免跟随时影响目标自身。');
  rect(anchor);rect(target);
 }
 function vectorToLocal(anchor,dx,dy){
  // A = P × R; R × A^-1 maps page deltas to containing-parent deltas.
  // Using matrices rather than immediate parent also handles Figma Groups.
  const a=anchor.absoluteTransform,r=anchor.relativeTransform,det=a[0][0]*a[1][1]-a[0][1]*a[1][0];
  if(!Number.isFinite(det)||Math.abs(det)<1e-8)throw Error('HideTarget 的变换矩阵无法换算。');
  const x=(a[1][1]*dx-a[0][1]*dy)/det,y=(-a[1][0]*dx+a[0][0]*dy)/det;
  return {x:r[0][0]*x+r[0][1]*y,y:r[1][0]*x+r[1][1]*y};
 }
 function sizeForBounds(anchor,width,height){
  const a=anchor.absoluteTransform,p=Math.abs(a[0][0]),q=Math.abs(a[0][1]),r=Math.abs(a[1][0]),s=Math.abs(a[1][1]),det=p*s-q*r;
  if(Math.abs(det)<1e-8)throw Error('当前旋转角度无法精确进行范围跟随，请改用“跟随位置”。');
  const w=(width*s-q*height)/det,h=(p*height-width*r)/det;
  if(![w,h].every(n=>Number.isFinite(n)&&n>=.01))throw Error('目标变短后，原四边偏移会使 HideTarget 尺寸无效，请重新框选绑定或改用“跟随位置”。');
  return {width:w,height:h};
 }
 function capture(anchor,target,mode='position'){
  mode=mode==='range'?'range':'position';pair(anchor,target,mode);const a=rect(anchor),t=rect(target);
  if(mode==='range')sizeForBounds(anchor,a.width,a.height);
  vectorToLocal(anchor,0,0);
  const binding={version:1,anchorId:anchor.id,targetId:target.id,targetName:target.name,mode,left:a.x-t.x,top:a.y-t.y,right:a.x+a.width-t.x-t.width,bottom:a.y+a.height-t.y-t.height};
  anchor.setPluginData(key,JSON.stringify(binding));return binding;
 }
 function unbind(anchor){editable(anchor,'position');anchor.setPluginData(key,'');}
 async function changeMode(api,anchor,mode){
  const binding=read(anchor);if(!binding)throw Error('请选中已绑定的 HideTarget Frame。');
  validate(anchor,binding);
  if(!['position','range'].includes(mode))throw Error('跟随方式无效。');
  const target=await api.getNodeByIdAsync(binding.targetId);if(!target)throw Error('目标已删除或重建，请重新绑定；原跟随方式保持不变。');
  // Rebase against the current layout: changing a setting never jumps the Frame.
  // capture validates everything before replacing the saved binding.
  return capture(anchor,target,mode);
 }
 function validate(anchor,binding){
  if(binding.version!==1||!['position','range'].includes(binding.mode)||typeof binding.targetId!=='string'||!['left','top','right','bottom'].every(k=>Number.isFinite(binding[k])))throw Error('绑定信息无效，请重新绑定。');
  if(binding.anchorId!==anchor.id)throw Error('这是复制出来的 HideTarget，请为副本重新绑定目标。');
 }
 function apply(anchor,target,binding){
  validate(anchor,binding);pair(anchor,target,binding.mode);const t=rect(target),before=rect(anchor),desired={x:t.x+binding.left,y:t.y+binding.top};
  if(binding.mode==='range'){desired.width=t.width+binding.right-binding.left;desired.height=t.height+binding.bottom-binding.top;}
  const old={transform:anchor.relativeTransform.map(r=>r.slice()),width:anchor.width,height:anchor.height};let changed=false;
  try{
   if(binding.mode==='range'){
    const size=sizeForBounds(anchor,desired.width,desired.height);
    if(Math.abs(size.width-anchor.width)>epsilon||Math.abs(size.height-anchor.height)>epsilon){anchor.resizeWithoutConstraints(size.width,size.height);changed=true;}
   }
   const actual=rect(anchor),dx=desired.x-actual.x,dy=desired.y-actual.y;
   if(Math.abs(dx)>epsilon||Math.abs(dy)>epsilon){const delta=vectorToLocal(anchor,dx,dy),transform=anchor.relativeTransform.map(r=>r.slice());transform[0][2]+=delta.x;transform[1][2]+=delta.y;anchor.relativeTransform=transform;changed=true;}
   const after=rect(anchor);if(Math.abs(after.x-desired.x)>.1||Math.abs(after.y-desired.y)>.1||(binding.mode==='range'&&(Math.abs(after.width-desired.width)>.1||Math.abs(after.height-desired.height)>.1)))throw Error('当前布局限制了 HideTarget 的位置或尺寸，请检查它的布局设置。');
   return {changed,before,after};
  }catch(e){if(changed){try{anchor.resizeWithoutConstraints(old.width,old.height);anchor.relativeTransform=old.transform;}catch{}}throw e;}
 }
 function frames(root){const result=[];if(root.type==='FRAME')result.push(root);if(typeof root.findAllWithCriteria==='function')result.push(...root.findAllWithCriteria({types:['FRAME']}));else if(root.children){const walk=n=>{if(n.type==='FRAME')result.push(n);if(n.children)for(const c of n.children)walk(c);};for(const n of root.children)walk(n);}return result;}
 async function sync(api,root=api.currentPage,check=()=>{}){
  const report={scope:root.name||'当前页面',total:0,updated:0,unchanged:0,issues:[],items:[]},entries=[];
  for(const anchor of frames(root)){const binding=read(anchor);if(binding)entries.push({anchor,binding});}report.total=entries.length;
  for(const entry of entries){check();try{validate(entry.anchor,entry.binding);entry.target=await api.getNodeByIdAsync(entry.binding.targetId);if(!entry.target)throw Error('目标已删除或重建，请重新绑定或解除绑定。');pair(entry.anchor,entry.target,entry.binding.mode);}catch(e){entry.error=String(e.message||e);}}
  const done=new Set(),visiting=new Set();
  function update(entry){
   check();if(done.has(entry))return;if(visiting.has(entry))throw Error('跟随关系形成循环，请解除循环中的一个绑定。');visiting.add(entry);
   try{
    if(entry.error)throw Error(entry.error);
    // Bound anchors can themselves move a container affecting another target.
    for(const other of entries)if(other!==entry&&(contains(other.anchor,entry.target)||contains(entry.target,other.anchor))){update(other);if(other.error)throw Error('目标依赖的另一个 HideTarget 未同步，请先修复该绑定。');}
    const state=apply(entry.anchor,entry.target,entry.binding);report[state.changed?'updated':'unchanged']++;report.items.push({id:entry.anchor.id,name:entry.anchor.name,targetName:entry.target.name,mode:entry.binding.mode,status:state.changed?'已同步':'无需调整'});
   }catch(e){entry.error=String(e.message||e);const issue={id:entry.anchor.id,name:entry.anchor.name,targetName:entry.binding.targetName||'',mode:entry.binding.mode,status:entry.error};report.issues.push(issue);report.items.push(issue);}
   finally{visiting.delete(entry);done.add(entry);}
  }
  for(const entry of entries)update(entry);return report;
 }
 scope.PublisherTracking={read,capture,changeMode,unbind,sync,editable,key};
})(typeof globalThis!=='undefined'?globalThis:this);

figma.showUI(__html__,{width:470,height:650,themeColors:true});
let exporting=false,cancelled=false,lastSectionId=null,rememberedAnchor=null,fontCursor={key:"",index:0};
const send=(type,data={})=>figma.ui.postMessage({type,...data});
function trackingContext(){const nodes=figma.currentPage.selection,n=nodes.length===1?nodes[0]:null;if(rememberedAnchor&&rememberedAnchor.removed)rememberedAnchor=null;return {remembered:rememberedAnchor?{id:rememberedAnchor.id,name:rememberedAnchor.name}:null,selected:n?{id:n.id,name:n.name,type:n.type}:null,binding:n?PublisherTracking.read(n):null};}
function selection(){const selected=figma.currentPage.selection;const n=selected.length===1&&selected[0].type==='SECTION'?selected[0]:null;send('selection',{section:n?{id:n.id,name:n.name}:null,count:selected.length,tracking:trackingContext()});}
figma.on('selectionchange',()=>{if(!exporting)selection();});
figma.ui.onmessage=async message=>{
 try{
  if(message.type==='ready'){
   exporting=true;
   try{send('settings',{settings:await figma.clientStorage.getAsync('section-publisher-settings')||{},fonts:await figma.clientStorage.getAsync('section-publisher-fonts')||[],bitmapRules:await figma.clientStorage.getAsync('section-publisher-bitmap-rules')});const report=await PublisherTracking.sync(figma);send('tracking-report',{report,reason:'open'});}finally{exporting=false;selection();}return;
  }
  if(message.type==='save-bitmap-rules'){await figma.clientStorage.setAsync('section-publisher-bitmap-rules',PublisherCore.normalizeBitmapRules(message.rules));return;}
  if(message.type==='save-fonts'){await figma.clientStorage.setAsync('section-publisher-fonts',message.fonts);return;}
  if(message.type==='cancel'){cancelled=true;return;}
  if(exporting)throw Error('正在导出，请稍候。');
  if(message.type==='tracking'){
   exporting=true;
   try{
    const nodes=figma.currentPage.selection,node=nodes.length===1?nodes[0]:null;
    if(message.action==='remember'){PublisherTracking.editable(node,'position');rememberedAnchor=node;send('tracking-done',{action:message.action,text:'已记住 '+node.name+'，请选中要跟随的文字、图片或其他内容图层，再点击绑定。'});}
    else if(message.action==='bind'){
     if(!rememberedAnchor||rememberedAnchor.removed)throw Error('请先选中 HideTarget Frame，点击“记住 HideTarget”。');
     const binding=PublisherTracking.capture(rememberedAnchor,node,message.mode);send('tracking-done',{action:message.action,text:'已绑定 '+rememberedAnchor.name+' → '+node.name+'（'+(binding.mode==='range'?'跟随范围':'跟随位置')+'），保留当前相对偏移。'});
    }else if(message.action==='mode'){
     if(!node||node.id!==message.id)throw Error('所选 HideTarget 已变化，请重新选择后切换跟随方式。');
     const binding=await PublisherTracking.changeMode(figma,node,message.mode);send('tracking-done',{action:message.action,text:'已切换为'+(binding.mode==='range'?'跟随范围':'跟随位置')+'，按当前布局重新记录偏移，位置和大小保持不变。'});
    }else if(message.action==='unbind'){
     if(!node||!PublisherTracking.read(node))throw Error('请选中要解除绑定的 HideTarget Frame。');PublisherTracking.unbind(node);if(rememberedAnchor&&rememberedAnchor.id===node.id)rememberedAnchor=null;send('tracking-done',{action:message.action,text:'已解除绑定，HideTarget 的图层、位置和原有链接均保留。'});
     }else if(message.action==='locate'){
     const anchor=await figma.getNodeByIdAsync(message.id);if(!anchor||!PublisherTracking.read(anchor))throw Error('该 HideTarget 已删除或解除绑定。');let page=anchor.parent;while(page&&page.type!=='PAGE')page=page.parent;if(page&&page.id!==figma.currentPage.id)await figma.setCurrentPageAsync(page);figma.currentPage.selection=[anchor];figma.viewport.scrollAndZoomIntoView([anchor]);send('tracking-done',{action:message.action,text:'已定位 '+anchor.name+'。'});
    }else if(message.action==='sync'){const report=await PublisherTracking.sync(figma);send('tracking-report',{report,reason:'manual'});send('tracking-done',{action:message.action,text:report.issues.length?'部分 HideTarget 无法同步，请查看跟随结果。':'已同步当前页面的 HideTarget。'});}
    else throw Error('未知的跟随操作。');
   }finally{exporting=false;selection();}return;
  }
  if(message.type==='locate-font'||message.type==='return-section'){
   const root=lastSectionId?await figma.getNodeByIdAsync(lastSectionId):null;if(!root||root.type!=='SECTION')throw Error('原 Section 已不存在，请重新选择后导出。');
   let page=root.parent;while(page&&page.type!=='PAGE')page=page.parent;if(!page)throw Error('找不到原文档页面。');if(figma.currentPage.id!==page.id)await figma.setCurrentPageAsync(page);
   if(message.type==='return-section'){figma.currentPage.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);selection();send('section-returned');return;}
   const request=message.font||{},font=PublisherCore.scan(root,{bitmapRules:await figma.clientStorage.getAsync('section-publisher-bitmap-rules')}).doc.fonts.find(f=>f.family===request.family&&f.weight===Number(request.weight)&&f.style===request.style);
   if(!font||!font.nodeIds.length){send('notice',{text:'当前 Section 已没有使用这款字体的可见正文。返回 Section 后重新导出即可。'});return;}
   const key=JSON.stringify([root.id,font.family,font.weight,font.style,font.nodeIds]);if(fontCursor.key!==key)fontCursor={key,index:0};const index=fontCursor.index%font.nodeIds.length;const target=await figma.getNodeByIdAsync(font.nodeIds[index]);if(!target)throw Error('文字层已删除，请重新导出。');fontCursor.index=index+1;
   figma.currentPage.selection=[target];figma.viewport.scrollAndZoomIntoView([target]);send('notice',{text:'已定位 '+(index+1)+' / '+font.nodeIds.length+'：'+target.name+'。再次点击可定位下一处；改完字体后返回 Section 重新导出。'});return;
  }
  if(message.type==='mark'){

   const nodes=figma.currentPage.selection;if(!nodes.length)throw Error('请先选中需要设置的 Frame 或组件。');
   for(const n of nodes){if(n.type==='SECTION'||n.type==='TEXT')throw Error('请选中原型 Frame 或组件，不要选 Section 或正文文字。');}
   for(const n of nodes)n.setPluginData('section-publisher-render',message.mode==='bitmap'?'bitmap':message.mode==='text'?'text':'');
   send('notice',{text:'已更新 '+nodes.length+' 个节点的导出方式；请重新选中 Section 导出。'});return;
  }
  if(message.type==='export'){
   const nodes=figma.currentPage.selection;if(nodes.length!==1||nodes[0].type!=='SECTION')throw Error('请选择且仅选择一个 Section。');
   lastSectionId=nodes[0].id;fontCursor={key:'',index:0};const options=message.options||{};const url=String(options.fileUrl||'').trim();const match=url.match(/^https:\/\/(?:www\.)?figma\.com\/(?:design|file)\/([A-Za-z0-9]+)(?:\/branch\/([A-Za-z0-9]+))?/);if(url&&!match)throw Error('Figma 文件链接格式不正确。');options.fileKey=match?(match[2]||match[1]):'';
   await figma.clientStorage.setAsync('section-publisher-settings',{fileUrl:url,imageScale:options.imageScale,imageCompression:options.imageCompression==='lossy'?'lossy':'lossless'});
   options.bitmapRules=PublisherCore.normalizeBitmapRules(options.bitmapRules===undefined?await figma.clientStorage.getAsync('section-publisher-bitmap-rules'):options.bitmapRules);
   await figma.clientStorage.setAsync('section-publisher-bitmap-rules',options.bitmapRules);
   exporting=true;cancelled=false;send('progress',{text:'读取 Section',percent:1});
   try{send('progress',{text:'同步 HideTarget',percent:2});const report=await PublisherTracking.sync(figma,nodes[0],()=>{if(cancelled)throw Error('已取消导出。');});send('tracking-report',{report,reason:'export'});if(report.issues.length)throw Error('有 '+report.issues.length+' 个 HideTarget 无法同步。请重新绑定或解除绑定后再导出。');const result=await PublisherCore.snapshot(nodes[0],figma,options,(text,percent)=>send('progress',{text,percent}),()=>cancelled);send('snapshot',{doc:result.doc});}finally{exporting=false;selection();}
  }
 }catch(error){send('error',{text:String(error&&error.message||error)});}
};
