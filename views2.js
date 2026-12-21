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
const CATCOL=['#4cc58b','#6ea2f5','#eab14a','#e07a7a','#a58be0','#5bc6c6','#e39bd0','#9aa0a9'];
function hbars(items,{fmt=fm,color='var(--brand)'}={}){
  const max=Math.max(1,...items.map(i=>Math.abs(i.v)));
  return `<div class="hb">${items.map(i=>`<div class="hbr"><div class="hbl" title="${esc(i.l)}">${esc(i.l)}</div><div class="hbv">${fmt(i.v)}${i.sub?`<span class="hbs">${esc(i.sub)}</span>`:''}</div><div class="hbt"><div class="hbf" style="width:${Math.max(1.5,Math.abs(i.v)/max*100)}%;background:${i.c||color}"></div></div></div>`).join('')}</div>`;
}
function vbars(items,{fmt=fm,axis,w=680,h=230,pos='var(--cardc)',neg='var(--bad)',label='Chart'}={}){
  const vals=items.map(i=>i.v).filter(isNum);if(!vals.length)return empty('Nothing to chart yet.');
  const pl=52,pb=24,pt=10,pr=6;const mx=Math.max(0,...vals),mn=Math.min(0,...vals);
  const nice=v=>{if(!v)return 0;const e=Math.pow(10,Math.floor(Math.log10(Math.abs(v))));const m=Math.abs(v)/e;return Math.sign(v)*(m<=1?1:m<=2?2:m<=5?5:10)*e};
  const hi=nice(mx),lo=nice(mn),span=(hi-lo)||1;const Y=v=>pt+(h-pt-pb)*(1-(v-lo)/span);
  const ax=axis||(v=>Math.abs(v)>=1000?(v/1000)+'k':String(v));let g='';
  for(let i=0;i<=4;i++){const v=lo+span*i/4,y=Y(v);g+=`<line x1="${pl}" x2="${w-pr}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pl-6}" y="${y+4}" text-anchor="end" font-size="10.5" fill="var(--mute)">${ax(Math.round(v*100)/100)}</text>`}
  g+=`<line x1="${pl}" x2="${w-pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)" stroke-width="1.2"/>`;
  const bw=(w-pl-pr)/items.length;
  items.forEach((it,k)=>{const x=pl+k*bw+bw*.18,bwid=bw*.64;
    if(isNum(it.v)){const y0=Y(0),y1=Y(it.v);g+=`<rect x="${x}" y="${Math.min(y0,y1)}" width="${bwid}" height="${Math.max(1,Math.abs(y1-y0))}" rx="2" fill="${it.v<0?neg:(it.c||pos)}"><title>${esc(it.l)} · ${fmt(it.v)}</title></rect>`}
    g+=`<text x="${x+bwid/2}" y="${h-7}" text-anchor="middle" font-size="${items.length>14?8:10.5}" fill="var(--mute)">${esc(it.l)}</text>`});
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
const secCard=(title,sub,body,cls='')=>`<div class="card ${cls}"><h2>${esc(title)}</h2>${sub?`<div class="small mute csub">${sub}</div>`:''}${body}</div>`;
const kpi=(l,v,s,style='')=>`<div class="kpi"><div class="l">${esc(l)}</div><div class="v" style="${style}">${v}</div>${s?`<div class="s">${s}</div>`:''}</div>`;
const delta=(cur,prev,goodUp=true)=>{if(!isNum(cur)||!isNum(prev)||!prev)return'';const d=(cur-prev)/Math.abs(prev);const up=d>=0;const good=up===goodUp;return `<span style="color:var(--${good?'ok':'bad'})">${up?'▲':'▼'} ${(Math.abs(d)*100).toFixed(1)}%</span> vs ${esc(MONTHS[(prevMonth.m)-1])}`};
let prevMonth={m:1,y:2026};
const monthProfit=(y,m)=>{
  const s=monthSales(y,m),sales=s?s.total:null,pay=monthPayroll(y,m),exp=monthExpenses(y,m),mm=monthMeta(y,m);
  const any=sales!=null||pay!=null||exp!=null;const op=any?r2((sales||0)-(pay||0)-(exp||0)):null;
  const atm=isNum(mm.atm)?mm.atm:null,lot=isNum(mm.lottery)?mm.lottery:null;
  return {sales,pay,exp,profit:op==null&&atm==null&&lot==null?null:r2((op||0)+(atm||0)+(lot||0))};
};
function monthShiftData(y,m){
  const id=`${y}-${p2(m)}`,c=calc();
  const emps=[...new Set([...DB.archive.shifts.filter(s=>s.date.startsWith(id)).map(s=>s.emp),...c.shifts.filter(s=>s.counted&&s.date.startsWith(id)).map(s=>s.emp)].filter(Boolean))];
  const nd=eom(y,m),rows={},byDow={},days=new Set();let hrs=0,gross=0,ded=0,payout=0,n=0;
  for(const em of emps){rows[em]={em,h:0,g:0,d:0,p:0,n:0};byDow[em]=Array(7).fill(0)}
  for(let d=1;d<=nd;d++){const k=`${id}-${p2(d)}`;
    for(const em of emps){const x=payrollDay(em,k);if(!x)continue;const r=rows[em];r.h+=x.hrs;r.g+=x.gross;r.d+=x.ded;r.p+=x.payout;r.n+=x.n;byDow[em][dObj(k).getDay()]+=x.hrs;days.add(k);hrs+=x.hrs;gross+=x.gross;ded+=x.ded;payout+=x.payout;n+=x.n}}
  return {emps:Object.values(rows).filter(r=>r.n).sort((a,b)=>b.h-a.h),byDow,days,hrs:r2(hrs),gross:r2(gross),ded:r2(ded),payout:r2(payout),n};
}
const hdr=(t)=>`<h3 class="sechd">${esc(t)}</h3>`;

function anSales(A,c,rate){
  const per=[1,2,3,4].map(p=>{const [a,b]=periodRange(A.y,A.m,p);return {p,a,b,s:sumDays(a,b)}});
  const mt=monthSales(A.y,A.m);const pm=A.m===1?{y:A.y-1,m:12}:{y:A.y,m:A.m-1};prevMonth=pm;const pt=monthSales(pm.y,pm.m);
  const pctf=(v,t)=>t?pct(v/t):'';
  const sel=per[A.w-1].s;
  const segs=sel?[{l:'Cash',v:sel.cash,c:COL.cash},{l:'Card',v:sel.card,c:COL.card},{l:'EBT',v:sel.ebt,c:COL.ebt},{l:'Card + EBT (combined)',v:sel.un,c:COL.un}].filter(x=>x.v>0):[];
  const wsel=selHtml('Week','an.w',[1,2,3,4].map(w=>[w,'Week '+w]),A.w,'data-type="int"');
  const weekRows=per.map(w=>{const s=w.s;return `<tr><td><b>Week ${w.p}</b></td><td>${esc(fmtDate(w.a))}</td><td>${esc(fmtDate(w.b))}</td><td class="n">${s?fm(s.cash):''}</td><td class="n">${s?fm(s.card):''}</td><td class="n">${s?fm(s.ebt):''}</td><td class="n">${s&&s.un?fm(s.un):''}</td><td class="n"><b>${s?fm(s.total):''}</b></td><td class="n">${s?pctf(s.cash,s.total):''}</td><td class="n">${s?pctf(s.card,s.total):''}</td><td class="n">${s?pctf(s.ebt,s.total):''}</td></tr>`}).join('');
  const nd=eom(A.y,A.m),dayItems=[];for(let d=1;d<=nd;d++){const k=`${A.y}-${p2(A.m)}-${p2(d)}`;const x=c.day[k];dayItems.push({l:String(d),parts:x?[{v:x.cash,c:COL.cash,l:'Cash'},{v:x.card,c:COL.card,l:'Card'},{v:x.ebt,c:COL.ebt,l:'EBT'},{v:x.un,c:COL.un,l:'Card+EBT'}]:[]})}
  const lg=legend([{l:'Cash',c:COL.cash},{l:'Card',c:COL.card},{l:'EBT',c:COL.ebt},{l:'Card + EBT (older, combined)',c:COL.un}]);
  // weekday averages
  const wd=Array.from({length:7},()=>({t:0,n:0}));for(let d=1;d<=nd;d++){const k=`${A.y}-${p2(A.m)}-${p2(d)}`;const x=c.day[k];if(x){const i=dObj(k).getDay();wd[i].t+=x.total;wd[i].n++}}
  const wdItems=wd.map((x,i)=>({l:DOW[i],v:x.n?r2(x.t/x.n):0,sub:x.n?` · ${x.n} day${x.n>1?'s':''}`:''}));const best=wdItems.reduce((a,b)=>b.v>a.v?b:a,{v:0});
  const wdItemsC=wdItems.map(i=>({...i,c:i.v&&i.v===best.v?'var(--brand)':'var(--cardc)'}));
  // cashiers
  const id=`${A.y}-${p2(A.m)}`;const cs={};for(const s of c.sales)if(s.st==='OK'&&!s.archive&&s.date.startsWith(id)){const r=cs[s.cashier]||(cs[s.cashier]={n:0,t:0,cash:0,card:0,ebt:0});const tt=(s.cashSales||0)+(s.card||0)+(s.ebt||0)+(s.un||0);r.n++;r.t+=tt;r.cash+=s.cashSales||0;r.card+=s.card||0;r.ebt+=s.ebt||0}
  const csr=Object.entries(cs).map(([k,v])=>({k,...v})).sort((a,b)=>b.t-a.t);
  return `<div class="grid kg4 kg">${kpi(MONTHS[A.m-1]+' gross sales',mt?fm(mt.total):'—',mt?(delta(mt.total,pt&&pt.total)||mt.n+' days with sales'):'No sales recorded')}
  ${kpi('Average per day',mt?fm(r2(mt.total/mt.n)):'—',mt?mt.n+' days counted':'')}
  ${kpi('Cash · Card · EBT',mt?`${fm(mt.cash)} · ${fm(mt.card)} · ${fm(mt.ebt)}`:'—',mt&&mt.un?'Combined card + EBT: '+fm(mt.un):'','font-size:18px')}
  ${kpi('Card charge (est. '+(rate*100).toFixed(1)+'%)',mt&&mt.card?fm(r2(mt.card*rate)):'—','Estimated from recorded card sales. Blank when card and EBT were combined.')}</div>
  ${secCard('Weekly sales','Each week of '+MONTHS[A.m-1]+' split by payment type. Click a cell to highlight its row and column. Weeks are days 1–7, 8–14, 15–21 and 22–month end.',`<div class="tw"><table class="hl"><thead><tr><th>Week</th><th>From</th><th>Through</th><th class="n">Cash $</th><th class="n">Card $</th><th class="n">EBT $</th><th class="n">Card + EBT (combined)</th><th class="n">Total $</th><th class="n">Cash %</th><th class="n">Card %</th><th class="n">EBT %</th></tr></thead><tbody>${weekRows}</tbody><tfoot><tr><td colspan="3">Month total</td><td class="n">${mt?fm(mt.cash):''}</td><td class="n">${mt?fm(mt.card):''}</td><td class="n">${mt?fm(mt.ebt):''}</td><td class="n">${mt&&mt.un?fm(mt.un):''}</td><td class="n">${mt?fm(mt.total):''}</td><td class="n">${mt?pctf(mt.cash,mt.total):''}</td><td class="n">${mt?pctf(mt.card,mt.total):''}</td><td class="n">${mt?pctf(mt.ebt,mt.total):''}</td></tr></tfoot></table></div>`)}
  <div class="grid g2">
  ${secCard('Payment mix · Week '+A.w,'How that week\'s sales were paid: cash, card or EBT. Use the dropdown to change the week.',segs.length?`<div class="pie">${donut(segs,['Week '+A.w,fm(sel.total)])}<div class="small"><div style="margin-bottom:8px">${wsel}</div>${segs.map(s=>`<div style="margin:5px 0"><i style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${s.c};margin-right:6px"></i>${esc(s.l)}: <b>${fm(s.v)}</b> · ${pct(s.v/sel.total)}</div>`).join('')}</div></div>`:`<div style="margin-bottom:8px">${wsel}</div>${empty('No recorded sales for the selected week.')}`)}
  ${secCard('Daily sales · '+MONTHS[A.m-1],'Total sales for each day of the month, stacked by payment type. Hover or tap a bar for the amount.',stacked(dayItems,{label:'Daily sales'})+lg)}</div>
  <div class="grid g2">
  ${secCard('Best days of the week','Average total sales for each weekday in '+MONTHS[A.m-1]+'. The strongest day is highlighted.',mt?hbars(wdItemsC):empty('No sales this month.'))}
  ${secCard('Sales by cashier · '+MONTHS[A.m-1],'Total each cashier rang up on their shifts (cash + card + EBT).',csr.length?`<div class="tw"><table><thead><tr><th>Cashier</th><th class="n">Shifts</th><th class="n">Total sales</th><th class="n">Per shift</th></tr></thead><tbody>${csr.map(r=>`<tr><td><b>${esc(r.k)}</b></td><td class="n">${r.n}</td><td class="n">${fm(r2(r.t))}</td><td class="n">${fm(r2(r.t/r.n))}</td></tr>`).join('')}</tbody></table></div>`:empty('Per-cashier sales start in Nov 2026. Earlier months only have daily totals.'))}</div>`;
}

function anLabor(A,c){
  const sd=monthShiftData(A.y,A.m);const mt=monthSales(A.y,A.m);const pay=monthPayroll(A.y,A.m);
  const pm=A.m===1?{y:A.y-1,m:12}:{y:A.y,m:A.m-1};prevMonth=pm;const ppay=monthPayroll(pm.y,pm.m);
  const lab=mt&&isNum(pay)?pay/mt.total:null;
  let salesOnShiftDays=0;sd.days.forEach(d=>{if(c.day[d])salesOnShiftDays+=c.day[d].total});
  const slh=sd.hrs>0&&salesOnShiftDays>0?salesOnShiftDays/sd.hrs:null;
  const note=!sd.n?`<div class="banner info small">No shift-by-shift records for ${MONTHS[A.m-1]} ${A.y}. Shift detail starts Oct 19, 2026; before that the store only recorded one monthly payroll total, so employee charts stay empty.</div>`:'';
  // weeks
  const wk=[1,2,3,4].map(p=>{const [a,b]=periodRange(A.y,A.m,p);let g=0,h=0,has=false;for(let d=a;d<=b;d=addDays(d,1)){const x=payrollDay('',d);if(x){g+=x.gross;h+=x.hrs;has=true}}const s=sumDays(a,b);return {p,a,b,s,g:has?r2(g):null,h:has?r2(h):null}});
  const wkRows=wk.map(w=>`<tr><td><b>Week ${w.p}</b></td><td class="n">${w.s?fm(w.s.total):''}</td><td class="n">${fm(w.g)}</td><td class="n">${w.s&&isNum(w.g)?'<b>'+pct(w.g/w.s.total)+'</b>':''}</td><td class="n">${fn(w.h)}</td><td class="n">${w.s&&w.h?fm(r2(w.s.total/w.h)):''}</td></tr>`).join('');
  const wkChart=wk.some(w=>w.s&&isNum(w.g))?vbars(wk.map(w=>({l:'Wk '+w.p,v:w.s&&isNum(w.g)?r2(w.g/w.s.total*100):null})),{fmt:v=>v.toFixed(1)+'%',axis:v=>v+'%',h:190,pos:'var(--ebt)',label:'Labor percent of sales by week'}):'';
  // heat
  const DW=[1,2,3,4,5,6,0];let maxH=0;sd.emps.forEach(r=>DW.forEach(d=>{maxH=Math.max(maxH,sd.byDow[r.em][d])}));
  const heat=sd.emps.length?`<div class="tw"><table class="heat"><thead><tr><th>Employee</th>${DW.map(d=>`<th class="n">${DOW[d]}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${sd.emps.map(r=>`<tr><td><b>${esc(r.em)}</b></td>${DW.map(d=>{const h=sd.byDow[r.em][d];return `<td class="n" style="${h?`background:color-mix(in srgb,var(--brand) ${Math.round(12+h/maxH*60)}%,transparent)`:''}">${h?fn(r2(h)):''}</td>`}).join('')}<td class="n"><b>${fn(r2(r.h))}</b></td></tr>`).join('')}</tbody></table></div>`:'';
  return `${note}<div class="grid kg4 kg">${kpi('Labor cost',isNum(pay)?fm(pay):'—',delta(pay,ppay,false)||(isNum(pay)?'Payroll for '+MONTHS[A.m-1]:''))}
  ${kpi('Labor % of sales',lab!=null?pct(lab):'—','Payroll ÷ gross sales for the month')}
  ${kpi('Hours worked',sd.n?fn(sd.hrs):'—',sd.n?sd.n+' shifts logged':'')}
  ${kpi('Sales per labor hour',slh?fm(r2(slh)):'—','Sales on days with shifts ÷ hours worked')}</div>
  ${secCard('Labor cost vs sales by week','Payroll as a share of sales each week. Lower is better; the chart shows the percentage.',`<div class="tw"><table><thead><tr><th>Week</th><th class="n">Sales</th><th class="n">Payroll</th><th class="n">Labor %</th><th class="n">Hours</th><th class="n">Sales / hr</th></tr></thead><tbody>${wkRows}</tbody></table></div>${wkChart}`)}
  ${secCard('Hours by employee','Total hours each person worked in '+MONTHS[A.m-1]+'.',sd.emps.length?hbars(sd.emps.map(r=>({l:r.em,v:r2(r.h),sub:` · ${r.n} shifts`})),{fmt:v=>fn(v)+' h'}):empty('No shifts recorded this month.'))}
  ${secCard('Employee pay summary','Hours, gross pay, deductions and payout for the month. Negative payout means an advance larger than pay.',sd.emps.length?`<div class="tw"><table class="hl"><thead><tr><th>Employee</th><th class="n">Shifts</th><th class="n">Hours</th><th class="n">Gross pay</th><th class="n">Deductions</th><th class="n">Payout</th><th class="n">Avg hourly</th></tr></thead><tbody>${sd.emps.map(r=>`<tr><td><b>${esc(r.em)}</b></td><td class="n">${r.n}</td><td class="n">${fn(r2(r.h))}</td><td class="n">${fm(r2(r.g))}</td><td class="n">${r.d?fm(r2(r.d)):''}</td><td class="n ${r.p<0?'neg':''}">${fm(r2(r.p))}</td><td class="n">${r.h?fm(r2(r.g/r.h)):''}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="n">${sd.n}</td><td class="n">${fn(sd.hrs)}</td><td class="n">${fm(sd.gross)}</td><td class="n">${sd.ded?fm(sd.ded):''}</td><td class="n">${fm(sd.payout)}</td><td class="n">${sd.hrs?fm(r2(sd.gross/sd.hrs)):''}</td></tr></tfoot></table></div>`:empty('No shifts recorded this month.'))}
  ${secCard('Who works when','Hours each employee worked on each weekday this month. Darker = more hours.',heat||empty('No shifts recorded this month.'))}`;
}

function anExp(A,c){
  const y=A.y,m=A.m;const pm=m===1?{y:y-1,m:12}:{y,m:m-1};prevMonth=pm;
  const total=monthExpenses(y,m),ptotal=monthExpenses(pm.y,pm.m),mt=monthSales(y,m);
  const names=[...BS_SECTIONS.flatMap(s=>s.rows),...bsExtraAccounts()];
  const rows=names.map(n=>({n,v:acctMonth(n,y,m),p:acctMonth(n,pm.y,pm.m)})).filter(r=>isNum(r.v)||isNum(r.p));
  const cur=rows.filter(r=>isNum(r.v)&&r.v>0).sort((a,b)=>b.v-a.v);
  const top=cur.slice(0,7),rest=sum(cur.slice(7).map(r=>r.v));
  const segs=[...top.map((r,i)=>({l:r.n,v:r.v,c:CATCOL[i]})),...(rest>0?[{l:'Everything else',v:r2(rest),c:CATCOL[7]}]:[])];
  const grp=[...BS_SECTIONS.map(s=>({l:s.t,names:s.rows})),{l:'Other accounts',names:bsExtraAccounts()}].map(g=>({l:g.l,v:r2(sum(g.names.map(n=>acctMonth(n,y,m)).filter(v=>isNum(v)&&v>0)))})).filter(g=>g.v>0).sort((a,b)=>b.v-a.v);
  const id=`${y}-${p2(m)}`;const lines=c.exps.filter(e=>e.st==='OK'&&e.date.startsWith(id));
  const big=[...lines].sort((a,b)=>b.amount-a.amount).slice(0,8);
  const ew=[1,2,3,4].map(p=>{const [a,b]=periodRange(y,m,p);const t=sum(lines.filter(e=>e.date>=a&&e.date<=b).map(e=>e.amount));return {l:`Week ${p} (${+a.slice(8)}–${+b.slice(8)})`,v:r2(t)}}).filter(x=>x.v>0);
  const chg=rows.map(r=>({...r,d:(r.v||0)-(r.p||0)})).filter(r=>Math.abs(r.d)>0.005).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,10);
  return `<div class="grid kg4 kg">${kpi('Total expenses',isNum(total)?fm(total):'—',delta(total,ptotal,false)||'')}
  ${kpi('Expenses ÷ sales',mt&&isNum(total)?pct(total/mt.total):'—','What share of sales went to bills')}
  ${kpi('Biggest account',cur[0]?esc(cur[0].n):'—',cur[0]?fm(cur[0].v)+(total?' · '+pct(cur[0].v/total):''):'','font-size:19px')}</div>
  <div class="grid g2">
  ${secCard('Where the money went','Your largest accounts this month as a share of spending.',segs.length?`<div class="pie">${donut(segs,['Total',fm(r2(sum(segs.map(s=>s.v))))])}<div class="small">${segs.map(s=>`<div style="margin:5px 0"><i style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${s.c};margin-right:6px"></i>${esc(s.l)}: <b>${fm(s.v)}</b></div>`).join('')}</div></div>`:empty('No expenses recorded this month.'))}
  ${secCard('Spending by group','Accounts rolled up into the same groups as the Balance sheet.',grp.length?hbars(grp):empty('No expenses recorded this month.'))}</div>
  ${secCard('What changed vs '+MONTHS[pm.m-1],'The accounts that moved the most compared with last month. Red = spending went up.',chg.length?`<div class="tw"><table class="hl"><thead><tr><th>Account</th><th class="n">Change</th></tr></thead><tbody>${chg.map(r=>`<tr><td style="white-space:normal"><b>${esc(r.n)}</b><div class="small mute">${MONTHS[pm.m-1].slice(0,3)} ${fm(r.p)||'$0.00'} → ${MONTHS[m-1].slice(0,3)} ${fm(r.v)||'$0.00'}</div></td><td class="n" style="color:var(--${r.d>0?'bad':'ok'});font-weight:700">${r.d>0?'+':''}${fm(r2(r.d))}</td></tr>`).join('')}</tbody></table></div>`:empty('Nothing to compare yet.'))}
  <div class="grid g2">
  ${secCard('Biggest single bills','The largest individual expense lines logged this month.',big.length?`<div class="tw"><table class="small"><thead><tr><th>Date</th><th>Account</th><th class="n">Amount</th></tr></thead><tbody>${big.map(e=>`<tr><td>${esc(fmtShort(e.date))}</td><td>${esc(e.account)}</td><td class="n"><b>${fm(e.amount)}</b></td></tr>`).join('')}</tbody></table></div>`:empty('Line-by-line expenses start in Dec 2026. Earlier months only have account totals.'))}
  ${secCard('Spending by week','Logged expenses in each week of '+MONTHS[m-1]+'. Weeks are days 1–7, 8–14, 15–21 and 22–month end.',ew.length?hbars(ew):empty('Line-by-line expenses start in Dec 2026.'))}</div>`;
}

function anYear(A,c,rate){
  const y=A.y;const M=MONTHS.map((n,i)=>({m:i+1,n,s:monthSales(y,i+1),p:monthProfit(y,i+1)}));
  const L=MON3;
  const yt=M.reduce((t,x)=>{if(x.s){t.cash+=x.s.cash;t.card+=x.s.card;t.ebt+=x.s.ebt;t.un+=x.s.un;t.total+=x.s.total}return t},{cash:0,card:0,ebt:0,un:0,total:0});
  const profitYear=sum(M.map(x=>x.p.profit)),salesYear=sum(M.map(x=>x.s&&x.s.total));
  const bestM=M.filter(x=>x.s).reduce((a,b)=>b.s.total>(a.s?a.s.total:0)?b:a,{});
  return `<div class="grid kg4 kg">${kpi(y+' gross sales',fm(r2(salesYear)),bestM.n?'Best month: '+bestM.n+' ('+fm(bestM.s.total)+')':'')}
  ${kpi('Recorded profit',fm(r2(profitYear)),'Sales − payroll − expenses + commissions')}
  ${kpi('Card charges (est.)',fm(r2(yt.card*rate)),'At '+(rate*100).toFixed(1)+'% of card sales')}</div>
  <div class="grid g2">
  ${secCard('Gross sales by month','Total sales each month of '+y+'.',vbars(M.map(x=>({l:L[x.m-1],v:x.s?x.s.total:null})),{label:'Gross sales by month'}))}
  ${secCard('Profit by month','Recorded profit each month. Red bars are months that lost money.',vbars(M.map(x=>({l:L[x.m-1],v:x.p.profit})),{pos:'var(--ok)',label:'Profit by month'}))}
  ${secCard('Expenses by month','Total bills each month (not counting payroll).',vbars(M.map(x=>({l:L[x.m-1],v:x.p.exp})),{pos:'var(--ebt)',label:'Expenses by month'}))}
  ${secCard('Labor % of sales by month','Payroll as a share of sales. Lower is better.',vbars(M.map(x=>({l:L[x.m-1],v:x.s&&isNum(x.p.pay)?r2(x.p.pay/x.s.total*100):null})),{fmt:v=>v.toFixed(1)+'%',axis:v=>v+'%',pos:'var(--cardc)',label:'Labor percent by month'}))}</div>
  ${secCard('Monthly sales detail','Payment types and estimated card charge for each month. Click a cell to highlight its row and column.',`<div class="tw"><table class="hl"><thead><tr><th>Month</th><th class="n">Cash</th><th class="n">Card</th><th class="n">EBT</th><th class="n">Card + EBT</th><th class="n">Gross sales</th><th class="n">Card charge</th></tr></thead><tbody>${M.map(x=>{const s=x.s;return `<tr><td>${x.n}</td><td class="n">${s?fm(s.cash):''}</td><td class="n">${s&&s.card?fm(s.card):''}</td><td class="n">${s&&s.ebt?fm(s.ebt):''}</td><td class="n">${s&&s.un?fm(s.un):''}</td><td class="n"><b>${s?fm(s.total):''}</b></td><td class="n">${s&&s.card?fm(r2(s.card*rate)):''}</td></tr>`}).join('')}</tbody><tfoot><tr><td>${y} total</td><td class="n">${fm(r2(yt.cash))}</td><td class="n">${fm(r2(yt.card))}</td><td class="n">${fm(r2(yt.ebt))}</td><td class="n">${yt.un?fm(r2(yt.un)):''}</td><td class="n">${fm(r2(yt.total))}</td><td class="n">${yt.card?fm(r2(yt.card*rate)):''}</td></tr></tfoot></table></div>`)}`;
}

const AN_TABS=[['sales','Sales'],['labor','Labor'],['exp','Expenses'],['year','Year view']];
VIEWS.analytics=()=>{
  const A=UI.an,c=calc(),rate=bs().cardRate;if(!A.tab)A.tab='sales';
  const subs={sales:'How much came in, how it was paid, and which days and cashiers did best.',labor:'Payroll, hours and who works when.',exp:'Where the bills went and what changed from last month.',year:'The whole year at a glance: sales, profit, expenses and labor.'};
  const body=A.tab==='labor'?anLabor(A,c):A.tab==='exp'?anExp(A,c):A.tab==='year'?anYear(A,c,rate):anSales(A,c,rate);
  return `<div class="pagehead"><div><h1>Analytics · ${A.tab==='year'?A.y:esc(MONTHS[A.m-1])+' '+A.y}</h1><div class="sub">${subs[A.tab]||''}</div></div></div>
  <div class="bar"><div class="seg" style="flex-wrap:wrap">${AN_TABS.map(([k,l])=>`<button class="${A.tab===k?'on':''}" data-act="antab" data-t="${k}">${l}</button>`).join('')}</div>${A.tab==='year'?'':monthSel('an.m',A.m)}${yearSel('an.y',A.y)}</div>${body}`;
};
ACT.antab=d=>{UI.an.tab=d.t;render()};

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
  <div class="bar">${yearSel('bs.y',y)}<button class="btn" data-act="bsxlsx">Export to Excel</button></div>
  <div class="tw"><table class="hl sticky1" id="bstable"><thead><tr><th>Royalty Plus Deli</th>${MON3.map((m,i)=>`<th class="n">${m}-${String(y).slice(2)}</th>`).join('')}<th class="n">${y} total</th></tr></thead><tbody>${body}</tbody></table></div>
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
  return `<div class="pagehead"><div><h1>Store calendar · ${y}</h1><div class="sub">Sales and payroll reports use the same four periods. Period 4 runs through month-end. Shaded and unshaded bands alternate by period. Tap a day to open it on Today.</div></div></div><div class="bar">${yearSel('cal.y',y)}</div><div class="grid calgrid">${cards}</div>`;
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
  const cap=600;const mg={},cov=new Set();if(!q)for(const [r1,c1,r2,c2] of (sh.merges||[])){mg[r1+','+c1]=[r2-r1+1,c2-c1+1];for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)if(r!==r1||c!==c1)cov.add(r+','+c)}
  el.innerHTML=`<div class="bar">${selHtml('Sheet','arch.sheet',ARCH.sheets.map((s,i)=>[i,s.name]),A.sheet,'data-type="int"')}<label>Search<input type="search" data-ui="arch.q" value="${esc(A.q)}"></label><button class="btn sm" data-act="loadarch">Replace archive file…</button></div>
  <div class="small mute" style="margin-bottom:6px">${rows.length} rows${rows.length>cap?` (showing first ${cap})`:''}</div>
  <div class="tw" style="max-height:70vh"><table class="small arch"><thead><tr><th>#</th>${Array.from({length:mc},(_,i)=>`<th>${colName(i)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,cap).map(([i,r])=>`<tr><td class="mute">${i}</td>${Array.from({length:mc},(_,k)=>{const key=(i-1)+','+k;if(cov.has(key))return'';const m=mg[key];return `<td class="${typeof r[k]==='number'?'n':''}${typeof r[k]==='string'&&r[k].length>34?' long':''}"${m?` rowspan="${m[0]}" colspan="${m[1]}"`:''}>${r[k]==null?'':esc(r[k])}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>`;
};
ACT.loadarch=()=>pickFile('.json,application/json',async txt=>{try{const j=JSON.parse(txt);if(!j.sheets)throw 0;ARCH=j;await kv.set('archive',j);if(ghReady()){try{const rf=await ghGetFile(ARCH_PATH);await ghPutFile(ARCH_PATH,txt,rf&&rf.sha,'Add original sheets archive');toast('Archive saved to your GitHub data repo')}catch(e){toast('Loaded here, but could not upload to GitHub: '+(e.detail||e.message),'err')}}else toast('Archive loaded on this device');render()}catch(e){toast('That does not look like archive.json','err')}});


/* ===== Excel export (no libraries: small zip + SpreadsheetML writer) ===== */
const XL={
  crcT:(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})(),
  crc(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=XL.crcT[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0},
  zip(files){
    const enc=new TextEncoder(),parts=[],cd=[];let off=0;
    const u16=n=>[n&255,(n>>8)&255],u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255];
    for(const [name,text] of files){
      const nb=enc.encode(name),db=enc.encode(text),crc=XL.crc(db);
      const lh=new Uint8Array([0x50,0x4b,3,4,20,0,0,8,0,0,0,0,0,0x21,...u32(crc),...u32(db.length),...u32(db.length),...u16(nb.length),0,0]);
      parts.push(lh,nb,db);
      cd.push(new Uint8Array([0x50,0x4b,1,2,20,0,20,0,0,8,0,0,0,0,0,0x21,...u32(crc),...u32(db.length),...u32(db.length),...u16(nb.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(off)]),nb);
      off+=lh.length+nb.length+db.length;
    }
    const cdSize=cd.reduce((s,x)=>s+x.length,0);
    const end=new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cdSize),...u32(off),0,0]);
    return new Blob([...parts,...cd,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  },
  col(i){let s='',n=i+1;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s},
  x(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')},
  /* rows: [{cells:[value|null], kind:'head'|'sec'|'tot'|''}] ; numbers become currency cells */
  book(title,rows,widths){
    const styleOf=(kind,isNum,first)=>kind==='head'?(first?4:6):kind==='sec'?5:isNum?(kind==='tot'?3:2):(kind==='tot'?1:0);
    const sheetRows=rows.map((r,ri)=>`<row r="${ri+1}">`+r.cells.map((v,ci)=>{
      const ref=XL.col(ci)+(ri+1),isN=typeof v==='number',s=styleOf(r.kind,isN,ci===0);
      if(v==null||v==='')return r.kind==='head'||r.kind==='sec'?`<c r="${ref}" s="${s}"/>`:'';
      return isN?`<c r="${ref}" s="${s}"><v>${v}</v></c>`:`<c r="${ref}" s="${s}" t="inlineStr"><is><t>${XL.x(v)}</t></is></c>`;
    }).join('')+`</row>`).join('');
    const cols=`<cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
    const NS='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return XL.zip([
      ['[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml',H+`<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${XL.x(title).slice(0,31)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml',H+`<styleSheet ${NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00;[Red]\\-&quot;$&quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEFE6"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right"/></xf></cellXfs></styleSheet>`],
      ['xl/worksheets/sheet1.xml',H+`<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${sheetRows}</sheetData></worksheet>`]
    ]);
  },
  save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
};
ACT.bsxlsx=()=>{
  const t=document.getElementById('bstable');if(!t){return}
  const parseNum=s=>{const m=s.trim().match(/^(-)?\$?\s*(-)?([\d,]+(?:\.\d+)?)$/);return m?(m[1]||m[2]?-1:1)*parseFloat(m[3].replace(/,/g,'')):null};
  const rows=[];
  t.querySelectorAll('tr').forEach(tr=>{
    const kind=tr.parentElement.tagName==='THEAD'?'head':tr.classList.contains('sec')?'sec':tr.classList.contains('tot')?'tot':'';
    const cells=[...tr.children].map(td=>{const s=td.textContent.trim();if(!s)return null;const n=kind==='head'?null:parseNum(s);return n==null?s:n});
    rows.push({kind,cells});
  });
  const y=UI.bs.y;
  XL.save(XL.book('Operating summary '+y,rows,[34,...Array(13).fill(14)]),`918 Freeman Operating summary ${y}.xlsx`);
  toast('Excel file downloaded');
};
