// Minimal Figma test double. Geometry is approximate, not a screenshot of the editor.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
let uid=0
class Node {
 constructor(type){Object.assign(this,{type,id:'1:'+ ++uid,name:type,visible:true,x:0,y:0,w:100,h:100,layoutMode:'NONE',data:{},fills:[]})
 if(!['TEXT','POLYGON','ELLIPSE'].includes(type))this.children=[]}
 remove(){if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1)}
 appendChild(c){this.insertChild(this.children.length,c)}
 insertChild(i,c){c.remove();this.children.splice(i,0,c);c.parent=this}
 setSharedPluginData(ns,k,v){this.data[k]=v}
 getSharedPluginData(ns,k){return this.data[k]}
 resize(w,h){this.w=w;this.h=h}
 rescale(k){this.w*=k;this.h*=k}
 resizeWithoutConstraints(w,h){this.resize(w,h)}
 findAll(fn){return (this.children||[]).flatMap(c=>[...(fn(c)?[c]:[]),...c.findAll(fn)])}
 findOne(fn){return this.findAll(fn)[0]}
 clone(){const n=new Node(this.type);Object.assign(n,this,{id:n.id,parent:null,children:[],data:{...this.data}});for(const c of this.children||[])n.appendChild(c.clone());return n}
 async getInteractionsAsync(){return this.wires||[]}
 getRangeAllFontNames(){return [this.fontName]}
 async createInteractionAsync(opts){const w={id:'i'+ ++uid,...opts};(this.wires||=[]).push(w);return w}
 async updateActionAsync({interactionId,index,patch}){
   const {actionType,...fields}=patch
   this.wires=this.wires.map(w=>w.id===interactionId?{...w,actions:w.actions.map((a,i)=>i===index?{...a,...fields}:a)}:w)
 }
 async updateInteractionAsync({interactionId,trigger}){this.wires=this.wires.map(w=>w.id===interactionId?{...w,trigger}:w)}
 createSlot(){const s=new Node('SLOT');this.appendChild(s);return s}
 createInstance(){const n=this.clone();n.type='INSTANCE';return n}
 get width(){this.layout();return this.w}
 get height(){this.layout();return this.h}
 get absoluteTransform(){return [[1,0,0],[0,1,0]]}
 get absoluteBoundingBox(){
 let x=this.x,y=this.y;for(let p=this.parent;p;p=p.parent){x+=p.x;y+=p.y}
 return {x,y,width:this.width,height:this.height}}
 setRangeHyperlink(start,end,hyperlink){(this.ranges ||= []).push({characters:this.characters.slice(start,end),start,end,hyperlink,fontName:this.fontName,fontSize:this.fontSize})}
 getStyledTextSegments(){return this.ranges||[{characters:this.characters,hyperlink:this.hyperlink,fontName:this.fontName,fontSize:this.fontSize,start:0,end:this.characters.length}]}
 layout(){
 if(this.type==='TEXT'){
   const measure=s=>[...s].reduce((v,c)=>v+(c.charCodeAt(0)>255?1:.55)*this.fontSize,0)
   this.lines=['']
   if(!this.textAutoResize||this.textAutoResize==='WIDTH_AND_HEIGHT')this.w=measure(this.characters)
   for(const c of this.characters){
    if(measure(this.lines.at(-1)+c)>this.w+.01)this.lines.push('')
    this.lines[this.lines.length-1]+=c
   }
   if(this.textAutoResize!=='NONE')this.h=this.lines.length*this.lineHeight.value
 }
 if(this.layoutMode==='NONE')return
 let x=this.paddingLeft||0,y=this.paddingTop||0,mx=x,my=y
 for(const c of this.children.filter(c=>c.visible&&c.layoutPositioning!=='ABSOLUTE')){
   c.layout()
   if(this.layoutWrap==='WRAP'&&x+c.w>this.maxWidth){x=0;y=my+this.counterAxisSpacing}
   c.x=x;c.y=y;mx=Math.max(mx,x+c.w);my=Math.max(my,y+c.h)
   if(this.layoutMode==='VERTICAL')y+=c.h+this.itemSpacing
   else x+=c.w+this.itemSpacing
 }
 if(this.counterAxisSizingMode!=='FIXED')this.w=Math.max(this.minWidth||0,mx+(this.paddingRight||0))
 this.h=my+(this.paddingBottom||0)
 }
}
const page=new Node('PAGE'),figma={currentPage:page,loadFontAsync:async()=>{},listAvailableFontsAsync:async()=>['Regular','Bold'].map(style=>({fontName:{family:'Noto Sans SC',style}}))}
figma.getNodeByIdAsync=async id=>page.findOne(n=>n.id===id)
for(const name of ['Frame','Text','Section','Component','Ellipse','Polygon'])figma['create'+name]=()=>new Node(name.toUpperCase())
const ctx=vm.createContext({figma})
for(const p of ['flow','publisher'])vm.runInContext(fs.readFileSync('plugins/'+p+'/code.js','utf8').split('figma.showUI(__html__,{width:470')[0],ctx)
async function fixture(d){
 const root=await ctx.generate(d)
 for(const nav of root.findAll(n=>n.name==='导航2级-序号&标题'))assert.equal(nav.counterAxisAlignItems,'MAX')
 const {doc,entries}=ctx.PublisherCore.scan(root)
 assert.deepEqual(Array.from(doc.warnings),[])
 assert.equal(doc.navigation.filter(n=>n.level===1).length,d.rules.length+(d.art||[]).length)
 assert.equal(doc.candidates.length,d.textOnly?0:d.rules.reduce((a,r)=>a+(r.screens?.length||Number(!!(r.ui||r.kind==='frontend')))+(r.details?.length||0),0))
 for(const n of root.findAll(n=>n.name==='AnnotateAim'))assert.equal(n.parent.name,'原型')
 for(const link of doc.texts.flatMap(t=>t.links))assert(doc.anchors.some(a=>a.id===link.target.value))
 return {doc,entries,root}
}
module.exports={ctx,fixture}
if(require.main===module)(async()=>{
 const spec={name:'Test',lang:'en',path:'Library',rules:[{title:'Library',items:[['Mode','Online or offline'],['Saved','Saved routes']],
   details:[{rule:1,variants:[['Online','24543c'],['Offline','66512f']]}],
   screens:[{demo:true,view:'library',wholeRule:2}]}]}
 const {root:detail}=await fixture(spec)
 const rules=detail.findOne(n=>n.name==='文字规则')
 const sample=rules.children.find(n=>n.name==='原型')
 assert.equal(sample.layoutPositioning,'ABSOLUTE')
 const badge=detail.findOne(n=>n.name==='AnnotateAim')
 assert.equal(badge.width,72);assert.equal(badge.height,72)
 assert.equal(badge.x,390-38-72);assert.equal(badge.y,844-38-72)
 assert.equal(badge.constraints.horizontal,'MAX')
 assert.equal(badge.constraints.vertical,'MAX')
 assert.equal(badge.locked,true)
 const anchored=structuredClone(spec)
 anchored.rules[0].screens=[{wholeRule:2,inset:[15,180],ui:{title:'Review',rows:[],primary:[0,'Save']}}]
 const anchoredRoot=(await fixture(anchored)).root
 const fixed=anchoredRoot.findOne(n=>n.name==='AnnotateAim')
 assert.equal(fixed.parent.width-fixed.x-fixed.width,38)
 assert.equal(fixed.parent.height-fixed.y-fixed.height,38)
 const button=fixed.parent.findOne(n=>n.name==='主操作')
 assert(button.y+button.height<fixed.y)
 assert.equal(badge.findOne(n=>n.name==='Arrow').visible,false)
 assert.equal(badge.findOne(n=>n.name==='序号').characters,'2')
 await fixture({...spec,textOnly:true})
 spec.rules[0].details=[]
 const plain=await fixture(spec)
 assert.equal(plain.root.findOne(n=>n.name==='文字规则').height,rules.height)
 spec.rules[0].details=[{rule:1,variants:[['x'.repeat(140),'24543c']]}]
 await assert.rejects(ctx.generate(spec),/Keep local example/)
 spec.rules[0].details=[]
 spec.rules[0].screens[0].marks=[[1,10,10]]
 await assert.rejects(ctx.generate(spec),/one wholeRule/)
 console.log('OK absolute samples, arrowless badges, export and conflict checks')
 const pack=ctx.pack
 const {placed}=pack(3650,[{width:1400,height:700},{width:1400,height:500},{width:1400,height:100},{width:1400,height:300}])
 assert.equal(placed[2].y,580)
 assert.equal(placed[3].y,740)
 for(const [name,color] of [['sports','bd3c10'],['health','08665f']]){
  const d=JSON.parse(fs.readFileSync('examples/industry/'+name+'.json'))
  assert.equal(ctx.palette(d)[0],color)
  const info=await ctx.load('Font not installed')
  assert.equal(info.family,'Noto Sans SC')
  assert.equal(info.replaced,true)
  const {root}=await fixture(d)
  const screen=root.findOne(n=>n.name==='原型')
  assert.equal(screen.findAll(n=>n.name==='AnnotateAim').length,3)
  assert(screen.findOne(n=>n.name==='示意'))
  assert.equal(screen.findOne(n=>n.name==='主操作').fills[0].color.r,parseInt(color.slice(0,2),16)/255)
  assert.equal((await fixture({...d,textOnly:true})).doc.candidates.length,0)
  assert.equal(ctx.palette({...d,industry:'finance'})[0],'183d67')
  console.log('OK',name,'concept, numbering, text-only and font fallback')
 }
 for(const name of fs.readdirSync('examples').filter(n=>n.endsWith('.json'))){
  const d=JSON.parse(fs.readFileSync('examples/'+name))
  const {root}=await fixture(d)
  if(d.rules[1].screens){
   const screen=root.findOne(n=>n.name==='原型')
   const a=await ctx.annotate(screen.findOne(n=>n.name==='Button'))
   assert.equal(a.findOne(n=>n.name==='序号').characters,'3')
   assert.equal(a.parent,screen)
   d.rules[1].screens.push({demo:true})
   const multi=await fixture(d)
   const group=multi.root.findOne(n=>n.name==='原型与标注')
   assert.equal(group.layoutWrap,'WRAP')
   assert(group.children.every(n=>n.name==='原型'))
  }else assert(!root.findOne(n=>n.name==='原型与标注'))
  console.log('OK',name)
 }
})()
