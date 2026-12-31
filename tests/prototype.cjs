const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {ctx,fixture}=require('./fixture.cjs')
const flow=require('../scripts/pipeline.js')
const read=p=>fs.readFileSync(p,'utf8')
vm.runInContext(read('scripts/prototype.js'),ctx)
async function check(name){
  const d=JSON.parse(read('examples/'+name+'.json'))
  const {root}=await fixture(d)
  const page=ctx.figma.currentPage
  page.appendChild(root)
  const first=await ctx.syncPrototype(root.id,d.prototype,d,false)
  const screens=()=>page.children.filter(n=>n.data.owner===root.id)
  const start=screens().find(n=>n.id===first.startId)
  const hits=()=>start.children.filter(n=>n.data.action)
  assert.equal(screens().length,d.prototype.states.length)
  assert.equal(first.verified,d.prototype.states.reduce((n,s)=>n+s.links.length,0))
  assert(!screens().some(s=>s.findOne(n=>n.name==='AnnotateAim')))
  assert(root.findOne(n=>n.name==='AnnotateAim'))
  const old=hits()[0].wires[0].id
  start.x+=74
  const before=start.x
  const manual=ctx.figma.createFrame();manual.name='manual';start.appendChild(manual)
  const src=root.findOne(n=>n.name==='原型').findOne(n=>n.type==='TEXT'&&n.characters!=='TRAIL   /   07')
  src.characters='Revision'
  const repeat=await ctx.syncPrototype(root.id,true,{},false)
  assert.equal(repeat.created.length,0)
  assert.equal(before,start.x)
  assert(start.children.includes(manual))
  assert(start.findOne(n=>n.characters==='Revision'))
  assert.equal(repeat.startId,first.startId)
  assert.equal(hits()[0].wires[0].id,old)
  assert(hits().every(h=>h.wires.length===1))
  const plan=structuredClone(d.prototype)
  const a=plan.states[0].links[0], next=a.to
  a.to='test-transition'
  plan.states.push({key:'test-transition',name:'Saving',ui:{title:'Saving',rows:[]},links:[{key:'finish',after:0.8,to:next}]})
  const update=await ctx.syncPrototype(root.id,plan,d,false)
  assert.equal(update.created.length,1)
  assert.equal(hits()[0].wires[0].actions[0].destinationId,update.created[0])
  assert.equal(hits()[0].wires[0].id,old)
  await assert.rejects(ctx.syncPrototype(root.id,d.prototype,d,false),/Back up/)
  const removed=await ctx.syncPrototype(root.id,d.prototype,d,true)
  assert.equal(removed.retired.length,1)
  assert.equal(screens().length,d.prototype.states.length)
  a.to='bad'
  await assert.rejects(ctx.syncPrototype(root.id,plan,d,false),/Invalid destination/)
  a.to=next
  await assert.rejects(ctx.syncPrototype(root.id,plan,d,false),/Unreachable/)
  plan.states.pop()
  plan.states[0].links.push({key:'bad',rect:[-1,0,1,2],to:next})
  await assert.rejects(ctx.syncPrototype(root.id,plan,d,false),/Outside screen/)
  assert.equal(start.children.filter(n=>n.data.visual).length,1)
  assert.equal(hits()[0].wires[0].id,old)
  assert(!page.children.some(n=>n.name==='Flow PRD · staging'))
  console.log('OK prototype, update, retry, retirement and invalid graphs',name)
}
;(async()=>{
  for(const name of ['zh-screens','en-screens','industry/sports','industry/health'])await check(name)
  const jobs=[]
  const useFigma=async(code,description)=>{
    jobs.push(description)
    if(description.startsWith('Generate'))return {sectionId:'1:2'}
    if(description.startsWith('Sync'))return {sectionId:'1:2',startId:'1:3'}
    const payload=JSON.stringify({sectionId:'1:2',warnings:[]})
    return {payload,total:payload.length}
  }
  const api={read,useFigma,publish:()=>({})}
  assert((await flow({...api,demo:true})).interactive)
  assert((await flow({...api,sectionId:'1:2',prototype:true})).interactive)
  assert(!(await flow({...api,sectionId:'1:2'})).interactive)
  assert(!(await flow({...api,data:JSON.parse(read('examples/zh-text.json'))})).interactive)
  assert.equal(jobs.filter(s=>s.startsWith('Sync')).length,2)
  console.log('OK pipeline creation, synchronization, export-only and text-only')
})().catch(e=>{console.error(e);process.exitCode=1})
