// Runs inside Figma, alongside the portable Flow drawing helpers.
// One page-level frame per state. Only tagged children belong to the synchronizer.
async function syncPrototype(sectionId, plan, context, allowPrune, refresh) {
  const root=await figma.getNodeByIdAsync(sectionId)
  check(root && root.type==='SECTION','Missing PRD Section')
  let page=root.parent
  while(page && page.type!=='PAGE')page=page.parent
  check(page,'Missing prototype page')
  if(figma.currentPage.id!==page.id)await figma.setCurrentPageAsync(page)
  const get=(n,key)=>n.getSharedPluginData('flow.prd',key)
  const set=(n,key,v)=>n.setSharedPluginData('flow.prd',key,v)
  const owned=n=>get(n,'owner')===root.id
  const old=page.children.filter(n=>n.type==='FRAME' && owned(n))
  const index=(items,key)=>{
    const map=new Map()
    for(const item of items){
      const k=key(item)
      check(typeof k==='string' && k.trim() && !map.has(k),'Missing or duplicate prototype key '+k)
      map.set(k,item)
    }
    return map
  }
  const frames=index(old,n=>get(n,'state'))
  const previous=get(root,'prototype')
  const saved=previous && JSON.parse(previous)
  if(plan===true)plan=saved && saved.plan
  check(plan && plan.states && plan.states.length,'Supply the complete prototype plan')
  const states=index(plan.states,s=>s.key)
  const starts=[plan.start,...(plan.additionalStarts||[])]
  const pending=starts.slice(), seen=new Set(), exits=new Set(starts)
  for(const s of plan.states){
    check(s.name && (s.end || (s.links && s.links.length)),'Missing name or exit on '+s.key)
    index(s.links||[],a=>a.key)
    for(const a of s.links||[]){
      check(states.has(a.to) && a.to!==s.key,'Invalid destination '+s.key+' → '+a.to)
      check([a.layer,a.rect,a.row,a.after].filter(x=>x!==undefined).length===1,'Choose one target on '+a.key)
      if(a.after!==undefined)check(Number.isFinite(a.after)&&a.after>0 && s.links.length===1,'Invalid timed state')
    }
    if(s.end)exits.add(s.key)
  }
  while(pending.length){
    const k=pending.pop()
    check(states.has(k),'Unknown start '+k)
    if(seen.has(k))continue
    seen.add(k)
    for(const a of states.get(k).links||[])pending.push(a.to)
  }
  for(let i=0;i<states.size;i++)for(const s of plan.states)
    if((s.links||[]).some(a=>exits.has(a.to)))exits.add(s.key)
  for(const k of states.keys())check(seen.has(k)&&exits.has(k),'Unreachable or trapped state '+k)
  const obsolete=old.filter(n=>!states.has(get(n,'state')))
  check(!obsolete.length || allowPrune,'Back up affected blocks and related prototype states before retiring states, then set allowPrune')
  const config={...((saved&&saved.context)||{}),...context}
  const main=root.children.find(n=>n.name==='规则区')
  if(!config.lang)config.lang='zh'
  const prepared=[], created=[], changed=[], retired=[], undo=[]
  const staging=figma.createFrame()
  staging.name='Flow PRD · staging'
  staging.opacity=0
  const tag=(n,k,v)=>{set(n,'owner',root.id);set(n,k,v);return n}
  const round=v=>Math.round(v*100)/100
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  const bounds=n=>[n.x,n.y,n.width,n.height].map(round)
  const shown=(node,screen)=>{
    for(let n=node;n&&n.id!==screen.id;n=n.parent)
      if(!n.visible||n.opacity===0)return false
    return screen.visible && screen.opacity!==0
  }
  const interaction=async node=>{
    const list=await node.getInteractionsAsync()
    check(list.length===1 && list[0].id===get(node,'wire') && list[0].actions.length===1 &&
      list[0].actions[0].type==='NAVIGATE_TO','Unexpected manual interaction on '+node.name)
    return list[0]
  }
  try{
    plan={...plan,states:plan.states.map(s=>({...s}))}
    for(const s of plan.states){
      const f=frames.get(s.key)
      if(f&&refresh&&!refresh.includes(s.key))continue
      const controls=f?f.children.filter(n=>owned(n)&&get(n,'action')):[]
      const hits=index(controls,n=>get(n,'action'))
      const visual=f&&f.children.find(n=>owned(n)&&get(n,'visual'))
      check(!f || visual,'Missing managed visual on '+s.key)
      let image
      if(s.ui){
        await load(config.font)
        image=illustrate(staging,{...config,rules:[],name:config.name||root.name},{title:s.name,items:[],ui:s.ui}).screen
      }else{
        let src
        if(s.frameId){
          src=await figma.getNodeByIdAsync(s.frameId)
          let p=src
          while(p&&p.id!==root.id)p=p.parent
          check(p,'Use a screen inside this PRD')
        }else{
          const brick=main && main.findAll(n=>n.name===BRICK).find(n=>sequence(n)===s.rule)
          src=brick && brick.findAll(n=>n.type==='FRAME'&&n.name==='原型'&&n.parent.name==='原型与标注')[(s.screen||1)-1]
        }
        check(src && src.type==='FRAME','Missing PRD screen for '+s.key)
        check(src.visible && src.opacity!==0,'Hidden screen '+s.key)
        s.frameId=src.id
        image=src.clone()
        staging.appendChild(image)
        for(const n of [...image.children])if(n.name==='AnnotateAim')n.remove()
        // Derive related states from the reference without editing the PRD screen.
        for(const edit of s.text||[]){
          const matches=image.findAll(n=>n.type==='TEXT' && shown(n,image) &&
            (!edit.layer||n.name===edit.layer) && (!edit.from||n.characters===edit.from))
          check((edit.layer||edit.from) && matches.length===1 && typeof edit.value==='string','Check text override '+s.key)
          const t=matches[0], center=t.x+t.width/2
          const fonts=t.characters.length?t.getRangeAllFontNames(0,t.characters.length):[t.fontName]
          for(const font of fonts)await figma.loadFontAsync(font)
          t.characters=edit.value
          if(edit.center)t.x=center-t.width/2
          check(t.x>=0 && t.x+t.width<=t.parent.width+.1,'Text overflows '+s.key)
        }
        // Do not let clicks on the duplicate escape into reference designs.
        for(const n of [image,...image.findAll(n=>n.type==='FRAME'||n.type==='TEXT'||n.type==='INSTANCE'||n.type==='RECTANGLE'||n.type==='GROUP')]){
          for(const wire of await n.getInteractionsAsync()){
            check(wire.trigger.type!=='UNSUPPORTED' && wire.actions.every(a=>a.type!=='UNSUPPORTED'),'Inspect unsupported interaction on '+n.name)
            if(wire.actions.some(a=>['NAVIGATE_TO','OPEN_OVERLAY','SWAP_OVERLAY','GO_BACK','CLOSE_OVERLAY','OPEN_LINK','CONDITIONAL'].includes(a.type)))
              await n.removeInteractionAsync({interactionId:wire.id})
          }
        }
      }
      image.x=0;image.y=0
      const rects=[], links=[]
      for(const a of s.links||[]){
        let rect=a.rect
        if(a.layer){
          const matches=image.findAll(n=>n.name===a.layer && shown(n,image))
          check(matches.length===1,'Ambiguous or missing layer '+a.layer)
          const n=matches[0], b=n.absoluteBoundingBox, o=image.absoluteBoundingBox
          rect=[b.x-o.x,b.y-o.y,b.width,b.height]
        }else if(a.row!==undefined){
          const n=image.children.filter(n=>n.name==='字段')[a.row-1]
          check(n && shown(n,image),'Missing row '+a.row)
          rect=[24,n.y-12,image.width-48,n.height+24]
        }
        if(a.after===undefined){
          check(Array.isArray(rect)&&rect.length===4&&rect.every(Number.isFinite),'Invalid control '+a.key)
          rect=rect.map(round)
          const [x,y,w,h]=rect
          check(x>=0&&y>=0&&w>0&&h>0&&x+w<=image.width+.02&&y+h<=image.height+.02,'Outside screen '+a.key)
          check(!rects.some(([l,t,u,v])=>x<l+u&&l<x+w&&y<t+v&&t<y+h),'Overlapping target '+a.key)
          rects.push(rect)
        }
        const hit=hits.get(a.key)
        const wire=hit && await interaction(hit)
        const trigger=a.after===undefined?{type:'ON_CLICK'}:{type:'AFTER_DELAY',delay:a.after}
        links.push({a,rect,hit,wire,trigger})
        hits.delete(a.key)
      }
      for(const h of hits.values())await interaction(h)
      check(!hits.size||allowPrune,'Back up affected blocks and related prototype states before removing actions, then set allowPrune')
      prepared.push({s,f,visual,image,links,stale:[...hits.values()]})
    }
    const json=JSON.stringify({plan,context:config})
    check(encodeURIComponent(json).replace(/%../g,'x').length<96000,'Split large prototype plans by feature')
    for(const f of obsolete)for(const n of f.children)
      if(owned(n)&&get(n,'action'))await interaction(n)
    let x=page.children.filter(n=>n.id!==staging.id).reduce((r,n)=>Math.max(r,n.x+n.width+160),0)
    for(const p of prepared){
      const {s,image}=p
      if(!p.f){
        p.f=tag(box(page,s.name,image.width,image.height,null,x,root.y),'state',s.key)
        x+=image.width+96
        frames.set(s.key,p.f)
        created.push(p.f.id)
      }else{
        const f=p.f, name=f.name, w=f.width, h=f.height
        undo.push(()=>{f.name=name;f.resizeWithoutConstraints(w,h)})
      }
      const f=p.f
      if(!equal([f.width,f.height],[image.width,image.height])){
        f.resizeWithoutConstraints(image.width,image.height)
        // New sizes are checked for collisions by the agent against the page.
      }
      f.name=s.name
      tag(image,'visual','1')
      f.insertChild(0,image)
      changed.push(f.id)
    }
    let count=0
    for(const {f,links} of prepared)for(const {a,rect,hit,wire,trigger} of links){
      const dest=frames.get(a.to).id
      const target=hit || tag(box(f,a.key,1,1),'action',a.key)
      if(!hit)undo.push(()=>target.remove())
      else{
        const [x,y,w,h]=bounds(hit),fills=hit.fills
        undo.push(async()=>{
          hit.resize(w,h);hit.x=x;hit.y=y;hit.fills=fills
          const current=await interaction(hit)
          if(current.actions[0].destinationId!==wire.actions[0].destinationId)
            await hit.updateActionAsync({interactionId:wire.id,index:0,patch:{actionType:'NAVIGATE_TO',destinationId:wire.actions[0].destinationId}})
          if(!equal(wire.trigger,current.trigger))await hit.updateInteractionAsync({interactionId:wire.id,trigger:wire.trigger})
        })
      }
      if(rect){
        target.resize(rect[2],rect[3]);target.x=rect[0];target.y=rect[1]
        target.fills=[{...paint('000000')[0],opacity:0.001}]
      }else{target.resize(1,1);target.x=0;target.y=0;target.fills=[]}
      if(wire){
        if(wire.trigger.type!==trigger.type||wire.trigger.delay!==trigger.delay)
          await target.updateInteractionAsync({interactionId:wire.id,trigger})
        if(wire.actions[0].destinationId!==dest)
          await target.updateActionAsync({interactionId:wire.id,index:0,patch:{actionType:'NAVIGATE_TO',destinationId:dest}})
      }else{
        const result=await target.createInteractionAsync({trigger,actions:[{type:'NAVIGATE_TO',destinationId:dest,transition:{type:'INSTANT'}}]})
        set(target,'wire',result.id)
      }
      const read=await interaction(target)
      check(read.trigger.type===trigger.type && (trigger.delay===undefined || Math.abs(read.trigger.delay-trigger.delay)<.001) &&
        read.actions[0].destinationId===dest && target.visible && f.visible && (!rect||equal(bounds(target),rect)),'Verify '+a.key)
      count++
    }
    set(root,'prototype',json)
    for(const p of prepared){
      if(p.visual)p.visual.remove()
      for(const n of p.stale)n.remove()
    }
    for(const f of obsolete){
      // Keep retired visuals and any manual layers outside the active flow.
      for(const n of [...f.children])if(owned(n)&&get(n,'action'))n.remove()
      set(f,'owner','')
      f.name='[Archived] '+f.name
      retired.push(f.id)
    }
    return {sectionId,pageId:page.id,startId:frames.get(plan.start).id,entries:starts.map(k=>frames.get(k).id),
      screens:prepared.map(p=>({key:p.s.key,id:p.f.id})),verified:count,created,changed,retired}
  }catch(error){
    for(const restore of undo.reverse())await restore()
    for(const p of prepared){
      if(p.f&&created.includes(p.f.id))p.f.remove()
      else if(!p.image.removed && p.image.parent.id!==staging.id)p.image.remove()
    }
    throw error
  }finally{staging.remove()}
}
