'use strict';
/* ===== toast / modal / forms ===== */
function toast(msg,kind){const t=document.createElement('div');t.className='toast '+(kind||'');t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),kind==='err'?5000:2400)}
let _modalClose=null;
function openModal(html,onMount){
  let m=$('#modal');if(!m){m=document.createElement('div');m.id='modal';m.className='modal';document.body.appendChild(m);m.addEventListener('mousedown',e=>{if(e.target===m)closeModal()})}
  m.innerHTML='<div class="sheet">'+html+'</div>';m.classList.add('open');
  if(onMount)onMount(m.firstChild);return m.firstChild;
}
function closeModal(){const m=$('#modal');if(m){m.classList.remove('open');m.innerHTML=''}}
function confirmBox(msg,yes,label='Delete'){openModal(`<h2>${esc(msg)}</h2><div class="actions"><button class="btn" data-x="no">Cancel</button><button class="btn danger" data-x="yes">${esc(label)}</button></div>`,s=>{s.querySelector('[data-x=no]').onclick=closeModal;s.querySelector('[data-x=yes]').onclick=()=>{closeModal();yes()}})}

function fieldHtml(f,v){
  const val=v==null?'':v;let inner='';
  const id='ff_'+f.k;
  if(f.t==='select')inner=`<select id="${id}" data-k="${f.k}"><option value="">${esc(f.ph||'Choose…')}</option>${(f.opts||[]).map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  else if(f.t==='account')inner=`<input id="${id}" data-k="${f.k}" type="text" list="dl_${f.k}" value="${esc(val)}" placeholder="${esc(f.ph||'Start typing…')}" autocomplete="off"><datalist id="dl_${f.k}">${(f.opts||[]).map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`;
  else if(f.t==='area')inner=`<textarea id="${id}" data-k="${f.k}">${esc(val)}</textarea>`;
  else if(f.t==='time')inner=`<input id="${id}" data-k="${f.k}" type="time" value="${esc(t24(v)||'')}">`;
  else if(f.t==='num')inner=`<input id="${id}" data-k="${f.k}" type="text" inputmode="decimal" value="${isNum(v)?v:''}" placeholder="${esc(f.ph||'')}">`;
  else inner=`<input id="${id}" data-k="${f.k}" type="${f.t==='date'?'date':'text'}" value="${esc(val)}" placeholder="${esc(f.ph||'')}">`;
  return `<div class="f" data-fk="${f.k}"><label for="${id}">${esc(f.label)}</label>${inner}${f.hint?`<div class="hint">${esc(f.hint)}</div>`:''}</div>`;
}
function openForm(o){
  const rec=o.rec||{};const vals={...rec};
  const body=()=>{let h='';const fs=o.fields.filter(f=>!f.show||f.show(vals));let i=0;while(i<fs.length){const f=fs[i];if(f.half&&fs[i+1]&&fs[i+1].half){h+=`<div class="frow">${fieldHtml(f,vals[f.k])}${fieldHtml(fs[i+1],vals[fs[i+1].k])}</div>`;i+=2}else{h+=fieldHtml(f,vals[f.k]);i++}}return h};
  const html=`<h2>${esc(o.title)}</h2><div id="fbody">${body()}</div><div id="fprev"></div><div class="actions">${o.onDelete?'<button class="btn danger" data-x="del">Delete</button>':''}<span class="sp"></span><button class="btn" data-x="cancel">Cancel</button><button class="btn pri" data-x="save">${esc(o.saveLabel||'Save')}</button></div>`;
  openModal(html,s=>{
    const read=()=>{for(const f of o.fields){const el=s.querySelector(`[data-k="${f.k}"]`);if(!el)continue;let v=el.value;if(f.t==='num')v=num(v);else if(f.t==='time')v=mins(v);else if(f.t==='text'||f.t==='account'||f.t==='area'||f.t==='select'||f.t==='date')v=(v||'').trim();vals[f.k]=v}};
    const prev=()=>{if(o.preview)s.querySelector('#fprev').innerHTML=`<div class="preview">${o.preview(vals)}</div>`};
    const rebuild=()=>{const active=document.activeElement&&document.activeElement.dataset.k;s.querySelector('#fbody').innerHTML=body();if(active){const el=s.querySelector(`[data-k="${active}"]`);if(el)el.focus()}};
    s.addEventListener('input',e=>{read();prev()});
    s.addEventListener('change',e=>{read();const ctl=o.fields.find(f=>f.k===e.target.dataset.k&&f.ctl);if(ctl){rebuild()}prev();if(o.onChange)o.onChange(vals,e.target.dataset.k)});
    s.querySelector('[data-x=cancel]').onclick=closeModal;
    const del=s.querySelector('[data-x=del]');if(del)del.onclick=()=>confirmBox('Delete this entry?',()=>{o.onDelete();toast('Deleted')});
    s.querySelector('[data-x=save]').onclick=()=>{read();const r=o.onSave(vals);if(r===false)return;closeModal()};
    prev();
    const first=s.querySelector('input:not([type=hidden]),select');if(first&&!o.rec?.id&&window.innerWidth>700)first.focus();
  });
}
const statusPill=st=>st===''||st==null?'':st==='OK'?'<span class="pill ok">OK</span>':`<span class="pill warn">${esc(st)}</span>`;

/* ===== router ===== */
const UI={date:todayISO()};
const now=new Date();
Object.assign(UI,{
  sales:{y:now.getFullYear(),m:now.getMonth()+1,cashier:'',st:'',q:'',lim:150},
  exp:{y:now.getFullYear(),m:now.getMonth()+1,acct:'',st:'',q:'',lim:150,mode:'log'},
  shifts:{y:now.getFullYear(),m:now.getMonth()+1,emp:'',st:'',lim:150},
  pay:{emp:'',y:now.getFullYear(),m:now.getMonth()+1,w:periodOf(now.getDate()),all:true},
  an:{y:now.getFullYear(),m:now.getMonth()+1,w:periodOf(now.getDate())},
  bs:{y:now.getFullYear()},clo:{y:now.getFullYear(),m:now.getMonth()+1},lot:{y:now.getFullYear(),m:now.getMonth()+1},bank:{y:now.getFullYear(),m:now.getMonth()+1},
  cal:{y:now.getFullYear()},ref:{tab:'suppliers',q:''},arch:{sheet:0,q:''},calmonth:null
});
const ROUTES=[
  {id:'today',t:'Today',i:'🏠',main:1},
  {id:'sales',t:'Sales',i:'💵',main:1},
  {id:'expenses',t:'Expenses',i:'🧾',main:1},
  {id:'shifts',t:'Shifts',i:'🕒',main:1},
  {id:'payroll',t:'Payroll',i:'👥'},
  {id:'analytics',t:'Analytics',i:'📈'},
  {id:'balance',t:'Balance sheet',i:'⚖️'},
  {id:'register',t:'Register report',i:'🧮'},
  {id:'lottery',t:'Lottery',i:'🎟️'},
  {id:'bank',t:'Bank deposits',i:'🏦'},
  {id:'calendar',t:'Calendar',i:'🗓️'},
  {id:'reference',t:'Suppliers & costs',i:'📇'},
  {id:'archive',t:'Original sheets',i:'🗄️'},
  {id:'settings',t:'Settings',i:'⚙️'}
];
const cur=()=>(location.hash.replace(/^#\/?/,'')||'today').split('?')[0];
function navHtml(){
  const c=cur();
  const side=ROUTES.map((r,i)=>`${i===4?'<div class="sep">Reports</div>':''}${i===7?'<div class="sep">Other logs</div>':''}${i===13?'<div class="sep"></div>':''}<a href="#/${r.id}" class="${c===r.id?'on':''}"><span>${r.i}</span>${esc(r.t)}</a>`).join('');
  const tabs=ROUTES.filter(r=>r.main).map(r=>`<a href="#/${r.id}" class="${c===r.id?'on':''}"><span class="i">${r.i}</span>${esc(r.t)}</a>`).join('')+`<a href="#" data-act="more" class="${ROUTES.filter(r=>!r.main).some(r=>r.id===c)?'on':''}"><span class="i">⋯</span>More</a>`;
  return {side,tabs};
}
function shell(){
  document.body.innerHTML=`<header class="top"><div class="brand"><b>918</b> Freeman</div><div id="syncchip" class="chip sync off" data-act="sync" title="Tap to sync now"><span>…</span></div><button class="icon-btn" data-act="goto" data-to="settings" aria-label="Settings">⚙️</button></header><div class="shell"><nav class="side" id="side"></nav><main class="layout" id="main"></main></div><nav class="tabs" id="tabs"></nav>`;
  setSync(SYNC.state,SYNC.msg);
}
function render(){
  const c=cur();const r=ROUTES.find(x=>x.id===c)||ROUTES[0];
  const n=navHtml();const side=$('#side'),tabs=$('#tabs'),main=$('#main');if(!main)return;
  side.innerHTML=n.side;tabs.innerHTML=n.tabs;
  const scrollY=window.scrollY;
  main.innerHTML=(VIEWS[r.id]||VIEWS.today)();
  const af=AFTER[r.id];if(af)af();
  document.title=r.t+' · 918 Freeman';
  if(RESTORE_SCROLL){window.scrollTo(0,scrollY);RESTORE_SCROLL=false}
}
let RESTORE_SCROLL=false;
window.addEventListener('hashchange',()=>{window.scrollTo(0,0);render()});

/* ===== global events ===== */
const ACT={};
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');
  if(t){const f=ACT[t.dataset.act];if(f){if(t.tagName==='A'&&t.getAttribute('href')==='#')e.preventDefault();f(t.dataset,t,e)}return}
  const th=e.target.closest('.hl td, .hl th');
  if(th&&!e.target.closest('button,a,input,select')){
    const tb=th.closest('table');const tr=th.parentElement;const idx=[...tr.children].indexOf(th);
    const had=th.classList.contains('cellhl');
    tb.querySelectorAll('.rowhl,.colhl,.cellhl').forEach(x=>x.classList.remove('rowhl','colhl','cellhl'));
    if(!had){tr.classList.add('rowhl');tb.querySelectorAll('tr').forEach(r=>{const c=r.children[idx];if(c&&!r.classList.contains('sec'))c.classList.add('colhl')});th.classList.add('cellhl')}
  }
});
document.addEventListener('change',e=>{
  const t=e.target.closest('[data-ui]');
  if(t){const path=t.dataset.ui.split('.');let o=UI;for(let i=0;i<path.length-1;i++)o=o[path[i]];let v=t.value;if(t.dataset.type==='int')v=v===''?'':+v;o[path[path.length-1]]=v;RESTORE_SCROLL=true;if(t.dataset.reset){const r=t.dataset.reset.split('.');UI[r[0]][r[1]]=+r[2]||r[2]}render()}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-ui][type=search]')){e.target.blur()}});
ACT.goto=d=>{location.hash='#/'+d.to};
ACT.sync=()=>{if(!ghReady()){location.hash='#/settings';return}syncNow(true)};
ACT.more=()=>{
  openModal(`<h2>More</h2><div class="tiles">${ROUTES.filter(r=>!r.main).map(r=>`<a class="tile" href="#/${r.id}" data-x="close">${r.i} ${esc(r.t)}</a>`).join('')}</div>`,s=>s.querySelectorAll('[data-x=close]').forEach(a=>a.addEventListener('click',closeModal)));
};
ACT.close=closeModal;

/* ===== small view helpers ===== */
const yearList=()=>{const ys=new Set([now.getFullYear(),now.getFullYear()+1,2025,2026,2027]);for(const c of ['sales','expenses','shifts'])for(const r of live(c))if(validDate(r.date))ys.add(+r.date.slice(0,4));return[...ys].sort()};
const selHtml=(label,path,opts,val,extra='')=>`<label>${esc(label)}<select data-ui="${path}" ${extra}>${opts.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return`<option value="${esc(v)}" ${String(v)===String(val)?'selected':''}>${esc(t)}</option>`}).join('')}</select></label>`;
const yearSel=(path,val,all=false)=>selHtml('Year',path,[...(all?[['','All years']]:[]),...yearList().map(y=>[y,y])],val,'data-type="int"');
const monthSel=(path,val,all=false)=>selHtml('Month',path,[...(all?[['','All months']]:[]),...MONTHS.map((m,i)=>[i+1,m])],val,'data-type="int"');
const inRange=(d,y,m)=>validDate(d)&&(!y||+d.slice(0,4)===+y)&&(!m||+d.slice(5,7)===+m);
const empty=(msg)=>`<div class="empty">${esc(msg)}</div>`;
const moneyCls=n=>isNum(n)?(n<0?'neg':''):'';
const fileDownload=(name,text,type='application/json')=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
const pickFile=(accept,cb)=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>cb(r.result,f);r.readAsText(f)};i.click()};
