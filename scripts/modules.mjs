// node scripts/modules.mjs request.json > request.js
// Relay the resulting JS to the authorized Figma host. No customer content on stdout except the requested script.
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
export async function moduleTask(req){
  const root=await figma.getNodeByIdAsync(req.sectionId)
  check(root?.type==='SECTION','Missing section')
  let page=root.parent
  while(page&&page.type!=='PAGE')page=page.parent
  if(page.id!==figma.currentPage.id)await figma.setCurrentPageAsync(page)
  const all=root.findAll(n=>n.name===BRICK&&n.visible)
  const registry=new Map(all.map(b=>[b.id,b]))
  const index=all.map(b=>{
    const nav=b.children.find(t=>t.name===NAV)
    const dependencies=JSON.parse(b.getSharedPluginData('flow.prd','dependencies')||'[]')
    const links=[]
    for(const t of b.findAll(t=>t.type==='TEXT'&&t.parent.name==='文字规则')){
      for(const seg of t.getStyledTextSegments(['hyperlink'])){
        if(seg.hyperlink?.type==='NODE'){
          const to=seg.hyperlink.value
          if(registry.has(to)&&to!==b.id)links.push(to)
        }
      }
    }
    return {id:b.id,order:sequence(b),title:nav.children.find(t=>t.name==='标题').characters,
      dependencies,dependsOn:[...new Set([...dependencies,...links])]}
  })
  if(!req.ids?.length){check(!req.changes?.length,'Specify target ids');return {sectionId:root.id,index}}
  const focus=new Set(req.ids)
  for(const id of focus)check(registry.has(id),'Unknown module '+id)
  const affected=new Set(focus)
  for(const id of affected)for(const row of index)if(row.dependsOn.includes(id))affected.add(row.id)
  const include=new Set(req.only?focus:affected)
  if(!req.only)for(const id of include)for(const dep of index.find(n=>n.id===id).dependsOn)if(registry.has(dep))include.add(dep)
  const fields=b=>b.findAll(t=>t.type==='TEXT'&&t.visible&&
    ((t.parent.name===NAV&&t.name==='标题')||t.parent.name==='文字规则'))
  const edits=[]
  for(const e of req.changes||[]){
    check(focus.has(e.id),'Outside focus')
    const b=registry.get(e.id)
    if(e.dependencies){
      const old=b.getSharedPluginData('flow.prd','dependencies')
      check(JSON.stringify(e.before)===(old||'[]')&&Array.isArray(e.dependencies)&&e.dependencies.every(id=>id!==b.id&&registry.has(id)),'Stale or invalid dependencies')
      edits.push({node:b,old,next:JSON.stringify([...new Set(e.dependencies)]),meta:true})
    }else{
      const t=fields(b).find(t=>t.id===e.field)
      check(t&&t.characters===e.before&&typeof e.after==='string'&&e.after.trim(),'Stale or invalid text')
      check(!t.getStyledTextSegments(['hyperlink']).some(s=>s.hyperlink)&&t.fontName!==figma.mixed,'Use native rich-text editing')
      await figma.loadFontAsync(t.fontName)
      edits.push({node:t,old:e.before,next:e.after})
    }
  }
  check(new Set(edits.map(e=>e.node.id)).size===edits.length,'Duplicate edit')
  const apply=(e,value)=>{if(e.meta)e.node.setSharedPluginData('flow.prd','dependencies',value);else e.node.characters=value}
  if(edits.length){
    const done=[]
    try{
      for(const e of edits){
        check((e.meta?e.node.getSharedPluginData('flow.prd','dependencies'):e.node.characters)===e.old,'Changed during edit')
        apply(e,e.next);done.push(e)
      }
      if(edits.some(e=>!e.meta))reflow(root)
    }catch(err){for(const e of done.reverse())apply(e,e.old);if(done.length)reflow(root);throw err}
    const result=await moduleTask({...req,changes:[]})
    return {...result,updated:edits.map(e=>e.node.id)}
  }
  return {sectionId:root.id,affected:[...affected],modules:index.filter(row=>include.has(row.id)).map(row=>({...row,
    fields:fields(registry.get(row.id)).map(t=>({id:t.id,name:t.name,text:t.characters}))}))}
}
export async function makeRequest(request){
 const source=await readFile(new URL('../plugins/flow/code.js',import.meta.url),'utf8')
 return source.split('if(typeof __html__')[0]+'\nreturn await ('+moduleTask.toString()+')('+JSON.stringify(request)+')'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 process.stdout.write(await makeRequest(JSON.parse(await readFile(process.argv[2],'utf8'))))
