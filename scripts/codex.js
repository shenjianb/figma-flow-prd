// Codex tool adapter. Evaluate as a function expression in the JS tool host.
// The checkout is relative to the agent workspace. Only the public toolkit
// scripts are evaluated. Document JSON is passed as data.
(async function codexFlow(tools,options){
  const {repo='figma-flow-prd',name='document',fileKey,sessionId,onSection,savePreview=false}=options
  if(!/^[\w-]+$/.test(name)||!/^(\.|[\w-]+)$/.test(repo))throw Error('Use a simple folder name and output stem')
  const run=async(cmd)=>{
    let r=await tools.exec_command({cmd,max_output_tokens:30000,yield_time_ms:30000})
    let stdout=r.output
    while(r.session_id){
      r=await tools.write_stdin({session_id:r.session_id,chars:'',yield_time_ms:30000,max_output_tokens:30000})
      stdout+=r.output
    }
    if(r.exit_code!==0)throw Error(stdout.slice(-1200))
    return stdout.trim()
  }
  const read=path=>{
    if(!/^[\w./-]+$/.test(path)||path.includes('..'))throw Error('Unexpected toolkit path')
    return run('node -e "process.stdout.write(require(\'fs\').readFileSync(\''+repo+'/'+path+'\'))"')
  }
  const local=async args=>JSON.parse((await run('node '+repo+'/scripts/flow.mjs '+args)).split(/\r?\n/).at(-1))
  if(options.demo&&!fileKey)return local('demo'+(options.lang==='en'?' --en':''))
  const environment=options.modules?null:await local('doctor')
  if(!fileKey||typeof tools.mcp__codex_apps__figma_use_figma!=='function')
    throw Error('Local checks passed. Connect Figma Design and provide an authorized file or use offline demo.')
  if(!sessionId&&typeof tools.mcp__codex_apps__figma_create_session==='function'){
    const response=await tools.mcp__codex_apps__figma_create_session({fileKey,description:'Create a Flow PRD spec and verify the offline HTML.'})
    options={...options,sessionId:JSON.parse(response.content[0].text).sessionId}
  }
  const flow=eval('(function(){\n'+await read('scripts/pipeline.js')+'\nreturn flowPRD})()')
  const data=options.example?JSON.parse(await read('examples/'+options.example+'.json')):options.data
  const useFigma=async(code,description)=>{
    const r=await tools.mcp__codex_apps__figma_use_figma({fileKey,sessionId:options.sessionId,code,description,skillNames:'figma-use,figma-generate-design,figma-add-prototyping'})
    if(r.isError)throw Error(description+' · '+r.content[0].text.slice(0,500))
    return r.content[0].text
  }
  if(options.modules){
    const source=(await read('plugins/flow/code.js')).split('if(typeof __html__')[0]
    const task=(await read('scripts/modules.mjs')).split('export async function makeRequest')[0].split('export async ')[1]
    const req={...options.modules,sectionId:options.sectionId}
    const code=source+'\nreturn await (async '+task+')('+JSON.stringify(req)+')'
    return JSON.parse(await useFigma(code,req.changes?.length?'Update selected Flow PRD modules':'Read Flow PRD module index or selected scope'))
  }
  const base=repo+'/artifacts/'+name
  const publish=async doc=>{
    const file=base+'-'+Date.now()+'.snapshot.json'
    const result=await tools.apply_patch('*** Begin Patch\n*** Add File: '+file+'\n+'+JSON.stringify(doc)+'\n*** End Patch')
    if(result?.isError)throw Error('Could not write snapshot')
    const cmd='node '+repo+'/scripts/export.mjs '+file+' '+base+'.html'+(savePreview?' '+base+'.png':'')
    const report=JSON.parse((await run(cmd)).split(/\r?\n/).at(-1))
    await tools.apply_patch('*** Begin Patch\n*** Delete File: '+file+'\n*** End Patch')
    return report
  }
  const delivered=await flow({track:true,...options,data,onSection,read,useFigma,publish})
  const start=delivered.interactive?.startId
  const prototypeUrl=start?'https://www.figma.com/proto/'+fileKey+'/Flow-PRD?node-id='+start.replace(':','-')+'&starting-point-node-id='+start.replace(':','-'):undefined
  return {...delivered,prototypeUrl,environment:{node:environment.node,local:true},url:'https://www.figma.com/design/'+fileKey+'?node-id='+delivered.sectionId.replace(':','-')}
})
