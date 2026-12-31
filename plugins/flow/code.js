// Figma Plugin API. Portable adapters, no team library or network required.
const FLOW = '瀑布容器(FlowLayout)', BRICK = '瀑布砖块(FlowLayout)', NAV = '导航2级-序号&标题'
const gap = 60, pad = 20
function check(ok, msg) { if (!ok) throw Error(msg) }
function sequence(b) {
  const nav = b.children && b.children.find(n => n.name === NAV)
  const field = key => nav && nav.children.find(n => n.type === 'TEXT' && n.name === key && n.visible)
  const num = field('序号'), title = field('标题')
  check(num && /^[1-9]\d*$/.test(num.characters) && title && title.characters.trim(), '检查序号及标题 / Check navigation: '+b.name)
  return Number(num.characters)
}

// Bottom-left packing, preserving increasing (top, left) reading order.
function pack(width, sizes) {
  const placed = []
  let bottom = pad
  for (const item of sizes) {
    const w = item.width, h = item.height
    check(w + 2*pad <= width + .01, '砖块超宽 / Brick too wide: '+item.name)
    const last = placed[placed.length-1]
    let best
    for (const x of [pad].concat(placed.map(p=>p.right+gap))) {
      if (x+w+pad > width+.01) continue
      let y = last ? last.y : pad
      for (const p of placed) {
        if (x < p.right+gap && x+w+gap > p.x) y=Math.max(y,p.bottom+gap)
      }
      if (last && y===last.y && x<=last.x) continue
      if (!best || y<best.y || (y===best.y && x<best.x)) best={x,y,right:x+w,bottom:y+h}
    }
    check(best,'无法排列 / No fit')
    placed.push(best)
    bottom=Math.max(bottom,best.bottom)
  }
  return {placed,height:bottom+pad}
}
function plan(flow) {
  check(flow.type==='FRAME' && flow.layoutMode==='NONE','请选择自由布局的瀑布容器 / Use a free-positioned flow Frame')
  const nodes=flow.children.filter(b=>b.visible && b.name===BRICK)
  check(nodes.length,'未找到砖块 / No bricks')
  const order=nodes.map(b=>({b,n:sequence(b)})).sort((a,b)=>a.n-b.n)
  check(order.every((o,i)=>o.n===i+1),'序号应从 1 连续递增 / Expected 1…N')
  const sorted=order.map(o=>o.b), result=pack(flow.width,sorted)
  return ()=>{
    flow.resizeWithoutConstraints(flow.width,result.height)
    sorted.forEach((b,i)=>{b.x=result.placed[i].x;b.y=result.placed[i].y})
  }
}
function reflow(root) {
  const flows=root.name===FLOW?[root]:root.findAll(n=>n.name===FLOW)
  check(flows.length,'未找到瀑布容器 / No flow')
  flows.map(plan).forEach(apply=>apply())
  if(root.type==='SECTION' && root.getSharedPluginData('flow.prd','flow')==='1'){
    root.resizeWithoutConstraints(root.width,Math.max(...root.children.map(n=>n.y+n.height))+100)
  }
}
const paint = hex => [{type:'SOLID',color:{r:parseInt(hex.slice(0,2),16)/255,g:parseInt(hex.slice(2,4),16)/255,b:parseInt(hex.slice(4),16)/255}}]
function box(parent,name,w,h,bg,x=0,y=0,kind='Frame'){
  const f=figma['create'+kind]()
  parent.appendChild(f)
  f.name=name; f.fills=bg?paint(bg):[];f.resize(w,h);f.x=x;f.y=y
  if(kind==='Frame')f.clipsContent=false
  return f
}
function stack(p,name,dir,space){
  const f=box(p,name,100,100)
  f.layoutMode=dir;f.itemSpacing=space
  f.primaryAxisSizingMode='AUTO';f.counterAxisSizingMode='AUTO'
  return f
}
let fonts
async function load(family='Noto Sans SC'){
  const available=(await figma.listAvailableFontsAsync()).map(f=>f.fontName)
  for(const candidate of new Set([family,'Noto Sans SC','Source Han Sans SC','Noto Sans','Inter'])){
    const pair=['Regular','Bold'].map(style=>available.find(f=>f.family===candidate && f.style===style))
    if(!pair.every(Boolean))continue
    try{await Promise.all(pair.map(f=>figma.loadFontAsync(f)))}catch(e){continue}
    fonts=pair
    return {requested:family,family:candidate,replaced:candidate!==family}
  }
  throw Error('No usable Regular + Bold pair. Enable Noto Sans SC in Figma.')
}
function label(p,name,s,size,bold=false,color='fafafa',width=0){
  const t=figma.createText();p.appendChild(t)
  t.autoRename=false;t.name=name;t.fontName=fonts[+bold];t.fontSize=size
  t.lineHeight={unit:'PIXELS',value:size===48?79:Math.ceil(size*1.34)}
  t.fills=paint(color);t.characters=String(s)
  if(width){t.resize(width,t.height);t.textAutoResize='HEIGHT'}
  return t
}
// Keep the document chrome independent of the product's visual language.
const industries=[
  ['outdoor',/户外|徒步|山径|登山|hiking|trail|outdoor/i,'24543c','f2f4ed','1e3228'],
  ['health',/医疗|诊所|医院|问诊|挂号|药房|clinic|healthcare|medical|patient/i,'08665f','f0f6f5','183334'],
  ['finance',/银行|保险|转账|金融|账单|理财|bank|finance|payment|invoice/i,'183d67','f1f4f7','142739'],
  ['sport',/运动|跑步|健身|训练|骑行|sport|training|workout|cycling|running/i,'bd3c10','f6f5f1','222321'],
  ['food',/餐饮|外卖|点餐|咖啡|restaurant|food|coffee/i,'a43c21','faf5ec','37291f'],
  ['retail',/零售|购物|电商|商品|商城|checkout|shop|retail|commerce/i,'a32232','faf6f4','302328'],
  ['education',/课程|课堂|学校|教育|学习|lesson|course|school|education/i,'285788','f3f6fa','172e43'],
  ['travel',/旅行|酒店|航班|机票|出行|travel|hotel|flight/i,'175775','eff5f7','173241'],
  ['work',/办公|协作|审批|企业|workspace|approval|enterprise/i,'334961','f4f5f6','1b2936'],
  ['neutral',/.*/,'36413c','f5f5f2','212724']
]
function palette(d){
  const context=[d.name,d.path,...d.rules.map(r=>r.title)].join(' ')
  const pick=industries.find(a=>a[0]===d.industry)||
    industries.find(a=>a[1].test(d.industry||context))
  const colors=d.palette||pick.slice(2)
  check(Array.isArray(colors)&&colors.length===3&&colors.every(s=>/^[a-f0-9]{6}$/i.test(s)),'Use three RGB hex colors')
  return colors
}
function illustrate(parent,d,r,whole=false){
  const [accent,paper,ink]=palette(d)
  const ui=r.ui||{}, marks=[], lang=d.lang
  const rows=ui.rows||r.items.map(([heading],i)=>[i+1,heading,''])
  const page=box(parent,'原型',390,844,paper)
  page.cornerRadius=26;page.clipsContent=true
  function line(name,value,size,x,y,w,color=ink,bold=false){
    const t=label(page,name,value,size,bold,color,w)
    t.x=x;t.y=y
    return t
  }
  const caption=ui.badge||({zh:'界面示意',en:'CONCEPT',ko:'예시',ja:'画面例'})[lang]||'CONCEPT'
  const tag=line('示意',caption,14,26,34,338,accent,true)
  const title=line('页面标题',ui.title||r.title,28,26,tag.y+tag.height+14,338,ink,true)
  let y=title.y+title.height+24
  if(ui.summary){
    const [n,key,value]=ui.summary
    const band=box(page,'摘要',342,140,accent,24,y);band.cornerRadius=12
    const k=line('摘要标题',key,16,44,y+18,300,'ffffff')
    const v=line('摘要数值',value,34,44,k.y+k.height+10,300,'ffffff',true)
    band.resize(342,Math.max(140,v.y+v.height-y+24))
    y+=band.height
    if(n)marks.push([n,72,y])
    y+=48
  }
  for(const [n,key,value] of rows){
    box(page,'分隔线',338,1,'d5d9d6',26,y)
    const left=line('字段',key,18,26,y+21,value?167:338,ink,true)
    let bottom=left.y+left.height
    if(value){
      const right=line('值',value,17,203,y+21,161,accent)
      right.textAlignHorizontal='RIGHT';bottom=Math.max(bottom,right.y+right.height)
    }
    if(n)marks.push([n,48,bottom+3])
    y=bottom+(n?56:22)
  }
  if(ui.primary){
    const [n,action]=ui.primary
    y=Math.max(whole?644:704,y+22)
    const cta=box(page,'主操作',342,60,accent,24,y);cta.cornerRadius=12
    const t=line('按钮文字',action,18,38,y+18,314,'ffffff',true)
    t.textAlignHorizontal='CENTER'
    cta.resize(342,t.height+36)
    y+=cta.height
    if(n)marks.push([n,195,y])
    y+=whole?116:64
  }
  page.resize(390,Math.max(844,y+(whole&&!ui.primary?132:16)))
  return {screen:page,marks}
}
function demo(p,en,view='route'){
  const s=box(p,'原型',390,844,'111a21');s.cornerRadius=32
  const tr=(a,b)=>en?b:a, mint='a3f6d4', muted='c8d6e0', gold='fdd68d'
  const title=tr('杉林山脊','Cedar Ridge'), library=tr('路线库','Library')
  function landscape(x,y,w,h){
    const sky=box(s,'Sky',w,h,'275657',x,y);sky.cornerRadius=20;sky.clipsContent=true
    box(sky,'Sun',80,80,gold,w-128,36,'Ellipse')
    for(const [l,t,c] of [[68,136,'54877a'],[-85,186,'17433f'],[165,222,'102f31']]){
      const hill=box(sky,'Hill',340,250,c,l,t+h-284,'Ellipse');hill.rotation=14
    }
  }
  function line(text,x,y,size,c,name='UI'){
    const t=label(s,name,text,size,true,c)
    t.x=x===null?(390-t.width)/2:x;t.y=y
  }
  function button(text,y=694,bg=mint,fg='10332c',name='Button'){
    box(s,name,334,72,bg,28,y).cornerRadius=24
    line(text,null,y+19,23,fg,name==='Button'?'Save':'Alternative')
  }
  if(view==='library'||view==='offline'||view==='empty'){
    const offline=view==='offline'
    line('TRAIL   /   '+tr('我的路线','MY TRAILS'),28,42,15,mint)
    line(library,28,73,32)
    if(view==='empty'){
      landscape(42,169,306,216)
      line(tr('还没有收藏','No saved routes'),null,427,26)
      line(tr('收藏后可在这里找到路线','Save a trail to see it here.'),null,531,17,muted)
      button(tr('探索路线','Explore trails'))
    }else{
      line(offline?tr('离线浏览','Offline'):tr('1 条收藏','1 saved route'),28,126,17,offline?gold:mint)
      if(offline)line(tr('更新于 09:42','As of 09:42'),247,126,16,muted)
      box(s,'Card',334,306,'20313b',28,198).cornerRadius=24
      landscape(40,210,310,184)
      line(title,52,410,24)
      line(tr('8.6 km    ·    2 小时 15 分钟','8.6 km    ·    2 h 15 min'),52,451,17,muted)
      if(offline)button(tr('重新加载','Reload'))
    }
    return s
  }
  if(view==='confirm'||view==='removed'){
    const dialog=view==='confirm'
    line(library,28,60,32)
    if(dialog){
      box(s,'Dialog',358,438,'20313b',16,218).cornerRadius=24
      line(tr('移除这条收藏？','Remove saved route?'),null,259,26)
      line(title,null,332,22,gold)
      button(tr('确认移除','Confirm removal'),423,'ffb9aa','4a1d16')
      button(tr('取消','Cancel'),505,'31454e','ffffff','Secondary')
    }else{
      landscape(28,151,334,226)
      line(tr('已移除收藏','Removed from library'),null,411,26)
      line(title,null,466,21,muted)
      button(tr('撤销','Undo'),562,'20313b',mint,'Secondary')
      button(tr('完成','Done'))
    }
    return s
  }
  landscape(20,20,350,284)
  line(view==='saved'?tr('已收藏','SAVED'):'TRAIL   /   07',28,328,16,'99e9c5')
  if(view==='saved'){
    box(s,'Back',110,48,'20313b',252,315).cornerRadius=16
    line(library,279,327,17,mint)
  }
  line(title,28,375,36)
  line('8.6 km',28,450,42)
  line(en?'2 h 15 min   ·   Moderate':'2 小时 15 分钟   ·   中等',28,527,20,'c8d6e0')
  if(view==='pending')button(tr('正在保存','Saving…'),694,'31454e',muted)
  else if(view==='failed'){
    line(tr('未能保存','Couldn’t save'),28,614,19,gold)
    button(tr('重试','Retry'))
  }else if(view==='saved')button(tr('移除收藏','Remove from library'),694,'31454e','ffb9aa')
  else button(tr('收藏路线','Save route'))
  return s
}
function aimMaster(parent){
  const c=box(parent,'AnnotateAim',24,24,'272727',0,0,'Component')
  c.clipsContent=false;c.cornerRadius=24;c.strokes=paint('ffc800');c.strokeWeight=3;c.strokeAlign='OUTSIDE'
  c.setSharedPluginData('flow.prd','flow-aim','1')
  const slot=c.createSlot()
  slot.name='SlotRotate';slot.layoutMode='NONE';slot.fills=[];slot.resize(24,24);slot.x=0;slot.y=0;slot.clipsContent=false
  const rotate=box(slot,'Rotate',24,24)
  const tip=figma.createPolygon();rotate.appendChild(tip);tip.name='Arrow'
  tip.resize(17,13.5);tip.x=3.5;tip.y=-15.5;tip.fills=paint('272727');tip.strokes=paint('ffc800');tip.strokeAlign='OUTSIDE';tip.strokeWeight=3;tip.strokeJoin='ROUND'
  const number=label(c,'序号','1',16,true)
  number.resize(24,24);number.textAutoResize='NONE';number.textAlignHorizontal='CENTER';number.textAlignVertical='CENTER';number.x=0;number.y=0
  return c
}
function mark(master,screen,n,x,y,angle=0){
  // x/y always denote the arrow tip. Only the slot content rotates.
  const rad=angle*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad)
  const cx=x+27.5*sin,cy=y+27.5*cos
  check(Number.isFinite(angle)&&cx>=15 && cx<=screen.width-15 && cy>=15 && cy<=screen.height-15 &&
    x>=3 && x<=screen.width-3 && y>=3 && y<=screen.height-3,'标记超出画面 / Aim outside screen')
  const a=master.createInstance();screen.appendChild(a)
  if(screen.layoutMode!=='NONE')a.layoutPositioning='ABSOLUTE'
  a.x=cx-12;a.y=cy-12
  if(angle){
    const slot=a.children.find(t=>t.type==='SLOT' && t.name==='SlotRotate')
    const rotate=slot.children.find(t=>t.name==='Rotate')
    rotate.relativeTransform=[[cos,sin,12-12*cos-12*sin],[-sin,cos,12+12*sin-12*cos]]
  }
  a.findOne(t=>t.name==='序号').characters=String(n)
  return a
}
// An overview number describes the entire screen, not a single control.
function overviewMark(master,screen,n){
  const size=72,margin=38
  check(screen.width>=size+margin && screen.height>=size+margin,'Screen too small for wholeRule')
  const a=master.createInstance()
  screen.appendChild(a)
  if(screen.layoutMode!=='NONE')a.layoutPositioning='ABSOLUTE'
  const slot=a.children.find(c=>c.name==='SlotRotate')
  const arrow=slot && slot.findOne(c=>c.name==='Arrow')
  check(arrow,'Missing AnnotateAim arrow')
  arrow.visible=false
  a.findOne(c=>c.type==='TEXT'&&c.name==='序号').characters=String(n)
  a.rescale(size/a.width)
  check(Math.abs(a.height-size)<.01,'Use a square AnnotateAim component')
  a.x=screen.width-size-margin
  a.y=screen.height-size-margin
  a.constraints={horizontal:'MAX',vertical:'MAX'}
  a.locked=true
  return a
}
async function localExamples(rules,items,details){
  const rows=rules.children.filter(n=>n.type==='TEXT')
  const occupied=[]
  for(const detail of details){
    const {rule,id,variants}=detail
    check(Number.isInteger(rule)&&items[rule-1]&&!!id!==!!variants,'Check local example rule and source')
    const head=rows[(rule-1)*2],desc=rows[(rule-1)*2+1]
    let sample
    if(id){
      const src=await figma.getNodeByIdAsync(id)
      check(src&&src.type==='FRAME'&&src.parent.type!=='INSTANCE','Use a local component-state Frame')
      sample=src.clone()
      rules.appendChild(sample)
      sample.layoutPositioning='ABSOLUTE'
      const width=detail.width||Math.min(sample.width,268)
      check(width>0&&width<=rules.width,'Invalid local sample width')
      sample.rescale(width/sample.width)
    }else{
      check(Array.isArray(variants)&&variants.length>0,'Missing variant labels')
      sample=box(rules,'原型',1,52)
      sample.layoutPositioning='ABSOLUTE'
      let x=0
      for(const [text,color] of variants){
        check(text && /^[0-9a-f]{6}$/i.test(color),'Use [label, hex color] for each local state')
        const chip=box(sample,'状态',1,52,color,x,0)
        chip.cornerRadius=10
        const t=label(chip,'状态名',text,24,true)
        t.x=16;t.y=9;chip.resize(t.width+32,52);x+=chip.width+12
      }
      sample.resize(x-12,52)
    }
    sample.name='原型'
    const x=rules.width-sample.width,y=detail.dy===undefined?
      head.y+Math.max(0,(head.height-sample.height)/2):head.y+detail.dy
    const bottom=y+sample.height
    check(x>=0 && y>=head.y && bottom<=desc.y+desc.height,'Keep local example beside its own rule')
    for(const row of [head,desc]){
      if(y>=row.y+row.height || bottom<=row.y)continue
      const probe=row.clone()
      try{
        rules.appendChild(probe)
        probe.layoutPositioning='ABSOLUTE'
        probe.layoutSizingHorizontal='FIXED'
        probe.textAutoResize='WIDTH_AND_HEIGHT'
        check(probe.width+24<=x,'No clear space beside rule '+rule+'. Move the sample or use a separate screen.')
      }finally{probe.remove()}
    }
    check(!occupied.some(([a,b])=>y<b+8&&bottom+8>a),'Local samples overlap')
    sample.x=x;sample.y=y
    occupied.push([y,bottom])
  }
}
function arrange(p,screens,rules,available){
  const col=stack(p,'原型与标注','VERTICAL',40)
  for(const s of screens)col.appendChild(s)
  check(col.width<=available,'单屏超宽 / Screen too wide')
  if(col.height>rules.height && screens.length>1){
    col.layoutMode='HORIZONTAL';col.layoutWrap='WRAP';col.counterAxisSpacing=40
    const widths=screens.map(s=>s.width)
    const step=Math.max(...widths)+40
    let bestWidth, bestHeight=Infinity
    for(let k=2;k<=screens.length;k++){
      col.maxWidth=Math.min(available,k*step-40)
      col.layoutSizingHorizontal='HUG';col.layoutSizingVertical='HUG'
      if(col.height<bestHeight){bestHeight=col.height;bestWidth=col.width}
      if(col.height<=rules.height || col.maxWidth===available)break
    }
    col.maxWidth=bestWidth
  }
  col.layoutSizingHorizontal='HUG';col.layoutSizingVertical='HUG'
  p.insertChild(0,col)
}

