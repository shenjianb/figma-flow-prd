// Host-independent orchestration. The adapter supplies file reads, Figma access
// and local publishing. No Figma desktop UI, plugin installation or token.
async function flowPRD({track=false,sync,read, useFigma, publish, data, pageId, sectionId, runId, onSection, scale=1,demo=false,lang='zh',prototype,allowPrune=false}){
  if(sync&&(!sectionId||demo))throw Error('Sync requires an existing sectionId')
  if(demo){
    if(data||sectionId||pageId)throw Error('Demo uses a separate page. Omit data, pageId and sectionId.')
    data=JSON.parse(await read('examples/'+(lang==='en'?'en':'zh')+'-screens.json'))
  }
  if(typeof useFigma!=='function')throw Error('Figma executor missing. Use node scripts/flow.mjs demo for offline preview.')
  const plan=prototype===undefined ? data?.prototype : prototype
  if(!sectionId && plan===undefined && !data?.textOnly &&
    data?.rules?.some(r=>r.ui?.primary || r.screens?.length || r.kind==='frontend'))
    throw Error('Prepare data.prototype from the frontend rules. For a static reference explicitly use prototype:false.')
  const before=(code,token)=>{
    if(!code.includes(token))throw Error('Unrecognized plugin build: '+token)
    return code.slice(0,code.indexOf(token))
  }
  const core=before(await read('plugins/publisher/code.js'),'/* HideTarget bindings')
  const call=async(code,label)=>{
    const result=await useFigma(code,label)
    if(typeof result!=='string')return result
    try{return JSON.parse(result)}catch{throw Error(label+' · '+result.slice(0,380))}
  }
  async function selectPage(id){
    if(!id)return
    const page=await figma.getNodeByIdAsync(id)
    if(!page||page.type!=='PAGE')throw Error('Invalid page ID')
    if(page.id!==figma.currentPage.id)await figma.setCurrentPageAsync(page)
  }
  async function create(spec,where,key,example){
    if(figma.editorType!=='figma')throw Error('Open an editable Figma Design file')
    if(!example&&!where)throw Error('A target pageId is required')
    const fontInfo=await load(spec.font)
    if(fontInfo.replaced||fontInfo.family!=='Noto Sans SC')spec.font=fontInfo.family
    let newPage
    if(example){
      const existing=key&&figma.root.children.find(p=>p.getSharedPluginData('flow.prd','demo')===key)
      if(existing)where=existing.id
      else{
        newPage=figma.createPage()
        newPage.name='Flow PRD · Demo · '+spec.lang.toUpperCase()
        if(key)newPage.setSharedPluginData('flow.prd','demo',key)
        where=newPage.id
      }
    }
    await selectPage(where)
    const page=figma.currentPage
    const fingerprint=JSON.stringify(spec).split('').reduce((s,c)=>(Math.imul(s,31)+c.charCodeAt(0))>>>0,0).toString()
    if(key){
      const prev=page.children.find(n=>n.type==='SECTION'&&n.getSharedPluginData('flow.prd','run')===key)
      if(prev){
        if(prev.getSharedPluginData('flow.prd','input')!==fingerprint)
          throw Error('Run ID already used for a different spec. Supply a new run ID or export by Section ID.')
        return {sectionId:prev.id,pageId:page.id,fontInfo,reused:true,createdNodeIds:[]}
      }
    }
    // Exercise edit access before creating any persistent kit on an existing page.
    if(!newPage){
      const probe=figma.createFrame()
      probe.remove()
    }
    const old=new Set(page.children.map(n=>n.id))
    if(!spec.font&&!page.children.some(n=>n.type==='FRAME'&&n.getSharedPluginData('flow.prd','kit')==='1')){
      await run({action:'kit'})
    }
    const root=await generate(spec)
    if(key){
      root.setSharedPluginData('flow.prd','input',fingerprint)
      root.setSharedPluginData('flow.prd','run',key)
    }
    const bricks=root.findAll(n=>n.name===BRICK)
    const markers=root.findAll(n=>n.name==='AnnotateAim'&&n.type==='INSTANCE')
    for(const m of markers){
      const slot=m.children.find(n=>n.name==='SlotRotate')
      check(slot&&slot.type==='SLOT'&&m.parent.name==='原型','Invalid marker hierarchy')
    }
    return {sectionId:root.id,pageId:page.id,fontInfo,bricks:bricks.map(b=>b.id),markers:markers.length,
      createdNodeIds:(newPage?[newPage.id]:[]).concat(page.children.filter(n=>!old.has(n.id)).flatMap(n=>[n.id,...n.findAll(()=>true).map(c=>c.id)]))}
  }
  let receipt={sectionId}
  if(!sectionId){
    if(!data?.rules?.length)throw Error('Supply data or an existing sectionId')
    const source=before(await read('plugins/flow/code.js'),"if(typeof __html__")
    const args=[data,pageId||null,runId||null,demo].map(v=>JSON.stringify(v)).join(',')
    receipt=await call(source+'\n'+selectPage.toString()+'\nreturn await ('+create.toString()+')('+args+')','Generate Flow PRD')
  }
  if(!receipt.sectionId)throw Error('Missing Section ID')
  if(onSection)await onSection(receipt)
  let interactive
  const tracking=sync||(track&&!sectionId)
  let task,checkpoint
  if(tracking){
    const source=before(await read('plugins/flow/code.js'),"if(typeof __html__")
    const helper=source+'\n'+await read('scripts/manual.js')
    task=async req=>call(helper+(req.apply?'\n'+await read('scripts/prototype.js'):'')+'\nreturn await manualSync('+JSON.stringify(receipt.sectionId)+','+JSON.stringify(req)+')','Check or sync Flow PRD '+receipt.sectionId)
    if(sync){
      if(!sync.apply)return task({})
      interactive=(await task({...sync,allowPrune,plan:plan===true?undefined:plan})).interactive
      if(interactive)receipt.pageId=interactive.pageId
    }
  }
  if(!sync && plan && !data?.textOnly){
    const source=before(await read('plugins/flow/code.js'),"if(typeof __html__")
    const context=data?{lang:data.lang,name:data.name,path:data.path,font:data.font,industry:data.industry,palette:data.palette}:{}
    const args=JSON.stringify([receipt.sectionId,plan,context,allowPrune===true])
    interactive=await call(source+'\n'+await read('scripts/prototype.js')+'\nreturn await syncPrototype(...'+args+')','Sync prototype '+receipt.sectionId)
    if(interactive?.sectionId!==receipt.sectionId||!interactive.startId)throw Error('Missing prototype receipt')
    receipt.pageId=interactive.pageId
  }
  // Keep each tool result under the host transfer cap. Recompute from source
  // for large responses, abort if the document changed between calls.
  async function capture(id,scale,offset){
    const root=await figma.getNodeByIdAsync(id)
    if(!root||root.type!=='SECTION')throw Error('Invalid Section ID')
    let page=root.parent
    while(page&&page.type!=='PAGE')page=page.parent
    if(page&&page.id!==figma.currentPage.id)await figma.setCurrentPageAsync(page)
    const {doc}=await PublisherCore.snapshot(root,figma,{imageScale:scale})
    delete doc.exportedAt
    doc.fileKey=''
    const payload=JSON.stringify(doc)
    let sum=0
    for(let i=0;i<payload.length;i++)sum=(Math.imul(sum,31)+payload.charCodeAt(i))>>>0
    let end=Math.min(offset+44000,payload.length)
    while(JSON.stringify(payload.slice(offset,end)).length>51000)end-=4000
    if(end<payload.length&&/[\uD800-\uDBFF]/.test(payload[end-1]))end--
    return {payload:payload.slice(offset,end),sum,total:payload.length,offset}
  }
  if(task)checkpoint=(await task({})).token
  let content='',expected
  do{
    const args=JSON.stringify([receipt.sectionId,scale,content.length])
    const part=await call(core+'\nreturn await ('+capture.toString()+')(...'+args+')','Capture Section '+receipt.sectionId+' at '+content.length)
    if(!part?.payload)throw Error('Empty snapshot response')
    if(part.offset!==undefined&&part.offset!==content.length)throw Error('Stale snapshot reply. Execute the latest request.')
    if(expected&&(expected.total!==part.total||expected.sum!==part.sum))throw Error('Snapshot changed. Retry export of '+receipt.sectionId)
    expected=part
    content+=part.payload
  }while(content.length<expected.total)
  const doc=JSON.parse(content)
  if(data?.lang)doc.lang=data.lang
  if(doc.sectionId!==receipt.sectionId||doc.warnings.length)throw Error('Verify Section: '+doc.warnings.join(' / '))
  const result=await publish(doc,receipt)
  if(task)await task({commit:checkpoint})
  return {sectionId:receipt.sectionId,pageId:receipt.pageId,interactive,reused:!!receipt.reused,markers:receipt.markers,designFont:receipt.fontInfo,...result}
}
if(typeof module!=='undefined')module.exports=flowPRD
