'use strict';
const VIEWS={},AFTER={},FORM={};
const lastOf=(coll,key)=>{const rs=live(coll).filter(r=>r[key]);return rs.length?rs.sort((a,b)=>(b.u||0)-(a.u||0))[0][key]:''};

/* ===== forms ===== */
function crud(coll,title,fields,rec,defaults,opts={}){
  const r=rec||{id:uid(coll[0]),...defaults};
  openForm({title:(rec?'Edit ':'Add ')+title,fields,rec:r,preview:opts.preview,onChange:opts.onChange,
    onSave:v=>{const n={...r,...v};if(opts.beforeSave&&opts.beforeSave(n)===false)return false;upsert(coll,n);if(opts.afterSave)opts.afterSave(n);toast('Saved');render()},
    onDelete:rec?()=>{remove(coll,r.id);if(opts.afterDelete)opts.afterDelete(r);render()}:null});
}
FORM.sales=rec=>{
  const c=calc();const s=bs();
  const arch=rec&&(rec.un!=null||rec.src==='archive'),raw=rec&&rec.imp&&rec.src==='raw';
  const cashiers=[...new Set([...s.cashiers,rec&&rec.cashier].filter(Boolean))];
  const fields=[{k:'date',label:'Date',t:'date'},{k:'cashier',label:'Cashier',t:'select',opts:cashiers,hint:cashiers.length?'':'No cashiers yet. Add names in Settings → Names & accounts first.'},
    {k:'cash',label:arch?'Cash sales (reported)':'Cash on hand',t:'num',half:true,hint:arch?'':'Cash counted in the drawer, after expenses were paid out of it'},{k:'card',label:'Card',t:'num',half:true,hint:'Before the card charge'},
    {k:'ebt',label:'EBT',t:'num',hint:'Enter 0 for a payment type with no sales'}];
  if(!arch)fields.splice(2,0,{k:'co',t:'cashouts',label:'Cash out (money taken from the drawer)',hint:'Each line is also added to the Expenses log (cash-paid expense) or to the worker’s payroll deduction. Formulas like =20+15 work.'});
  if(rec&&rec.un!=null)fields.push({k:'un',label:'Card + EBT (combined, older record)',t:'num'});
  if(raw)fields.push({k:'regExp',label:'Register expenses (imported)',t:'num'});
  fields.push({k:'note',label:'Notes',t:'area'});
  const logReg=(d,ca)=>sum(c.exps.filter(e=>e.st==='OK'&&e.paid==='Cash Register'&&e.date===d&&e.cashier===ca&&!(rec&&e.src===rec.id)).map(e=>e.amount))+sum(c.shifts.filter(e=>e.st==='OK'&&e.dmode==='Cash Register'&&e.date===d&&e.cashier===ca&&!(rec&&e.src===rec.id)).map(e=>e.ded));
  const coSum=v=>r2(sum((v.co||[]).filter(l=>l.who&&isNum(l.amt)).map(l=>l.amt)));
  crud('sales','sales entry',fields,rec,{date:UI.date,cashier:CFG.lastCashier||'',src:'app'},{
    preview:v=>{const reg=r2((v.regExp||0)+(v.date&&v.cashier?logReg(v.date,v.cashier):0)+coSum(v));const cashT=isNum(v.cash)?r2(v.cash+reg):null;const ce=r2((v.card||0)+(v.ebt||0)+(v.un||0));const row=(l,x,b)=>`<div><span>${l}</span>${b?'<b>':'<span>'}${x}${b?'</b>':'</span>'}</div>`;return row('Cash out (paid from register)',fm(reg),0)+row('Cash on hand',fm(v.cash,'—'),0)+row('Cash total',fm(cashT,'—'),1)+row('Card',fm(v.card,'—'),0)+row('EBT',fm(v.ebt,'—'),0)+row('Card + EBT total',fm(isNum(v.card)||isNum(v.ebt)||isNum(v.un)?ce:null,'—'),1)+row('All total',cashT==null?'—':fm(r2(cashT+ce)),1)+`<div><span>Card charge (${(s.cardRate*100).toFixed(1)}%)</span><b>${fm(isNum(v.card)?r2(v.card*s.cardRate):null,'—')}</b></div><div class="small mute">Cash out = the cash out lines above plus any other register-paid expenses or deductions logged for this cashier and date. You can type formulas like =20+15.5 in any number box.</div>`},
    afterSave:n=>syncCashOuts(n),afterDelete:r=>syncCashOuts({...r,co:[]}),
    beforeSave:n=>{if(n.cashier)CFG.lastCashier=n.cashier;n.co=(n.co||[]).filter(l=>l.who||isNum(l.amt));saveCfg();if(n.date)UI.date=n.date;if(!n.date||!n.cashier||![n.cash,n.card,n.ebt].every(isNum)&&!(isNum(n.cash)&&isNum(n.un)))toast('Saved – needs review (some fields are missing)')}});
};
const zelleLimit=()=>isNum(bs().zelleLimit)?bs().zelleLimit:10000;
const zelleMonth=(y,m,skipId)=>r2(sum(calc().exps.filter(e=>e.st==='OK'&&e.paid==='Zelle'&&e.id!==skipId&&e.date.startsWith(`${y}-${p2(m)}`)).map(e=>e.amount)));
const zelleCard=(y,m)=>{const L=zelleLimit(),u=zelleMonth(y,m),left=r2(L-u),pc=Math.max(0,Math.min(100,u/L*100));const st=u>=L?'bad':u>=L*0.8?'warn':'ok';
  return `<div class="card zelle ${st}"><div class="hd"><h2>Zelle this month: ${MONTHS[m-1]} ${y}</h2><b>${fm(u)} of ${fm(L)}</b></div><div class="zbar"><span style="width:${pc}%"></span></div><div class="small">${u>=L?`<b>Limit reached.</b> Over by ${fm(-left)}. Stop using Zelle until ${MONTHS[m%12]} 1.`:`<b>${fm(left)} left</b> before the ${fm(L)} monthly limit.${st==='warn'?' Getting close, think about paying the next bills another way.':''}`}</div></div>`};
