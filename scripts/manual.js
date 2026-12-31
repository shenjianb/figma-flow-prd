// Executed inside Figma. Store compact signatures only after verified publication.
async function manualSync(id,request){
  const root=await figma.getNodeByIdAsync(id)
  check(root&&root.type==='SECTION','Missing Section')
  let page=root.parent
  while(page.type!=='PAGE')page=page.parent
  if(page.id!==figma.currentPage.id)await figma.setCurrentPageAsync(page)
  const get=(n,k)=>n.getSharedPluginData('flow.prd',k)
  const put=(n,k,v)=>n.setSharedPluginData('flow.prd',k,v)
  const hash=value=>{
    const s=JSON.stringify(value)
    let a=1,b=7
    for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,31)+s.charCodeAt(i)|0}
    return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)
  }
  function signature(nodes){
    return hash(nodes.map(n=>[n.id,n.name,n.visible,n.x,n.y,n.width,n.height,n.rotation,n.opacity,n.fills,n.strokes,n.cornerRadius,n.fontSize,n.fontName,n.characters,
      n.type==='TEXT'?n.getStyledTextSegments(['hyperlink','fontSize','fills']):null,n.reactions]))
  }
  const raw=get(root,'baseline'),prev=JSON.parse(raw||'{}')
  const saved=JSON.parse(get(root,'prototype')||'null')
  const demo=page.children.filter(n=>n.type==='FRAME'&&get(n,'owner')===id)
  const states=demo.map(f=>[get(f,'state'),signature([f,...f.findAll(()=>true)])])
  const all=root.findAll(n=>n.name===BRICK&&n.visible&&n.children.some(c=>c.name===NAV))
  const rows=all.map(n=>{
    const nodes=n.findAll(()=>true),screens=nodes.filter(t=>t.name==='原型'&&t.parent.name==='原型与标注')
    const deps=JSON.parse(get(n,'dependencies')||'[]')
    for(const t of nodes.filter(t=>t.type==='TEXT'&&t.parent.name==='文字规则')){
      for(const seg of t.getStyledTextSegments(['hyperlink'])){
        const link=seg.hyperlink
        if(link&&link.type==='NODE'){
          const dest=all.find(b=>b.id===link.value||b.findOne(x=>x.id===link.value))
          if(dest&&dest.id!==n.id&&!deps.includes(dest.id))deps.push(dest.id)
        }
      }
    }
    const nav=n.children.find(c=>c.name===NAV)
    return {id:n.id,order:sequence(n),title:nav.children.find(c=>c.name==='标题').characters,
      content:signature(nodes.filter(t=>t.parent.id!==nav.id||t.name!=='序号')),deps,
      screens:screens.map(t=>[t.id,signature([t,...t.findAll(()=>true)])])}
  })
  const snap={id,rows,states,plan:hash(saved),canvas:signature([root,...root.findAll(()=>true)])}
  const token=hash([raw,snap])
  if(request.commit){
    check(token===request.commit,'Canvas changed during export. Rescan.')
    const data=JSON.stringify(snap)
    check(encodeURIComponent(data).replace(/%../g,'x').length<96000,'Sync baseline too large')
    put(root,'baseline',data)
    put(root,'pendingDemo','')
    return {committed:true}
  }
  const initial=prev.id!==id,old=initial?[]:prev.rows
  const byId=new Map(rows.map(r=>[r.id,r]))
  const removed=old.filter(r=>!byId.has(r.id)).map(r=>r.id)
  const changed=[],added=[],moved=[],broken=[],affected=new Set(removed)
  for(const r of rows){
    const p=old.find(x=>x.id===r.id)
    if(!p)added.push(r.id)
    else{
      if(r.order!==p.order)moved.push(r.id)
      if(r.content!==p.content||hash(r.deps)!==hash(p.deps))changed.push(r.id)
    }
    for(const dep of r.deps)if(!byId.has(dep))broken.push([r.id,dep])
  }
  for(const x of [...added,...changed])affected.add(x)
  for(const x of affected)for(const r of [...old,...rows])if(r.deps.includes(x))affected.add(r.id)
  const retry=get(root,'pendingDemo')===hash([raw,states,saved])
  const conflicts=retry?[]:states.filter(([key,h])=>!initial&&!(prev.states||[]).some(([k,v])=>key===k&&h===v)).map(x=>x[0])
  if(!initial&&!retry)for(const [key] of prev.states||[])if(!states.some(([k])=>k===key))conflicts.push(key)
  const report={token,initial,changed,added,moved,removed,broken,conflicts,affected:[...affected],canvasChanged:prev.canvas!==snap.canvas,prototype:!!saved}
  if(!request.apply)return report
  check(request.apply===token,'Stale manual review. Rescan.')
  check(!broken.length,'Resolve dependencies first')
  check(!initial||request.reviewedInitial,'Review existing document before first sync')
  check(!conflicts.length||request.merged,'Merge manual prototype changes first')
  const notes=request.notes||[]
  const log=root.children.find(n=>n.name==='日志区')
  if(notes.length){
    check(log&&log.layoutMode==='VERTICAL'&&!log.children.some(c=>c.name===FLOW),'Use native log template before applying sync')
    check(notes.every(note=>byId.has(note.id)&&note.text),'Invalid sync note')
    await load(request.font)
  }
  const plan=request.plan||(saved&&saved.plan)
  let interactive
  if(plan){
    const refresh=[]
    for(const state of plan.states){
      if(state.frameId){
        const r=rows.find(x=>x.screens.some(s=>s[0]===state.frameId))
        if(r){
          if(state.rule)state.rule=r.order
          const prior=old.find(x=>x.id===r.id)
          if(!prior||hash(prior.screens)!==hash(r.screens))refresh.push(state.key)
        }else refresh.push(state.key)
      }else if(state.rule&&!request.plan){
        check(!moved.length&&!removed.length,'Review legacy screen bindings before reordering')
        refresh.push(state.key)
      }
    }
    interactive=await syncPrototype(id,plan,{},!!request.allowPrune,request.plan||initial||conflicts.length||prev.plan!==snap.plan?null:refresh)
    const updated=page.children.filter(n=>n.type==='FRAME'&&get(n,'owner')===id).map(f=>[get(f,'state'),signature([f,...f.findAll(()=>true)])])
    put(root,'pendingDemo',hash([raw,updated,JSON.parse(get(root,'prototype'))]))
  }
  if(notes.length){
    const now=new Date(),day=request.date||[now.getFullYear(),now.getMonth()+1,now.getDate()].map(x=>String(x).padStart(2,'0')).join('/')
    let date=log.children.find(n=>n.name==='日期'&&n.characters===day)
    for(const note of notes){
      check(byId.has(note.id)&&note.text,'Invalid sync note')
      const key=hash([day,note.id,note.text])
      if(log.children.some(n=>get(n,'note')===key))continue
      const en=log.children[0].characters==='Changes'
      const suffix=request.suffix||(en?' · View':'，查看')
      const word=request.viewLabel||(en?'View':'查看')
      if(!date){date=label(log,'日期',day,72,true,'ffffff',log.width-200);log.insertChild(1,date)}
      const line=label(log,'记录',note.text+suffix,64,false,'dbf7ed',log.width-200)
      line.setRangeHyperlink(line.characters.length-word.length,line.characters.length,{type:'NODE',value:note.id})
      put(line,'note',key)
      log.insertChild(log.children.findIndex(n=>n.id===date.id)+1,line)
    }
    if(root.height<log.y+log.height+100)root.resizeWithoutConstraints(root.width,log.y+log.height+100)
  }
  return {interactive}
}
