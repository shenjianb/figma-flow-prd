// Render a real Section snapshot with the bundled 0.16 publisher.
// Requires Node 22.4+ and a local Chromium browser. No package installation.
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises'
import {join, resolve, delimiter, isAbsolute} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {once} from 'node:events'
import {readdirSync,statSync} from 'node:fs'
import assert from 'node:assert/strict'
import {localize} from './viewer.mjs'

function browser(){
  const home=process.env.USERPROFILE||process.env.HOME||''
  const caches=[process.env.PLAYWRIGHT_BROWSERS_PATH,join(home,'.cache/ms-playwright'),
    join(home,'Library/Caches/ms-playwright'),join(home,'AppData/Local/ms-playwright')].filter(isPath)
  function isPath(value){return !!value&&isAbsolute(value)}
  const cached=[]
  for(const dir of caches){
    try{for(const entry of readdirSync(dir).filter(n=>n.startsWith('chromium-')).sort().reverse())
      for(const file of ['chrome-linux/chrome','chrome-linux64/chrome','chrome-win/chrome.exe','chrome-win64/chrome.exe','chrome-mac/Chromium.app/Contents/MacOS/Chromium'])
        cached.push(join(dir,entry,file))
    }catch{}
  }
  const candidates=[process.env.BROWSER_PATH,
    ...['PROGRAMFILES','PROGRAMFILES(X86)','LOCALAPPDATA'].flatMap(k=>[
      join(process.env[k]||'', 'Microsoft/Edge/Application/msedge.exe'),
      join(process.env[k]||'', 'Google/Chrome/Application/chrome.exe')]),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium',
    '/usr/bin/chromium-browser','/usr/bin/microsoft-edge','/snap/bin/chromium',
    ...cached,...(process.env.PATH||'').split(delimiter).filter(isPath).flatMap(dir=>
      ['chrome','chromium','google-chrome','msedge'].map(name=>join(dir,name+(process.platform==='win32'?'.exe':''))))]
  const exe=candidates.find(p=>isPath(p)&&existsSync(p)&&statSync(p).isFile())
  assert(exe,'Set BROWSER_PATH to an installed Chrome, Edge or Chromium executable')
  return exe
}
export async function doctor(){
  const [major,minor]=process.versions.node.split('.').map(Number)
  assert(major>22||major===22&&minor>=4,'Node 22.4+ required')
  assert(globalThis.WebSocket,'WebSocket unavailable in Node')
  const exe=browser()
  for(const path of ['plugins/flow/code.js','plugins/publisher/code.js','plugins/publisher/ui.html','scripts/pipeline.js'])
    assert(existsSync(new URL('../'+path,import.meta.url)),'Missing '+path+' — use a complete checkout')
  const temp=await mkdtemp(join(tmpdir(),'flow-check-'))
  let tab
  try{
    tab=await launch(join(temp,'profile'),exe)
    await open(tab,new URL('../plugins/publisher/ui.html',import.meta.url).href)
    const fonts=await tab.evaluate('(async()=>{const list=await library();return list.map(f=>f.family)})()')
    assert(fonts.includes('Noto Sans SC'),'Missing embedded Noto Sans SC')
    return {node:process.version,browser:exe,fonts,local:true,figma:'Checked at live execution'}
  }finally{
    try{await tab?.stop()}finally{await rm(temp,{recursive:true,force:true,maxRetries:1,retryDelay:400}).catch(()=>console.error('Temporary profile still in use: '+temp))}
  }
}

