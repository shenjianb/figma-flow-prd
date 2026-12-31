import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
export function parseExport(s){
  const i=s.indexOf('const DOC=')
  const d=s.trim().startsWith('{')?JSON.parse(s):JSON.parse(s.slice(i+10,s.indexOf(';\n',i))).prd
  if(d?.schema!=='flow-prd/2'||d.focus)throw Error('Use a complete Flow PRD v2 export')
  return d
}
export function diff(a,b){
  if(a.sectionId!==b.sectionId)throw Error('Use two exports of the same Section')
  const old=new Map(a.modules.map(m=>[m.id,m])),now=new Map(b.modules.map(m=>[m.id,m]))
  const added=[],removed=[],changed=[],moved=[]
  const content=({order,usedBy,...rest})=>JSON.stringify(rest)
  for(const [id,m] of now){
    const prev=old.get(id)
    if(!prev)added.push(id)
    else{
      if(prev.order!==m.order)moved.push(id)
      if(content(m)!==content(prev))changed.push(id)
    }
  }
  for(const id of old.keys())if(!now.has(id))removed.push(id)
  const impact=new Set([...added,...removed,...changed])
  for(const id of impact)for(const m of [...old.values(),...now.values()])if(m.dependsOn.includes(id))impact.add(m.id)
  return {sectionId:b.sectionId,added,removed,changed,moved,affected:[...impact],contextChanged:JSON.stringify(a.context)!==JSON.stringify(b.context),modules:b.modules.filter(m=>impact.has(m.id))}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const pair=await Promise.all(process.argv.slice(2,4).map(async p=>parseExport(await readFile(p,'utf8'))))
 console.log(JSON.stringify(diff(...pair),null,2))
}
