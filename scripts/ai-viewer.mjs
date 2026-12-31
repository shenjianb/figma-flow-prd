export function aiView(model){
  const en=document.documentElement.lang.startsWith('en'),t=(a,b)=>en?b:a
  const host=document.createElement('div')
  host.id='flow-v2'
  document.body.append(host)
  const ui=host.attachShadow({mode:'open'})
  ui.innerHTML=`<style>
  :host{position:fixed;top:14px;right:18px;z-index:2147483600;font:14px system-ui;color:#f1f6f5}
  *{box-sizing:border-box}button,select{font:inherit;background:#2b3136;color:inherit;border:0;border-radius:7px;padding:8px 13px;cursor:pointer}
  button:hover{background:#3d464c}button[aria-pressed=true],#copy{background:#a3f6d4;color:#0e322a}
  nav{position:relative;display:flex;padding:4px;gap:4px;background:#181c20;border:1px solid #384047;border-radius:10px}
  section{position:fixed;inset:0;background:#111619;display:flex;flex-direction:column;padding:18px;gap:14px}
  [hidden]{display:none}header{font-weight:650;line-height:38px}
  article{display:flex;flex-wrap:wrap;align-items:center;gap:8px}select{max-width:100%}
  textarea{resize:none;flex:1;width:100%;background:#191f24;color:#c5f3dd;border:1px solid #364048;border-radius:10px;padding:18px;font:14px/1.6 monospace;user-select:text}
  small{color:#b5c6c0}@media(max-width:550px){header{font-size:12px}section{padding:12px}}
  </style><section hidden><header>Flow PRD / JSON</header><article><select></select><button id="copy"></button><button id="save"></button><small role="status"></small></article><textarea readonly aria-label="JSON" spellcheck="false"></textarea></section><nav><button id="human"></button><button id="ai"></button></nav>`
  const q=s=>ui.querySelector(s),panel=q('section'),select=q('select'),area=q('textarea'),status=q('small')
  q('#human').textContent=t('人看','Human')
  q('#ai').textContent=t('AI 看','AI')
  q('#copy').textContent=t('复制 JSON','Copy JSON')
  q('#save').textContent=t('下载','Download')
  select.setAttribute('aria-label',t('选择模块和关联范围','Module scope'))
  select.add(new Option(t('全部模块','All modules'),''))
  for(const m of model.modules)select.add(new Option(m.group+' / '+m.order+' '+m.title,m.id))
  select.onchange=()=>{
    const data=scopeModel(model,select.value)
    area.value=JSON.stringify(data,null,2)
    area.scrollTop=0
    status.textContent=data.modules.length+t(' 个模块',' modules')+(select.value?t(' · 含依赖和受影响项',' · including dependencies and impact'):'')
  }
  function show(on){
    panel.hidden=!on
    q('#ai').setAttribute('aria-pressed',String(on))
    q('#human').setAttribute('aria-pressed',String(!on))
    if(on){select.onchange();select.focus()}
  }
  show(false)
  q('#ai').onclick=()=>show(true)
  q('#human').onclick=()=>show(false)
  ui.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')show(false)})
  q('#copy').onclick=async()=>{
    let ok=false
    try{await navigator.clipboard.writeText(area.value);ok=true}catch{
      area.focus();area.select()
      try{ok=document.execCommand('copy')}catch{}
    }
    status.textContent=ok?t('已复制','Copied'):t('已全选，请按 Ctrl/Cmd+C','Selected · press Ctrl/Cmd+C')
  }
  q('#save').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([area.value],{type:'application/json'}))
    a.download='flow-prd.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
}
