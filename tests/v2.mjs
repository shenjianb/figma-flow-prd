import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parseExport,diff} from '../scripts/delta.mjs'
import {scopeModel,buildModel} from '../scripts/model.mjs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {fixture,ctx} from './fixture.cjs'
import {moduleTask} from '../scripts/modules.mjs'
import vm from 'node:vm'
const read=p=>readFile(p,'utf8')
const task=vm.runInContext('('+moduleTask+')',ctx)
const {root,doc}=await fixture(JSON.parse(await read('examples/zh-text.json')))
ctx.figma.currentPage.appendChild(root)
const req={sectionId:root.id}
const {index}=await task(req)
const id=index[2].id
const sub=await task({...req,ids:[id]})
assert(sub.affected.includes(index[3].id))
const field=sub.modules.find(m=>m.id===id).fields[2]
const patch={...req,ids:[id],changes:[{id,field:field.id,before:field.text,after:'• Updated'}]}
await task(patch)
await assert.rejects(task(patch),/Stale/)
assert.equal(buildModel(doc).modules[2].id,id)
for(const key of ['zh-screens','en-screens','zh-text','en-text']){
 const d=parseExport(await read('examples/'+key+'.html'))
 assert.equal(d.modules.length,21)
 const m=d.modules[2]
 assert(m.dependsOn.includes(d.modules[0].id))
 assert(m.usedBy.includes(d.modules[3].id))
 assert.equal(d.modules[18].dependsOn.length,3)
 assert.equal(d.modules[1].rules.length,2)
 const copy=structuredClone(d)
 copy.modules[2].order=90
 assert.deepEqual(diff(d,copy).moved,[m.id])
 assert.deepEqual(diff(d,copy).changed,[])
 copy.modules[2].rules[0].body.push('Changed')
 assert(diff(d,copy).affected.includes(d.modules[3].id))
 const scoped=scopeModel(d,m.id)
 assert(scoped.modules.length<d.modules.length)
 console.log(key,'scope',scoped.modules.length,'of',d.modules.length)
}
if(process.env.PLAYWRIGHT_PATH){
 const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH)
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH,args:['--disable-gpu']})
 try{
 for(const key of ['zh-screens','en-screens','zh-text','en-text']){
 const page=await browser.newPage({permissions:['clipboard-read','clipboard-write'],viewport:{width:1440,height:820}})
 page.setDefaultTimeout(5000)
 await page.goto(pathToFileURL('examples/'+key+'.html').href)
 await page.locator('#loading').waitFor({state:'detached'})
 await page.locator('#flow-v2 #ai').click()
 const panel=page.locator('#flow-v2')
 const readJSON=()=>panel.locator('textarea').inputValue()
 assert.equal(JSON.parse(await readJSON()).modules.length,21)
 await panel.locator('select').selectOption({index:3})
 await panel.locator('#copy').click()
 assert.deepEqual(JSON.parse(await page.evaluate(()=>navigator.clipboard.readText())),JSON.parse(await readJSON()))
 const download=page.waitForEvent('download')
 await panel.locator('#save').click()
 assert.equal(await read(await (await download).path()),await readJSON())
 await panel.locator('#human').click()
 assert(!await panel.locator('textarea').isVisible())
 await page.locator('.nav-child').first().click()
 await page.close()
 console.log(key,'clipboard, download and return OK')
 }
 }finally{await browser.close()}
}
