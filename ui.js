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

const coWho=kind=>kind==='pay'?(bs().employees||[]):[...new Set((bs().cashAccounts||[]).map(canon))];
function coHtml(list,key){
  return (list||[]).map((l,i)=>{const opts=coWho(l.kind);const who=l.who&&!opts.includes(l.who)?[l.who,...opts]:opts;const shown=l.f&&num(l.f)===l.amt?l.f:(isNum(l.amt)?l.amt:'');const id=`co_amt_${i}`;
    return `<div class="coline" data-i="${i}"><select data-co="kind" aria-label="Type"><option value="exp" ${l.kind!=='pay'?'selected':''}>Cash-paid expense</option><option value="pay" ${l.kind==='pay'?'selected':''}>Payroll deduction</option></select><input data-co="who" list="co_dl_${i}" type="text" autocomplete="off" autocapitalize="characters" placeholder="${l.kind==='pay'?'Type or choose worker…':'Type to find expense…'}" aria-label="${l.kind==='pay'?'Worker':'Expense'}" value="${esc(l.who||'')}"><datalist id="co_dl_${i}">${who.map(o=>`<option value="${esc(o)}"></option>`).join('')}</datalist><input id="${id}" data-co="amt" type="text" inputmode="decimal" autocomplete="off" placeholder="Amount" value="${esc(shown)}"><button type="button" class="btn sm" data-co-del="${i}" aria-label="Remove this cash out">✕</button><div class="calcv" data-co-cv>${isFormula(String(shown))?'= '+(+num(shown).toFixed(4)):''}</div><div class="keys" data-keysfor="${id}">${['+','−','×','÷','(',')'].map(k=>`<button type="button" tabindex="-1" data-key="${k}">${k}</button>`).join('')}</div></div>`}).join('')+`<button type="button" class="btn" data-co-add="1" style="margin-top:6px">+ Add another cash out</button>`;
}
function coMatch(v,kind){v=(v||'').trim();if(!v)return '';const o=coWho(kind);return o.find(x=>x.toLowerCase()===v.toLowerCase())||(kind==='pay'?v:v.toUpperCase())}
function readCO(root){return [...root.querySelectorAll('.coline')].map(el=>{const raw=el.querySelector('[data-co=amt]').value;const amt=num(raw);const cv=el.querySelector('[data-co-cv]');if(cv)cv.textContent=isFormula(raw)?'= '+(+amt.toFixed(4)):(raw.trim()&&amt==null?'Not a valid number or formula':'');const l={kind:el.querySelector('[data-co=kind]').value==='pay'?'pay':'exp',who:coMatch(el.querySelector('[data-co=who]').value,el.querySelector('[data-co=kind]').value==='pay'?'pay':'exp'),amt:amt};if(isFormula(raw))l.f=raw.trim();return l})}
function fieldHtml(f,v,ftxt){
  const val=v==null?'':v;let inner='';
  if(f.t==='cashouts'){const list=Array.isArray(v)?v:[];return `<div class="f"><label>${esc(f.label)}</label>${f.hint?`<div class="hint">${esc(f.hint)}</div>`:''}<div id="co_wrap" data-cokey="${f.k}">${coHtml(list,f.k)}</div></div>`}
  const id='ff_'+f.k;
  if(f.t==='select')inner=`<select id="${id}" data-k="${f.k}"><option value="">${esc(f.ph||'Choose…')}</option>${(f.opts||[]).map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  else if(f.t==='account')inner=`<input id="${id}" data-k="${f.k}" type="text" list="dl_${f.k}" value="${esc(val)}" placeholder="${esc(f.ph||'Start typing…')}" autocomplete="off"><datalist id="dl_${f.k}">${(f.opts||[]).map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`;
  else if(f.t==='area')inner=`<textarea id="${id}" data-k="${f.k}">${esc(val)}</textarea>`;
  else if(f.t==='time')inner=`<input id="${id}" data-k="${f.k}" type="time" value="${esc(t24(v)||'')}">`;
  else if(f.t==='num'){const shown=ftxt&&num(ftxt)===v?ftxt:(isNum(v)?v:'');inner=`<input id="${id}" data-k="${f.k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(shown)}" placeholder="${esc(f.ph||'')}"><div class="calcv" data-cv="${f.k}">${isFormula(String(shown))?'= '+(+num(shown).toFixed(4)):''}</div><div class="keys" data-keys="${f.k}">${['+','−','×','÷','(',')'].map(k=>`<button type="button" tabindex="-1" data-key="${k}">${k}</button>`).join('')}</div>`}
  else inner=`<input id="${id}" data-k="${f.k}" type="${f.t==='date'?'date':'text'}" value="${esc(val)}" placeholder="${esc(f.ph||'')}">`;
  return `<div class="f" data-fk="${f.k}"><label for="${id}">${esc(f.label)}</label>${inner}${f.hint?`<div class="hint">${esc(f.hint)}</div>`:''}</div>`;
}
function openForm(o){
  const rec=o.rec||{};const vals={...rec};
  const body=()=>{let h='';const fs=o.fields.filter(f=>!f.show||f.show(vals));let i=0;while(i<fs.length){const f=fs[i];if(f.half&&fs[i+1]&&fs[i+1].half){h+=`<div class="frow">${fieldHtml(f,vals[f.k],(vals.f||{})[f.k])}${fieldHtml(fs[i+1],vals[fs[i+1].k],(vals.f||{})[fs[i+1].k])}</div>`;i+=2}else{h+=fieldHtml(f,vals[f.k],(vals.f||{})[f.k]);i++}}return h};
  const html=`<h2>${esc(o.title)}</h2><div id="fbody">${body()}</div><div id="fprev"></div><div class="actions">${o.onDelete?'<button class="btn danger" data-x="del">Delete</button>':''}<span class="sp"></span><button class="btn" data-x="cancel">Cancel</button><button class="btn pri" data-x="save">${esc(o.saveLabel||'Save')}</button></div>`;
  openModal(html,s=>{
    const read=()=>{for(const f of o.fields){if(f.t==='cashouts'){const w=s.querySelector('#co_wrap');if(w)vals[f.k]=readCO(w);continue}const el=s.querySelector(`[data-k="${f.k}"]`);if(!el)continue;let v=el.value;if(f.t==='num'){const raw=v;v=num(raw);const F=vals.f=vals.f||{};if(isFormula(raw))F[f.k]=String(raw).trim();else delete F[f.k];if(!Object.keys(F).length)delete vals.f;const cv=s.querySelector(`[data-cv="${f.k}"]`);if(cv)cv.textContent=isFormula(raw)?'= '+(+v.toFixed(4)):(String(raw).trim()&&v==null?'Not a valid number or formula':'')}else if(f.t==='time')v=mins(v);else if(f.t==='text'||f.t==='account'||f.t==='area'||f.t==='select'||f.t==='date')v=(v||'').trim();vals[f.k]=v}};
    const prev=()=>{if(o.preview)s.querySelector('#fprev').innerHTML=`<div class="preview">${o.preview(vals)}</div>`};
    const rebuild=()=>{const active=document.activeElement&&document.activeElement.dataset.k;s.querySelector('#fbody').innerHTML=body();if(active){const el=s.querySelector(`[data-k="${active}"]`);if(el)el.focus()}};
    s.addEventListener('input',e=>{read();prev()});
    s.addEventListener('change',e=>{read();const ctl=o.fields.find(f=>f.k===e.target.dataset.k&&f.ctl);if(ctl){rebuild()}prev();if(o.onChange)o.onChange(vals,e.target.dataset.k)});
    s.addEventListener('click',e=>{
      const w=s.querySelector('#co_wrap');if(!w)return;const key=w.dataset.cokey;
      if(e.target.closest('[data-co-add]')){read();vals[key]=[...(vals[key]||[]),{kind:'exp',who:'',amt:null}];w.innerHTML=coHtml(vals[key],key);prev();const ins=w.querySelectorAll('.coline');const last=ins[ins.length-1];if(last)last.querySelector('select').focus()}
      const d=e.target.closest('[data-co-del]');if(d){read();vals[key].splice(+d.dataset.coDel,1);w.innerHTML=coHtml(vals[key],key);prev()}
    });
    s.addEventListener('change',e=>{const k=e.target.closest&&e.target.closest('[data-co=kind]');if(!k)return;const w=s.querySelector('#co_wrap');read();const key=w.dataset.cokey;const i=+k.closest('.coline').dataset.i;vals[key][i].who='';w.innerHTML=coHtml(vals[key],key);prev()});
    s.addEventListener('mousedown',e=>{if(e.target.closest('[data-key]'))e.preventDefault()});
    s.addEventListener('click',e=>{const kb=e.target.closest('[data-key]');if(!kb)return;const kc=kb.closest('[data-keys],[data-keysfor]');const el=kc.dataset.keysfor?s.querySelector('#'+kc.dataset.keysfor):s.querySelector(`[data-k="${kc.dataset.keys}"]`);if(!el)return;const ch=kb.dataset.key==='−'?'-':kb.dataset.key==='×'?'*':kb.dataset.key==='÷'?'/':kb.dataset.key;const a=el.selectionStart==null?el.value.length:el.selectionStart,b=el.selectionEnd==null?a:el.selectionEnd;el.value=el.value.slice(0,a)+ch+el.value.slice(b);el.focus();try{el.setSelectionRange(a+1,a+1)}catch(x){}el.dispatchEvent(new Event('input',{bubbles:true}))});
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
  shifts:{y:now.getFullYear(),m:now.getMonth()+1,emp:'',st:'',lim:150,mode:'log',wk:weekStart(todayISO())},
  pay:{emp:'',y:now.getFullYear(),m:now.getMonth()+1,w:periodOf(now.getDate()),all:true},
  an:{y:now.getFullYear(),m:now.getMonth()+1,w:periodOf(now.getDate())},
  bs:{y:now.getFullYear()},clo:{y:now.getFullYear(),m:now.getMonth()+1},lot:{y:now.getFullYear(),m:now.getMonth()+1},
  cal:{y:now.getFullYear()},ref:{tab:'suppliers',q:''},arch:{sheet:0,q:''},calmonth:null
});
/* ===== icons (clean line icons, follow the text color) ===== */
const ICONS={"home": "<path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/><path d=\"M10 20v-6h4v6\"/>", "sales": "<rect x=\"2.5\" y=\"6\" width=\"19\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.6\"/><path d=\"M6 12h.01M18 12h.01\"/>", "expenses": "<path d=\"M6 3h12v18l-3-2-3 2-3-2-3 2z\"/><path d=\"M9 8h6M9 12h6\"/>", "shifts": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>", "payroll": "<circle cx=\"9\" cy=\"8\" r=\"3.2\"/><path d=\"M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6\"/><path d=\"M16 5.2a3.2 3.2 0 010 5.6M18 14.3c1.8.8 3 2.6 3 4.7\"/>", "analytics": "<path d=\"M3 20h18\"/><path d=\"M5 15l4-4 3 3 6-7\"/><path d=\"M15 7h3v3\"/>", "balance": "<path d=\"M12 3v17M8 20h8M4 7h16\"/><path d=\"M4 7l-2.5 6a3.2 3.2 0 005 0zM20 7l-2.5 6a3.2 3.2 0 005 0z\"/>", "register": "<rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"2\"/><path d=\"M8 7h8\"/><path d=\"M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01\"/>", "lottery": "<path d=\"M3 8a2 2 0 012-2h14a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4z\"/><path d=\"M14 7v10\" stroke-dasharray=\"2 2.5\"/>", "bank": "<path d=\"M3 9l9-5 9 5\"/><path d=\"M6 10v8M10 10v8M14 10v8M18 10v8\"/><path d=\"M3 20h18\"/>", "calendar": "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"2\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/>", "reference": "<path d=\"M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z\"/><path d=\"M3.5 7.5L12 12l8.5-4.5M12 12v9\"/>", "archive": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"5\" rx=\"1.5\"/><path d=\"M5 9v10a1 1 0 001 1h12a1 1 0 001-1V9M10 13h4\"/>", "settings": "<path d=\"M4 7h10M18 7h2M4 17h2M10 17h10\"/><circle cx=\"16\" cy=\"7\" r=\"2.2\"/><circle cx=\"8\" cy=\"17\" r=\"2.2\"/>", "expand": "<path d=\"M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7\"/>", "more": "<path d=\"M5 12h.01M12 12h.01M19 12h.01\" stroke-width=\"3\"/>"};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;
const ROUTES=[
  {id:'today',t:'Today',i:'home',main:1},
  {id:'sales',t:'Sales',i:'sales',main:1},
  {id:'expenses',t:'Expenses',i:'expenses',main:1},
  {id:'shifts',t:'Shifts',i:'shifts',main:1},
  {id:'payroll',t:'Payroll',i:'payroll'},
  {id:'analytics',t:'Analytics',i:'analytics'},
  {id:'balance',t:'Balance sheet',i:'balance'},
  {id:'register',t:'Register report',i:'register'},
  {id:'lottery',t:'Lottery',i:'lottery'},
  {id:'calendar',t:'Calendar',i:'calendar'},
  {id:'reference',t:'Suppliers & costs',i:'reference'},
  {id:'archive',t:'Original sheets',i:'archive'},
  {id:'settings',t:'Settings',i:'settings'}
];
const cur=()=>(location.hash.replace(/^#\/?/,'')||'today').split('?')[0];
function navHtml(){
  const c=cur();
  const side=ROUTES.map((r,i)=>`${i===4?'<div class="sep">Reports</div>':''}${i===7?'<div class="sep">Other logs</div>':''}${i===12?'<div class="sep"></div>':''}<a href="#/${r.id}" class="${c===r.id?'on':''}">${ic(r.i)}<span>${esc(r.t)}</span></a>`).join('');
  const tabs=ROUTES.filter(r=>r.main).map(r=>`<a href="#/${r.id}" class="${c===r.id?'on':''}"><span class="i">${ic(r.i)}</span>${esc(r.t)}</a>`).join('')+`<a href="#" data-act="more" class="${ROUTES.filter(r=>!r.main).some(r=>r.id===c)?'on':''}"><span class="i">${ic('more')}</span>More</a>`;
  return {side,tabs};
}
function shell(){
  document.body.innerHTML=`<header class="top"><div class="brand"><b>918</b> Freeman</div><div id="syncchip" class="chip sync off" data-act="sync" title="Tap to sync now"><span>…</span></div><button class="icon-btn" data-act="goto" data-to="settings" aria-label="Settings">${ic('settings')}</button></header><div class="shell"><nav class="side" id="side"></nav><main class="layout" id="main"></main></div><nav class="tabs" id="tabs"></nav>`;
  setSync(SYNC.state,SYNC.msg);
}
function render(){
  try{genShifts()}catch(e){console.error(e)}
  const c=cur();const r=ROUTES.find(x=>x.id===c)||ROUTES[0];
  const n=navHtml();const side=$('#side'),tabs=$('#tabs'),main=$('#main');if(!main)return;
  side.innerHTML=n.side;tabs.innerHTML=n.tabs;
  const scrollY=window.scrollY;
  main.innerHTML=(VIEWS[r.id]||VIEWS.today)();
  document.body.classList.toggle('allcols',!!CFG.allcols);
  if(main.querySelector('.hm')){const tw=main.querySelector('.tw');if(tw)tw.insertAdjacentHTML('beforebegin',`<div class="mobonly colbar"><button class="btn sm" data-act="cols">${CFG.allcols?'Show fewer columns':'Show all columns (scroll sideways)'}</button></div>`)}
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
ACT.clearday=d=>{const path=d.p.split('.');UI[path[0]][path[1]]='';RESTORE_SCROLL=true;render()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('#modal.open'))closeModal();if(e.key==='Enter'&&e.target.matches('[data-ui][type=search]')){e.target.blur()}});
ACT.goto=d=>{location.hash='#/'+d.to};
ACT.sync=()=>{if(!ghReady()){location.hash='#/settings';return}syncNow(true)};
ACT.more=()=>{
  openModal(`<h2>More</h2><div class="tiles">${ROUTES.filter(r=>!r.main).map(r=>`<a class="tile" href="#/${r.id}" data-x="close">${ic(r.i)} ${esc(r.t)}</a>`).join('')}</div>`,s=>s.querySelectorAll('[data-x=close]').forEach(a=>a.addEventListener('click',closeModal)));
};
ACT.close=closeModal;

/* ===== small view helpers ===== */
const yearList=()=>{const ys=new Set([now.getFullYear(),now.getFullYear()+1,2025,2026,2027]);for(const c of ['sales','expenses','shifts'])for(const r of live(c))if(validDate(r.date))ys.add(+r.date.slice(0,4));return[...ys].sort()};
const selHtml=(label,path,opts,val,extra='')=>`<label>${esc(label)}<select data-ui="${path}" ${extra}>${opts.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return`<option value="${esc(v)}" ${String(v)===String(val)?'selected':''}>${esc(t)}</option>`}).join('')}</select></label>`;
const dayInput=(path,val)=>`<label>Look up a date<span style="display:flex;gap:4px"><input type="date" data-ui="${path}" value="${esc(val||'')}">${val?`<button type="button" class="btn sm" data-act="clearday" data-p="${path}" aria-label="Clear date">Clear</button>`:''}</span></label>`;
const yearSel=(path,val,all=false)=>selHtml('Year',path,[...(all?[['','All years']]:[]),...yearList().map(y=>[y,y])],val,'data-type="int"');
const monthSel=(path,val,all=false)=>selHtml('Month',path,[...(all?[['','All months']]:[]),...MONTHS.map((m,i)=>[i+1,m])],val,'data-type="int"');
const inRange=(d,y,m)=>validDate(d)&&(!y||+d.slice(0,4)===+y)&&(!m||+d.slice(5,7)===+m);
const empty=(msg)=>`<div class="empty">${esc(msg)}</div>`;
const moneyCls=n=>isNum(n)?(n<0?'neg':''):'';
const fileDownload=(name,text,type='application/json')=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
const pickFile=(accept,cb)=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>cb(r.result,f);r.readAsText(f)};i.click()};
