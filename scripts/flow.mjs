// CLI for any agent that can read files and relay JavaScript to Figma.
// No SDK, environment token or npm dependencies.
import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {doctor,publish} from './export.mjs'
import pipeline from './pipeline.js'
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
const [command,...args]=process.argv.slice(2)
const print=obj=>console.log(JSON.stringify(obj))
const parse=async path=>JSON.parse(await readFile(path,'utf8'))
const save=async (path,value)=>{
  const tmp=path+'.tmp'
  await writeFile(tmp,JSON.stringify(value),{mode:0o600})
  await rename(tmp,path)
}
async function step(dir,job){
  const file=name=>join(dir,name)
  let cursor=0
  const pending=new Error('Waiting for Figma')
  try{
    const output=await pipeline({...job.options,
      read,
      useFigma:async(code,description)=>{
        if(cursor<job.answers.length)return job.answers[cursor++]
        job.expect=description.startsWith('Capture Section')?'payload':description.startsWith('Sync prototype')?'startId':'sectionId'
        await writeFile(file('request.js'),code,{mode:0o600})
        await save(file('state.json'),job)
        print({status:'figma',step:cursor+1,description,sectionId:job.sectionId,
          request:file('request.js'),reply:file('reply.json'),directory:dir})
        throw pending
      },
      onSection:r=>{job.receipt=r;job.sectionId=r.sectionId},
      publish:doc=>publish(doc,file('document.html'),file('viewer.png'))
    })
    const final={status:'done',...output}
    await save(file('result.json'),final)
    await Promise.all(['state.json','request.js','reply.json'].map(n=>unlink(file(n)).catch(()=>{})))
    print(final)
  }catch(err){if(err!==pending)throw err}
}
async function main(){
  if(command==='doctor')return print(await doctor())
  if(command==='next'){
    const dir=resolve(args[0]||'artifacts/live-demo')
    const job=await parse(join(dir,'state.json'))
    let answer=await parse(join(dir,'reply.json'))
    if(answer?.content?.[0]?.text)answer=JSON.parse(answer.content[0].text)
    if(typeof answer==='string')answer=JSON.parse(answer)
    if(!answer?.[job.expect || (job.sectionId?'payload':'sectionId')])throw Error('Expected the complete, unmodified Figma tool result')
    job.answers.push(answer)
    return step(dir,job)
  }
  if(command==='demo'&&!args.includes('--live')){
    const lang=args.includes('--en')?'en':'zh'
    const key=lang+(args.includes('--text')?'-text':'-screens')
    const out=resolve('artifacts/demo-'+key)
    await mkdir(resolve('artifacts'),{recursive:true})
    const doc=JSON.parse(await read('tests/snapshots/'+key+'.json'))
    const result=await publish(doc,out+'.html',out+'.png')
    return print({status:'done',source:'bundled Figma snapshot',figmaWritten:false,...result})
  }
  if(command==='start'||command==='demo'){
    const demo=command==='demo'
    if(!demo&&!args[0])throw Error('start needs a request JSON path')
    const options=demo?{demo:true,lang:args.includes('--en')?'en':'zh'}:await parse(args[0])
    if(!demo&&!options.sectionId&&!options.pageId)throw Error('Specify a target pageId or an existing sectionId')
    if(!demo&&!options.sectionId&&!options.data?.rules?.length)throw Error('Supply data.rules')
    const dir=resolve(demo?'artifacts/live-demo':args[1]||'artifacts/document')
    await mkdir(dir,{recursive:true})
    await doctor()
    options.runId=options.runId||randomUUID()
    const job={options,answers:[],sectionId:options.sectionId}
    await writeFile(join(dir,'state.json'),JSON.stringify(job),{flag:'wx',mode:0o600})
    return step(dir,job)
  }
  throw Error('Use doctor | demo [--en] [--text] | demo --live [--en] | start request.json [dir] | next [dir]')
}
main().catch(err=>{console.error(err.message);process.exitCode=1})
