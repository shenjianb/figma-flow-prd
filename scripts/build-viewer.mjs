import {readFile,writeFile} from 'node:fs/promises'
import {buildModel,scopeModel} from './model.mjs'
import {aiView} from './ai-viewer.mjs'
const file='plugins/publisher/ui.html'
let html=await readFile(file,'utf8')
const start=html.indexOf('const DEFAULT_FONTS=')
if(start<0)throw Error('Missing template')
html=html.replace(/\/\* FLOW_V2 \*\/[\s\S]*?\/\* END_V2 \*\/\n/,'')
const source='/* FLOW_V2 */\n'+buildModel.toString()+'\nconst AI_VIEW='+JSON.stringify('\n;(()=>{'+scopeModel+';('+aiView+')(DOC.prd)})()').replaceAll('<','\\u003c')+';\n/* END_V2 */\n'
html=html.replace('const DEFAULT_FONTS=',()=>source+'const DEFAULT_FONTS=')
html=html.replace('const doc=JSON.parse(JSON.stringify(source));const xml=', 'const doc=JSON.parse(JSON.stringify(source));doc.prd=buildModel(doc);const xml=')
html=html.replace('()=>VIEWER_SCRIPT);','()=>VIEWER_SCRIPT+AI_VIEW);')
if(!html.includes('doc.prd=buildModel(doc)')||!html.includes('()=>VIEWER_SCRIPT+AI_VIEW'))throw Error('Viewer hook missing')
await writeFile(file,html)
