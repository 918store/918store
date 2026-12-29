'use strict';
function ensureShape(d){
  const e=emptyDb();for(const k of Object.keys(e))if(d[k]==null)d[k]=e[k];
  d.settings={...e.settings,...d.settings};for(const k of ['employees','cashiers','accounts','paidWith'])if(!Array.isArray(d.settings[k]))d.settings[k]=e.settings[k];
  if(!d.archive)d.archive=e.archive;for(const k of Object.keys(e.archive))if(d.archive[k]==null)d.archive[k]=e.archive[k];
  return d;
}
/* ===== appearance ===== */
const THEMES=[
  ['auto','Auto','Matches your device',['#f4f6f8','#fff','#0f6b5c','#121715','#1a211f','#3fb59f']],
  ['light','Light','White and teal',['#f4f6f8','#fff','#0f6b5c','#e1e6ea','#17202a']],
  ['green','Dark green','Dark with teal',['#121715','#1a211f','#3fb59f','#2b3531','#e9eeea']],
  ['blue','Dark blue','Dark navy with blue',['#0c1322','#141d31','#5b9dff','#26344f','#e6ecf8']]];
function applyTheme(){
  const t=CFG.theme||'auto',r=document.documentElement;
  if(t==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',t);
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(r).getPropertyValue('--nav').trim()||'#17342e';
}
ACT.theme=d=>{CFG.theme=d.t;saveCfg();applyTheme();render()};
const themeCard=()=>`<div class="card"><h2>Appearance</h2><p class="small mute">Pick a color scheme. It applies to this device only, so your phone, iPad and laptop can each look different.</p><div class="themes">${THEMES.map(([k,l,s,cols])=>`<button class="themebtn ${(CFG.theme||'auto')===k?'on':''}" data-act="theme" data-t="${k}"><span class="sw">${cols.map(x=>`<i style="background:${x}"></i>`).join('')}</span><span>${l}<span class="small mute" style="display:block;font-weight:500">${s}</span></span></button>`).join('')}</div></div>`;
/* ===== settings ===== */
const lines=t=>[...new Set(String(t).split('\n').map(x=>x.trim()).filter(Boolean))];
VIEWS.settings=()=>{
  const g=CFG.gh||{},s=bs();
  return `<div class="pagehead"><div><h1>Settings</h1><div class="sub">Appearance, sync, names and accounts, backups.</div></div></div>
  ${themeCard()}
  <div class="card"><div class="hd"><h2>Sync across your devices (GitHub)</h2><span class="chip sync ${SYNC.state}" style="background:var(--brand-soft);color:var(--ink)"><span>${esc(SYNC.msg)}</span></span></div>
    <p class="small mute">Your data is saved in a <b>private</b> GitHub repository and copied to each device you sign in on, so the phone, iPad and laptop always match. It also works offline and syncs when you are back online. Every save is a GitHub commit, so you get a full history and can roll back.</p>
    <div class="frow"><div class="f"><label>GitHub username</label><input type="text" id="gh_owner" value="${esc(g.owner||'')}" autocapitalize="none" autocomplete="off"></div><div class="f"><label>Data repository name</label><input type="text" id="gh_repo" value="${esc(g.repo||'')}" autocapitalize="none" autocomplete="off" placeholder="918-freeman-data"></div></div>
    <div class="frow"><div class="f"><label>Branch</label><input type="text" id="gh_branch" value="${esc(g.branch||'main')}" autocapitalize="none"></div><div class="f"><label>Access token</label><input type="password" id="gh_token" value="${esc(g.token||'')}" autocomplete="off" placeholder="github_pat_…"></div></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn pri" data-act="saveGh">${ghReady()?'Save & sync now':'Connect'}</button>${ghReady()?'<button class="btn" data-act="syncnow">Sync now</button><button class="btn danger" data-act="disconnect">Disconnect this device</button>':''}</div>
    ${CFG.lastSync?`<div class="small mute" style="margin-top:8px">Last successful sync: ${new Date(CFG.lastSync).toLocaleString()}</div>`:''}
    <details style="margin-top:10px"><summary>How do I get a token?</summary><ol class="small"><li>On GitHub: your profile picture → Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token.</li><li>Repository access: <b>Only select repositories</b> → pick your private data repo only.</li><li>Permissions → Repository permissions → <b>Contents: Read and write</b>. Nothing else.</li><li>Set the longest expiry offered, generate, and paste it here. Do this once on each device.</li></ol></details></div>
  <div class="card"><h2>Names & accounts</h2><p class="small mute">One per line. These fill the drop-downs. Removing a name here does not delete past entries.</p>
    <div class="grid g3"><div class="f"><label>Payroll employees</label><textarea id="l_emp" style="min-height:200px">${esc(s.employees.join('\n'))}</textarea></div><div class="f"><label>Cashiers</label><textarea id="l_cash" style="min-height:200px">${esc(s.cashiers.join('\n'))}</textarea></div><div class="f"><label>Expense accounts</label><textarea id="l_acct" style="min-height:200px">${esc(s.accounts.join('\n'))}</textarea></div></div>
    <div class="f"><label>Cash out shortlist (expenses paid with cash from the drawer)</label><div class="hint">One per line. These are the choices in the Cash out section of a sales entry.</div><textarea id="l_cashacct" style="min-height:140px">${esc((s.cashAccounts||[]).join('\n'))}</textarea></div>
    <div class="f"><label>Account name merges</label><div class="hint">One per line, written as <b>short name = name to use</b>. Expenses logged under the short name are counted under the second name everywhere (balance sheet, review, analytics). Example: PEPSI = PEPSI COLA</div><textarea id="l_alias" style="min-height:140px">${esc(Object.entries(aliasMap()).map(([a,b])=>a+' = '+b).join('\n'))}</textarea></div>
    <div class="frow"><div class="f"><label>Zelle monthly limit ($)</label><input type="text" inputmode="decimal" id="o_zl" value="${isNum(s.zelleLimit)?s.zelleLimit:10000}"></div></div>
    <div class="frow"><div class="f"><label>Card charge rate (%)</label><input type="text" inputmode="decimal" id="o_rate" value="${+(s.cardRate*100).toFixed(3)}"></div><div class="f"><label>Lottery column names</label><div class="frow"><input type="text" id="o_l1" value="${esc(s.lotteryLabels[0])}"><input type="text" id="o_l2" value="${esc(s.lotteryLabels[1])}"></div></div></div>
    <div class="actions"><button class="btn pri" data-act="saveLists">Save names & options</button></div></div>
  <div class="card"><h2>Backup</h2><p class="small mute">Download a copy of everything on this device, or load a backup/starter file.</p><div class="actions" style="justify-content:flex-start"><button class="btn" data-act="exportData">Download backup</button><button class="btn" data-act="importData">Load a data file…</button><button class="btn" data-act="loadupdate">Load sheet update…</button><button class="btn" data-act="loadarch">Load original-sheets file…</button></div></div>
  <div class="card"><h2>This device</h2><div class="small" style="margin-bottom:6px">App version: <b>${APP_VER}</b> (if this is older than your latest upload, hard refresh or wait a few minutes for GitHub Pages)</div><div class="small mute">${DB.sales.length} sales rows · ${DB.expenses.length} expenses · ${DB.shifts.length} shifts · ${DB.lottery.length} lottery days</div>${ghReady()?'<div class="actions" style="justify-content:flex-start;margin-top:8px"><button class="btn danger" data-act="resetDevice">Clear this device and re-download from GitHub</button><div class="small mute" style="flex-basis:100%">Use this only if this device looks out of date. Everything is re-downloaded from your private GitHub repo.</div></div>':'<div class="small mute" style="margin-top:8px">Connect GitHub above to keep this device in sync. Until then, data lives only on this device, so use <b>Download backup</b> regularly.</div>'}</div>`;
};
ACT.saveGh=async()=>{
  const g={owner:$('#gh_owner').value.trim(),repo:$('#gh_repo').value.trim(),branch:$('#gh_branch').value.trim()||'main',token:$('#gh_token').value.trim()};
  if(!g.owner||!g.repo||!g.token){toast('Fill in username, repository and token','err');return}
  CFG.gh=g;saveCfg();setSync('busy','Checking…');
  try{
    const rf=await ghGetFile(DATA_PATH);
    if(!rf){const ok=DB.sales.length>0;toast(ok?'Connected. Uploading your data…':'Connected, but data.json is not in the repo yet','ok')}
    await syncNow(true);render();
  }catch(e){setSync('err',e.status===401?'Token rejected':e.status===404?'Repo not found':'Could not connect');toast(e.status===401?'GitHub rejected the token. Check it and its expiry.':e.status===404?'Repo or branch not found. Check the username, repo name and that the token can access it.':'Could not reach GitHub: '+e.message,'err')}
};
ACT.syncnow=()=>syncNow(true);
ACT.disconnect=()=>confirmBox('Disconnect this device from GitHub? Data stays on this device.',()=>{delete CFG.gh;saveCfg();setSync('off','Saved on this device');render()},'Disconnect');
ACT.saveLists=()=>{
  const rate=num($('#o_rate').value);
  setSettings(s=>{s.employees=lines($('#l_emp').value);s.cashiers=lines($('#l_cash').value);s.accounts=lines($('#l_acct').value);s.cashAccounts=lines($('#l_cashacct').value);s.alias=Object.fromEntries(lines($('#l_alias').value).map(l=>l.split('=').map(x=>x.trim())).filter(p=>p.length===2&&p[0]&&p[1]));if(isNum(rate)&&rate>=0&&rate<100)s.cardRate=rate/100;{const zl=num($('#o_zl').value);if(isNum(zl)&&zl>0)s.zelleLimit=zl}s.lotteryLabels=[$('#o_l1').value.trim()||'Lottery A',$('#o_l2').value.trim()||'Lottery B']});
  toast('Saved');render();
};
ACT.exportData=()=>{fileDownload(`918-freeman-backup-${todayISO()}.json`,JSON.stringify(DB));toast('Backup downloaded')};
ACT.loadupdate=()=>pickFile('.json,application/json',txt=>{
  let j;try{j=JSON.parse(txt);if(j.kind!=='sheet-update'||!j.sales)throw 0}catch(e){toast('That is not a sheet-update file','err');return}
  const e=j.shiftsEnd,n=k=>live(k).length;
  openModal(`<h2>Replace entries with the new sheet?</h2><p class="small">This removes every current sales row, expense and lottery entry, plus all shifts up to ${esc(fmtShort(e))}, and loads the new sheet instead: ${j.sales.length} sales rows, ${j.expenses.length} expenses, ${j.shifts.length} shifts, ${j.lottery.length} lottery rows. Anything you typed in the app for those logs will be replaced. Settings, the schedule and the weekly Paid-to-workers boxes are kept. A backup of your current data downloads first.</p><p class="small mute">Now on this device: ${n('sales')} sales, ${n('expenses')} expenses, ${n('shifts')} shifts, ${n('lottery')} lottery.</p><div class="actions"><button class="btn" data-x="c">Cancel</button><button class="btn danger" data-x="r">Back up and replace</button></div>`,s=>{
    s.querySelector('[data-x=c]').onclick=closeModal;
    s.querySelector('[data-x=r]').onclick=()=>{
      fileDownload(`918-freeman-backup-before-update-${todayISO()}.json`,JSON.stringify(DB));
      const t=Date.now();
      for(const c of ['sales','expenses','lottery','closeouts'])DB[c]=DB[c].map(r=>r.d?r:{id:r.id,d:1,u:t});
      DB.shifts=DB.shifts.map(r=>r.d||(validDate(r.date)&&r.date>e)?r:{id:r.id,d:1,u:t});
      for(const c of ['sales','expenses','shifts','lottery'])for(const r of j[c]){const x={...r,u:t};const i=DB[c].findIndex(y=>y.id===x.id);if(i>=0)DB[c][i]=x;else DB[c].push(x)}
      const a=new Set(bs().accounts||[]);(j.accounts||[]).forEach(x=>{if(!a.has(x))bs().accounts.push(x)});
      bs().schedFrom=addDays(e,1);bs().u=t;
      DB.meta=DB.meta||{};DB.meta.sheetUpdate=j.stamp||todayISO();
      migrateNames();closeModal();touched();toast('Sheet update loaded');genShifts(true);render()};
  });
});
ACT.importData=()=>pickFile('.json,application/json',txt=>{
  let j;try{j=JSON.parse(txt);if(!j.sales||!j.settings)throw 0}catch(e){toast('That is not a store data file','err');return}
  openModal(`<h2>Load this file?</h2><p class="small">${j.sales.length} sales rows, ${(j.expenses||[]).length} expenses, ${(j.shifts||[]).length} shifts.</p><div class="actions"><button class="btn" data-x="c">Cancel</button><button class="btn" data-x="m">Merge with current data</button><button class="btn danger" data-x="r">Replace current data</button></div>`,s=>{
    s.querySelector('[data-x=c]').onclick=closeModal;
    s.querySelector('[data-x=m]').onclick=()=>{DB=mergeDb(DB,ensureShape(j));closeModal();touched();toast('Merged');render()};
    s.querySelector('[data-x=r]').onclick=()=>{DB=ensureShape(j);closeModal();touched();toast('Loaded');render()};
  });
});
ACT.resetDevice=()=>confirmBox('Remove all data from this device? Anything not yet synced will be lost.',async()=>{await kv.set('db',null);await kv.set('archive',null);DB=null;location.reload()},'Clear');

/* ===== first run ===== */
function welcome(){
  document.body.innerHTML=`<div class="welcome"><div class="card"><div class="hd"><h1>918 Freeman</h1></div><p class="sub">Store manager. Let’s set this device up.</p>
  <h3 style="margin:14px 0 6px">1 · Connect your GitHub data repo</h3><p class="small mute">Private repo that holds <span class="kbd">data.json</span>. Skip this to use only this device.</p>
  <div class="frow"><div class="f"><label>GitHub username</label><input type="text" id="gh_owner" autocapitalize="none" autocomplete="off"></div><div class="f"><label>Repository</label><input type="text" id="gh_repo" autocapitalize="none" placeholder="918-freeman-data" autocomplete="off"></div></div>
  <div class="frow"><div class="f"><label>Branch</label><input type="text" id="gh_branch" value="main" autocapitalize="none"></div><div class="f"><label>Access token</label><input type="password" id="gh_token" autocomplete="off" placeholder="github_pat_…"></div></div>
  <h3 style="margin:10px 0 6px">2 · Starter data (first time only)</h3><p class="small mute">If the repo has no <span class="kbd">data.json</span> yet, choose the <span class="kbd">data.json</span> file that came with this app.</p>
  <div class="actions" style="justify-content:flex-start"><button class="btn" id="w_file">Choose data.json…</button><span id="w_fn" class="small mute"></span></div>
  <div class="actions"><button class="btn" id="w_empty" title="For a brand-new store with no history">Start empty</button><span class="sp"></span><button class="btn pri" id="w_go">Continue</button></div><div id="w_msg" class="small neg" style="margin-top:8px"></div></div></div>`;
  let starter=null;
  $('#w_file').onclick=()=>pickFile('.json,application/json',(t,f)=>{try{const j=JSON.parse(t);if(!j.sales)throw 0;starter=j;$('#w_fn').textContent=f.name+' · '+j.sales.length+' sales rows'}catch(e){$('#w_msg').textContent='That file is not store data.'}});
  $('#w_empty').onclick=async()=>{if(!confirm('Start with an empty store on this device? Choose this only for a brand-new store. If you already have data in GitHub, press Cancel and fill in the connection fields instead.'))return;DB=ensureShape(emptyDb());CFG.dirty=false;saveCfg();await kv.set('db',DB);start()};
  $('#w_go').onclick=async()=>{
    const msg=$('#w_msg');msg.textContent='';
    const g={owner:$('#gh_owner').value.trim(),repo:$('#gh_repo').value.trim(),branch:$('#gh_branch').value.trim()||'main',token:$('#gh_token').value.trim()};
    const useGh=g.owner||g.repo||g.token;
    let data=null;
    if(useGh){
      if(!g.owner||!g.repo||!g.token){msg.textContent='Fill in all four GitHub fields, or leave them all empty.';return}
      CFG.gh=g;saveCfg();$('#w_go').disabled=true;$('#w_go').textContent='Connecting…';
      try{const rf=await ghGetFile(DATA_PATH);if(rf)data=ensureShape(JSON.parse(rf.text))}
      catch(e){delete CFG.gh;saveCfg();$('#w_go').disabled=false;$('#w_go').textContent='Continue';msg.textContent=e.status===401?'GitHub rejected the token.':e.status===404?'Repo or branch not found (check spelling and token access).':'Could not reach GitHub: '+e.message;return}
    }
    if(!data){if(starter)data=ensureShape(starter);else if(!useGh){msg.textContent='Choose the starter data file, or connect a repo that already has data.json.';return}else{msg.textContent='That repo has no data.json yet. Choose the starter data.json file above and press Continue.';$('#w_go').disabled=false;$('#w_go').textContent='Continue';return}}
    DB=data;CFG.dirty=!!starter&&!ghReady()?false:true;saveCfg();await kv.set('db',DB);start();
  };
}
function start(){shell();if(!location.hash)location.hash='#/today';render();setSync(ghReady()?'dirty':'off',ghReady()?'Connecting…':'Saved on this device');if(ghReady())syncNow()}
async function boot(){
  loadCfg();applyTheme();
  try{DB=await kv.get('db')}catch(e){DB=null}
  if(!DB){welcome();return}
  ensureShape(DB);start();
  window.addEventListener('online',()=>syncNow());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ghReady())syncNow()});
  setInterval(()=>{if(!document.hidden&&ghReady()&&!document.querySelector('.modal.open'))syncNow()},90000);
}
document.addEventListener('DOMContentLoaded',()=>{boot();if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})});
