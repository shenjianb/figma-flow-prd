// Run from repo root with Playwright available. Never reads a real design file.
const fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
fs.mkdirSync('artifacts',{recursive:true})
const url=p=>pathToFileURL(p).href
async function preview(browser,lang,mode){
 const key=lang+'-'+mode,d=JSON.parse(fs.readFileSync('examples/'+key+'.json'))
 const doc=JSON.parse(fs.readFileSync('tests/snapshots/'+key+'.json'))
 const page=await browser.newPage({viewport:{width:470,height:690}})
 page.on('pageerror',e=>console.error(e.message))
 await page.goto(url('plugins/publisher/ui.html'))
 await page.evaluate(doc=>{
  window.onmessage({data:{pluginMessage:{type:'selection',section:{id:'s',name:doc.name}}}})
  window.onmessage({data:{pluginMessage:{type:'snapshot',doc}}})
 },doc)
 await page.waitForFunction(()=>!!currentResult||document.querySelector('#message.error'),null,{timeout:35000})
 const result=await page.evaluate(()=>currentResult||{error:document.querySelector('#message').innerText})
 assert(!result.error,result.error)
 assert.equal(result.summary.links,14)
 assert.deepEqual(result.summary.warnings,[])
 console.log(key,result.summary.images,result.summary.links)
 if(mode==='screens')await page.screenshot({path:'artifacts/publish-'+lang+'.png',fullPage:true})
 const file='artifacts/'+key+'.html'
 fs.writeFileSync(file,result.html)
 await page.setViewportSize({width:1440,height:820})
 await page.goto(url(file))
 await page.locator('#loading').waitFor({state:'detached',timeout:10000})
 assert.equal(await page.locator('.nav-child').count(),21)
 const jump=async i=>{await page.locator('.nav-child').nth(i).click();await page.locator('#highlight').waitFor({state:'hidden'})}
 await jump(1)
 await page.screenshot({path:'artifacts/'+key+'.png'})
 if(mode==='screens'){
  assert.equal(result.summary.images,9)
 }
 await jump(20)
 await page.locator('#world a[data-link]').last().click({timeout:3500})
 await page.locator('#search').fill(d.rules[1].title)
 assert(await page.locator('#results button').count()>0)
 await page.close()
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined})
 try{
  const panel=await browser.newPage({viewport:{width:390,height:660}})
  await panel.goto(url('plugins/flow/ui.html'))
  for(const [i,key] of ['zh-screens','en-screens','zh-text','en-text'].entries()){
   await panel.selectOption('#preset',{index:i})
   assert.deepEqual(JSON.parse(await panel.inputValue('#data')),JSON.parse(fs.readFileSync('examples/'+key+'.json')))
  }
  await panel.selectOption('#preset',{index:1})
  await panel.screenshot({path:'artifacts/panel.png',fullPage:true})
  const errors=[]
  panel.on('pageerror',e=>errors.push(e.message))
  await panel.setViewportSize({width:280,height:400})
  for(const plugin of ['adaptive','aim']){
   await panel.goto(url('plugins/'+plugin+'/ui.html'))
   await panel.evaluate(p=>{
    const msg=p==='adaptive'?{type:'target-set',frameName:'FlowLayout',frameWidth:3650,modules:[]}:{type:'action-state',actions:{aim:{label:'Create + aim',enabled:true,status:'1 target'}}}
    window.postMessage({pluginMessage:msg},'*')
   },plugin)
   await panel.locator(plugin==='adaptive'?'#arrange-btn':'#action-aim').click({timeout:3000})
   assert.deepEqual(errors,[])
  }
  for(const lang of ['zh','en'])for(const mode of ['screens','text'])await preview(browser,lang,mode)
 }finally{await browser.close()}
})()
