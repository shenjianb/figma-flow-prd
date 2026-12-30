// Host-independent orchestration. The adapter supplies file reads, Figma access
// and local publishing. No Figma desktop UI, plugin installation or token.
async function flowPRD({read, useFigma, publish, data, pageId, sectionId, runId, onSection, scale=1}){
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
  async function create(spec,where,key){
    await selectPage(where)
    const page=figma.currentPage
    const fingerprint=JSON.stringify(spec).split('').reduce((s,c)=>(Math.imul(s,31)+c.charCodeAt(0))>>>0,0).toString()
    if(key){
      const prev=page.children.find(n=>n.type==='SECTION'&&n.getSharedPluginData('flow.prd','run')===key)
      if(prev){
        if(prev.getSharedPluginData('flow.prd','input')!==fingerprint)
          throw Error('Run ID already used for a different spec. Supply a new run ID or export by Section ID.')
        return {sectionId:prev.id,pageId:page.id,reused:true,createdNodeIds:[]}
      }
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
    return {sectionId:root.id,pageId:page.id,bricks:bricks.map(b=>b.id),markers:markers.length,
      createdNodeIds:page.children.filter(n=>!old.has(n.id)).flatMap(n=>[n.id,...n.findAll(()=>true).map(c=>c.id)])}
  }
  let receipt={sectionId}
  if(!sectionId){
    if(!data?.rules?.length)throw Error('Supply data or an existing sectionId')
    const source=before(await read('plugins/flow/code.js'),"if(typeof __html__")
    const args=[data,pageId||null,runId||null].map(v=>JSON.stringify(v)).join(',')
    receipt=await call(source+'\n'+selectPage.toString()+'\nreturn await ('+create.toString()+')('+args+')','Generate Flow PRD')
  }
  if(!receipt.sectionId)throw Error('Missing Section ID')
  if(onSection)await onSection(receipt)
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
    return {payload:payload.slice(offset,end),sum,total:payload.length}
  }
  let content='',expected
  do{
    const args=JSON.stringify([receipt.sectionId,scale,content.length])
    const part=await call(core+'\nreturn await ('+capture.toString()+')(...'+args+')','Capture Section '+receipt.sectionId+' at '+content.length)
    if(!part?.payload)throw Error('Empty snapshot response')
    if(expected&&(expected.total!==part.total||expected.sum!==part.sum))throw Error('Snapshot changed. Retry export of '+receipt.sectionId)
    expected=part
    content+=part.payload
  }while(content.length<expected.total)
  const doc=JSON.parse(content)
  if(data?.lang)doc.lang=data.lang
  if(doc.sectionId!==receipt.sectionId||doc.warnings.length)throw Error('Verify Section: '+doc.warnings.join(' / '))
  const result=await publish(doc,receipt)
  return {sectionId:receipt.sectionId,pageId:receipt.pageId,reused:!!receipt.reused,markers:receipt.markers,...result}
}
if(typeof module!=='undefined')module.exports=flowPRD
