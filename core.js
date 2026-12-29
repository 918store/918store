const APP_VER='Dec 25 · update 21';
'use strict';
/* ===== helpers ===== */
const $=(s,e=document)=>e.querySelector(s);
const $$=(s,e=document)=>[...e.querySelectorAll(s)];
const p2=n=>String(n).padStart(2,'0');
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MON3=MONTHS.map(m=>m.slice(0,3));
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const isNum=v=>typeof v==='number'&&isFinite(v);
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fm=(n,blank='')=>isNum(n)?(n<0?'-':'')+'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):blank;
const fn=(n,blank='')=>isNum(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):blank;
const pct=n=>isNum(n)?(n*100).toFixed(1)+'%':'';
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const todayISO=()=>iso(new Date());
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T00:00:00'));
const dObj=s=>new Date(s+'T00:00:00');
const addDays=(s,n)=>{const d=dObj(s);d.setDate(d.getDate()+n);return iso(d)};
const eom=(y,m)=>new Date(y,m,0).getDate();
const fmtDate=s=>validDate(s)?`${MON3[+s.slice(5,7)-1]} ${+s.slice(8)}, ${s.slice(0,4)}`:'';
const fmtShort=s=>validDate(s)?`${DOW[dObj(s).getDay()]} ${+s.slice(5,7)}/${+s.slice(8)}`:'';
const dow=s=>DOW[dObj(s).getDay()];
const periodOf=day=>Math.min(4,Math.ceil(day/7));
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* safe calculator for number fields: + - * / ( ) with optional leading "="; no eval */
function evalExpr(src){
  let t=String(src).replace(/[$,\s]/g,'').replace(/×|x(?=[\d.(])/gi,'*').replace(/÷/g,'/').replace(/[−–—]/g,'-');
  if(t[0]==='=')t=t.slice(1);
  if(!t||!/^[0-9.+\-*/()]+$/.test(t))return null;
  let i=0;const bad={};
  const peek=()=>t[i];
  function prim(){
    if(peek()==='('){i++;const v=add();if(peek()!==')')throw bad;i++;return v}
    const m=/^\d*\.?\d+|^\d+\.?/.exec(t.slice(i));if(!m)throw bad;i+=m[0].length;return parseFloat(m[0]);
  }
  function un(){if(peek()==='-'){i++;return -un()}if(peek()==='+'){i++;return un()}return prim()}
  function mul(){let v=un();while(peek()==='*'||peek()==='/'){const o=t[i++];const r=un();if(o==='/'){if(r===0)throw bad;v/=r}else v*=r}return v}
  function add(){let v=mul();while(peek()==='+'||peek()==='-'){const o=t[i++];const r=mul();v=o==='+'?v+r:v-r}return v}
  try{const v=add();if(i!==t.length||!isFinite(v))return null;return Math.round(v*1e6)/1e6}catch(e){return null}
}
const isFormula=v=>typeof v==='string'&&/^\s*=|[0-9.)]\s*[+\-*/×÷x]\s*[-0-9.(]/i.test(v.trim())&&evalExpr(v)!=null;
const num=v=>{if(v===''||v==null)return null;if(typeof v==='number')return isFinite(v)?v:null;const n=Number(String(v).replace(/[$,\s]/g,''));if(isFinite(n))return n;return evalExpr(v)};
/* account name merges: short/duplicate name -> the one used on the balance sheet */
const DEFAULT_ALIAS={'BREAD':'BREAD FRENCH BAGUETTE','BX BREAD':'BREAD A1 DELI','ELDORADO':'BENENATI COFFEE','HE HEE':'SLICED BREAD (HE HEE)','BREAD SLICED':'SLICED BREAD (HE HEE)','SOLAR BEV':'SOLAR BEVERAGE','PEPSI':'PEPSI COLA','YEMEN CITY+':'YEMEN CITY PLUS / OMEGA','BILLBOARD':'BILL BOARD INC (ICE CREAM)','AZ METRO':'AZ METRO DISTRIBUTORS','ZAC ATTACK':'ZAC ATTACK (WISE)','ASN SNACKS':"ASN SNACKS INC (DRAKE'S)",'KNOCKROE (YOGURT)':'KNOCKROE INC (YOGURT)','COUNTRY DELIGHT':'COUNTRY DELIGHT (MILK)','PASTOR BAKERY':'PASTOR BAKERY (CAKES)','CARIBE':'CARIBE BEVERAGES','BOSS REV':'BOSS REVOLUTION (PHONE CARDS)','DEEJAYS':'DEEJAYS (PHONE ACCESSORIES)','MOHARAM':'SUPPLIES (MOHARAM)',"BAKER'S BEST":"BAKER'S BEST (COOKIES)"};
const aliasMap=()=>(DB&&DB.settings&&DB.settings.alias)||DEFAULT_ALIAS;
const canon=a=>{if(!a)return a;const m=aliasMap();const k=String(a).trim();const up=Object.keys(m).find(x=>x.toUpperCase()===k.toUpperCase());return up?m[up]:a};
/* Monday-start weeks (Mon-Sun) */
const weekStart=s=>{const d=dObj(s);return addDays(s,-((d.getDay()+6)%7))};
const weekStartSun=s=>addDays(s,-dObj(s).getDay());
const weekLabel=st=>{const e=addDays(st,6);const a=dObj(st),b=dObj(e);return `Week ${MON3[a.getMonth()]} ${a.getDate()} – ${a.getMonth()===b.getMonth()?'':MON3[b.getMonth()]+' '}${b.getDate()}`};
const mins=t=>{if(!t)return null;const m=/^(\d{1,2}):(\d{2})/.exec(t);return m?(+m[1])*60+(+m[2]):null};
const t24=m=>isNum(m)?`${p2(Math.floor(m/60)%24)}:${p2(m%60)}`:'';
const t12=m=>{if(!isNum(m))return'';const h=Math.floor(m/60)%24,mm=m%60;return `${h%12||12}:${p2(mm)} ${h<12?'AM':'PM'}`};
const sum=a=>a.reduce((x,y)=>x+(isNum(y)?y:0),0);

/* ===== storage (IndexedDB with localStorage fallback) ===== */
const kv={
  _db:null,
  open(){return new Promise((res,rej)=>{if(this._db)return res(this._db);const r=indexedDB.open('freeman918',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{this._db=r.result;res(r.result)};r.onerror=()=>rej(r.error)})},
  async get(k){try{const db=await this.open();return await new Promise((res,rej)=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}catch(e){try{return JSON.parse(localStorage.getItem('kv_'+k))}catch(_){return null}}},
  async set(k,v){try{const db=await this.open();return await new Promise((res,rej)=>{const q=db.transaction('kv','readwrite').objectStore('kv').put(v,k);q.onsuccess=()=>res();q.onerror=()=>rej(q.error)})}catch(e){try{localStorage.setItem('kv_'+k,JSON.stringify(v))}catch(_){}}}
};
let CFG={};            // device-only settings: github connection, ui prefs
const loadCfg=()=>{try{CFG=JSON.parse(localStorage.getItem('f918cfg')||'{}')}catch(e){CFG={}}};
const saveCfg=()=>localStorage.setItem('f918cfg',JSON.stringify(CFG));

/* ===== database ===== */
const COLL=['sales','expenses','shifts','closeouts','lottery','bank','schedule','weekcash','suppliers','contacts','deli','auction','monthly'];
let DB=null;
function emptyDb(){const d={v:1,meta:{created:todayISO()},settings:{cardRate:0.04,employees:[],cashiers:[],accounts:[],paidWith:['Cash Register','Other cash','Card','Check','ACH','Zelle','Other'],zelleLimit:10000,archiveCashier:'ALL (archive)',lotteryLabels:['Lottery A','Lottery B'],u:0},archive:{monthExp:{},acct:{},shifts:[],year:2026}};COLL.forEach(c=>d[c]=[]);return d}
const live=c=>DB[c].filter(r=>!r.d);
let _saveT=null;
function save(){clearTimeout(_saveT);_saveT=setTimeout(()=>kv.set('db',DB),250)}
function touched(){CFG.dirty=true;saveCfg();save();invalidate();scheduleSync()}
function upsert(coll,rec){rec.u=Date.now();const i=DB[coll].findIndex(r=>r.id===rec.id);if(i>=0)DB[coll][i]=rec;else DB[coll].push(rec);touched();return rec}
function remove(coll,id){const i=DB[coll].findIndex(r=>r.id===id);if(i>=0){DB[coll][i]={id,d:1,u:Date.now()}}touched()}
function setSettings(fn){fn(DB.settings);DB.settings.u=Date.now();touched()}
function mergeDb(a,b){
  const out={...b,...a};
  for(const c of COLL){const m=new Map();for(const r of (b[c]||[]))m.set(r.id,r);for(const r of (a[c]||[])){const o=m.get(r.id);if(!o||(r.u||0)>=(o.u||0))m.set(r.id,r)}out[c]=[...m.values()]}
  out.settings=((a.settings&&a.settings.u)||0)>=((b.settings&&b.settings.u)||0)?(a.settings||b.settings):b.settings;
  out.archive=((a.archiveV||0)>(b.archiveV||0)&&a.archive)?a.archive:(b.archive||a.archive);out.archiveV=Math.max(a.archiveV||0,b.archiveV||0);
  return out;
}
function snapshot(d){const o={...d};for(const c of COLL)o[c]=[...d[c]].sort((x,y)=>x.id<y.id?-1:x.id>y.id?1:0);return JSON.stringify(o)}

/* ===== GitHub sync ===== */
const SYNC={state:'off',msg:'Not connected',busy:false,pending:false,t:null};
const DATA_PATH='data.json',ARCH_PATH='archive.json';
const ghReady=()=>!!(CFG.gh&&CFG.gh.owner&&CFG.gh.repo&&CFG.gh.token);
const b64=s=>{const by=new TextEncoder().encode(s);let bin='';for(let i=0;i<by.length;i+=0x8000)bin+=String.fromCharCode.apply(null,by.subarray(i,i+0x8000));return btoa(bin)};
const unb64=s=>{const bin=atob(s.replace(/\s/g,''));return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))};
async function gh(path,opt={}){
  const g=CFG.gh;const url=`https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`+(opt.method==='PUT'?'':`?ref=${encodeURIComponent(g.branch||'main')}&_=${Date.now()}`);
  const r=await fetch(url,{method:opt.method||'GET',cache:'no-store',headers:{'Authorization':'Bearer '+g.token,'Accept':opt.accept||'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(opt.body?{'Content-Type':'application/json'}:{})},body:opt.body});
  return r;
}
async function ghGetFile(path){
  const r=await gh(path);
  if(r.status===404)return null;
  if(!r.ok){const e=new Error('GitHub '+r.status);e.status=r.status;throw e}
  const j=await r.json();
  let text;
  if(j.content&&j.encoding==='base64')text=unb64(j.content);
  else{const r2_=await gh(path,{accept:'application/vnd.github.raw+json'});if(!r2_.ok){const e=new Error('GitHub '+r2_.status);e.status=r2_.status;throw e}text=await r2_.text()}
  return {sha:j.sha,text};
}
async function ghPutFile(path,text,sha,msg){
  const body={message:msg,content:b64(text),branch:CFG.gh.branch||'main'};if(sha)body.sha=sha;
  const r=await gh(path,{method:'PUT',body:JSON.stringify(body)});
  if(!r.ok){const e=new Error('GitHub '+r.status);e.status=r.status;try{e.detail=(await r.json()).message}catch(_){}throw e}
  return (await r.json()).content.sha;
}
function setSync(state,msg){SYNC.state=state;SYNC.msg=msg;const el=$('#syncchip');if(el){el.className='chip sync '+state;el.querySelector('span').textContent=msg}}
function scheduleSync(){if(!ghReady()){setSync('off','Saved on this device');return}setSync('dirty','Unsynced changes…');clearTimeout(SYNC.t);SYNC.t=setTimeout(()=>syncNow(),2500)}
async function syncNow(manual){
  if(!ghReady()){setSync('off','Saved on this device');return}
  if(!DB)return;
  if(SYNC.busy){SYNC.pending=true;return}
  SYNC.busy=true;setSync('busy','Syncing…');
  try{
    let done=false,changedRemote=false;
    for(let attempt=0;attempt<4&&!done;attempt++){
      const rf=await ghGetFile(DATA_PATH);
      const remote=rf?JSON.parse(rf.text):null;
      const merged=remote?mergeDb(DB,remote):DB;
      const text=snapshot(merged);
      if(rf&&rf.text===text){if(snapshot(DB)!==text)changedRemote=true;DB=mergeDb(DB,merged);done=true;break}
      try{
        await ghPutFile(DATA_PATH,text,rf&&rf.sha,'Update store data '+new Date().toISOString().slice(0,16).replace('T',' '));
        if(snapshot(DB)!==text)changedRemote=true;
        DB=mergeDb(DB,merged);done=true;
      }catch(e){if(e.status===409||e.status===422)continue;throw e}
    }
    if(!done)throw new Error('Could not sync after several tries');
    CFG.dirty=false;CFG.lastSync=Date.now();saveCfg();await kv.set('db',DB);
    setSync('ok','Synced '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}));
    if(changedRemote){invalidate();if(!document.querySelector('.modal.open'))render()}
  }catch(e){
    const off=!navigator.onLine||e.name==='TypeError';
    setSync(off?'off':'err',off?'Offline – saved on this device':(e.status===401?'GitHub token rejected':e.status===404?'Repo/file not found':'Sync problem: '+(e.message||e)));
    if(manual)toast(off?'You are offline. Changes are saved on this device and will sync later.':'Sync failed: '+(e.detail||e.message),'err');
  }finally{SYNC.busy=false;if(SYNC.pending){SYNC.pending=false;scheduleSync()}}
}
async function getArchive(force){
  if(!force){const c=await kv.get('archive');if(c)return c}
  if(ghReady()){const rf=await ghGetFile(ARCH_PATH);if(rf){const j=JSON.parse(rf.text);await kv.set('archive',j);return j}}
  return await kv.get('archive');
}
