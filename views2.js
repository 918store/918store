'use strict';
/* ===== charts ===== */
const COL={cash:'var(--cash)',card:'var(--cardc)',ebt:'var(--ebt)',un:'var(--unsp)'};
function donut(segs,center){
  const tot=sum(segs.map(s=>s.v));if(!tot)return'';
  const S=220,cx=S/2,cy=S/2,R=100,r=60;let a=-Math.PI/2,h='';
  for(const s of segs){if(!(s.v>0))continue;let ang=s.v/tot*2*Math.PI;ang=Math.min(ang,2*Math.PI-0.0001);const a2=a+ang,lg=ang>Math.PI?1:0;
    const p=(rad,t)=>[cx+rad*Math.cos(t),cy+rad*Math.sin(t)];const [x1,y1]=p(R,a),[x2,y2]=p(R,a2),[x3,y3]=p(r,a2),[x4,y4]=p(r,a);
    h+=`<path d="M${x1} ${y1}A${R} ${R} 0 ${lg} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${lg} 0 ${x4} ${y4}Z" fill="${s.c}"><title>${esc(s.l)} ${fm(s.v)} (${pct(s.v/tot)})</title></path>`;a=a2}
  return `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" aria-label="Sales split">${h}<text x="${cx}" y="${cy-2}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(center[0])}</text><text x="${cx}" y="${cy+18}" text-anchor="middle" font-size="18" font-weight="700" fill="var(--ink)">${esc(center[1])}</text></svg>`;
}
function stacked(items,opts={}){
  const W=opts.w||680,H=opts.h||230,pl=46,pb=24,pt=10,pr=6;const max=Math.max(1,...items.map(i=>sum(i.parts.map(p=>p.v))));
  const nice=(()=>{const e=Math.pow(10,Math.floor(Math.log10(max)));const m=max/e;return (m<=1?1:m<=2?2:m<=5?5:10)*e})();
  const bw=(W-pl-pr)/items.length;let h='';
  for(let i=0;i<=4;i++){const y=pt+(H-pt-pb)*(1-i/4);h+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pl-6}" y="${y+4}" text-anchor="end" font-size="10.5" fill="var(--mute)">${nice*i/4>=1000?(nice*i/4/1000)+'k':nice*i/4}</text>`}
  items.forEach((it,k)=>{let y=H-pb;const x=pl+k*bw+bw*.15,w=bw*.7;for(const p of it.parts){if(!(p.v>0))continue;const hh=(H-pt-pb)*p.v/nice;y-=hh;h+=`<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${p.c}"><title>${esc(it.l)} · ${esc(p.l)} ${fm(p.v)}</title></rect>`}
    h+=`<text x="${x+w/2}" y="${H-7}" text-anchor="middle" font-size="${items.length>20?8:10.5}" fill="var(--mute)">${esc(it.l)}</text>`});
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="${esc(opts.label||'Chart')}">${h}</svg>`;
}
const legend=items=>`<div class="legend">${items.map(i=>`<span><i style="background:${i.c}"></i>${esc(i.l)}</span>`).join('')}</div>`;

/* ===== PAYROLL ===== */
VIEWS.payroll=()=>{
  const P=UI.pay,emps=bs().employees;const [s,e]=periodRange(P.y,P.m,P.w);
  const days=[];for(let d=s;d<=e;d=addDays(d,1))days.push(d);
  const wOpts=[1,2,3,4].map(w=>{const [a,b]=periodRange(P.y,P.m,w);return [w,`Week ${w} (${+a.slice(8)}–${+b.slice(8)})`]});
  const head=`<div class="pagehead"><div><h1>Payroll review</h1><div class="sub">Select an employee, month, week and year. Enter or correct shifts in the Shift log. Periods: days 1–7, 8–14, 15–21, and 22 through month-end.</div></div><a class="btn" href="#/shifts">Open shift log</a></div>
  <div class="bar">${selHtml('Employee','pay.emp',[['','All employees'],...emps],P.emp)}${monthSel('pay.m',P.m)}${selHtml('Week','pay.w',wOpts,P.w,'data-type="int"')}${yearSel('pay.y',P.y)}</div>
  <div class="small mute" style="margin-bottom:10px">Period: <b>${esc(fmtDate(s))}</b> to <b>${esc(fmtDate(e))}</b></div>`;
  const mm=monthMeta(P.y,P.m);
  const note=isNum(mm.payroll)?`<div class="banner info small">Posted payroll total for ${MONTHS[P.m-1]} ${P.y} from your original records: <b>${fm(mm.payroll)}</b>. This is a storewide monthly total.</div>`:'';
  if(!P.emp){
    const list=[...new Set([...emps,...DB.archive.shifts.map(x=>x.emp),...calc().shifts.map(x=>x.emp)].filter(Boolean))];
    const rows=list.map(em=>{let h=0,g=0,d=0,p=0,n=0;for(const dd of days){const x=payrollDay(em,dd);if(x){h+=x.hrs;g+=x.gross;d+=x.ded;p+=x.payout;n+=x.n}}return n?{em,h,g,d,p,n}:null}).filter(Boolean);
    const T={h:sum(rows.map(r=>r.h)),g:sum(rows.map(r=>r.g)),d:sum(rows.map(r=>r.d)),p:sum(rows.map(r=>r.p)),n:sum(rows.map(r=>r.n))};
    return head+note+(rows.length?`<div class="tw"><table class="hl"><thead><tr><th>Employee</th><th class="n">Hours</th><th class="n">Gross pay</th><th class="n">Deductions</th><th class="n">Payout</th><th class="n">Shifts</th></tr></thead><tbody>${rows.map(r=>`<tr class="click" data-act="payemp" data-e="${esc(r.em)}"><td><b>${esc(r.em)}</b></td><td class="n">${fn(r2(r.h))}</td><td class="n">${fm(r2(r.g))}</td><td class="n">${fm(r2(r.d))}</td><td class="n ${moneyCls(r.p)}"><b>${fm(r2(r.p))}</b></td><td class="n">${r.n}</td></tr>`).join('')}</tbody><tfoot><tr><td>Period total</td><td class="n">${fn(r2(T.h))}</td><td class="n">${fm(r2(T.g))}</td><td class="n">${fm(r2(T.d))}</td><td class="n">${fm(r2(T.p))}</td><td class="n">${T.n}</td></tr></tfoot></table></div><div class="small mute" style="margin-top:8px">Tap an employee to see their days.</div>`:empty('No shifts recorded for this period.'));
  }
  const rows=days.map(d=>({d,x:payrollDay(P.emp,d)}));
  const T={h:sum(rows.map(r=>r.x&&r.x.hrs)),g:sum(rows.map(r=>r.x&&r.x.gross)),d:sum(rows.map(r=>r.x&&r.x.ded)),p:sum(rows.map(r=>r.x&&r.x.payout)),n:sum(rows.map(r=>r.x&&r.x.n))};
  return head+note+`<div class="tw"><table><thead><tr><th>Shift date</th><th>Day</th><th class="n">Hours</th><th class="n">Gross pay</th><th class="n">Deductions</th><th class="n">Payout</th><th class="n">Shifts logged</th></tr></thead><tbody>${rows.map(({d,x})=>`<tr><td>${esc(fmtDate(d))}</td><td>${dow(d)}</td><td class="n">${x?fn(r2(x.hrs)):''}</td><td class="n">${x?fm(x.gross):''}</td><td class="n">${x&&x.ded?fm(x.ded):''}</td><td class="n ${x?moneyCls(x.payout):''}">${x?fm(x.payout):''}</td><td class="n">${x?x.n:''}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2">Period total</td><td class="n">${fn(r2(T.h))}</td><td class="n">${fm(r2(T.g))}</td><td class="n">${fm(r2(T.d))}</td><td class="n">${fm(r2(T.p))}</td><td class="n">${T.n}</td></tr></tfoot></table></div>${T.n===0&&isNum(mm.payroll)?'<div class="small mute" style="margin-top:8px">Only the storewide monthly total is available for this selection. No individual shifts are recorded for this period.</div>':''}`;
};
ACT.payemp=d=>{UI.pay.emp=d.e;render()};

/* ===== ANALYTICS ===== */
VIEWS.analytics=()=>{
  const A=UI.an,c=calc();const rate=bs().cardRate;
  const per=[1,2,3,4].map(p=>{const [a,b]=periodRange(A.y,A.m,p);return {p,a,b,s:sumDays(a,b)}});
  const mt=monthSales(A.y,A.m);
  const pctf=(v,t)=>t?pct(v/t):'';
  const weekRows=per.map(w=>{const s=w.s;return `<tr><td><b>Week ${w.p}</b></td><td>${esc(fmtDate(w.a))}</td><td>${esc(fmtDate(w.b))}</td><td class="n">${s?fm(s.cash):''}</td><td class="n">${s?fm(s.card):''}</td><td class="n">${s?fm(s.ebt):''}</td><td class="n">${s&&s.un?fm(s.un):''}</td><td class="n"><b>${s?fm(s.total):''}</b></td><td class="n">${s?pctf(s.cash,s.total):''}</td><td class="n">${s?pctf(s.card,s.total):''}</td><td class="n">${s?pctf(s.ebt,s.total):''}</td></tr>`}).join('');
  const sel=per[A.w-1].s;
  const segs=sel?[{l:'Cash',v:sel.cash,c:COL.cash},{l:'Card',v:sel.card,c:COL.card},{l:'EBT',v:sel.ebt,c:COL.ebt},{l:'Card + EBT (combined)',v:sel.un,c:COL.un}].filter(x=>x.v>0):[];
  const months=MONTHS.map((n,i)=>({m:i+1,n,s:monthSales(A.y,i+1)}));
  const yt=months.reduce((t,x)=>{if(x.s){t.cash+=x.s.cash;t.card+=x.s.card;t.ebt+=x.s.ebt;t.un+=x.s.un;t.total+=x.s.total}return t},{cash:0,card:0,ebt:0,un:0,total:0});
  const ndays=eom(A.y,A.m);const dayItems=[];for(let d=1;d<=ndays;d++){const k=`${A.y}-${p2(A.m)}-${p2(d)}`;const x=c.day[k];dayItems.push({l:String(d),parts:x?[{v:x.cash,c:COL.cash,l:'Cash'},{v:x.card,c:COL.card,l:'Card'},{v:x.ebt,c:COL.ebt,l:'EBT'},{v:x.un,c:COL.un,l:'Card+EBT'}]:[]})}
  const mItems=months.map(x=>({l:MON3[x.m-1],parts:x.s?[{v:x.s.cash,c:COL.cash,l:'Cash'},{v:x.s.card,c:COL.card,l:'Card'},{v:x.s.ebt,c:COL.ebt,l:'EBT'},{v:x.s.un,c:COL.un,l:'Card+EBT'}]:[]}));
  const lg=legend([{l:'Cash',c:COL.cash},{l:'Card',c:COL.card},{l:'EBT',c:COL.ebt},{l:'Card + EBT (older, combined)',c:COL.un}]);
  return `<div class="pagehead"><div><h1>Sales analytics · ${esc(MONTHS[A.m-1])} ${A.y}</h1><div class="sub">Click a table cell to highlight its row and column. Weeks cover days 1–7, 8–14, 15–21, and 22–month end.</div></div></div>
  <div class="bar">${monthSel('an.m',A.m)}${yearSel('an.y',A.y)}${selHtml('Pie week','an.w',[1,2,3,4].map(w=>[w,'Week '+w]),A.w,'data-type="int"')}</div>
  <div class="grid g3" style="margin-bottom:12px"><div class="kpi"><div class="l">${esc(MONTHS[A.m-1])} gross sales</div><div class="v">${mt?fm(mt.total):'—'}</div><div class="s">${mt?mt.n+' days with sales':'No sales recorded'}</div></div><div class="kpi"><div class="l">Cash · Card · EBT</div><div class="v" style="font-size:19px">${mt?`${fm(mt.cash)} · ${fm(mt.card)} · ${fm(mt.ebt)}`:'—'}</div>${mt&&mt.un?`<div class="s">Combined card + EBT: ${fm(mt.un)}</div>`:''}</div><div class="kpi"><div class="l">Card charge (est. ${(rate*100).toFixed(1)}%)</div><div class="v">${mt&&mt.card?fm(r2(mt.card*rate)):'—'}</div><div class="s">Estimated from recorded card sales. Blank when card and EBT were combined.</div></div></div>
  <div class="card"><h2>Weekly sales</h2><div class="tw"><table class="hl"><thead><tr><th>Week</th><th>From</th><th>Through</th><th class="n">Cash $</th><th class="n">Card $</th><th class="n">EBT $</th><th class="n">Card + EBT (combined)</th><th class="n">Total $</th><th class="n">Cash %</th><th class="n">Card %</th><th class="n">EBT %</th></tr></thead><tbody>${weekRows}</tbody>
   <tfoot><tr><td colspan="3">Month total</td><td class="n">${mt?fm(mt.cash):''}</td><td class="n">${mt?fm(mt.card):''}</td><td class="n">${mt?fm(mt.ebt):''}</td><td class="n">${mt&&mt.un?fm(mt.un):''}</td><td class="n">${mt?fm(mt.total):''}</td><td class="n">${mt?pctf(mt.cash,mt.total):''}</td><td class="n">${mt?pctf(mt.card,mt.total):''}</td><td class="n">${mt?pctf(mt.ebt,mt.total):''}</td></tr></tfoot></table></div></div>
  <div class="grid g2"><div class="card"><h2>Week ${A.w} split</h2>${segs.length?`<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">${donut(segs,['Week '+A.w,fm(sel.total)])}<div class="small">${segs.map(s=>`<div style="margin:5px 0"><i style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${s.c};margin-right:6px"></i>${esc(s.l)}: <b>${fm(s.v)}</b> · ${pct(s.v/sel.total)}</div>`).join('')}</div></div>`:empty('No recorded sales for the selected week.')}</div>
  <div class="card"><h2>Daily sales · ${esc(MONTHS[A.m-1])}</h2>${stacked(dayItems,{label:'Daily sales'})}${lg}</div></div>
  <div class="card"><h2>Monthly sales comparison · ${A.y}</h2><div class="tw"><table class="hl"><thead><tr><th>Month</th><th class="n">Cash</th><th class="n">Card</th><th class="n">EBT</th><th class="n">Card + EBT</th><th class="n">Gross sales</th><th class="n">Card charge</th></tr></thead><tbody>${months.map(x=>{const s=x.s;return `<tr><td>${x.n}</td><td class="n">${s?fm(s.cash):''}</td><td class="n">${s&&s.card?fm(s.card):''}</td><td class="n">${s&&s.ebt?fm(s.ebt):''}</td><td class="n">${s&&s.un?fm(s.un):''}</td><td class="n"><b>${s?fm(s.total):''}</b></td><td class="n">${s&&s.card?fm(r2(s.card*rate)):''}</td></tr>`}).join('')}</tbody><tfoot><tr><td>${A.y} total</td><td class="n">${fm(r2(yt.cash))}</td><td class="n">${fm(r2(yt.card))}</td><td class="n">${fm(r2(yt.ebt))}</td><td class="n">${fm(r2(yt.un))}</td><td class="n">${fm(r2(yt.total))}</td><td class="n">${fm(r2(yt.card*rate))}</td></tr></tfoot></table></div><div style="margin-top:12px">${stacked(mItems,{label:'Monthly sales'})}${lg}</div></div>`;
};

/* ===== BALANCE SHEET ===== */
document.addEventListener('change',e=>{
  const t=e.target.closest('[data-mi]');if(!t)return;
  const [id,k]=t.dataset.mi.split('|');const cur_=live('monthly').find(r=>r.id===id)||{id};const v=num(t.value);
  upsert('monthly',{...cur_,[k]:v});toast('Saved');RESTORE_SCROLL=true;render();
});
VIEWS.balance=()=>{
  const y=UI.bs.y;const M=[];
  for(let m=1;m<=12;m++){
    const s=monthSales(y,m),sales=s?s.total:null,payroll=monthPayroll(y,m),exp=monthExpenses(y,m),mm=monthMeta(y,m);
    const any=sales!=null||payroll!=null||exp!=null;
    const op=any?r2((sales||0)-(payroll||0)-(exp||0)):null;
    const atm=isNum(mm.atm)?mm.atm:null,lot=isNum(mm.lottery)?mm.lottery:null,wd=isNum(mm.wd)?mm.wd:null;
    const profit=op==null&&atm==null&&lot==null?null:r2((op||0)+(atm||0)+(lot||0));
    const missing=any?[sales==null?'sales':'',payroll==null?'payroll':'',exp==null?'expenses':''].filter(Boolean):[];
    M.push({m,sales,payroll,exp,op,atm,lot,wd,profit,missing});
  }
  const tot=k=>{const v=M.map(x=>x[k]).filter(isNum);return v.length?r2(sum(v)):null};
  const cell=(v,cls='')=>`<td class="n ${cls} ${isNum(v)&&v<0?'neg':''}">${fm(v)}</td>`;
  const line=(label,k,cls='')=>`<tr class="${cls}"><td>${label}</td>${M.map(x=>cell(x[k],x.missing.length&&['sales','payroll','exp'].includes(k)&&x[k]==null?'miss':'')).join('')}${cell(tot(k))}</tr>`;
  let body='';
  body+=`<tr class="tot"><td>Recorded profit</td>${M.map(x=>`<td class="n ${x.missing.length?'miss':''} ${isNum(x.profit)&&x.profit<0?'neg':'pos'}" ${x.missing.length?`title="Missing: ${x.missing.join(', ')}"`:''}>${fm(x.profit)}</td>`).join('')}${cell(tot('profit'))}</tr>`;
  body+=line('Sales','sales')+line('Payroll recorded','payroll')+line('Total expenses','exp')+line('Operating result','op','tot')+line('ATM commission','atm')+line('Lottery commission','lot')+line('Withdrawals','wd');
  const allNamed=new Set();let accSumByMonth=Array(12).fill(0);
  const secRows=(title,names)=>{
    const rows=names.map(n=>({n,v:M.map(x=>acctMonth(n,y,x.m))})).filter(r=>r.v.some(isNum));
    if(!rows.length)return'';rows.forEach(r=>{allNamed.add(r.n);r.v.forEach((v,i)=>{if(isNum(v))accSumByMonth[i]+=v})});
    const st=M.map((_,i)=>r2(sum(rows.map(r=>r.v[i]))));
    return `<tr class="sec"><td colspan="14">${esc(title)}</td></tr>`+rows.map(r=>`<tr><td>${esc(r.n)}</td>${r.v.map(v=>cell(v)).join('')}${cell(r.v.some(isNum)?r2(sum(r.v)):null)}</tr>`).join('')+`<tr class="tot"><td>Total · ${esc(title)}</td>${st.map(v=>cell(v||null)).join('')}${cell(r2(sum(st))||null)}</tr>`;
  };
  for(const s of BS_SECTIONS)body+=secRows(s.t,s.rows);
  body+=secRows('Additional accounts',bsExtraAccounts());
  const un=M.map((x,i)=>isNum(x.exp)?r2(x.exp-accSumByMonth[i]):null);
  if(un.some(v=>isNum(v)&&Math.abs(v)>0.005))body+=`<tr class="sec"><td colspan="14">Reconciliation</td></tr><tr><td>Unallocated expenses</td>${un.map(v=>cell(isNum(v)&&Math.abs(v)>0.005?v:null)).join('')}${cell(r2(sum(un.filter(v=>isNum(v)&&Math.abs(v)>0.005)))||null)}</tr>`;
  const inputs=M.map(x=>{const id=`${y}-${p2(x.m)}`;const mm=monthMeta(y,x.m);const inp=(k)=>`<input type="text" inputmode="decimal" data-mi="${id}|${k}" value="${isNum(mm[k])?mm[k]:''}" style="min-width:90px;min-height:36px;padding:5px 8px">`;return `<tr><td>${MONTHS[x.m-1]}</td><td>${inp('atm')}</td><td>${inp('lottery')}</td><td>${inp('wd')}</td><td>${inp('payroll')}</td></tr>`}).join('');
  return `<div class="pagehead"><div><h1>918 Freeman · Operating summary ${y}</h1><div class="sub">Click a cell to highlight its row and column. Profit includes recorded commissions. Shaded months have missing inputs. ${y===DB.archive.year?'2026 includes your original monthly records; new expenses and shifts are added from the logs.':''}</div></div></div>
  <div class="bar">${yearSel('bs.y',y)}</div>
  <div class="tw"><table class="hl sticky1"><thead><tr><th>Royalty Plus Deli</th>${MON3.map((m,i)=>`<th class="n">${m}-${String(y).slice(2)}</th>`).join('')}<th class="n">${y} total</th></tr></thead><tbody>${body}</tbody></table></div>
  <details class="card" style="margin-top:14px"><summary>Monthly inputs: commissions, withdrawals and posted payroll</summary><div class="small mute" style="margin:6px 0 10px">Posted payroll is the original monthly total for months before shifts were tracked here; shifts you log are added on top of it. Leave blank when not applicable.</div><div class="tw"><table><thead><tr><th>Month</th><th>ATM commission</th><th>Lottery commission</th><th>Withdrawals</th><th>Posted payroll</th></tr></thead><tbody>${inputs}</tbody></table></div></details>`;
};

/* ===== simple logs ===== */
function simpleTable(coll,cols,rows,{totalRow}={}){
  return rows.length?`<div class="tw"><table class="sticky1"><thead><tr>${cols.map(c=>`<th class="${c.n?'n':''}">${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr class="click ${r.st&&r.st!=='OK'?'miss':''}" data-act="edit" data-coll="${coll}" data-id="${r.id}">${cols.map(c=>`<td class="${c.n?'n':''} ${c.w?'wrap':''}">${c.f?c.f(r):esc(r[c.k]??'')}</td>`).join('')}</tr>`).join('')}</tbody>${totalRow?`<tfoot>${totalRow}</tfoot>`:''}</table></div>`:empty('Nothing here yet. Tap + to add.');
}
VIEWS.register=()=>{
  const F=UI.clo,c=calc();const rows=c.clos.filter(r=>inRange(r.date,F.y,F.m)||(!r.date)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const cols=[{l:'Date',f:r=>esc(fmtShort(r.date)||'—')},{l:'Cash',n:1,f:r=>fm(r.cash)},{l:'Card',n:1,f:r=>fm(r.card)},{l:'EBT',n:1,f:r=>fm(r.ebt)},{l:'Total',n:1,f:r=>fm(isNum(r.cash)&&isNum(r.card)&&isNum(r.ebt)?r2(r.cash+r.card+r.ebt):null)},
    {l:'Tracker difference',n:1,f:r=>{const x=c.day[r.date];if(!x||r.st!=='OK')return'';const d=r2(x.cash+x.card+x.ebt+x.un-(r.cash+r.card+r.ebt));return `<span class="${Math.abs(d)>0.005?'neg':'pos'}">${fm(d)}</span>`}},{l:'Status',f:r=>statusPill(r.st)},{l:'Notes',w:1,f:r=>`<span class="small mute">${esc(r.note||'')}</span>`}];
  return `<div class="pagehead"><div><h1>Register sales report</h1><div class="sub">Enter one end-of-day register report per date. Enter 0 for payment types with no sales. Use card sales before the separate card charge. The Today page compares this with your sales rows.</div></div><button class="btn pri" data-act="add" data-coll="closeouts">+ Add report</button></div><div class="bar">${yearSel('clo.y',F.y)}${monthSel('clo.m',F.m,true)}</div>${simpleTable('closeouts',cols,rows)}${fab('closeouts')}`;
};
VIEWS.lottery=()=>{
  const F=UI.lot,L=bs().lotteryLabels;const rows=live('lottery').filter(r=>inRange(r.date,F.y,F.m)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const A=sum(rows.map(r=>r.a)),B=sum(rows.map(r=>r.b));
  const cols=[{l:'Date',f:r=>esc(fmtShort(r.date))},{l:L[0],n:1,f:r=>fm(r.a)},{l:L[1],n:1,f:r=>fm(r.b)},{l:'Total',n:1,f:r=>fm(r2((r.a||0)+(r.b||0)))},{l:'Notes',w:1,f:r=>`<span class="small mute">${esc(r.note||'')}</span>`}];
  return `<div class="pagehead"><div><h1>Lottery</h1><div class="sub">Daily lottery amounts. You can rename the two columns in Settings.</div></div><button class="btn pri" data-act="add" data-coll="lottery">+ Add day</button></div><div class="bar">${yearSel('lot.y',F.y)}${monthSel('lot.m',F.m,true)}</div>${simpleTable('lottery',cols,rows,{totalRow:`<tr><td>Total (${rows.length} days)</td><td class="n">${fm(r2(A))}</td><td class="n">${fm(r2(B))}</td><td class="n">${fm(r2(A+B))}</td><td></td></tr>`})}${fab('lottery')}`;
};
VIEWS.bank=()=>{
  const F=UI.bank,c=calc();const rows=live('bank').filter(r=>inRange(r.date,F.y,F.m)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const cols=[{l:'Date',f:r=>esc(fmtShort(r.date))},{l:'Bank deposit',n:1,f:r=>fm(r.amount)},{l:'Sales that day',n:1,f:r=>{const x=c.day[r.date];return x?`<span class="mute">${fm(x.total)}</span>`:''}},{l:'Notes',w:1,f:r=>`<span class="small mute">${esc(r.note||'')}</span>`}];
  return `<div class="pagehead"><div><h1>Bank deposits</h1><div class="sub">Daily deposits imported from your monthly tabs (Jan–May and Sep–Nov; June–Aug had no deposit column).</div></div><button class="btn pri" data-act="add" data-coll="bank">+ Add deposit</button></div><div class="bar">${yearSel('bank.y',F.y)}${monthSel('bank.m',F.m,true)}</div>${simpleTable('bank',cols,rows,{totalRow:`<tr><td>Total (${rows.length} deposits)</td><td class="n">${fm(r2(sum(rows.map(r=>r.amount))))}</td><td></td><td></td></tr>`})}${fab('bank')}`;
};
VIEWS.calendar=()=>{
  const y=UI.cal.y;
  const cards=MONTHS.map((n,i)=>{const m=i+1,first=new Date(y,i,1).getDay(),nd=eom(y,m);
    let g='<div class="cal" style="max-width:none">'+DOW.map(d=>`<div class="dw">${d[0]}</div>`).join('')+Array(first).fill('<button class="empty" tabindex="-1" style="min-height:30px"></button>').join('');
    for(let d=1;d<=nd;d++){const p=periodOf(d);g+=`<button data-act="calday" data-d="${y}-${p2(m)}-${p2(d)}" title="Period ${p}" style="min-height:30px;font-size:12px;background:${p%2?'var(--card)':'var(--brand-soft)'}">${d}</button>`}
    g+='</div>';
    return `<div class="card" style="margin:0"><h2>${n}</h2>${g}<div class="small mute" style="margin-top:8px">${[1,2,3,4].map(p=>{const [a,b]=periodRange(y,m,p);return `P${p}: ${+a.slice(8)}–${+b.slice(8)}`}).join(' · ')}</div></div>`}).join('');
  return `<div class="pagehead"><div><h1>Store calendar · ${y}</h1><div class="sub">Sales and payroll reports use the same four periods. Period 4 runs through month-end. Shaded and unshaded bands alternate by period. Tap a day to open it on Today.</div></div></div><div class="bar">${yearSel('cal.y',y)}</div><div class="grid g3">${cards}</div>`;
};
ACT.calday=d=>{UI.date=d.d;location.hash='#/today'};

/* ===== reference ===== */
VIEWS.reference=()=>{
  const F=UI.ref;const tabs=[['suppliers','Delivery schedule'],['contacts','Supplier contacts'],['deli','Build-out costs'],['auction','Auction lots']];
  const q=(F.q||'').toLowerCase();const flt=rows=>rows.filter(r=>!q||JSON.stringify(Object.values(r)).toLowerCase().includes(q));
  let body='';
  if(F.tab==='suppliers'){const order=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Garbage','Boxes'];const rows=flt(live('suppliers')).sort((a,b)=>order.indexOf(a.day)-order.indexOf(b.day)||a.supplier.localeCompare(b.supplier));body=simpleTable('suppliers',[{l:'Day',f:r=>`<b>${esc(r.day)}</b>`},{l:'Supplier / note',f:r=>esc(r.supplier)}],rows)}
  if(F.tab==='contacts'){const rows=flt(live('contacts')).sort((a,b)=>(a.name||'').localeCompare(b.name||''));body=simpleTable('contacts',[{l:'Supplier',f:r=>`<b>${esc(r.name)}</b>`},{l:'Customer #',k:'cust'},{l:'Contact',k:'contact'},{l:'Order phone',f:r=>r.orderPhone?`<a href="tel:${esc(r.orderPhone)}">${esc(r.orderPhone)}</a>`:''},{l:'Company phone',f:r=>r.phone?`<a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>`:''}],rows)}
  if(F.tab==='deli'){const rows=flt(live('deli'));body=simpleTable('deli',[{l:'Description',k:'desc'},{l:'Amount',n:1,f:r=>fm(r.amount)}],rows,{totalRow:`<tr><td>Total</td><td class="n">${fm(r2(sum(live('deli').map(r=>r.amount))))}</td></tr>`})}
  if(F.tab==='auction'){const rows=flt(live('auction'));body=simpleTable('auction',[{l:'Lot #',k:'lot'},{l:'Description',k:'desc'},{l:'Bid',n:1,f:r=>fm(r.bid)},{l:'Total with fees',n:1,f:r=>fm(r.total)}],rows,{totalRow:`<tr><td></td><td>Total</td><td class="n">${fm(r2(sum(rows.map(r=>r.bid))))}</td><td class="n">${fm(r2(sum(rows.map(r=>r.total))))}</td></tr>`})}
  return `<div class="pagehead"><div><h1>Suppliers & costs</h1><div class="sub">Reference lists from your original workbook. Tap any row to edit.</div></div><button class="btn pri" data-act="add" data-coll="${F.tab}">+ Add</button></div><div class="bar"><div class="seg" style="flex-wrap:wrap">${tabs.map(([k,l])=>`<button class="${F.tab===k?'on':''}" data-act="reftab" data-t="${k}">${l}</button>`).join('')}</div><label>Search<input type="search" data-ui="ref.q" value="${esc(F.q)}"></label></div>${body}${fab(F.tab)}`;
};
ACT.reftab=d=>{UI.ref.tab=d.t;render()};

/* ===== original sheets viewer ===== */
let ARCH=null;
VIEWS.archive=()=>`<div class="pagehead"><div><h1>Original sheets</h1><div class="sub">Read-only copy of every tab from your original workbook (values as they were), so nothing is lost. Your live data is in the other pages.</div></div></div><div id="archbody"><div class="empty">Loading…</div></div>`;
AFTER.archive=async()=>{
  const el=$('#archbody');
  try{ARCH=ARCH||await getArchive()}catch(e){ARCH=null}
  if(!ARCH){el.innerHTML=`<div class="card"><h2>Not loaded yet</h2><p class="small">The original sheets live in a separate file (<span class="kbd">archive.json</span>) in your private data repo. ${ghReady()?'It was not found there. You can upload it below.':'Connect GitHub in Settings, or load the file from this device below.'}</p><button class="btn pri" data-act="loadarch">Choose archive.json…</button></div>`;return}
  const A=UI.arch;const sh=ARCH.sheets[A.sheet]||ARCH.sheets[0];const q=(A.q||'').toLowerCase();
  const rows=sh.rows.map((r,i)=>[i+1,r]).filter(([i,r])=>!q||r.some(v=>v!=null&&String(v).toLowerCase().includes(q)));
  const mc=Math.max(1,...sh.rows.map(r=>r.length));
  const colName=i=>{let s='',n=i+1;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
  const cap=600;
  el.innerHTML=`<div class="bar">${selHtml('Sheet','arch.sheet',ARCH.sheets.map((s,i)=>[i,s.name]),A.sheet,'data-type="int"')}<label>Search<input type="search" data-ui="arch.q" value="${esc(A.q)}"></label><button class="btn sm" data-act="loadarch">Replace archive file…</button></div>
  <div class="small mute" style="margin-bottom:6px">${rows.length} rows${rows.length>cap?` (showing first ${cap})`:''}</div>
  <div class="tw" style="max-height:70vh"><table class="small"><thead><tr><th>#</th>${Array.from({length:mc},(_,i)=>`<th>${colName(i)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,cap).map(([i,r])=>`<tr><td class="mute">${i}</td>${Array.from({length:mc},(_,k)=>`<td class="${typeof r[k]==='number'?'n':''}">${r[k]==null?'':esc(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
};
ACT.loadarch=()=>pickFile('.json,application/json',async txt=>{try{const j=JSON.parse(txt);if(!j.sheets)throw 0;ARCH=j;await kv.set('archive',j);if(ghReady()){try{const rf=await ghGetFile(ARCH_PATH);await ghPutFile(ARCH_PATH,txt,rf&&rf.sha,'Add original sheets archive');toast('Archive saved to your GitHub data repo')}catch(e){toast('Loaded here, but could not upload to GitHub: '+(e.detail||e.message),'err')}}else toast('Archive loaded on this device');render()}catch(e){toast('That does not look like archive.json','err')}});