// Keep Figma's glyph positions. Alias unsupported families to the bundled
// font at export only, leaving the editable design and its source unchanged.
async function assemblePortable(doc){
  const entries=await library(),replacements=[]
  const fallback=entries.find(f=>f.family==='Noto Sans SC')
  for(const f of doc.fonts){
    if(entries.some(t=>t.family===f.family&&t.style===f.style&&(t.variable||t.weight===f.weight)))continue
    if(!fallback)throw Error('Bundled font unavailable')
    if(!['normal','italic','oblique'].includes(f.style)||!(Number(f.weight)>=1&&Number(f.weight)<=1000))
      throw Error('Invalid type style')
    entries.push({...fallback,family:f.family,style:f.style})
    replacements.push({from:f.family,to:fallback.family,style:f.style})
  }
  const result=await assembleSnapshot(doc,entries)
  return {...result,replacements}
}
async function launch(profile,exe){
  const child=spawn(exe,['--headless=new','--edge-skip-compat-layer-relaunch','--no-first-run','--no-default-browser-check',
    '--user-data-dir='+profile,'--disable-background-networking','--disable-extensions',
    '--window-size=1440,820','--force-device-scale-factor=1','--disable-gpu',
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','about:blank'],
    {windowsHide:true,stdio:'ignore'})
  let socket, failure
  child.on('error',e=>failure=e)
  const stop=async()=>{
    if(socket?.readyState===1){
      socket.send(JSON.stringify({id:999999,method:'Browser.close'}))
      await Promise.race([once(child,'exit').catch(()=>{}),wait(1800)])
    }
    socket?.close()
    if(child.exitCode===null && !child.killed){
      child.kill()
      await Promise.race([once(child,'exit').catch(()=>{}),wait(1500)])
    }
  }
  try{
    let port
    for(let i=0;i<200&&!port;i++){
      if(failure)throw failure
      if(child.exitCode!==null)throw Error('Browser exited '+child.exitCode)
      await wait(100)
      try{port=parseInt(await readFile(join(profile,'DevToolsActivePort'),'utf8'))}catch{}
    }
    assert(port,'Browser did not start')
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
    const page=tabs.find(t=>t.type==='page')
    socket=new WebSocket(page.webSocketDebuggerUrl)
    await once(socket,'open')
    const pending=new Map()
    let index=0
    socket.onmessage=event=>{
      const {id,result,error}=JSON.parse(event.data)
      const p=pending.get(id)
      if(!p)return
      pending.delete(id);clearTimeout(p.timer)
      if(error)p.reject(Error(error.message))
      else p.resolve(result)
    }
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++index
      const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timeout: '+method))},120000)
      pending.set(id,{resolve,reject,timer})
      socket.send(JSON.stringify({id,method,params}))
    })
    const evaluate=async expression=>{
      const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
      return r.result.value
    }
    await send('Network.enable')
    await send('Network.setBlockedURLs',{urls:['http://*','https://*','ws://*','wss://*']})
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:820,deviceScaleFactor:1,mobile:false})
    return {stop,send,evaluate}
  }catch(e){await stop();throw e}
}
async function open(tab,url){
  const nav=await tab.send('Page.navigate',{url})
  if(nav.errorText)throw Error(nav.errorText)
  for(let i=0;i<300;i++){
    await wait(100)
    if(await tab.evaluate('location.href==='+JSON.stringify(url)+' && document.readyState==="complete"').catch(()=>false))return
  }
  throw Error('Local page failed to load')
}
export async function publish(doc,out,screenshot,overview){
  assert(globalThis.WebSocket,'Node 22.4+ required')
  assert(doc?.svg && doc.sectionId && Array.isArray(doc.navigation),'Invalid Section snapshot')
  const exe=browser(),temp=await mkdtemp(join(tmpdir(),'flow-prd-'))
  let tab
  try{
    tab=await launch(join(temp,'profile'),exe)
    let panel=new URL('../plugins/publisher/ui.html',import.meta.url)
    if(doc.lang==='en'||(!doc.lang&&doc.navigation.some(n=>n.level===0&&n.title==='Rules'))){
      const source=localize(await readFile(panel,'utf8'))
      panel=pathToFileURL(join(temp,'panel.html'))
      await writeFile(panel,source)
    }
    await open(tab,panel.href)
    const payload=JSON.stringify(JSON.stringify(doc))
    const result=await tab.evaluate('('+assemblePortable.toString()+')(JSON.parse('+payload+'))')
    const {summary,html}=result
    assert(!summary.warnings.length,summary.warnings.join('\n'))
    const file=join(temp,'preview.html')
    await writeFile(file,html)
    await open(tab,pathToFileURL(file).href)
    const stats=await tab.evaluate('('+verifyViewer.toString()+')()')
    assert.equal(stats.modules,summary.children,'Navigation mismatch')
    assert.equal(stats.links,summary.links,'Link count mismatch')
    assert.equal(stats.images,summary.images,'Missing prototype bitmap')
    const capture=async(path,width,height)=>{
      await wait(1300)
      const {data}=await tab.send('Page.captureScreenshot',{format:'png',fromSurface:true,
        captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}})
      await writeFile(path,Buffer.from(data,'base64'))
    }
    if(screenshot){
      // Pan the illustrated guide slightly so the next heading stays below the fold.
      if(overview)await tab.evaluate('ty+=48;render()')
      // Wait out the reader's temporary jump outline without changing the HTML.
      await tab.evaluate(`(async()=>{
        const highlight=document.getElementById('highlight')
        for(let i=0;i<80 && highlight && !highlight.hidden;i++)await new Promise(r=>setTimeout(r,50))
        if(highlight&&!highlight.hidden)throw Error('Selection outline is still visible')
      })()`)
      await capture(screenshot,1440,820)
    }
    if(overview){
      // Render the unmodified exported Section, with the reader chrome outside the shot.
      const width=1960, height=Math.ceil(width*(doc.height+80)/(doc.width+80))
      await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      await tab.evaluate(`(async()=>{
        const svg=document.querySelector('#world svg').cloneNode(true)
        const stage=document.createElement('div')
        stage.style.cssText='position:fixed;inset:0;z-index:99999;background:#16191c'
        document.body.append(stage)
        stage.append(svg)
        svg.style.cssText='display:block;width:100%;height:100%'
        svg.setAttribute('viewBox','0 0 ${doc.width+80} ${doc.height+80}')
        await document.fonts.ready
      })()`)
      await capture(overview,width,height)
    }
    await writeFile(out,html)
    return {output:resolve(out),bytes:Buffer.byteLength(html),...stats,fontFallbacks:result.replacements}
  }finally{
    try{await tab?.stop()}finally{await rm(temp,{recursive:true,force:true,maxRetries:1,retryDelay:400}).catch(()=>console.error('Temporary profile still in use: '+temp))}
  }
}
async function verifyViewer(){
  const pause=ms=>new Promise(r=>setTimeout(r,ms))
  for(let i=0;i<200&&document.querySelector('#loading');i++)await pause(50)
  if(document.querySelector('#loading'))throw Error('Viewer did not finish loading')
  await document.fonts.ready
  if([...document.fonts].some(f=>f.status==='error'))throw Error('Embedded font failed')
  const all=q=>Array.from(document.querySelectorAll(q))
  const modules=all('.nav-child'),links=all('#world a[data-link]'),images=all('#world image[data-source]')
  const ui=document.querySelector('#flow-v2')?.shadowRoot
  if(!ui)throw Error('Missing AI reader')
  ui.querySelector('#ai').click()
  const model=JSON.parse(ui.querySelector('textarea').value)
  if(model.schema!=='flow-prd/2'||model.modules.length!==modules.length||
    new Set(model.modules.map(m=>m.id)).size!==modules.length)throw Error('Invalid module export')
  ui.querySelector('#human').click()
  for(const link of DOC.links){
    if(link.target.type==='NODE'&&!DOC.anchors.some(a=>a.id===link.target.value)&&
       !DOC.references.some(a=>a.id===link.target.value))throw Error('Broken link '+link.target.value)
  }
  let checkedLinks=0
  const input=document.querySelector('#search')
  if(modules.length){
    input.value=DOC.navigation.find(n=>n.level===1).title.slice(0,12)
    input.dispatchEvent(new Event('input',{bubbles:true}))
    await pause(350)
    if(!all('#results button').length)throw Error('Viewer search failed')
    input.value=''
    input.dispatchEvent(new Event('input',{bubbles:true}))
    const internal=links.filter(l=>{
      const t=DOC.links[Number(l.dataset.link)].target
      return t.type==='NODE' && DOC.anchors.some(a=>a.id===t.value)
    })
    for(const link of internal){
      const id=DOC.links[Number(link.dataset.link)].target.value
      link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))
      if(decodeURIComponent(location.hash.slice(6))!==id)throw Error('Viewer jump failed: '+id)
      checkedLinks++
    }
    const screen=DOC.anchors.find(a=>a.id===DOC.candidates[0]?.id)?.bounds
    const idx=DOC.navigation.filter(n=>n.level===1).findIndex(n=>{
      const b=n.moduleBounds
      return screen&&screen.x>=b.x&&screen.x<b.x+b.width&&screen.y>=b.y&&screen.y<b.y+b.height
    })
    const selected=modules[Math.max(idx,0)]
    selected.click()
    if(!selected.classList.contains('active'))throw Error('Viewer navigation failed')
  }
  return {modules:modules.length,links:links.length,checkedLinks,images:images.length,offline:true}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [source,out,shot]=process.argv.slice(2)
  if(!source||!out)throw Error('node scripts/export.mjs snapshot.json output.html [viewer.png]')
  console.log(JSON.stringify(await publish(JSON.parse(await readFile(source,'utf8')),out,shot)))
}
