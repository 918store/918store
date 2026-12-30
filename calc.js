'use strict';
/* ===== derived numbers (all totals are computed from the logs; nothing is stored twice) ===== */
let C=null;
const invalidate=()=>{C=null};
const bs=()=>DB.settings;
const ARCH_ROW=r=>r.un!=null||r.src==='archive';

function saleStatus(s,dup){
  const blank=!s.date&&!s.cashier&&s.cash==null&&s.card==null&&s.ebt==null&&s.un==null;
  if(blank)return'';
  if(!validDate(s.date)||!s.cashier)return'Missing entry';
  const ok=isNum(s.cash)&&((isNum(s.card)&&isNum(s.ebt))||isNum(s.un));
  if(!ok)return'Missing entry';
  if(dup)return'Duplicate cashier/date';
  return'OK';
}
function expStatus(e){
  if(!e.date&&!e.account&&e.amount==null&&!e.paid&&!e.cashier)return'';
  if(!validDate(e.date)||!e.account||!isNum(e.amount)||e.amount===0||!e.paid)return'Missing entry';
  if(e.paid==='Cash Register'&&!e.cashier)return'Choose the cashier';
  return'OK';
}
function shiftHours(s){if(isNum(s.hrs))return s.hrs;if(isNum(s.in)&&isNum(s.out)&&s.in!==s.out)return Math.round((((s.out-s.in)%1440+1440)%1440)/60*10000)/10000;return null}
function shiftStatus(s){
  if(!s.date&&!s.emp&&s.in==null&&s.out==null&&s.rate==null&&s.ded==null&&s.hrs==null)return'';
  const h=shiftHours(s);
  if(!validDate(s.date)||!s.emp||!isNum(s.rate)||(!isNum(s.hrs)&&(!isNum(s.in)||!isNum(s.out))))return'Missing entry';
  if(!isNum(s.hrs)&&s.in===s.out)return'Check equal in/out times';
  if(s.dmode==='Cash Register'&&s.ded>0&&!s.cashier)return'Choose the cashier';
  return'OK';
}
const counted=st=>st==='OK';

