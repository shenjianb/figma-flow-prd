// Regression tests with sanitized snapshots from real Figma sections.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import flowPRD from '../scripts/pipeline.js'
import {publish} from '../scripts/export.mjs'
const read=path=>readFile(path,'utf8')
for(const name of ['en-screens','zh-screens','zh-text','en-text']){
  const doc=JSON.parse(await read('tests/snapshots/'+name+'.json'))
  const data=JSON.parse(await read('examples/'+name+'.json'))
  const payload=JSON.stringify(doc)
  let offset=0
  const result=await flowPRD({
    read,data,sectionId:doc.sectionId,
    useFigma:async code=>{
      assert(code.includes('PublisherCore.snapshot'))
      assert(!code.includes('figma.showUI'))
      assert(code.endsWith(JSON.stringify([doc.sectionId,1,offset])+')'))
      const part=payload.slice(offset,offset+19000)
      offset+=part.length
      return {payload:part,total:payload.length,sum:1}
    },
    publish:async snapshot=>{
      assert.deepEqual(snapshot,{...doc,lang:data.lang})
      return publish(snapshot,'examples/'+name+'.html','docs/'+name+'.png')
    }
  })
  assert.equal(result.modules,4)
  assert.equal(result.links,4)
  assert.equal(result.checkedLinks,4)
  assert.equal(result.images,name.endsWith('text')?0:1)
  const html=await read('examples/'+name+'.html')
  assert(html.includes(data.lang==='en'?'Search document':'搜索文档'))
  console.log(name,result.bytes,'bytes, internal links checked:',result.checkedLinks)
}
let calls=0
await assert.rejects(flowPRD({read,sectionId:'1:2',useFigma:async()=>({total:4,payload:'xx',sum:++calls})}),/Snapshot changed/)
console.log('Changed snapshots rejected')
