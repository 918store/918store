'use strict';
const VIEWS={},AFTER={},FORM={};
const lastOf=(coll,key)=>{const rs=live(coll).filter(r=>r[key]);return rs.length?rs.sort((a,b)=>(b.u||0)-(a.u||0))[0][key]:''};

/* ===== forms ===== */
function crud(coll,title,fields,rec,defaults,opts={}){
  const r=rec||{id:uid(coll[0]),...defaults};
  openForm({title:(rec?'Edit ':'Add ')+title,fields,rec:r,preview:opts.preview,onChange:opts.onChange,
    onSave:v=>{const n={...r,...v};if(opts.beforeSave&&opts.beforeSave(n)===false)return false;upsert(coll,n);toast('Saved');render()},
    onDelete:rec?()=>{remove(coll,r.id);render()}:null});
}
FORM.sales=rec=>{
  const c=calc();const s=bs();
  const arch=rec&&(rec.un!=null||rec.src==='archive'),raw=rec&&rec.imp&&rec.src==='raw';
  const cashiers=[...new Set([...s.cashiers,rec&&rec.cashier].filter(Boolean))];
  const fields=[{k:'date',label:'Date',t:'date'},{k:'cashier',label:'Cashier',t:'select',opts:cashiers,hint:cashiers.length?'':'No cashiers yet. Add names in Settings → Names & accounts first.'},
    {k:'cash',label:arch?'Cash sales (reported)':'Cash counted',t:'num',half:true,hint:arch?'':'What is left after paying expenses from the register'},{k:'card',label:'Card',t:'num',half:true,hint:'Before the card charge'},
    {k:'ebt',label:'EBT',t:'num',hint:'Enter 0 for a payment type with no sales'}];
  if(rec&&rec.un!=null)fields.push({k:'un',label:'Card + EBT (combined, older record)',t:'num'});
  if(raw)fields.push({k:'regExp',label:'Register expenses (imported)',t:'num'});
  fields.push({k:'note',label:'Notes',t:'area'});
  const logReg=(d,ca)=>sum(c.exps.filter(e=>e.st==='OK'&&e.paid==='Cash Register'&&e.date===d&&e.cashier===ca).map(e=>e.amount));
  crud('sales','sales entry',fields,rec,{date:UI.date,cashier:CFG.lastCashier||'',src:'app'},{
    preview:v=>{const reg=(v.regExp||0)+(v.date&&v.cashier?logReg(v.date,v.cashier):0);return `<div><span>Card charge (${(s.cardRate*100).toFixed(1)}%)</span><b>${fm(isNum(v.card)?r2(v.card*s.cardRate):null,'—')}</b></div><div><span>Register expenses</span><b>${fm(reg)}</b></div><div><span>Cash sales</span><b>${isNum(v.cash)?fm(r2(v.cash+reg)):'—'}</b></div><div class="small mute">Register expenses come from Expense Log entries paid with “Cash Register” by this cashier on this date.</div>`},
    beforeSave:n=>{if(n.cashier)CFG.lastCashier=n.cashier;saveCfg();if(n.date)UI.date=n.date;if(!n.date||!n.cashier||![n.cash,n.card,n.ebt].every(isNum)&&!(isNum(n.cash)&&isNum(n.un)))toast('Saved – needs review (some fields are missing)')}});
};
FORM.expenses=rec=>{
  const s=bs();const accts=[...new Set([...s.accounts,rec&&rec.account].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const fields=[{k:'date',label:'Date',t:'date',half:true},{k:'amount',label:'Amount',t:'num',half:true,hint:'Use a negative amount for a refund'},
    {k:'account',label:'Account',t:'account',opts:accts,hint:'Pick from the list or type a new one'},
    {k:'paid',label:'Paid with',t:'select',opts:s.paidWith,half:true,ctl:true},
    {k:'cashier',label:'Cashier (whose register paid)',t:'select',opts:s.cashiers,hint:s.cashiers.length?'':'No cashiers yet. Add names in Settings first.',half:true,show:v=>v.paid==='Cash Register'},
    {k:'note',label:'Vendor / receipt / notes',t:'area'}];
  crud('expenses','expense',fields,rec,{date:UI.date,paid:CFG.lastPaid||'Cash Register',cashier:CFG.lastCashier||''},{
    beforeSave:n=>{if(n.paid!=='Cash Register')n.cashier=n.cashier||'';if(n.paid)CFG.lastPaid=n.paid;saveCfg();if(n.date)UI.date=n.date;
      if(n.account&&!s.accounts.includes(n.account)){setSettings(x=>x.accounts.push(n.account));toast('Added new account: '+n.account)}}});
};
FORM.shifts=rec=>{
  const s=bs();const emps=[...new Set([...s.employees,rec&&rec.emp].filter(Boolean))];
  const lastRate=e=>{const r=calc().shifts.filter(x=>x.emp===e&&isNum(x.rate)).sort((a,b)=>b.date<a.date?-1:1)[0];return r?r.rate:null};
  const fields=[{k:'date',label:'Shift date',t:'date',hint:'Use the date the shift started'},{k:'emp',label:'Employee',t:'select',opts:emps,hint:emps.length?'':'No employees yet. Add names in Settings → Names & accounts first.'},
    {k:'in',label:'Clock in',t:'time',half:true},{k:'out',label:'Clock out',t:'time',half:true},
    {k:'rate',label:'Rate / hr',t:'num',half:true,hint:'Entered per shift so a raise leaves earlier pay intact'},{k:'ded',label:'Deduction',t:'num',half:true,hint:'Amount withheld / advanced'},
    {k:'hrs',label:'Hours (only if no clock times)',t:'num'},{k:'note',label:'Notes',t:'area'}];
  crud('shifts','shift',fields,rec,{date:UI.date},{
    onChange:(v,k)=>{if(k==='emp'&&v.emp&&!isNum(v.rate)){const r=lastRate(v.emp);if(r!=null){v.rate=r;const el=document.getElementById('ff_rate');if(el)el.value=r}}},
    preview:v=>{const h=shiftHours(v);const g=isNum(h)&&isNum(v.rate)?r2(h*v.rate):null;return `<div><span>Hours</span><b>${isNum(h)?fn(h):'—'}</b></div><div><span>Gross pay</span><b>${fm(g,'—')}</b></div><div><span>Payout</span><b>${g==null?'—':fm(r2(g-(v.ded||0)))}</b></div><div class="small mute">Use 12:00 AM for midnight.</div>`},
    beforeSave:n=>{if(n.date)UI.date=n.date;if(!n.ded)n.ded=0}});
};
FORM.closeouts=rec=>crud('closeouts','register report',[{k:'date',label:'Date',t:'date'},{k:'cash',label:'Cash sales',t:'num',half:true},{k:'card',label:'Card sales',t:'num',half:true,hint:'Before the card charge'},{k:'ebt',label:'EBT sales',t:'num'},{k:'note',label:'Notes',t:'area'}],rec,{date:UI.date});
FORM.lottery=rec=>{const L=bs().lotteryLabels;crud('lottery','lottery day',[{k:'date',label:'Date',t:'date'},{k:'a',label:L[0],t:'num',half:true},{k:'b',label:L[1],t:'num',half:true},{k:'note',label:'Notes',t:'area'}],rec,{date:UI.date})};
FORM.bank=rec=>crud('bank','bank deposit',[{k:'date',label:'Date',t:'date'},{k:'amount',label:'Deposit amount',t:'num'},{k:'note',label:'Notes',t:'area'}],rec,{date:UI.date});
FORM.suppliers=rec=>crud('suppliers','delivery day',[{k:'day',label:'Day',t:'select',opts:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Garbage','Boxes']},{k:'supplier',label:'Supplier / note',t:'text'}],rec,{});
FORM.contacts=rec=>crud('contacts','supplier contact',[{k:'name',label:'Supplier',t:'text'},{k:'cust',label:'Customer #',t:'text',half:true},{k:'contact',label:'Contact name',t:'text',half:true},{k:'orderPhone',label:'Order phone',t:'text',half:true},{k:'phone',label:'Company phone',t:'text',half:true}],rec,{});
FORM.deli=rec=>crud('deli','build-out cost',[{k:'desc',label:'Description',t:'text'},{k:'amount',label:'Amount',t:'num'}],rec,{});
FORM.auction=rec=>crud('auction','auction lot',[{k:'lot',label:'Lot #',t:'text',half:true},{k:'bid',label:'Bid',t:'num',half:true},{k:'desc',label:'Description',t:'text'},{k:'total',label:'Total with fees',t:'num'}],rec,{});
ACT.add=d=>FORM[d.coll]();
ACT.edit=d=>{const r=DB[d.coll].find(x=>x.id===d.id);if(r)FORM[d.coll](r)};
const fab=coll=>`<button class="fab" data-act="add" data-coll="${coll}" aria-label="Add entry">+</button>`;

/* ===== TODAY ===== */
function monthGrid(d){
  const y=+d.slice(0,4),m=+d.slice(5,7);const first=new Date(y,m-1,1).getDay();const n=eom(y,m);const c=calc();
  const mark={};
  for(const [rows] of [[c.sales],[c.exps],[c.shifts]])for(const r of rows)if(validDate(r.date)&&r.date.startsWith(d.slice(0,7))){const k=r.date;mark[k]=r.st&&r.st!=='OK'?'warn':(mark[k]||'ok')}
  let h='<div class="cal">'+DOW.map(x=>`<div class="dw">${x}</div>`).join('');
  for(let i=0;i<first;i++)h+='<button class="empty" tabindex="-1"></button>';
  for(let i=1;i<=n;i++){const k=`${y}-${p2(m)}-${p2(i)}`;h+=`<button data-act="pickday" data-d="${k}" class="${k===UI.date?'sel':''} ${k===todayISO()?'tod':''}">${i}<span class="dot ${mark[k]||''}"></span></button>`}
  return h+'</div>';
}
ACT.pickday=d=>{UI.date=d.d;RESTORE_SCROLL=true;render()};
ACT.day=d=>{UI.date=addDays(UI.date,+d.n);render()};
ACT.setday=d=>{UI.date=d.d==='today'?todayISO():d.d;render()};
ACT.mon=d=>{const x=dObj(UI.date);x.setMonth(x.getMonth()+(+d.n),1);UI.date=iso(x);render()};
ACT.jump=d=>{const t={sales:UI.sales,expenses:UI.exp,shifts:UI.shifts}[d.log];t.y='';t.m='';t.st='review';t.q='';if(d.log==='expenses')UI.exp.mode='log';location.hash='#/'+d.log};
VIEWS.today=()=>{
  const d=UI.date,c=calc(),x=c.day[d];
  const cnt=(rows)=>({ok:rows.filter(r=>r.date===d&&r.st==='OK').length,rev:rows.filter(r=>r.date===d&&r.st&&r.st!=='OK').length});
  const bad=rows=>rows.filter(r=>r.st&&r.st!=='OK');
  const logs=[['Sales','sales',c.sales],['Expenses','expenses',c.exps],['Shifts','shifts',c.shifts]];
  const [py,pm]=[+d.slice(0,4),+d.slice(5,7)];const p=periodOf(+d.slice(8));const [ps]=periodRange(py,pm,p);
  const wtd=sumDays(ps,d),mtd=sumDays(`${d.slice(0,7)}-01`,d);
  const dayExp=sum(c.exps.filter(e=>e.st==='OK'&&e.date===d).map(e=>e.amount));
  const clo=c.clos.filter(r=>r.date===d&&r.st==='OK');
  const checkRows=[['Cash','cash'],['Card','card'],['EBT','ebt']];
  const regUnmatched=[...new Set(c.exps.filter(e=>e.st==='OK'&&e.paid==='Cash Register'&&e.date===d&&!(x&&x.cashiers.includes(e.cashier))).map(e=>e.cashier))];
  const totBad=bad(c.sales).length+bad(c.exps).length+bad(c.shifts).length;
  return `
  <div class="pagehead"><div><h1>${esc(dow(d))}, ${esc(fmtDate(d))}</h1><div class="sub">Add entries, check the daily closeout, or open a report.</div></div>
    <div class="bar" style="margin:0"><button class="btn" data-act="day" data-n="-1" aria-label="Previous day">‹</button><input type="date" data-ui="date" value="${d}" style="width:auto"><button class="btn" data-act="day" data-n="1" aria-label="Next day">›</button><button class="btn" data-act="setday" data-d="today">Today</button></div></div>
  ${totBad?`<div class="banner warn"><b>${totBad} entr${totBad===1?'y needs':'ies need'} review.</b> Use the “Jump to first” buttons below.</div>`:''}
  <div class="grid g3" style="margin-bottom:14px">
    <div class="kpi"><div class="l">Sales this day</div><div class="v">${x?fm(x.total):'—'}</div><div class="s">${x?`Cash ${fm(x.cash)} · Card ${fm(x.card)} · EBT ${fm(x.ebt)}${x.un?` · Card+EBT ${fm(x.un)}`:''}`:'No complete sales entries'}</div></div>
    <div class="kpi"><div class="l">Week ${p} to date</div><div class="v">${wtd?fm(wtd.total):'—'}</div><div class="s">${esc(fmtDate(ps))} – ${esc(fmtDate(d))}</div></div>
    <div class="kpi"><div class="l">${esc(MONTHS[pm-1])} to date</div><div class="v">${mtd?fm(mtd.total):'—'}</div><div class="s">Expenses logged today: ${fm(dayExp)}</div></div>
  </div>
  <div class="grid g2">
  <div class="card"><div class="hd"><h2>Log for this date</h2></div>
    <div class="tw"><table><thead><tr><th>Log</th><th class="n">Complete</th><th class="n">Needs review</th><th></th></tr></thead><tbody>
    ${logs.map(([n,k,rows])=>{const q=cnt(rows);return `<tr><td><b>${n}</b></td><td class="n">${q.ok}</td><td class="n">${q.rev?`<span class="pill warn">${q.rev}</span>`:'0'}</td><td class="n"><button class="btn sm pri" data-act="add" data-coll="${k}">+ Add</button></td></tr>`}).join('')}
    </tbody></table></div>
    <div class="small mute" style="margin-top:8px">Sales: one row per cashier per day (enter 0 for a payment type with no sales). Expenses: choose the account first. Shifts: use 12:00 AM for midnight.</div></div>
  <div class="card"><div class="hd"><h2>Pick a date</h2><div class="bar" style="margin:0"><button class="btn sm" data-act="mon" data-n="-1">‹</button><b>${esc(MONTHS[pm-1])} ${py}</b><button class="btn sm" data-act="mon" data-n="1">›</button></div></div>${monthGrid(d)}
    <div class="legend small"><span><i style="background:var(--ok)"></i>complete entries</span><span><i style="background:var(--ebt)"></i>needs review</span></div></div>
  </div>
  <div class="grid g2">
  <div class="card"><h2>Unfinished entries</h2><div class="tw"><table><thead><tr><th>Log</th><th class="n">Without a date</th><th class="n">All unfinished</th><th></th></tr></thead><tbody>
    ${logs.map(([n,k,rows])=>{const b=bad(rows);return `<tr><td><b>${n}</b></td><td class="n">${b.filter(r=>!r.date).length}</td><td class="n">${b.length}</td><td class="n">${b.length?`<button class="btn sm" data-act="jump" data-log="${k}">Jump to first</button>`:''}</td></tr>`}).join('')}</tbody></table></div></div>
  <div class="card"><h2>Daily sales check</h2>
    ${clo.length===1?`<div class="tw"><table><thead><tr><th>Payment</th><th class="n">Tracker gross</th><th class="n">Register report</th><th class="n">Difference</th></tr></thead><tbody>${checkRows.map(([l,k])=>{const t=x?x[k]:null,rg=clo[0][k],df=isNum(t)&&isNum(rg)?r2(t-rg):null;return `<tr><td>${l}</td><td class="n">${fm(t,'—')}</td><td class="n">${fm(rg)}</td><td class="n ${df?(Math.abs(df)>0.005?'neg':'pos'):''}">${df==null?'':fm(df)}</td></tr>`}).join('')}</tbody></table></div><div class="small mute" style="margin-top:6px">Difference = tracker total minus register report. Older 2026 records combined some card and EBT sales.</div>`
    :`<div class="empty" style="padding:12px">${c.clos.filter(r=>r.date===d).length>1?'This date has more than one register report. Fix the duplicate in Register report.':'No register report for this date yet.'}<br><button class="btn sm" style="margin-top:8px" data-act="add" data-coll="closeouts">+ Add register report</button></div>`}
    <h3 style="margin-top:14px">Unmatched register expenses</h3>
    <div class="small" style="margin-top:4px">${regUnmatched.length?`<span class="pill warn">${esc(regUnmatched.join(', '))}</span> paid expenses from the register but have no complete sales row on this date.`:'<span class="pill ok">All matched</span>'}</div></div>
  </div>
  <div class="card"><h2>Reports</h2><div class="tiles">
    ${['analytics|Sales analytics|Weekly & monthly sales','expenses|Expense review|By month & account','payroll|Payroll review|Weekly pay periods','balance|Balance sheet|Profit by month','calendar|Calendar|Periods','settings|Names & accounts|Lists & sync'].map(s=>{const [id,t,sm]=s.split('|');return `<a class="tile" href="#/${id}">${t}<small>${sm}</small></a>`}).join('')}</div></div>`;
};

/* ===== SALES ===== */
function logFilter(rows,F,opts={}){
  const q=(F.q||'').toLowerCase();
  return rows.filter(r=>(!F.y&&!F.m?true:(r.date?inRange(r.date,F.y,F.m):false))||(!r.date&&F.st==='review')).filter(r=>!F.st?true:F.st==='review'?(r.st&&r.st!=='OK'):F.st==='ok'?r.st==='OK':true).filter(r=>!q||JSON.stringify(Object.values(r)).toLowerCase().includes(q));
}
VIEWS.sales=()=>{
  const F=UI.sales,c=calc();
  let rows=logFilter(c.sales,F).filter(r=>!F.cashier||r.cashier===F.cashier).sort((a,b)=>(b.date||'9999').localeCompare(a.date||'9999')||(a.cashier||'').localeCompare(b.cashier||''));
  const ok=rows.filter(r=>r.st==='OK');
  const T={cash:sum(ok.map(r=>r.cashSales)),card:sum(ok.map(r=>r.card)),ebt:sum(ok.map(r=>r.ebt)),un:sum(ok.map(r=>r.un)),chg:sum(ok.map(r=>r.charge))};
  const hasUn=rows.some(r=>r.un!=null);
  const show=rows.slice(0,F.lim);const anyBad=show.some(r=>r.st!=='OK');
  const cashiers=[...new Set(c.sales.map(r=>r.cashier).filter(Boolean))];
  return `<div class="pagehead"><div><h1>Sales log</h1><div class="sub">One row per cashier per day. Cash counted is what’s left after paying expenses from the register; register-paid expenses are added back automatically.</div></div><button class="btn pri" data-act="add" data-coll="sales">+ Add sales</button></div>
  <div class="bar">${yearSel('sales.y',F.y,true)}${monthSel('sales.m',F.m,true)}${selHtml('Cashier','sales.cashier',[['','All'],...cashiers],F.cashier)}${selHtml('Status','sales.st',[['','All'],['review','Needs review'],['ok','OK only']],F.st)}<label>Search<input type="search" data-ui="sales.q" value="${esc(F.q)}" placeholder="name, note…"></label></div>
  <div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Gross sales (OK rows)</div><div class="v">${fm(r2(T.cash+T.card+T.ebt+T.un))}</div><div class="s">${ok.length} rows</div></div><div class="kpi"><div class="l">Cash sales</div><div class="v">${fm(r2(T.cash))}</div></div><div class="kpi"><div class="l">Card · EBT${hasUn?' · Combined':''}</div><div class="v" style="font-size:19px">${fm(r2(T.card))} · ${fm(r2(T.ebt))}${hasUn?' · '+fm(r2(T.un)):''}</div><div class="s">Card charge est. ${fm(r2(T.chg))}</div></div></div>
  ${rows.length?`<div class="tw"><table class="sticky1"><thead><tr><th>Date</th><th>Cashier</th><th class="n">Cash counted</th><th class="n">Card</th><th class="n">Card charge</th><th class="n">EBT</th>${hasUn?'<th class="n">Card+EBT</th>':''}<th class="n">Reg. expenses</th><th class="n">Cash sales</th>${anyBad?'<th>Status</th>':''}<th>Notes</th></tr></thead><tbody>
  ${show.map(r=>`<tr class="click ${r.st!=='OK'?'miss':''}" data-act="edit" data-coll="sales" data-id="${r.id}"><td>${esc(fmtShort(r.date)||r.date||'—')}</td><td>${esc(r.cashier||'—')}</td><td class="n">${fm(r.cash)}</td><td class="n">${fm(r.card)}</td><td class="n mute">${fm(r.charge)}</td><td class="n">${fm(r.ebt)}</td>${hasUn?`<td class="n">${fm(r.un)}</td>`:''}<td class="n">${fm(r.reg)}</td><td class="n"><b>${fm(r.cashSales)}</b></td>${anyBad?`<td>${statusPill(r.st)}</td>`:''}<td class="wrap small mute">${esc(r.note||'')}</td></tr>`).join('')}
  </tbody></table></div>${rows.length>show.length?`<div class="actions" style="justify-content:center"><button class="btn" data-act="more_rows" data-k="sales">Show ${Math.min(150,rows.length-show.length)} more (${rows.length-show.length} left)</button></div>`:''}`:empty('No sales entries match these filters.')}
  <div class="small mute" style="margin:10px 2px">Rows marked “ALL (archive)” are older daily totals imported from your spreadsheet (cashiers were not tracked separately). Duplicate date + cashier rows are held out of totals until corrected.</div>${fab('sales')}`;
};
ACT.more_rows=d=>{UI[d.k].lim+=150;RESTORE_SCROLL=true;render()};

/* ===== EXPENSES (log + review) ===== */
function expenseReview(F,c){
  const mlist=F.m?[+F.m]:[1,2,3,4,5,6,7,8,9,10,11,12];
  const accts=new Set([...bs().accounts,...Object.keys(DB.archive.acct),...c.exps.map(e=>e.account)].filter(Boolean));
  const rows=[];
  for(const a of accts){
    if(F.acct&&a!==F.acct)continue;
    let arch=0,hasArch=false;if(+F.y===DB.archive.year){for(const m of mlist){const v=archAcct(a,+F.y,m);if(v!=null){arch+=v;hasArch=true}}}
    const logged=sum(c.exps.filter(e=>e.st==='OK'&&e.account===a&&inRange(e.date,F.y,F.m)).map(e=>e.amount));
    const hasLog=c.exps.some(e=>e.st==='OK'&&e.account===a&&inRange(e.date,F.y,F.m));
    if((hasArch||hasLog)&&(F.acct||Math.abs(r2(arch+logged))>=0.005))rows.push({a,arch:hasArch?r2(arch):null,logged:hasLog?r2(logged):null,total:r2(arch+logged)});
  }
  rows.sort((x,y)=>y.total-x.total);
  let archTot=null;if(+F.y===DB.archive.year){let t=0,any=false;for(const m of mlist){const v=DB.archive.monthExp[`${F.y}-${p2(m)}`];if(isNum(v)){t+=v;any=true}}if(any)archTot=r2(t)}
  const accSum=sum(rows.map(r=>r.arch));
  return {rows,archTot,unalloc:archTot!=null&&!F.acct?r2(archTot-accSum):null,total:r2(sum(rows.map(r=>r.total))+(archTot!=null&&!F.acct?Math.max(0,r2(archTot-accSum)):0))};
}
VIEWS.expenses=()=>{
  const F=UI.exp,c=calc();
  const accts=[...new Set([...bs().accounts,...c.exps.map(e=>e.account)].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const seg=`<div class="seg"><button class="${F.mode==='log'?'on':''}" data-act="expmode" data-m="log">Expense log</button><button class="${F.mode==='review'?'on':''}" data-act="expmode" data-m="review">Review by account</button></div>`;
  const head=`<div class="pagehead"><div><h1>Expenses</h1><div class="sub">Choose Cash Register if the money came out of the register. Use a negative amount for a refund.</div></div><button class="btn pri" data-act="add" data-coll="expenses">+ Add expense</button></div><div class="bar">${seg}</div>`;
  const filt=`<div class="bar">${yearSel('exp.y',F.y,true)}${monthSel('exp.m',F.m,true)}${selHtml('Account','exp.acct',[['','All accounts'],...accts],F.acct)}${F.mode==='log'?selHtml('Status','exp.st',[['','All'],['review','Needs review'],['ok','OK only']],F.st)+`<label>Search<input type="search" data-ui="exp.q" value="${esc(F.q)}" placeholder="vendor, note…"></label>`:''}</div>`;
  if(F.mode==='review'){
    const R=expenseReview(F,c);
    return head+filt+`<div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Total shown</div><div class="v">${fm(R.total)}</div><div class="s">${F.m?MONTHS[F.m-1]+' ':''}${F.y||'all years'}${F.acct?' · '+esc(F.acct):''}</div></div><div class="kpi"><div class="l">From original records</div><div class="v">${fm(R.archTot,'—')}</div><div class="s">${+F.y===DB.archive.year?'Imported monthly totals':'Only 2026 has original records'}</div></div><div class="kpi"><div class="l">Logged in this app</div><div class="v">${fm(sum(R.rows.map(r=>r.logged)))}</div></div></div>
    ${R.rows.length?`<div class="tw"><table class="hl"><thead><tr><th>Account</th><th class="n">Original records</th><th class="n">Logged</th><th class="n">Total</th></tr></thead><tbody>${R.rows.map(r=>`<tr><td>${esc(r.a)}</td><td class="n">${fm(r.arch)}</td><td class="n">${fm(r.logged)}</td><td class="n"><b>${fm(r.total)}</b></td></tr>`).join('')}${R.unalloc>0.005?`<tr><td class="mute">Unallocated (in monthly totals, not by account)</td><td class="n">${fm(R.unalloc)}</td><td class="n"></td><td class="n">${fm(R.unalloc)}</td></tr>`:''}</tbody><tfoot><tr><td>Total</td><td class="n">${fm(R.archTot,'')}</td><td class="n">${fm(sum(R.rows.map(r=>r.logged)))}</td><td class="n">${fm(R.total)}</td></tr></tfoot></table></div>`:empty('No expenses for this selection.')}${fab('expenses')}`;
  }
  let rows=logFilter(c.exps,F).filter(r=>!F.acct||r.account===F.acct).sort((a,b)=>(b.date||'9999').localeCompare(a.date||'9999'));
  const ok=rows.filter(r=>r.st==='OK');const show=rows.slice(0,F.lim);const anyBad=show.some(r=>r.st!=='OK');
  return head+filt+`<div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Logged total (OK)</div><div class="v">${fm(r2(sum(ok.map(r=>r.amount))))}</div><div class="s">${ok.length} purchases</div></div><div class="kpi"><div class="l">Paid from register</div><div class="v">${fm(r2(sum(ok.filter(r=>r.paid==='Cash Register').map(r=>r.amount))))}</div></div><div class="kpi"><div class="l">Needs review</div><div class="v">${rows.filter(r=>r.st&&r.st!=='OK').length}</div></div></div>
  ${rows.length?`<div class="tw"><table class="sticky1"><thead><tr><th>Date</th><th>Account</th><th class="n">Amount</th><th>Paid with</th><th>Cashier</th>${anyBad?'<th>Status</th>':''}<th>Notes</th></tr></thead><tbody>${show.map(r=>`<tr class="click ${r.st!=='OK'?'miss':''}" data-act="edit" data-coll="expenses" data-id="${r.id}"><td>${esc(fmtShort(r.date)||'—')}</td><td>${esc(r.account||'—')}</td><td class="n"><b>${fm(r.amount)}</b></td><td>${esc(r.paid||'')}</td><td>${esc(r.cashier||'')}</td>${anyBad?`<td>${statusPill(r.st)}</td>`:''}<td class="wrap small mute">${esc(r.note||'')}</td></tr>`).join('')}</tbody></table></div>${rows.length>show.length?`<div class="actions" style="justify-content:center"><button class="btn" data-act="more_rows" data-k="exp">Show more (${rows.length-show.length} left)</button></div>`:''}`:empty('No expenses match these filters.')}
  <div class="small mute" style="margin:10px 2px">2026 totals before December come from your original monthly records and appear in “Review by account” and the Balance sheet. Individual purchases from December on are in this log.</div>${fab('expenses')}`;
};
ACT.expmode=d=>{UI.exp.mode=d.m;render()};

/* ===== SHIFTS ===== */
VIEWS.shifts=()=>{
  const F=UI.shifts,c=calc();
  let rows=logFilter(c.shifts,F).filter(r=>!F.emp||r.emp===F.emp).sort((a,b)=>(b.date||'9999').localeCompare(a.date||'9999')||(a.emp||'').localeCompare(b.emp||''));
  const ok=rows.filter(r=>r.counted);const show=rows.slice(0,F.lim);const anyBad=show.some(r=>r.st!=='OK');
  return `<div class="pagehead"><div><h1>Shift log</h1><div class="sub">One row per shift. Hourly rate is entered per shift so a future raise leaves earlier payroll intact. Hours and pay are calculated.</div></div><button class="btn pri" data-act="add" data-coll="shifts">+ Add shift</button></div>
  <div class="bar">${yearSel('shifts.y',F.y,true)}${monthSel('shifts.m',F.m,true)}${selHtml('Employee','shifts.emp',[['','All'],...bs().employees],F.emp)}${selHtml('Status','shifts.st',[['','All'],['review','Needs review'],['ok','OK only']],F.st)}</div>
  <div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Gross pay</div><div class="v">${fm(r2(sum(ok.map(r=>r.gross))))}</div><div class="s">${ok.length} shifts · ${fn(r2(sum(ok.map(r=>r.h))))} hours</div></div><div class="kpi"><div class="l">Deductions &amp; cash paid</div><div class="v">${fm(r2(sum(ok.map(r=>r.ded||0))))}</div></div><div class="kpi"><div class="l">Payout</div><div class="v">${fm(r2(sum(ok.map(r=>r.payout))))}</div></div></div>
  ${rows.length?`<div class="tw"><table class="sticky1"><thead><tr><th>Date</th><th>Employee</th><th>In</th><th>Out</th><th class="n">Hours</th><th class="n">Rate</th><th class="n">Gross</th><th class="n">Deduction</th><th class="n">Payout</th>${anyBad?'<th>Status</th>':''}</tr></thead><tbody>${show.map(r=>`<tr class="click ${!r.counted?'miss':''}" data-act="edit" data-coll="shifts" data-id="${r.id}"><td>${esc(fmtShort(r.date)||'—')}</td><td>${esc(r.emp||'—')}</td><td>${t12(r.in)}</td><td>${t12(r.out)}</td><td class="n">${fn(r.h)}</td><td class="n">${fm(r.rate)}</td><td class="n">${fm(r.gross)}</td><td class="n">${r.ded?fm(r.ded):''}</td><td class="n ${moneyCls(r.payout)}" ${r.adv?'title="Advance: the deduction is larger than this shift’s pay"':''}><b>${fm(r.payout)}</b></td>${anyBad?`<td>${statusPill(r.st)}</td>`:''}</tr>`).join('')}</tbody></table></div>${rows.length>show.length?`<div class="actions" style="justify-content:center"><button class="btn" data-act="more_rows" data-k="shifts">Show more (${rows.length-show.length} left)</button></div>`:''}`:empty('No shifts match these filters.')}
  <div class="small mute" style="margin:10px 2px">Shifts from Oct 19 to Nov 29 are kept in your original records (see Payroll). When a deduction is larger than the shift’s pay (an advance or weekly deduction), the payout shows negative and is tagged “advance”.</div>${fab('shifts')}`;
};