function calc(){
  if(C)return C;
  const rate=bs().cardRate;
  const exps=live('expenses').map(e=>({...e,account:canon(e.account),st:expStatus(e)}));
  const regMap={};
  for(const e of exps)if(e.st==='OK'&&e.paid==='Cash Register'){const k=e.date+'|'+e.cashier;regMap[k]=(regMap[k]||0)+e.amount}
  for(const sh of live('shifts'))if(sh.dmode==='Cash Register'&&sh.ded>0&&sh.cashier&&validDate(sh.date)&&shiftStatus(sh)==='OK'){const k=sh.date+'|'+sh.cashier;regMap[k]=(regMap[k]||0)+sh.ded}
  const raw=live('sales');
  const dupCnt={};
  for(const s of raw)if(validDate(s.date)&&s.cashier){const k=s.date+'|'+s.cashier;dupCnt[k]=(dupCnt[k]||0)+1}
  const sales=raw.map(s=>{
    const k=s.date+'|'+s.cashier;
    const st=saleStatus(s,dupCnt[k]>1);
    const logReg=regMap[k]||0;
    /* a sheet-imported row's cash out is the same money as any register-paid expense logged for that cashier and day, so take the larger, never both */
    const reg=(s.imp||/^k?[sehl]\d{5}$/.test(s.id))?Math.max(s.regExp||0,logReg):(s.regExp||0)+logReg;
    const cashSales=st==='OK'?r2((s.cash||0)+reg):null;
    const ce=st==='OK'?r2((s.card||0)+(s.ebt||0)+(s.un||0)):null;
    return {...s,st,reg:st==='OK'?r2(reg):null,cashSales,ce,all:st==='OK'?r2(cashSales+ce):null,charge:isNum(s.card)?r2(s.card*rate):null,archive:ARCH_ROW(s)};
  });
  const day={};  // date -> totals of OK rows
  for(const s of sales)if(s.st==='OK'){const d=day[s.date]||(day[s.date]={cash:0,card:0,ebt:0,un:0,n:0,cashiers:[]});d.cash+=s.cashSales;d.card+=s.card||0;d.ebt+=s.ebt||0;d.un+=s.un||0;d.n++;d.cashiers.push(s.cashier)}
  for(const k in day){const d=day[k];d.cash=r2(d.cash);d.card=r2(d.card);d.ebt=r2(d.ebt);d.un=r2(d.un);d.total=r2(d.cash+d.card+d.ebt+d.un)}
  /* a payroll cash-out typed on the sales tab joins that person's real shift for the day; it only stands as its own row when they have no shift that day */
  const rawSh=live('shifts'),hostKey=r=>canonEmp(r.emp)+'|'+r.date,hosts={};
  for(const r of rawSh)if(!String(r.id).startsWith('co-')){const k=hostKey(r);if(!hosts[k]||(!(hosts[k].hrs>0||hosts[k].in)&&(r.hrs>0||r.in)))hosts[k]=r}
  const foldIn={};
  for(const r of rawSh)if(String(r.id).startsWith('co-')&&hosts[hostKey(r)]){const h=hosts[hostKey(r)].id,f=foldIn[h]||(foldIn[h]={a:0,c:''});f.a+=(r.ded||0);f.c=f.c||r.cashier||''}
  const shifts=rawSh.filter(r=>!(String(r.id).startsWith('co-')&&hosts[hostKey(r)])).map(s0=>{const f=foldIn[s0.id],s=f?{...s0,ded:r2((s0.ded||0)+f.a),dmode:'Cash Register',cashier:s0.cashier||f.c||undefined,regFold:f.a}:s0;const st=shiftStatus(s);const h=shiftHours(s);const g=isNum(h)&&isNum(s.rate)?r2(h*s.rate):null;const payout=g==null?null:r2(g-(s.ded||0));return {...s,st,h,gross:g,payout,adv:payout!=null&&payout<0,counted:counted(st)}});
  const clos=live('closeouts').map(c=>{const cnt=live('closeouts').filter(x=>x.date===c.date).length;let st='';if(c.date||c.cash!=null||c.card!=null||c.ebt!=null){st=(!validDate(c.date)||![c.cash,c.card,c.ebt].every(isNum))?'Missing date or total':cnt>1?'Duplicate date':'OK'}return {...c,st}});
  C={exps,sales,day,shifts,clos,rate};
  return C;
}
/* ---- period helpers ---- */
function periodRange(y,m,p){const start=`${y}-${p2(m)}-${p2(1+7*(p-1))}`;const end=p===4?`${y}-${p2(m)}-${p2(eom(y,m))}`:`${y}-${p2(m)}-${p2(7*p)}`;return[start,end]}
function sumDays(from,to){
  const c=calc();let cash=0,card=0,ebt=0,un=0,n=0;
  for(const d in c.day){if(d>=from&&d<=to){const x=c.day[d];cash+=x.cash;card+=x.card;ebt+=x.ebt;un+=x.un;n++}}
  return n?{cash:r2(cash),card:r2(card),ebt:r2(ebt),un:r2(un),total:r2(cash+card+ebt+un),n}:null;
}
function monthSales(y,m){return sumDays(`${y}-${p2(m)}-01`,`${y}-${p2(m)}-${p2(eom(y,m))}`)}
/* ---- payroll ---- */
function payrollDay(emp,date){
  const a=DB.archive.shifts.filter(s=>s.date===date&&(!emp||s.emp===emp));
  if(a.length)return{hrs:sum(a.map(x=>x.hrs)),gross:r2(sum(a.map(x=>x.gross))),ded:r2(sum(a.map(x=>x.ded))),payout:r2(sum(a.map(x=>x.payout))),n:a.length,src:'archive'};
  const l=calc().shifts.filter(s=>s.counted&&s.date===date&&(!emp||s.emp===emp));
  if(l.length)return{hrs:r2(sum(l.map(x=>x.h))),gross:r2(sum(l.map(x=>x.gross))),ded:r2(sum(l.map(x=>x.ded||0))),payout:r2(sum(l.map(x=>x.payout))),n:l.length,src:'log'};
  return null;
}
function monthMeta(y,m){const id=`${y}-${p2(m)}`;return live('monthly').find(r=>r.id===id)||{id}}
function monthPayroll(y,m){
  const id=`${y}-${p2(m)}`;const mm=monthMeta(y,m);
  const logs=calc().shifts.filter(s=>s.counted&&s.date.startsWith(id));
  const hasLog=logs.length>0,hasArch=isNum(mm.payroll);
  if(!hasLog&&!hasArch)return null;
  return r2((hasArch?mm.payroll:0)+sum(logs.map(s=>s.gross)));
}
/* ---- expenses by account ---- */
function archAcct(name,y,m){if(y!==DB.archive.year)return null;let t=null;for(const k of Object.keys(DB.archive.acct)){if(canon(k)!==name)continue;const a=DB.archive.acct[k];if(a&&isNum(a[m-1]))t=(t||0)+a[m-1]}return t==null?null:r2(t)}
function acctMonth(name,y,m){
  const id=`${y}-${p2(m)}`;
  const l=calc().exps.filter(e=>e.st==='OK'&&e.account===name&&e.date.startsWith(id));
  const a=archAcct(name,y,m);
  if(a==null&&!l.length)return null;
  return r2((a||0)+sum(l.map(e=>e.amount)));
}
function monthExpenses(y,m){
  const id=`${y}-${p2(m)}`;
  const l=calc().exps.filter(e=>e.st==='OK'&&e.date.startsWith(id));
  const a=y===DB.archive.year?DB.archive.monthExp[id]:null;
  if(!isNum(a)&&!l.length)return null;
  return r2((a||0)+sum(l.map(e=>e.amount)));
}
const BS_SECTIONS=[
 {t:'Taxes, rent & overhead',rows:['NYS DTF WT','IRS USA TAX','NYS DOL UI','NYC DOF','NYS DTF CT','NYS DOS CORP EBIENNIAL','SALES TAX','CHECK ORDER','RENT','DISABILITY & PFL',"WORKER'S COMP",'GEN LIABILITY & BOP NEXT','INSURANCE BROKER','CAR INSURANCE','CAR GAS','OIL CHANGE','MERCHANT SERVICE FEE','CASH DEPOSIT FEE (BOA)','BANK FEES','CONED','RTS WASTE COMPANY','VERIZON','PAYROLL (YO, YA, CARLOS)']},
 {t:'Distributors',rows:['AAA','JETRO','YEMEN CITY PLUS / OMEGA','CENTURY WHOLESALE','CARIBE BEVERAGES','PEPSI COLA']},
 {t:'Suppliers & merchandise',rows:['LADY LINDA CAKE','EMPIRE SNACKS','RAYLICIOUS',"ASN SNACKS INC (DRAKE'S)",'BENENATI COFFEE','TROPICANA','AZ METRO DISTRIBUTORS','BILL BOARD INC (ICE CREAM)','COUNTRY DELIGHT (MILK)','POLAND SPRING','FRITO LAYS','ZAC ATTACK (WISE)','UTZ','BREAD FRENCH BAGUETTE','SLICED BREAD (HE HEE)','BREAD A1 DELI','FRUITS','ICE BAGS','IBERIA FOODS','KNOCKROE INC (YOGURT)',"BAKER'S BEST (COOKIES)",'PASTOR BAKERY (CAKES)','GRABA','HATS, SKI MASKS','NDA NEWSPAPER','BOSS REVOLUTION (PHONE CARDS)','DEEJAYS (PHONE ACCESSORIES)','SHIRTS','OTHER SELLABLE ITEMS','INCENSE','SOLAR BEVERAGE','HALAL CHICKEN','SPEEDY',"BOAR'S HEAD"]},
 {t:'Operating supplies & services',rows:['SUPPLIES (MOHARAM)','EMPLOYEES FOOD ALLOWANCE','ALC PEST MANAGEMENT','LABCO SYSTEMS INC','99 CENTS','ACCOUNTANT','OTHER','VIBRANT PRINTING SIGN','HOME DEPOT','FDNY','CORP CREATION','USPS','AUTO ZONE','HARDWARE STORE','REPAIRS','Lawyer fees']}
];
const BS_KNOWN=new Set(BS_SECTIONS.flatMap(s=>s.rows));
function bsExtraAccounts(){
  const names=new Set([...bs().accounts,...Object.keys(DB.archive.acct)].map(canon).concat(calc().exps.map(e=>e.account)));
  return [...names].filter(n=>n&&!BS_KNOWN.has(n)).sort((a,b)=>a.localeCompare(b));
}
