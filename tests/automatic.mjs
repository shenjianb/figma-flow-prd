// Regression tests with sanitized snapshots from real Figma sections.
import {readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import flowPRD from '../scripts/pipeline.js'
import {publish,doctor} from '../scripts/export.mjs'
const read=path=>readFile(path,'utf8')
assert((await doctor()).fonts.includes('Noto Sans SC'))
await mkdir('artifacts',{recursive:true})
const other=JSON.parse(await read('tests/snapshots/en-text.json'))
for(const font of other.fonts)font.family='Inter'
other.svg=other.svg.replaceAll('Noto Sans SC','Inter')
const converted=await publish(other,'artifacts/fallback.html')
assert.equal(converted.fontFallbacks[0].from,'Inter')
assert.equal(converted.fontFallbacks[0].to,'Noto Sans SC')
assert.equal(converted.checkedLinks,15)
assert(other.fonts.every(f=>f.family==='Inter'))
for(const name of ['en-screens','zh-screens','zh-text','en-text']){
  const doc=JSON.parse(await read('tests/snapshots/'+name+'.json'))
  const data=JSON.parse(await read('examples/'+name+'.json'))
  const headings=doc.navigation.filter(n=>n.level===1)
  for(const [i,a] of doc.anchors.filter(a=>a.name==='标题').entries()){
    const b=headings[i].bounds
    assert.equal(a.bounds.y+a.bounds.height,b.y+b.height)
  }
  assert.equal(doc.texts[1].links[0].target.value,headings[data.changes[0].target-1].id.split(';')[0].slice(1))
  const payload=JSON.stringify(doc)
  let offset=0
  const result=await flowPRD({
    read,data,sectionId:doc.sectionId,prototype:false,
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
      return publish(snapshot,'examples/'+name+'.html','docs/'+name+'.png',
        name.endsWith('screens')?'artifacts/document-'+data.lang+'.png':undefined)
    }
  })
  assert.equal(result.modules,21)
  assert.equal(result.links,15)
  assert.equal(result.checkedLinks,15)
  assert.equal(result.images,name.endsWith('text')?0:9)
  assert(doc.height>doc.width*.7)
  const modules=doc.navigation.filter(n=>n.level===1)
  for(const [i,r] of data.rules.entries()){
    const m=modules[i],b=m.moduleBounds
    assert.equal(m.title,r.title)
    assert.equal(Number(m.number),i+1)
    const count=doc.candidates.filter(({bounds:p})=>p.x>=b.x&&p.y>=b.y&&p.x<b.x+b.width&&p.y<b.y+b.height).length
    assert.equal(count,name.endsWith('text')?0:i%2)
  }
  const html=await read('examples/'+name+'.html')
  assert(html.includes(data.lang==='en'?'Search document':'搜索文档'))
  console.log(name,result.bytes,'bytes, internal links checked:',result.checkedLinks)
}
let calls=0
await assert.rejects(flowPRD({read,sectionId:'1:2',useFigma:async()=>({total:4,payload:'xx',sum:++calls})}),/Snapshot changed/)
console.log('Changed snapshots rejected')