FORM.expenses=rec=>{
  const s=bs();const accts=[...new Set([...s.accounts,rec&&rec.account].filter(Boolean).map(canon))].sort((a,b)=>a.localeCompare(b));
  const fields=[{k:'date',label:'Date',t:'date',half:true},{k:'amount',label:'Amount',t:'num',half:true,hint:'Use a negative amount for a refund'},
    {k:'account',label:'Account',t:'account',opts:accts,hint:'Pick from the list or type a new one'},
    {k:'paid',label:'Paid with',t:'select',opts:s.paidWith,half:true,ctl:true},
    {k:'cashier',label:'Cashier (whose register paid)',t:'select',opts:[...s.cashiers,'OTHER'],hint:'Pick OTHER if no cashier was involved',half:true,show:v=>v.paid==='Cash Register'},
    {k:'note',label:'Vendor / receipt / notes',t:'area'}];
  crud('expenses','expense',fields,rec,{date:UI.date,paid:CFG.lastPaid||'Cash Register',cashier:CFG.lastCashier||''},{
    preview:v=>{if(v.paid!=='Zelle'||!validDate(v.date))return '';const y=+v.date.slice(0,4),m=+v.date.slice(5,7),L=zelleLimit(),t=r2(zelleMonth(y,m,rec&&rec.id)+(v.amount||0)),bad=t>L;return `<div><span>Zelle total for ${MONTHS[m-1]} with this</span><b class="${bad?'neg':''}">${fm(t)} / ${fm(L)}</b></div><div class="small ${bad?'neg':'mute'}">${bad?'This puts you over the monthly Zelle limit by '+fm(r2(t-L))+'.':fm(r2(L-t))+' left this month.'}</div>`},
    beforeSave:n=>{n.account=canon(n.account);if(n.paid!=='Cash Register')n.cashier=n.cashier||'';if(n.paid)CFG.lastPaid=n.paid;saveCfg();if(n.date)UI.date=n.date;
      if(n.account&&!s.accounts.map(canon).includes(n.account)){setSettings(x=>x.accounts.push(n.account));toast('Added new account: '+n.account)}}});
};
FORM.shifts=(rec,dflt)=>{
  const s=bs();const emps=[...new Set([...s.employees,rec&&rec.emp].filter(Boolean))];
  const lastRate=e=>{const r=calc().shifts.filter(x=>x.emp===e&&isNum(x.rate)).sort((a,b)=>b.date<a.date?-1:1)[0];return r?r.rate:null};
  const fields=[{k:'date',label:'Shift date',t:'date',hint:'Use the date the shift started'},{k:'emp',label:'Employee',t:'select',opts:emps,hint:emps.length?'':'No employees yet. Add names in Settings → Names & accounts first.'},
    {k:'in',label:'Clock in',t:'time',half:true},{k:'out',label:'Clock out',t:'time',half:true},
    {k:'rate',label:'Rate / hr',t:'num',half:true,hint:'Entered per shift so a raise leaves earlier pay intact'},{k:'ded',label:'Deduction',t:'num',half:true,ctl:true,hint:'Cash already paid to them / withheld'},{k:'dmode',label:'Deduction paid from',t:'select',opts:['Other cash','Cash Register'],half:true,ctl:true,show:v=>v.ded>0,hint:'Cash Register counts as Cash out in Sales'},{k:'cashier',label:'Cashier (whose register)',t:'select',opts:[...s.cashiers,'OTHER'],half:true,show:v=>v.ded>0&&v.dmode==='Cash Register'},
    {k:'hrs',label:'Hours (only if no clock times)',t:'num'},{k:'note',label:'Notes',t:'area'}];
  crud('shifts','shift',fields,rec,{date:UI.date,...(dflt||{})},{
    onChange:(v,k)=>{if(k==='emp'&&v.emp&&!isNum(v.rate)){const r=lastRate(v.emp);if(r!=null){v.rate=r;const el=document.getElementById('ff_rate');if(el)el.value=r}}},
    preview:v=>{const h=shiftHours(v);const g=isNum(h)&&isNum(v.rate)?r2(h*v.rate):null;return `<div><span>Hours</span><b>${isNum(h)?fn(h):'—'}</b></div><div><span>Gross pay</span><b>${fm(g,'—')}</b></div><div><span>Payout</span><b>${g==null?'—':fm(r2(g-(v.ded||0)))}</b></div><div class="small mute">Use 12:00 AM for midnight.${v.ded>0?` Deduction paid from: ${esc(v.dmode||'Other cash')}${v.dmode==='Cash Register'?' (counts in Cash out for that cashier and day)':''}.`:''}</div>`},
    beforeSave:n=>{if(n.date)UI.date=n.date;if(!n.ded){n.ded=0;delete n.dmode;delete n.cashier}else if(!n.dmode)n.dmode='Other cash';if(n.dmode!=='Cash Register')delete n.cashier;delete n.auto}});
};
FORM.closeouts=rec=>crud('closeouts','register report',[{k:'date',label:'Date',t:'date'},{k:'cash',label:'Cash sales',t:'num',half:true},{k:'card',label:'Card sales',t:'num',half:true,hint:'Before the card charge'},{k:'ebt',label:'EBT sales',t:'num'},{k:'note',label:'Notes',t:'area'}],rec,{date:UI.date});
FORM.lottery=rec=>{const L=bs().lotteryLabels;crud('lottery','lottery day',[{k:'date',label:'Date',t:'date'},{k:'a',label:L[0],t:'num',half:true},{k:'b',label:L[1],t:'num',half:true},{k:'note',label:'Notes',t:'area'}],rec,{date:UI.date})};
FORM.suppliers=rec=>crud('suppliers','delivery day',[{k:'day',label:'Day',t:'select',opts:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Garbage','Boxes']},{k:'supplier',label:'Supplier / note',t:'text'}],rec,{});
FORM.contacts=rec=>crud('contacts','supplier contact',[{k:'name',label:'Supplier',t:'text'},{k:'cust',label:'Customer #',t:'text',half:true},{k:'contact',label:'Contact name',t:'text',half:true},{k:'orderPhone',label:'Order phone',t:'text',half:true},{k:'phone',label:'Company phone',t:'text',half:true}],rec,{});
FORM.deli=rec=>crud('deli','build-out cost',[{k:'desc',label:'Description',t:'text'},{k:'amount',label:'Amount',t:'num'}],rec,{});
FORM.auction=rec=>crud('auction','auction lot',[{k:'lot',label:'Lot #',t:'text',half:true},{k:'bid',label:'Bid',t:'num',half:true},{k:'desc',label:'Description',t:'text'},{k:'total',label:'Total with fees',t:'num'}],rec,{});
ACT.add=d=>FORM[d.coll]();
/* each cash-out line on a sales entry becomes a real expense (paid from the register) or a payroll deduction, so it shows up on Expenses, Payroll, Shifts and the cashier's Cash out */
function syncCashOuts(sale){
  const keep=new Set();
  (sale.co||[]).forEach((l,i)=>{if(!l.who||!isNum(l.amt)||!l.amt||!validDate(sale.date))return;
    const id=`co-${sale.id}-${i}`;keep.add(id);
    const tag='Cash out from sales entry ('+sale.cashier+')';
    if(l.kind==='pay')upsert('shifts',{id,date:sale.date,emp:l.who,in:null,out:null,hrs:0,rate:0,ded:l.amt,dmode:'Cash Register',cashier:sale.cashier,src:sale.id,note:tag});
    else upsert('expenses',{id,date:sale.date,account:l.who,amount:l.amt,paid:'Cash Register',cashier:sale.cashier,src:sale.id,note:tag})});
  for(const coll of ['shifts','expenses'])for(const r of [...DB[coll]])if(!r.d&&r.src===sale.id&&String(r.id).startsWith('co-')&&!keep.has(r.id))remove(coll,r.id);
  invalidate();
}
ACT.edit=d=>{const r=DB[d.coll].find(x=>x.id===d.id);if(!r)return;if(r.src&&String(r.id).startsWith('co-')&&d.coll!=='sales'){const sale=DB.sales.find(x=>x.id===r.src&&!x.d);if(sale){toast('This came from a sales cash out. Edit it on the sales entry.');return FORM.sales(sale)}}FORM[d.coll](r)};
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
function weekRowsHtml(show,rowFn,totFn,span=1,wsFn,dayFn,newestFirst){
  /* weeks stay newest-first; inside each week the days run in calendar order (first day of the week to last) */
  const startOf=wsFn||weekStart;
  const gap=n=>`<tr class="gap"><td colspan="${span}" style="height:${n*15}px"></td></tr>`;
  const groups=[],idx={};
  for(const r of show){const w=validDate(r.date)?startOf(r.date):'';if(!(w in idx)){idx[w]=groups.length;groups.push({w,rows:[]})}groups[idx[w]].rows.push(r)}
  let out='';
  for(const g of groups){
    const rows=g.w?g.rows.slice().sort((a,b)=>(a.date<b.date?-1:a.date>b.date?1:0)*(newestFirst?-1:1)):g.rows;
    let last=null;
    let dr=[];
    for(const r of rows){if(last!==null&&r.date!==last){if(dayFn)out+=dayFn(last,dr);dr=[];out+=gap(1)}last=r.date;dr.push(r);out+=rowFn(r)}
    if(dayFn&&last!==null)out+=dayFn(last,dr);
    if(g.w)out+=totFn(g.w,rows)+gap(2);
  }
  return out;
}
/* labels: one per <td> after the title cell; "~" prefix = hidden on phones; text shown above each number so no scrolling up is needed */
const wkRow=(w,cells,span=1,labels=[],hid=0)=>{let i=0;cells=cells.replace(/<td([^>]*)>/g,(m,a)=>{const l=labels[i++]||'';if(l==='')return m;const hm=l[0]==='~',t=hm?l.slice(1):l;let a2=a;if(hm)a2=a.includes('class="')?a.replace('class="','class="hm '):a+' class="hm"';return `<td${a2}>${t?`<span class="wl">${esc(t)}</span>`:''}`});return `<tr class="wk"><td colspan="${span-hid}">${esc(weekLabel(w))}<span class="wl">week total</span></td>${'<td class="hm"></td>'.repeat(hid)}${cells}</tr>`};
const weekOwed=w=>{const per={};calc().shifts.filter(r=>r.counted&&validDate(r.date)&&weekStart(r.date)===w).forEach(r=>{per[r.emp]=(per[r.emp]||0)+(r.payout||0)});return r2(Object.values(per).reduce((a,v)=>a+Math.max(0,v),0))};
const wcRec=w=>DB.weekcash.find(r=>!r.d&&r.wk===w);
const wcashRow=(w,coh,span)=>{const r=wcRec(w);const paid=r&&isNum(r.paid)?r.paid:0;const owed=weekOwed(w);
  return `<tr class="wk wk2"><td colspan="${span}"><div class="wcash"><div><span class="wl">Cash on hand, ${esc(weekLabel(w))}</span><b>${fm(coh)}</b></div><div class="op">−</div><div><span class="wl">Paid to workers (type it)</span><input class="dedin wcin" inputmode="decimal" autocomplete="off" data-wcpaid="1" data-w="${w}" value="${r&&r.paid?esc((r.f&&r.f.paid&&num(r.f.paid)===r.paid)?r.f.paid:r.paid):''}" placeholder="${owed&&w>=addDays(weekStart(todayISO()),-14)?'owed '+fm(owed):'0'}"></div><div class="op">=</div><div><span class="wl">Cash left</span><b data-wcleft="${w}" data-coh="${coh}" class="${coh-paid<0?'neg':''}">${fm(r2(coh-paid))}</b></div></div></td></tr>`};
document.addEventListener('change',e=>{
  const el=e.target.closest&&e.target.closest('[data-wcpaid]');if(!el)return;
  const w=el.dataset.w,raw=el.value.trim(),v=raw===''?0:num(raw);
  if(v==null){toast('Not a valid number or formula');el.value='';return}
  const old=wcRec(w);
  if(!v){if(old)remove('weekcash',old.id)}
  else{const r={id:'wc-'+w,wk:w,paid:v};if(isFormula(raw))r.f={paid:raw};upsert('weekcash',r)}
  const out=document.querySelector(`[data-wcleft="${w}"]`);if(out){const l=r2(+out.dataset.coh-(v||0));out.textContent=fm(l);out.classList.toggle('neg',l<0)}
  toast('Saved');
});
function logFilter(rows,F,opts={}){
  const q=(F.q||'').toLowerCase();
  if(validDate(F.day))return rows.filter(r=>r.date===F.day);
  return rows.filter(r=>(!F.y&&!F.m?true:(r.date?inRange(r.date,F.y,F.m):false))||(!r.date&&F.st==='review')).filter(r=>!F.st?true:F.st==='review'?(r.st&&r.st!=='OK'):F.st==='ok'?r.st==='OK':true).filter(r=>!q||JSON.stringify(Object.values(r)).toLowerCase().includes(q));
}
const CASH_ORDER=['ABD','ABD ASSALAM','YASSER','AHMED'];const cashRank=n=>{const i=CASH_ORDER.indexOf((n||'').toUpperCase());return i<0?9:i};
VIEWS.sales=()=>{
  const F=UI.sales,c=calc();
  let rows=logFilter(c.sales,F).filter(r=>!F.cashier||r.cashier===F.cashier).sort((a,b)=>(b.date||'9999').localeCompare(a.date||'9999')||cashRank(a.cashier)-cashRank(b.cashier)||(a.cashier||'').localeCompare(b.cashier||''));
  const ok=rows.filter(r=>r.st==='OK');
  const T={cash:sum(ok.map(r=>r.cashSales)),card:sum(ok.map(r=>r.card)),ebt:sum(ok.map(r=>r.ebt)),un:sum(ok.map(r=>r.un)),chg:sum(ok.map(r=>r.charge))};
  let cohT=sum(ok.map(r=>r.cash)),paidT=0;
  if(!F.cashier){const seen=new Set();ok.forEach(r=>{if(!validDate(r.date))return;const w=weekStart(r.date);if(seen.has(w))return;seen.add(w);const rec=wcRec(w);if(!rec||!isNum(rec.paid))return;if(F.day||!F.m||(+w.slice(5,7)===+F.m&&(!F.y||+w.slice(0,4)===+F.y)))paidT+=rec.paid})}
  const actual=r2(cohT-paidT);
  const show=rows.slice(0,F.lim);const anyBad=show.some(r=>r.st!=='OK');
  const cashiers=[...new Set(c.sales.map(r=>r.cashier).filter(Boolean))];
  return `<div class="pagehead"><div><h1>Sales log</h1><div class="sub">One row per cashier per day. Cash out (expenses paid from the register) comes from the Expense Log and is added to Cash on hand to give Cash total. Card + EBT plus Cash total is the All total. Each Mon–Sun week gets a total row.</div></div><button class="btn pri" data-act="add" data-coll="sales">+ Add sales</button></div>
  <div class="bar">${dayInput('sales.day',F.day)}${yearSel('sales.y',F.y,true)}${monthSel('sales.m',F.m,true)}${selHtml('Cashier','sales.cashier',[['','All'],...cashiers],F.cashier)}${selHtml('Status','sales.st',[['','All'],['review','Needs review'],['ok','OK only']],F.st)}<label>Search<input type="search" data-ui="sales.q" value="${esc(F.q)}" placeholder="name, note…"></label></div>
  <div class="grid g4" style="margin-bottom:12px"><div class="kpi"><div class="l">Gross sales (OK rows)</div><div class="v">${fm(r2(T.cash+T.card+T.ebt+T.un))}</div><div class="s">${ok.length} rows</div></div><div class="kpi"><div class="l">Cash sales</div><div class="v">${fm(r2(T.cash))}</div></div><div class="kpi"><div class="l">Actual cash on hand${F.day?'':(F.m?' (month)':'')}</div><div class="v">${fm(actual)}</div><div class="s">Cash on hand ${fm(r2(cohT))} − paid to workers ${fm(r2(paidT))}</div></div><div class="kpi"><div class="l">Card + EBT</div><div class="v">${fm(r2(T.card+T.ebt+T.un))}</div><div class="s">Card ${fm(r2(T.card))} · EBT ${fm(r2(T.ebt+T.un))} · charge est. ${fm(r2(T.chg))}</div></div></div>
  ${rows.length?`<div class="tw"><table class="sticky1"><thead><tr><th>Date</th><th>Cashier</th><th class="n hm">Cash out</th><th class="n">Cash on hand</th><th class="n hm">Cash total</th><th class="n hm">Card</th><th class="n hm">EBT</th><th class="n hm">Card + EBT</th><th class="n">All total</th><th class="n hm">Card charge</th>${anyBad?'<th>Status</th>':''}<th class="hm">Notes</th></tr></thead><tbody>
  ${weekRowsHtml(show,r=>`<tr class="click ${r.st!=='OK'?'miss':''}" data-act="edit" data-coll="sales" data-id="${r.id}"><td>${esc(fmtShort(r.date)||r.date||'—')}</td><td>${esc(r.cashier||'—')}</td><td class="n hm">${fm(r.reg)}</td><td class="n">${fm(r.cash)}</td><td class="n hm ccash"><b>${fm(r.cashSales)}</b></td><td class="n hm">${fm(r.card)}</td><td class="n hm">${fm(r.un!=null&&r.ebt==null?null:r.ebt)}</td><td class="n hm cce"><b>${fm(r.ce)}</b></td><td class="n call"><b>${fm(r.all)}</b></td><td class="n mute hm">${fm(r.charge)}</td>${anyBad?`<td>${statusPill(r.st)}</td>`:''}<td class="wrap small mute hm">${esc(r.note||'')}</td></tr>`,w=>{const g=c.sales.filter(r=>r.st==='OK'&&validDate(r.date)&&weekStart(r.date)===w&&(!F.cashier||r.cashier===F.cashier));if(!g.length)return'';const S=k=>fm(r2(sum(g.map(r=>r[k]))));const coh=r2(sum(g.map(r=>r.cash)));return wkRow(w,`<td class="n">${S('reg')}</td><td class="n">${fm(coh)}</td><td class="n tcash">${S('cashSales')}</td><td class="n">${S('card')}</td><td class="n">${fm(r2(sum(g.map(r=>(r.ebt||0)))))}</td><td class="n tce">${S('ce')}</td><td class="n tall">${S('all')}</td><td class="n">${S('charge')}</td>${anyBad?'<td></td>':''}<td class="hm"></td>`,2,['~Cash out','Cash on hand','~Cash total','~Card','~EBT','~Card + EBT','All total','~Card charge'])+wcashRow(w,coh,12)},2,undefined,(d,dr)=>{const g=dr.filter(r=>r.st==='OK');if(g.length<2)return'';const S=k=>fm(r2(sum(g.map(r=>r[k]))));return `<tr class="daytot"><td colspan="2">Day total, ${esc(fmtShort(d))}<span class="wl">${g.length} cashiers</span></td><td class="n hm">${S('reg')}</td><td class="n">${fm(r2(sum(g.map(r=>r.cash))))}</td><td class="n hm ccash"><b>${S('cashSales')}</b></td><td class="n hm">${S('card')}</td><td class="n hm">${fm(r2(sum(g.map(r=>r.ebt||0))))}</td><td class="n hm cce"><b>${S('ce')}</b></td><td class="n call"><b>${S('all')}</b></td><td class="n mute hm">${S('charge')}</td>${anyBad?'<td></td>':''}<td class="hm"></td></tr>`})}
  </tbody></table></div>${rows.length>show.length?`<div class="actions" style="justify-content:center"><button class="btn" data-act="more_rows" data-k="sales">Show ${Math.min(150,rows.length-show.length)} more (${rows.length-show.length} left)</button></div>`:''}`:empty('No sales entries match these filters.')}
  <div class="small mute" style="margin:10px 2px">Rows marked “ALL (archive)” are older daily totals imported from your spreadsheet (cashiers were not tracked separately). Duplicate date + cashier rows are held out of totals until corrected.</div>${fab('sales')}`;
};
ACT.more_rows=d=>{UI[d.k].lim+=150;RESTORE_SCROLL=true;render()};

/* ===== EXPENSES (log + review) ===== */
function expenseReview(F,c){
  const mlist=F.m?[+F.m]:[1,2,3,4,5,6,7,8,9,10,11,12];
  const accts=new Set([...bs().accounts,...Object.keys(DB.archive.acct)].map(canon).concat(c.exps.map(e=>e.account)).filter(Boolean));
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
  const accts=[...new Set([...bs().accounts.map(canon),...c.exps.map(e=>e.account)].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const seg=`<div class="seg"><button class="${F.mode==='log'?'on':''}" data-act="expmode" data-m="log">Expense log</button><button class="${F.mode==='review'?'on':''}" data-act="expmode" data-m="review">Review by account</button></div>`;
  const head=`<div class="pagehead"><div><h1>Expenses</h1><div class="sub">Choose Cash Register if the money came out of the register. Use a negative amount for a refund.</div></div><button class="btn pri" data-act="add" data-coll="expenses">+ Add expense</button></div><div class="bar">${seg}</div>${zelleCard(+F.y||now.getFullYear(),+F.m||now.getMonth()+1)}`;
  const filt=`<div class="bar">${dayInput('exp.day',F.day)}${yearSel('exp.y',F.y,true)}${monthSel('exp.m',F.m,true)}${selHtml('Account','exp.acct',[['','All accounts'],...accts],F.acct)}${F.mode==='log'?selHtml('Status','exp.st',[['','All'],['review','Needs review'],['ok','OK only']],F.st)+`<label>Search<input type="search" data-ui="exp.q" value="${esc(F.q)}" placeholder="vendor, note…"></label>`:''}</div>`;
  if(F.mode==='review'){
    const R=expenseReview(F,c);
    return head+filt+`<div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Total shown</div><div class="v">${fm(R.total)}</div><div class="s">${F.m?MONTHS[F.m-1]+' ':''}${F.y||'all years'}${F.acct?' · '+esc(F.acct):''}</div></div><div class="kpi"><div class="l">From original records</div><div class="v">${fm(R.archTot,'—')}</div><div class="s">${+F.y===DB.archive.year?'Imported monthly totals':'Only 2026 has original records'}</div></div><div class="kpi"><div class="l">Logged in this app</div><div class="v">${fm(sum(R.rows.map(r=>r.logged)))}</div></div></div>
    ${R.rows.length?`<div class="tw"><table class="hl"><thead><tr><th>Account</th><th class="n hm">Original records</th><th class="n hm">Logged</th><th class="n">Total</th></tr></thead><tbody>${R.rows.map(r=>`<tr><td>${esc(r.a)}</td><td class="n hm">${fm(r.arch)}</td><td class="n hm">${fm(r.logged)}</td><td class="n"><b>${fm(r.total)}</b></td></tr>`).join('')}${R.unalloc>0.005?`<tr><td class="mute">Unallocated (in monthly totals, not by account)</td><td class="n hm">${fm(R.unalloc)}</td><td class="n hm"></td><td class="n">${fm(R.unalloc)}</td></tr>`:''}</tbody><tfoot><tr><td>Total</td><td class="n hm">${fm(R.archTot,'')}</td><td class="n hm">${fm(sum(R.rows.map(r=>r.logged)))}</td><td class="n">${fm(R.total)}</td></tr></tfoot></table></div>`:empty('No expenses for this selection.')}${fab('expenses')}`;
  }
  let rows=logFilter(c.exps,F).filter(r=>!F.acct||r.account===F.acct).sort((a,b)=>(b.date||'9999').localeCompare(a.date||'9999'));
  const ok=rows.filter(r=>r.st==='OK');const show=rows.slice(0,F.lim);const anyBad=show.some(r=>r.st!=='OK');
  return head+filt+`<div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Logged total (OK)</div><div class="v">${fm(r2(sum(ok.map(r=>r.amount))))}</div><div class="s">${ok.length} purchases</div></div><div class="kpi"><div class="l">Paid from register</div><div class="v">${fm(r2(sum(ok.filter(r=>r.paid==='Cash Register').map(r=>r.amount))))}</div></div><div class="kpi"><div class="l">Needs review</div><div class="v">${rows.filter(r=>r.st&&r.st!=='OK').length}</div></div></div>
  ${rows.length?`<div class="tw"><table class="sticky1"><thead><tr><th>Date</th><th>Account</th><th class="n">Amount</th><th class="hm">Paid with</th><th class="hm">Cashier</th>${anyBad?'<th>Status</th>':''}<th class="hm">Notes</th></tr></thead><tbody>${weekRowsHtml(show,r=>`<tr class="click ${r.st!=='OK'?'miss':''}" data-act="edit" data-coll="expenses" data-id="${r.id}"><td>${esc(fmtShort(r.date)||'—')}</td><td>${esc(r.account||'—')}</td><td class="n"><b>${fm(r.amount)}</b></td><td class="hm">${esc(r.paid||'')}</td><td class="hm">${esc(r.cashier||'')}</td>${anyBad?`<td>${statusPill(r.st)}</td>`:''}<td class="wrap small mute hm">${esc(r.note||'')}</td></tr>`,w=>{const g=c.exps.filter(r=>r.st==='OK'&&validDate(r.date)&&weekStart(r.date)===w&&(!F.acct||r.account===F.acct));if(!g.length)return'';return wkRow(w,`<td class="n">${fm(r2(sum(g.map(r=>r.amount))))}</td><td colspan="${anyBad?4:3}" class="small hm">Paid from register: ${fm(r2(sum(g.filter(r=>r.paid==='Cash Register').map(r=>r.amount))))}</td>`,2,['Total spent'])},1,undefined,undefined,true)}</tbody></table></div>${rows.length>show.length?`<div class="actions" style="justify-content:center"><button class="btn" data-act="more_rows" data-k="exp">Show more (${rows.length-show.length} left)</button></div>`:''}`:empty('No expenses match these filters.')}
  <div class="small mute" style="margin:10px 2px">2026 totals before December come from your original monthly records and appear in “Review by account” and the Balance sheet. Individual purchases from December on are in this log.</div>${fab('expenses')}`;
};
ACT.expmode=d=>{UI.exp.mode=d.m;render()};

/* ===== SHIFTS ===== */
function shiftLog(){
  const F=UI.shifts,c=calc();
  let rows=logFilter(c.shifts,F).filter(r=>!F.emp||r.emp===F.emp).sort((a,b)=>(b.date||'9999').localeCompare(a.date||'9999')||(a.emp||'').localeCompare(b.emp||''));
  const ok=rows.filter(r=>r.counted);const show=rows.slice(0,F.lim);const anyBad=show.some(r=>r.st!=='OK');
  return `<div class="pagehead"><div><h1>Shift log</h1><div class="sub">One row per shift. Hourly rate is entered per shift so a future raise leaves earlier payroll intact. Hours and pay are calculated.</div></div><button class="btn pri" data-act="add" data-coll="shifts">+ Add shift</button></div>${shiftTabs()}
  <div class="bar">${dayInput('shifts.day',F.day)}${yearSel('shifts.y',F.y,true)}${monthSel('shifts.m',F.m,true)}${selHtml('Employee','shifts.emp',[['','All'],...bs().employees],F.emp)}${selHtml('Status','shifts.st',[['','All'],['review','Needs review'],['ok','OK only']],F.st)}</div>
  <div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">Gross pay</div><div class="v">${fm(r2(sum(ok.map(r=>r.gross))))}</div><div class="s">${ok.length} shifts · ${fn(r2(sum(ok.map(r=>r.h))))} hours</div></div><div class="kpi"><div class="l">Deductions &amp; cash paid</div><div class="v">${fm(r2(sum(ok.map(r=>r.ded||0))))}</div></div><div class="kpi"><div class="l">Payout</div><div class="v">${fm(r2(sum(ok.map(r=>r.payout))))}</div></div></div>
  ${rows.length?`<div class="tw"><table class="sticky1"><thead><tr><th>Date</th><th>Employee</th><th class="hm">In</th><th class="hm">Out</th><th class="n">Hours</th><th class="n hm">Rate</th><th class="n hm">Gross</th><th class="n hm">Deduction</th><th class="n">Payout</th>${anyBad?'<th>Status</th>':''}</tr></thead><tbody>${weekRowsHtml(show,r=>`<tr class="click ${!r.counted?'miss':''}" data-act="edit" data-coll="shifts" data-id="${r.id}"><td>${esc(fmtShort(r.date)||'—')}</td><td>${esc(r.emp||'—')}${r.auto?'<span class="small mute hm"> · scheduled</span>':''}</td><td class="hm">${t12(r.in)}</td><td class="hm">${t12(r.out)}</td><td class="n">${fn(r.h)}</td><td class="n hm">${fm(r.rate)}</td><td class="n hm">${fm(r.gross)}</td><td class="n hm">${r.ded?fm(r.ded)+(r.dmode==='Cash Register'?'<div class="small mute">from register</div>':''):''}</td><td class="n ${moneyCls(r.payout)}" ${r.adv?'title="Advance: the deduction is larger than this shift’s pay"':''}><b>${fm(r.payout)}</b></td>${anyBad?`<td>${statusPill(r.st)}</td>`:''}</tr>`,w=>{const g=c.shifts.filter(r=>r.counted&&validDate(r.date)&&weekStart(r.date)===w&&(!F.emp||r.emp===F.emp));if(!g.length)return'';return wkRow(w,`<td class="n">${fn(r2(sum(g.map(r=>r.h))))}</td><td></td><td class="n">${fm(r2(sum(g.map(r=>r.gross))))}</td><td class="n">${fm(r2(sum(g.map(r=>r.ded||0))))}</td><td class="n"><b>${fm(r2(sum(g.map(r=>r.payout))))}</b></td>${anyBad?'<td></td>':''}`,4,['Hours','~','~Gross','~Deductions','Payout'],2)})}</tbody></table></div>${rows.length>show.length?`<div class="actions" style="justify-content:center"><button class="btn" data-act="more_rows" data-k="shifts">Show more (${rows.length-show.length} left)</button></div>`:''}`:empty('No shifts match these filters.')}
  <div class="small mute" style="margin:10px 2px">Shifts from Oct 19 to Nov 29 are kept in your original records (see Payroll). When a deduction is larger than the shift’s pay (an advance or weekly deduction), the payout shows negative and is tagged “advance”.</div>${fab('shifts')}`;
}

/* ===== SHIFT SCHEDULE: default hours per person per weekday; shifts are filled in automatically ===== */
const SEED_SCHEDULE={
  'ABD ASSALAM':{rate:18,d:{1:[0,480],2:[0,480],3:[0,480],4:[0,480],5:[0,480],6:[0,360],0:[0,360]}},
  'YASSER':{rate:19,all:[360,960]},
  'AHMED':{rate:18,all:[960,0]},
  'BASSAM':{rate:19.0476,all:[900,0]},
  'CHARLIE':{rate:20,all:[360,960]},
  'RAOUL':{rate:18,d:{1:[0,435],2:[0,435],3:[0,435],4:[0,435],5:[0,435],6:[0,600],0:[0,660]}}
};
const DAYORD=[1,2,3,4,5,6,0];
function seedSchedule(){
  const names=bs().employees||[];let n=0;
  for(const e of names){const sd=SEED_SCHEDULE[e];if(!sd)continue;
    for(let dw=0;dw<7;dw++){const t=sd.all||(sd.d&&sd.d[dw]);if(!t)continue;const id=`sch-${e}-${dw}`;
      if(DB.schedule.some(r=>r.id===id))continue;DB.schedule.push({id,emp:e,dow:dw,in:t[0],out:t[1],rate:sd.rate,u:1});n++}}
  return n;
}
const EMP_RENAME={'CHARLIE SMITH':'CHARLIE'};
const canonEmp=e=>EMP_RENAME[e]||e;
function migrateNames(){
  let n=0;
  for(const r of DB.archive.shifts||[])if(EMP_RENAME[r.emp])r.emp=EMP_RENAME[r.emp];
  for(const r of DB.shifts)if(!r.d&&EMP_RENAME[r.emp]){r.emp=EMP_RENAME[r.emp];r.u=Date.now();n++}
  for(const r of [...DB.schedule])if(!r.d&&EMP_RENAME[r.emp]){const nid=`sch-${EMP_RENAME[r.emp]}-${r.dow}`;remove('schedule',r.id);if(!DB.schedule.some(x=>x.id===nid&&!x.d))DB.schedule.push({...r,id:nid,emp:EMP_RENAME[r.emp],u:Date.now()});n++}
  if(!bs().zelleAdded){const pw=bs().paidWith;if(Array.isArray(pw)&&!pw.includes('Zelle')){const i=pw.indexOf('ACH');pw.splice(i>=0?i+1:pw.length,0,'Zelle')}bs().zelleAdded=1;if(bs().zelleLimit==null)bs().zelleLimit=10000;bs().u=Date.now();n++}
  if(!bs().cashAcctSeed){if(!Array.isArray(bs().cashAccounts)||!bs().cashAccounts.length){const want=['BREAD','BX BREAD','FRUITS','HALAL CHICKEN','COUNTRY DELIGHT (MILK)','PASTOR BAKERY (CAKES)','POLAND SPRING','SUPPLIES (MOHARAM)','FRITO LAYS','OTHER'];const have=new Set((bs().accounts||[]).map(canon));bs().cashAccounts=want.filter(a=>have.has(a))}bs().cashAcctSeed=1;bs().u=Date.now();n++}
  /* update 24: the sheet-only replace tombstoned auto shifts for days after the sheet ends; bring those days' scheduled shifts back (once) */
  if(!bs().autoFix24&&live("schedule").length){const sch=live('schedule'),t=Date.now(),today=todayISO();let made=0;
    for(let d='2026-12-29';d<=today;d=addDays(d,1)){const dw=dObj(d).getDay();
      for(const r of sch){if(r.dow!==dw)continue;const id=`sch-${r.emp}-${d}`;const ex=DB.shifts.find(x=>x.id===id);
        if(ex&&!ex.d)continue;if(live('shifts').some(x=>x.emp===r.emp&&x.date===d))continue;
        const rec={id,date:d,emp:r.emp,in:r.in,out:r.out,rate:r.rate,ded:0,hrs:null,note:'',auto:1,u:t};
        if(ex){delete ex.d;Object.assign(ex,rec)}else DB.shifts.push(rec);made++}}
    bs().autoFix24=1;bs().u=t;n+=made+1}
  if(!bs().acctFix13){const add={'BREAD':'BREAD FRENCH BAGUETTE','BX BREAD':'BREAD A1 DELI','ELDORADO':'BENENATI COFFEE','HE HEE':'SLICED BREAD (HE HEE)','BREAD SLICED':'SLICED BREAD (HE HEE)','SOLAR BEV':'SOLAR BEVERAGE'};if(bs().alias)Object.assign(bs().alias,add);const fix=l=>Array.isArray(l)?[...new Set(l.map(canon))]:l;bs().accounts=fix(bs().accounts||[]);for(const a of ['INCENSE','SOLAR BEVERAGE'])if(!bs().accounts.includes(a))bs().accounts.push(a);if(Array.isArray(bs().cashAccounts))bs().cashAccounts=fix(bs().cashAccounts);bs().acctFix13=1;bs().u=Date.now();n++}
  const em=bs().employees;if(em.some(x=>EMP_RENAME[x])||new Set(em).size<em.length){bs().employees=[...new Set(em.map(canonEmp))];bs().u=Date.now();n++}
  return n;
}
let _genKey='';
function genShifts(force){
  if(!DB||!DB.schedule)return 0;
  if(migrateNames())touched();
  const today=todayISO();
  const key=today+'|'+bs().employees.length+'|'+DB.schedule.length+'|'+DB.shifts.length+'|'+(bs().schedFrom||'');
  if(!force&&key===_genKey)return 0;
  let changed=seedSchedule();
  if(!bs().schedFrom&&bs().employees.length){
    const imp=live('shifts').filter(r=>r.imp);const last=(imp.length?imp:live('shifts')).map(r=>r.date).filter(validDate).sort().pop();
    const from=last?addDays(last,1):today;
    bs().schedFrom=from;bs().u=Date.now();changed++;
  }
  const from=bs().schedFrom;let made=0;
  if(from){
    const have=new Set(DB.shifts.map(r=>r.id.replace('CHARLIE SMITH','CHARLIE')));
    const byKey=new Set(live('shifts').map(r=>r.emp+'|'+r.date));
    const sch=live('schedule');
    for(let d=from;d<=today;d=addDays(d,1)){
      const dw=dObj(d).getDay();
      for(const r of sch){if(r.dow!==dw)continue;
        const id=`sch-${r.emp}-${d}`;if(have.has(id)||byKey.has(r.emp+'|'+d))continue;
        DB.shifts.push({id,date:d,emp:r.emp,in:r.in,out:r.out,rate:r.rate,ded:0,hrs:null,note:'',auto:1,u:1});made++}
    }
  }
  _genKey=key;
  if(made||changed){const was=_genKey;touched();_genKey='';_genKey=today+'|'+bs().employees.length+'|'+DB.schedule.length+'|'+DB.shifts.length+'|'+(bs().schedFrom||'')}
  return made;
}
FORM.schedule=rec=>{
  const s=bs();
  const fields=[{k:'emp',label:'Employee',t:'select',opts:s.employees,half:true},{k:'dow',label:'Day',t:'select',opts:DAYORD.map(i=>DOW[i]),half:true},
    {k:'in',label:'Starts',t:'time',half:true},{k:'out',label:'Ends',t:'time',half:true},{k:'rate',label:'Rate / hr',t:'num'}];
  const r=rec?{...rec,dow:DOW[rec.dow]}:{id:null,dow:UI.schedDow!=null?DOW[UI.schedDow]:'',emp:UI.schedEmp||''};
  const lastRate=e=>{const x=live('schedule').find(q=>q.emp===e&&isNum(q.rate));return x?x.rate:null};
  openForm({title:rec?'Edit scheduled shift':'Add scheduled shift',fields,rec:r,
    preview:v=>{const h=shiftHours({in:v.in,out:v.out});return `<div><span>Hours</span><b>${isNum(h)?fn(h):'—'}</b></div><div><span>Pay per shift</span><b>${isNum(h)&&isNum(v.rate)?fm(r2(h*v.rate)):'—'}</b></div><div class="small mute">This is the default for every ${esc(v.dow||'chosen day')}. Shifts already logged are not changed.</div>`},
    onChange:(v,k)=>{if(k==='emp'&&v.emp&&!isNum(v.rate)){const x=lastRate(v.emp);if(x!=null){v.rate=x;const el=document.getElementById('ff_rate');if(el)el.value=x}}},
    onSave:v=>{const dw=DOW.indexOf(v.dow);if(!v.emp||dw<0||!isNum(v.in)||!isNum(v.out)||v.in===v.out||!isNum(v.rate)){toast('Choose an employee and day, set start and end times and a rate');return false}
      if(rec&&(rec.emp!==v.emp||rec.dow!==dw))remove('schedule',rec.id);
      upsert('schedule',{id:`sch-${v.emp}-${dw}`,emp:v.emp,dow:dw,in:v.in,out:v.out,rate:v.rate});toast('Saved');render()},
    onDelete:rec?()=>{remove('schedule',rec.id);render()}:null});
};
const shiftTabs=()=>`<div class="bar"><div class="seg">${[['log','Shift log'],['sched','Schedule']].map(([m,t])=>`<button class="${UI.shifts.mode===m?'on':''}" data-act="shmode" data-m="${m}">${t}</button>`).join('')}</div></div>`;
ACT.cols=()=>{CFG.allcols=!CFG.allcols;saveCfg();RESTORE_SCROLL=true;render()};
ACT.shmode=d=>{UI.shifts.mode=d.m;render()};
ACT.addworker=()=>{
  openForm({title:'Add worker',fields:[{k:'name',label:'Name',t:'text',hint:'Type it the way you want it shown, e.g. MARIA'},{k:'rate',label:'Rate / hr',t:'num',half:true},{k:'days',label:'Works',t:'select',opts:['Every day','Mon–Fri','Sat–Sun','Set the days later'],half:true},{k:'in',label:'Usual start',t:'time',half:true},{k:'out',label:'Usual end',t:'time',half:true}],rec:{days:'Every day'},
    preview:v=>{const h=shiftHours({in:v.in,out:v.out});return `<div><span>Hours per shift</span><b>${isNum(h)?fn(h):'—'}</b></div><div><span>Pay per shift</span><b>${isNum(h)&&isNum(v.rate)?fm(r2(h*v.rate)):'—'}</b></div><div class="small mute">Shows up in Payroll and the shift log. Shifts only start being added from today.</div>`},
    onSave:v=>{const name=(v.name||'').trim().toUpperCase();if(!name||!isNum(v.rate)){toast('Enter a name and an hourly rate');return false}
      if(bs().employees.some(e=>e.toUpperCase()===name)){toast('That name already exists');return false}
      setSettings(x=>x.employees.push(name));
      const d=v.days;if(d&&d!=='Set the days later'){if(!isNum(v.in)||!isNum(v.out)||v.in===v.out){toast('Worker added. Set start and end times to schedule shifts.');render();return}
        const set=d==='Every day'?[0,1,2,3,4,5,6]:d==='Mon–Fri'?[1,2,3,4,5]:[0,6];
        for(const dw of set)upsert('schedule',{id:`sch-${name}-${dw}`,emp:name,dow:dw,in:v.in,out:v.out,rate:v.rate})}
      toast('Added '+name);render()}});
};
ACT.shfill=()=>{const n=genShifts(true);toast(n?`Added ${n} shift${n>1?'s':''} from the schedule`:'Nothing missing: all scheduled shifts are already there');render()};
ACT.schedcell=d=>{UI.schedEmp=d.e;UI.schedDow=+d.dow;const r=live('schedule').find(x=>x.emp===d.e&&x.dow===+d.dow);FORM.schedule(r||null)};
ACT.wkedit=d=>{const r=DB.shifts.find(x=>!x.d&&x.emp===d.e&&x.date===d.d);if(r)return FORM.shifts(r);const sc=live('schedule').find(x=>x.emp===d.e&&x.dow===dObj(d.d).getDay());FORM.shifts(null,{date:d.d,emp:d.e,...(sc?{in:sc.in,out:sc.out,rate:sc.rate}:{})})};
ACT.printpay=()=>{document.body.classList.add('printpay');setTimeout(()=>{window.print();document.body.classList.remove('printpay')},50)};
ACT.wkgo=d=>{UI.shifts.wk=d.d==='today'?weekStart(todayISO()):addDays(UI.shifts.wk,+d.n);render()};
const tshort=m=>{if(!isNum(m))return'';const h=Math.floor(m/60)%24,mm=m%60;return `${h%12||12}${mm?':'+p2(mm):''}${h<12?'a':'p'}`};
function schedView(){
  const emps=[...new Set([...bs().employees,...live('schedule').map(r=>r.emp)])];
  const sch=live('schedule');
  const rows=emps.map(e=>{
    let wh=0,wp=0;
    const cells=DAYORD.map(dw=>{const r=sch.find(x=>x.emp===e&&x.dow===dw);if(!r)return `<td class="schc off" data-act="schedcell" data-e="${esc(e)}" data-dow="${dw}"><span class="mute">off</span></td>`;
      const h=shiftHours(r)||0;wh+=h;wp+=h*(r.rate||0);return `<td class="schc" data-act="schedcell" data-e="${esc(e)}" data-dow="${dw}"><b>${tshort(r.in)}–${tshort(r.out)}</b><div class="small mute">${fn(h)} h</div></td>`}).join('');
    return `<tr><td><b>${esc(e)}</b><div class="small mute">${fm(r2(wp))} / week · ${fn(r2(wh))} h</div></td>${cells}</tr>`}).join('');
  return `<div class="pagehead"><div><h1>Shift schedule</h1><div class="sub">Each person’s usual hours by weekday. Every day, the shifts that came due are added to the shift log automatically with these hours and rate, so you only type deductions. Tap a day to change it or set it to off.</div></div><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="addworker">+ Add worker</button><button class="btn" data-act="shfill">Fill missing shifts now</button></span></div>${shiftTabs()}
  ${emps.length?`<div class="tw"><table class="sched"><thead><tr><th>Employee</th>${DAYORD.map(i=>`<th>${DOW[i]}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:empty('Add employees in Settings first.')}
  <div class="small mute" style="margin:10px 2px">Automatic shifts start on <b>${esc(fmtDate(bs().schedFrom)||'—')}</b> and are only added for days that have no shift yet for that person. Changing the schedule affects future days only. A shift you edit or delete stays that way. For Charlie the default is 6:00 AM – 4:00 PM. Raoul’s hours are his typical weekly pattern, adjust his actual hours in the Shift log when they differ.</div>`;
}
function paydayCard(w){
  const c=calc();
  const nowD=new Date(),nowMin=nowD.getHours()*60+nowD.getMinutes(),today=todayISO();
  /* only shifts already finished count: earlier days, or today once the shift's end time has passed */
  const done=r=>{if(r.date<today)return true;if(r.date>today)return false;if(!isNum(r.in)||!isNum(r.out))return false;const endsNextDay=r.out<=r.in;return !endsNextDay&&r.out<=nowMin};
  const inWeek=c.shifts.filter(r=>validDate(r.date)&&weekStart(r.date)===w&&done(r));
  const pending=c.shifts.filter(r=>validDate(r.date)&&weekStart(r.date)===w&&!done(r)).length;
  const emps=[...new Set(inWeek.map(r=>r.emp).filter(Boolean))].sort();
  const tot=e=>{const g=inWeek.filter(r=>r.emp===e&&r.counted);return {h:r2(sum(g.map(r=>r.h))),g:r2(sum(g.map(r=>r.gross))),d:r2(sum(g.map(r=>r.ded||0))),p:r2(sum(g.map(r=>r.payout)))}};
  const nav=`<div class="bar"><button class="btn" data-act="wkgo" data-n="-7" aria-label="Previous week">‹</button><b style="padding:0 6px">${esc(weekLabel(w))}, ${w.slice(0,4)}</b><button class="btn" data-act="wkgo" data-n="7" aria-label="Next week">›</button><button class="btn" data-act="wkgo" data-d="today">This week</button></div>`;
  return nav+(emps.length?`<div class="card payday" id="payday"><div class="hd"><h2>Payday: what to pay each person</h2><button class="btn sm" data-act="printpay">Print</button></div><div class="small mute csub">${esc(weekLabel(w))}, ${w.slice(0,4)} · owed so far: finished shifts only, hours × rate minus deductions already paid${pending?` · ${pending} shift${pending>1?'s':''} not finished yet, not counted`:''}</div><table class="paytbl"><tbody>${emps.map(e=>{const t=tot(e);return `<tr><td><b>${esc(e)}</b><div class="small mute">${fn(t.h)} h · gross ${fm(t.g)}${t.d?' · already paid '+fm(t.d):''}</div></td><td class="n pay ${t.p<0?'neg':''}">${t.p<0?'<span class="small">paid '+fm(-t.p)+' extra</span>':fm(t.p)}</td></tr>`}).join('')}</tbody><tfoot><tr><td>Total owed so far</td><td class="n pay">${fm(r2(emps.reduce((x,e)=>x+Math.max(0,tot(e).p),0)))}</td></tr></tfoot></table></div>`:`<div class="card"><div class="small mute">No shifts in this week yet.</div></div>`);
}
function weekSheet(){
  const F=UI.shifts,c=calc(),w=F.wk,days=[0,1,2,3,4,5,6].map(i=>addDays(w,i));
  const inWeek=c.shifts.filter(r=>validDate(r.date)&&weekStart(r.date)===w);
  const emps=[...new Set([...inWeek.map(r=>r.emp),...live('schedule').map(r=>r.emp)].filter(Boolean))].filter(e=>inWeek.some(r=>r.emp===e)||bs().employees.includes(e));
  const tot=e=>{const g=inWeek.filter(r=>r.emp===e&&r.counted);return {h:r2(sum(g.map(r=>r.h))),g:r2(sum(g.map(r=>r.gross))),d:r2(sum(g.map(r=>r.ded||0))),p:r2(sum(g.map(r=>r.payout)))}};
  const rows=emps.map(e=>{const t=tot(e);
    const cells=days.map(d=>{const r=inWeek.find(x=>x.emp===e&&x.date===d);const fut=d>todayISO();
      return `<td class="wkc">${r?`<button type="button" class="wkedit small" data-act="wkedit" data-e="${esc(e)}" data-d="${d}" title="Change this day's hours only">${r.in!=null?tshort(r.in)+'–'+tshort(r.out):'set hours'}<br>${isNum(r.h)?fn(r.h)+' h':''}</button>`:(fut?(()=>{const sc=live('schedule').find(x=>x.emp===e&&x.dow===dObj(d).getDay());return `<div class="small mute wkt">${sc?tshort(sc.in)+'–'+tshort(sc.out)+'<br>planned':'off'}</div>`})():`<button type="button" class="wkedit small" data-act="wkedit" data-e="${esc(e)}" data-d="${d}">+ add</button>`)}<input class="dedin" inputmode="decimal" autocomplete="off" data-ded="1" data-e="${esc(e)}" data-d="${d}" value="${r&&r.ded?esc((r.f&&r.f.ded&&num(r.f.ded)===r.ded)?r.f.ded:r.ded):''}" placeholder="0" ${fut?'disabled':''} aria-label="Deduction ${esc(e)} ${esc(fmtShort(d))}"></td>`}).join('');
    return `<tr data-row="${esc(e)}"><td class="empc"><b>${esc(e)}</b></td>${cells}<td class="n" data-t="h">${fn(t.h)}</td><td class="n" data-t="g">${fm(t.g)}</td><td class="n" data-t="d">${fm(t.d)}</td><td class="n" data-t="p"><b>${fm(t.p)}</b></td></tr>`}).join('');
  const T=emps.reduce((a,e)=>{const t=tot(e);return {h:a.h+t.h,g:a.g+t.g,d:a.d+t.d,p:a.p+t.p}},{h:0,g:0,d:0,p:0});
  return `<div class="pagehead"><div><h1>Week sheet</h1><div class="sub">Hours and pay come from the schedule. Type each day’s deduction (formulas like =50+20 work). Someone late or out? Tap that day’s hours and change just that day. The schedule itself is not touched.</div></div><button class="btn" data-act="shfill">Fill missing shifts</button></div>${shiftTabs()}
  <div class="bar"><button class="btn" data-act="wkgo" data-n="-7" aria-label="Previous week">‹</button><b style="padding:0 6px">${esc(weekLabel(w))}, ${w.slice(0,4)}</b><button class="btn" data-act="wkgo" data-n="7" aria-label="Next week">›</button><button class="btn" data-act="wkgo" data-d="today">This week</button></div>
  ${emps.length?`<div class="tw"><table class="wksheet"><thead><tr><th>Employee</th>${days.map(d=>`<th>${DOW[dObj(d).getDay()]} ${+d.slice(5,7)}/${+d.slice(8)}</th>`).join('')}<th class="n">Hours</th><th class="n">Gross</th><th class="n">Deductions</th><th class="n">Payout</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="8">Week total (Mon–Sun)</td><td class="n" data-tt="h">${fn(r2(T.h))}</td><td class="n" data-tt="g">${fm(r2(T.g))}</td><td class="n" data-tt="d">${fm(r2(T.d))}</td><td class="n" data-tt="p">${fm(r2(T.p))}</td></tr></tfoot></table></div>`:empty('No employees yet. Add names in Settings.')}
  <div class="small mute" style="margin:10px 2px">Negative payout means the deduction (cash paid out) was larger than that week’s pay. Tap a day’s hours to change only that day (late arrival, left early, extra shift). Use Delete in that window if they did not work.</div>${fab('shifts')}`;
}
document.addEventListener('change',e=>{
  const el=e.target.closest&&e.target.closest('[data-ded]');if(!el)return;
  const emp=el.dataset.e,date=el.dataset.d,raw=el.value.trim();
  const v=raw===''?0:num(raw);
  if(v==null){toast('Not a valid number or formula');el.value='';return}
  let r=DB.shifts.find(x=>!x.d&&x.emp===emp&&x.date===date);
  if(!r){
    if(!v)return;
    const sc=live('schedule').find(x=>x.emp===emp&&x.dow===dObj(date).getDay());
    const rate=sc?sc.rate:(calc().shifts.filter(x=>x.emp===emp&&isNum(x.rate)).sort((a,b)=>b.date<a.date?-1:1)[0]||{}).rate;
    r={id:uid('s'),date,emp,in:null,out:null,hrs:0,rate:rate||0,note:'',ded:0};
  }
  r={...r,ded:v};delete r.auto;
  if(isFormula(raw))r.f={...(r.f||{}),ded:raw};else if(r.f){r.f={...r.f};delete r.f.ded;if(!Object.keys(r.f).length)delete r.f}
  upsert('shifts',r);
  const c=calc(),w=weekStart(date);const g=c.shifts.filter(x=>x.emp===emp&&x.counted&&weekStart(x.date)===w);
  const row=document.querySelector(`tr[data-row="${CSS.escape(emp)}"]`);
  const set=(sel,t)=>{const n=row&&row.querySelector(sel);if(n)n.innerHTML=t};
  set('[data-t=h]',fn(r2(sum(g.map(x=>x.h)))));set('[data-t=g]',fm(r2(sum(g.map(x=>x.gross)))));set('[data-t=d]',fm(r2(sum(g.map(x=>x.ded||0)))));set('[data-t=p]',`<b>${fm(r2(sum(g.map(x=>x.payout))))}</b>`);
  const all=c.shifts.filter(x=>x.counted&&weekStart(x.date)===w);
  const T=(k,f,fmt)=>{const n=document.querySelector(`[data-tt=${k}]`);if(n)n.textContent=fmt(r2(sum(all.map(f))))};
  const owed=n=>{const x=g.reduce((a,r)=>a+(r.payout||0),0);return r2(x)};
  const pd=document.querySelector(`[data-pd="${CSS.escape(emp)}"]`);if(pd){const t=owed();pd.classList.toggle('neg',t<0);pd.innerHTML=t<0?'<span class="small">paid '+fm(-t)+' extra</span>':fm(t)}
  const pdt=document.querySelector('[data-pdt]');if(pdt){const per={};all.forEach(x=>{per[x.emp]=(per[x.emp]||0)+(x.payout||0)});pdt.textContent=fm(r2(Object.values(per).reduce((a,v)=>a+Math.max(0,v),0)))}
  T('h',x=>x.h,fn);T('g',x=>x.gross,fm);T('d',x=>x.ded||0,fm);T('p',x=>x.payout,fm);
  el.value=v?(isFormula(raw)?raw:v):'';
});
VIEWS.shifts=()=>UI.shifts.mode==='sched'?schedView():shiftLog();
