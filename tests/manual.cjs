const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const {ctx,fixture}=require('./fixture.cjs'),flow=require('../scripts/pipeline.js')
const read=p=>fs.readFileSync(p,'utf8')
vm.runInContext(read('scripts/prototype.js'),ctx)
;(async()=>{
 const data=JSON.parse(read('examples/zh-screens.json'))
 const {root}=await fixture(data),page=ctx.figma.currentPage
 page.appendChild(root)
 const proto=await ctx.syncPrototype(root.id,data.prototype,data,false)
 const useFigma=async(code,label)=>{
   if(label.startsWith('Capture')){
     const payload=JSON.stringify({sectionId:root.id,warnings:[]})
     return {payload,total:payload.length}
   }
   return vm.runInContext('(async()=>{'+code+'})()',ctx)
 }
 const run=(sync,publish=()=>({}))=>flow({read,useFigma,publish,sectionId:root.id,sync})
 const first=await run(true)
 assert(first.initial)
 await assert.rejects(run({apply:first.token}),/Review existing/)
 await run({apply:first.token,reviewedInitial:true})
 const clean=await run(true)
 assert.equal(clean.canvasChanged,false)
 assert.equal(clean.affected.length,0)
 const demo=()=>page.children.find(n=>n.id===proto.startId)
 const state=JSON.parse(root.data.prototype).plan.states.find(s=>s.frameId)
 const source=await ctx.figma.getNodeByIdAsync(state.frameId)
 const t=source.findOne(n=>n.type==='TEXT')
 t.characters+='!'
 await assert.rejects(run({apply:clean.token}),/Stale/)
 let scan=await run(true)
 assert.equal(scan.changed.length,1)
 const note={id:scan.changed[0],text:'同步原型'}
 const sync=await run({apply:scan.token,notes:[note]})
 assert(sync.interactive.changed.length>0&&sync.interactive.changed.length<proto.screens.length)
 assert.equal(sync.interactive.startId,proto.startId)
 scan=await run(true)
 assert.equal(scan.changed.length,0)
 assert.equal((await run({apply:scan.token,notes:[note]})).interactive.changed.length,0)
 assert.equal(root.findAll(n=>n.data.note).length,1)
 const nums=root.findAll(n=>n.name==='序号'&&n.parent.name==='导航2级-序号&标题')
 ;[nums[0].characters,nums[1].characters]=[nums[1].characters,nums[0].characters]
 scan=await run(true)
 assert.equal(scan.moved.length,2)
 await assert.rejects(run({apply:scan.token},()=>{throw Error('publish failed')}),/publish failed/)
 assert.equal((await run(true)).moved.length,2)
 demo().findOne(n=>n.type==='TEXT').characters='custom'
 scan=await run(true)
 assert(scan.conflicts.length)
 await assert.rejects(run({apply:scan.token}),/Merge manual/)
 console.log('OK initial review, conflicts, scoped refresh, links, retry, reorder and failed publication')
})().catch(e=>{console.error(e);process.exitCode=1})