const groups={
  zh:['更新记录','功能框架','基础功能','美术需求'],
  en:['Changes','Feature map','Rules','Art'],
  ja:['変更履歴','機能構成','基本機能','アート'],
  ko:['변경 기록','기능 구조','기본 기능','디자인']
}
async function generate(d,buildingKit=false){
  const names=d.labels || groups[d.lang]
  check(names && names.length===4 && d.name && d.path && d.rules && d.rules.length,'检查 name, path, rules, lang / labels')
  await load(d.font)
  const page=figma.currentPage
  const kit=!buildingKit && !d.font && page.children.find(n=>n.type==='FRAME' && n.getSharedPluginData('flow.prd','kit')==='1')
  const template=kit && kit.children.find(n=>n.type==='COMPONENT' && n.name===BRICK)
  const header=template&&template.children.find(n=>n.name===NAV)
  if(header&&header.layoutMode==='HORIZONTAL'&&header.counterAxisAlignItems!=='MAX')header.counterAxisAlignItems='MAX'
  const pointer=kit && kit.children.find(n=>n.type==='COMPONENT' && n.name==='AnnotateAim')
  const x=page.children.reduce((right,n)=>Math.max(right,n.x+n.width+400),0)
  const root=figma.createSection()
  let master
  try {
    root.name=d.name;root.x=x;root.y=0;root.resizeWithoutConstraints(9340,4000)
    root.setSharedPluginData('flow.prd','flow','1')
    root.fills=paint('16191c')
    function column(name,x,w,bg){
      const c=stack(root,name,'VERTICAL',60)
      c.fills=paint(bg);c.x=x;c.y=100;c.paddingLeft=c.paddingRight=c.paddingTop=c.paddingBottom=100
      c.counterAxisSizingMode='FIXED';c.resize(w,600);c.primaryAxisSizingMode='AUTO'
      return c
    }
    function heading(c,title){label(c,'导航1级-'+title,title,128,true,'ffffff',c.width-200)}
    const links=[],targets=[]
    const notes=[],changes=d.changes&&d.changes.length?d.changes.slice():d.log?[{text:d.log,target:d.logTarget||1}]:[]
    if(changes.length){
      const log=column('日志区',100,2700,'17493d')
      heading(log,names[0])
      const view=d.viewLabel||({zh:'查看',en:'View',ja:'表示',ko:'보기'})[d.lang]||'View'
      const now=new Date(),today=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('/')
      let last
      for(const entry of changes.sort((a,b)=>(b.date||today).localeCompare(a.date||today))){
        const day=entry.date||today
        check(entry.text&&Number.isInteger(entry.target)&&d.rules[entry.target-1],'Invalid change target')
        if(last!==day)label(log,'日期',day,72,true,'ffffff',2500)
        last=day
        const line=entry.text.trim()+(d.lang==='zh'?'，':' · ')+view
        notes.push([label(log,'记录',line,64,false,'dbf7ed',2500),line.length,view.length,entry.target])
      }
    }
    const main=column('规则区',changes.length?3000:100,3850,'292a2d')
    heading(main,names[1])
    const path=label(main,'业务路径',d.path,64,true,'a3f6d4',3650)
    async function populate(c,title,list,art){
      heading(c,title)
      const flow=box(c,FLOW,c.width-200,100)
      for (const [i,r] of list.entries()){
        check(r.title && r.items && r.items.length,'检查模块 / Check module '+(i+1))
        let b,body,slot
        if(template){
          b=template.createInstance();flow.appendChild(b)
          const nav=b.children.find(n=>n.name===NAV)
          for(const t of nav.children)t.characters=t.name==='序号'?String(i+1):r.title
          slot=b.children.find(n=>n.type==='SLOT')
          for(const child of slot.children)child.remove()
          body=stack(flow,'Draft','HORIZONTAL',40)
        }else{
          b=stack(flow,BRICK,'VERTICAL',32)
          const nav=stack(b,NAV,'HORIZONTAL',36)
          nav.counterAxisAlignItems='MAX'
          label(nav,'序号',i+1,112,true)
          label(nav,'标题',r.title,88,true,'ffffff',1200)
          body=stack(b,'模块/内容区','HORIZONTAL',40)
        }
        const rules=stack(body,'文字规则','VERTICAL',20)
        rules.maxWidth=1280;rules.minWidth=1280
        for(const [j,item] of r.items.entries()){
          check(item[0] && item[1],'缺少条目 / Missing item')
          const head=label(rules,'小标题',(j+1)+' '+item[0],64,true,'ffffff',1280)
          const desc=label(rules,'描述',art?'👉':'• '+item[1],48,false,'d2d4d7',1280)
          head.layoutSizingHorizontal=desc.layoutSizingHorizontal='FILL'
          if(art)links.push([b,j,item[1]])
        }
        const hide=box(rules,'HideTarget',1,1);hide.visible=false
        if(!art){
          targets.push(b)
          const screens=[]
          const supplied=r.screens&&r.screens.length
          const specs=d.textOnly?[]:supplied?r.screens:r.ui||r.kind==='frontend'?[{illustration:true}]:[]
          for(const spec of specs){
            let s
            let marks=spec.marks||[]
            if(spec.ui||(!supplied&&spec.illustration)){
              const generated=illustrate(body,d,spec.ui?{...r,ui:spec.ui}:r,spec.wholeRule!==undefined)
              s=generated.screen;marks=generated.marks
            }else if(spec.demo===true)s=demo(body,d.lang==='en',spec.view)
            else{
              const src=await figma.getNodeByIdAsync(spec.id)
              check(src && src.type==='FRAME' && src.parent.type!=='INSTANCE','需要同文件可复制 Frame / Check Frame '+spec.id)
              s=src.clone();body.appendChild(s);s.name='原型'
            }
            screens.push(s)
            if(spec.wholeRule!==undefined){
              const n=spec.wholeRule
              check(Number.isInteger(n)&&r.items[n-1]&&!marks.length,'Use one wholeRule without detail marks')
              for(const m of [...s.children])if(m.type==='INSTANCE'&&m.name==='AnnotateAim')m.remove()
              if(!pointer&&!master){master=aimMaster(page);master.x=root.x+9800;master.y=root.y}
              overviewMark(pointer||master,s,n)
            }
            for(const [n,x,y,angle] of marks){
              check(Number.isInteger(n) && r.items[n-1],'编号无对应规则 / Unmatched aim')
              if(!pointer && !master){master=aimMaster(page);master.x=root.x+9800;master.y=root.y}
              mark(pointer||master,s,n,x,y,angle)
            }
          }
          if(screens.length)arrange(body,screens,rules,flow.width-2*pad-rules.width-40)
          if(!d.textOnly&&r.details)await localExamples(rules,r.items,r.details)
        }
        if(slot){
          for(const child of body.children)slot.appendChild(child)
          body.remove()
        }
      }
    }
    await populate(main,names[2],d.rules,false)
    for(const [i,r] of d.rules.entries()){
      const dependencies=(r.dependsOn||[]).map(n=>{
        check(Number.isInteger(n)&&targets[n-1]&&n!==i+1,'Invalid dependency for '+r.title)
        return targets[n-1].id
      })
      if(dependencies.length)targets[i].setSharedPluginData('flow.prd','dependencies',JSON.stringify([...new Set(dependencies)]))
    }
    for(const [t,end,len,n] of notes)t.setRangeHyperlink(end-len,end,{type:'NODE',value:targets[n-1].id})
    if(d.pathTargets){
      const parts=d.path.split('→')
      check(parts.length===d.pathTargets.length,'检查路径 / Check pathTargets')
      let offset=0
      parts.forEach((part,i)=>{
        const n=d.pathTargets[i],word=part.trim(),start=offset+part.indexOf(word)
        check(word && Number.isInteger(n) && targets[n-1],'检查路径目标 / Check path target')
        path.setRangeHyperlink(start,start+word.length,{type:'NODE',value:targets[n-1].id})
        offset+=part.length+1
      })
    }
    if(d.art && d.art.length){
      const art=column('美术区',main.x+4050,2190,'292a2d')
      await populate(art,names[3],d.art,true)
    }
    for(const [brick,index,n] of links){
      const t=brick.children[1].children.find(c=>c.name==='文字规则').children[2*index+1]
      check(Number.isInteger(n) && targets[n-1],'无效跳转 / Invalid art link')
      t.hyperlink={type:'NODE',value:targets[n-1].id}
    }
    root.resizeWithoutConstraints(main.x+3850+(d.art && d.art.length?2390:0)+100,root.height)
    reflow(root)
    return root
  } catch(e){
    root.remove()
    if(master)master.remove()
    throw e
  }
}
async function annotate(target){
  let s=target.parent
  while(s && s.type!=='PAGE' && !(s.type==='FRAME' && s.name==='原型'))s=s.parent
  check(s && s.type==='FRAME','请选择原型内部控件 / Select a control inside 原型')
  let b=s
  while(b && b.name!==BRICK)b=b.parent
  const existing=(b||s).findAll(n=>n.type==='INSTANCE' && n.name==='AnnotateAim')
  const num=1+existing.reduce((v,a)=>{
    const t=a.findOne(n=>n.type==='TEXT' && n.name==='序号')
    return Math.max(v,Number(t && t.characters)||0)
  },0)
  await load()
  const ab=target.absoluteBoundingBox,sb=s.absoluteBoundingBox
  check(sb.width>=54 && sb.height>=74 && s.absoluteTransform[0][0]===1,'需要未旋转的屏幕 / Use an unrotated screen')
  let master=figma.currentPage.children.find(n=>n.type==='COMPONENT' && n.getSharedPluginData('flow.prd','flow-aim')==='1')
  if(!master){
    master=aimMaster(figma.currentPage)
    master.x=figma.currentPage.children.reduce((x,n)=>Math.max(x,n.x+n.width+80),0)
    master.y=sb.y
  }
  await figma.loadFontAsync(master.findOne(t=>t.name==='序号').fontName)
  const a=mark(master,s,num,Math.max(27,Math.min(sb.width-27,ab.x-sb.x+ab.width/2)),Math.max(0,Math.min(sb.height-44,ab.y-sb.y+ab.height)))
  return a
}
async function run(msg){
  if(msg.action==='create')return generate(msg.data)
  if(msg.action==='kit'){
    // Only convert freshly generated sample nodes. Never detach a user's instances.
    const root=await generate({name:'Flow PRD · Kit',lang:'en',path:'FlowLayout',
      rules:[{title:'Module',items:[['Action','Result']]}]},true)
    const brick=root.findOne(n=>n.name===BRICK)
    const kit=box(figma.currentPage,'Flow PRD · Kit',2080,1200,'292a2d',root.x,root.y)
    try{
      kit.appendChild(brick);brick.x=100;brick.y=100
      const component=figma.createComponentFromNode(brick)
      component.name=BRICK
      const body=component.children[1], slot=component.createSlot()
      slot.name=body.name;slot.layoutMode='HORIZONTAL';slot.itemSpacing=40;slot.fills=[]
      slot.primaryAxisSizingMode='AUTO';slot.counterAxisSizingMode='AUTO'
      for(const child of body.children)slot.appendChild(child)
      body.remove()
      const aim=aimMaster(kit)
      kit.setSharedPluginData('flow.prd','kit','1')
      aim.x=100;aim.y=component.height+200
      kit.resize(2080,aim.y+180)
      return kit
    }catch(e){kit.remove();throw e}
    finally{root.remove()}
  }
  const selection=figma.currentPage.selection
  check(selection.length===1,'请选择一个目标 / Select one target')
  if(msg.action==='aim')return annotate(selection[0])
  check(msg.action==='layout' && (selection[0].type==='SECTION'||selection[0].name===FLOW),'选择分区或瀑布容器 / Select Section or flow')
  reflow(selection[0]);return selection[0]
}
if(typeof __html__!=='undefined'){
  figma.showUI(__html__,{width:390,height:660})
  figma.ui.onmessage=async msg=>{
    try {
      const node=await run(msg)
      figma.currentPage.selection=[node]
      if(msg.action==='create'||msg.action==='kit')figma.viewport.scrollAndZoomIntoView([node])
      figma.ui.postMessage({text:'完成 / Done · '+node.name})
    }catch(e){figma.ui.postMessage({text:String(e.message||e)})}
  }
}
