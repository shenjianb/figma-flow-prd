// Embedded in the local publisher by build-viewer.mjs.
export function buildModel(doc){
  const anchors=new Map(doc.anchors.map(a=>[a.id,a]))
  const groups=new Map(doc.navigation.filter(n=>!n.level).map(n=>[n.id,n.title]))
  const inside=(p,b)=>p&&b&&p.x>=b.x-.1&&p.y>=b.y-.1&&p.x<b.x+b.width&&p.y<b.y+b.height
  const bricks=doc.anchors.filter(a=>a.name==='瀑布砖块(FlowLayout)')
  const owner=new Map(), taken=new Set()
  const modules=doc.navigation.filter(n=>n.level===1).map(n=>{
    const b=n.moduleBounds
    const id=n.moduleId||bricks.find(a=>inside(n.bounds,a.bounds))?.id||n.id
    const ids=n.members?new Set(n.members):null
    const belongs=a=>ids?ids.has(a.id):inside(a.bounds,b)
    for(const a of doc.anchors)if(belongs(a))owner.set(a.id,id)
    const rules=[],links=[]
    for(const t of doc.texts.filter(belongs)){
      taken.add(t.id)
      const name=anchors.get(t.id)?.name
      if(name==='序号'||name==='标题')continue
      if(name==='小标题'||/^\d+\s/.test(t.text)){
        rules.push({heading:t.text,body:[]})
      }else{
        if(!rules.length)rules.push({heading:'',body:[]})
        if(t.text!=='👉')rules.at(-1).body.push(t.text.replace(/^•\s*/,''))
      }
      for(const l of t.links)links.push({rule:rules.length,label:l.text,target:l.target})
    }
    const screens=doc.candidates.filter(belongs).map(c=>c.id)
    return {id,group:groups.get(n.groupId),order:Number(n.number),title:n.title,rules,screens,links,dependencies:n.dependencies||[]}
  })
  const ids=new Set(modules.map(m=>m.id))
  const resolve=t=>t.type==='NODE'?(ids.has(t.value)?t.value:owner.get(t.value)||t.value):t.value
  for(const m of modules){
    m.dependsOn=[...new Set([...m.dependencies,...m.links.filter(l=>l.target.type==='NODE').map(l=>resolve(l.target)).filter(id=>id!==m.id&&ids.has(id))])]
    m.links=m.links.map(l=>({...l,target:resolve(l.target)}))
    m.unresolved=m.dependsOn.filter(id=>!ids.has(id))
    m.usedBy=[]
  }
  const byId=new Map(modules.map(m=>[m.id,m]))
  for(const m of modules)for(const id of m.dependsOn)byId.get(id)?.usedBy.push(m.id)
  const context=doc.texts.filter(t=>!taken.has(t.id)&&!groups.has(t.id)).map(t=>({text:t.text,links:t.links.map(l=>({label:l.text,target:resolve(l.target)}))}))
  return {schema:'flow-prd/2',sectionId:doc.sectionId,name:doc.name,language:doc.lang||(groups.size&&[...groups.values()].includes('Rules')?'en':'zh'),context,modules}
}

export function scopeModel(model,id){
  if(!id)return model
  const affected=new Set([id])
  for(const key of affected)for(const m of model.modules)if(m.dependsOn.includes(key))affected.add(m.id)
  const related=new Set(affected)
  for(const key of related)for(const dep of model.modules.find(m=>m.id===key)?.dependsOn||[])related.add(dep)
  return {...model,focus:id,affected:[...affected],modules:model.modules.filter(m=>related.has(m.id))}
}
