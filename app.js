'use strict';
/* Plavecký deník: data jsou v tomto prohlížeči (localStorage). Synchronizace je volitelná a šifrovaná. */
const KEY='plav-denik-v1',VERZE='7 (28. 12. 2026)';
const DNY=['neděle','pondělí','úterý','středa','čtvrtek','pátek','sobota'];
const TYPY={dvou:'Dvoufázový',jedno:'Jednofázový',volno:'Volno',zavod:'Závod'};
const AKCE={zavod:'Závod',soustredeni:'Soustředění',mereni:'Měření',jine:'Jiné'};
const REZIM={drzet:'Váhu držet',mirne:'Mírné hubnutí',stav:'Podle stavu'};
const VYCHOZI=()=>({v:1,nast:{upr:0,vaha:null,budik:'04:40',cilSpanku:7.5,tyden:{0:[],1:[],2:[],3:[],4:[],5:[],6:[]},
  sach:{dvou:[6,8],jedno:[4,6],volno:[3,4],zavod:[6,8]},bilk:[1.6,2]},
  dny:{},tydny:{},oblibena:[],akce:[],obdobi:[],karty:[],testy:[],zaloha:null});

/* ---------- pomocné ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=x=>{if(x===null||x===undefined||String(x).trim()==='')return null;const n=parseFloat(String(x).replace(/\s/g,'').replace(',','.'));return Number.isFinite(n)?n:null};
const fmt=(n,d=0)=>n===null||n===undefined||!Number.isFinite(n)?'–':n.toLocaleString('cs-CZ',{minimumFractionDigits:d,maximumFractionDigits:d});
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dt=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
const plus=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d)};
const rozdil=(a,b)=>Math.round((dt(b)-dt(a))/864e5);
const dnes=()=>iso(new Date());
const pondeli=s=>plus(s,-((dt(s).getDay()+6)%7));
const hez=(s,rok)=>{const d=dt(s);return `${d.getDate()}. ${d.getMonth()+1}.${rok?' '+d.getFullYear():''}`};
const rozsah=(a,b)=>!b||a===b?hez(a):`${hez(a)}–${hez(b)}`;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const med=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const sklon=(n,a,b,c)=>n===1?a:n>1&&n<5?b:c;
const zive=l=>l.filter(x=>!x.del);

/* ---------- uložení ---------- */
let S=nacti(),pohled='dnes',den=dnes(),nabidka=null,edit=null,pismo={};
function dopln(o){const d=VYCHOZI(),r={...d,...o};r.nast={...d.nast,...(o.nast||{})};r.nast.sach={...d.nast.sach,...(r.nast.sach||{})};r.nast.tyden={...d.nast.tyden,...(r.nast.tyden||{})};return r}
function nacti(){try{const t=localStorage.getItem(KEY);if(t)return dopln(JSON.parse(t))}catch(e){console.error(e)}return VYCHOZI()}
function uloz(){try{localStorage.setItem(KEY,JSON.stringify(S));naplanuj();return true}catch(e){toast('Uložení se nepovedlo. Stáhni zálohu a uvolni místo.');return false}}
const D=s=>S.dny[s]||{};
/* U každého údaje si pamatuju čas změny, aby se zápisy ze dvou zařízení nepřepsaly. */
const META=['upr','c','js'];
function zmen(s,o){const p=D(s),t=Date.now(),c={...(p.c||{})};if(!p.c)for(const k in p)if(!META.includes(k))c[k]=p.upr||0;for(const k in o)c[k]=t;const d={...p,...o,upr:t,c};
  if(o.jidla){const st=new Map((p.jidla||[]).map(j=>[j.id,JSON.stringify(j)])),no=new Set(o.jidla.map(j=>j.id));d.jidla=o.jidla.map(j=>st.get(j.id)===JSON.stringify(j)?j:{...j,upr:t});for(const id of st.keys())if(!no.has(id))d.js={...(d.js||{}),[id]:t}}
  S.dny[s]=d;uloz()}
const kan=x=>Array.isArray(x)?'['+x.map(kan).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+kan(x[k])).join(',')+'}':JSON.stringify(x??null);
const novejsi=(a,ta,b,tb)=>tb>ta||(tb===ta&&kan(b)>kan(a));
function sloucDen(a,b){if(!a)return b;const o={},c={},cas=(d,k)=>d.c?d.c[k]??0:d[k]===undefined?0:d.upr||0;
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(META.includes(k)||k==='jidla')continue;const ta=cas(a,k),tb=cas(b,k),z=novejsi(a[k],ta,b[k],tb)?b:a;if(z[k]!==undefined)o[k]=z[k];c[k]=Math.max(ta,tb)}
  const js={...(a.js||{})};for(const[k,t]of Object.entries(b.js||{}))js[k]=Math.max(t,js[k]||0);
  if(a.jidla||b.jidla){const m=new Map();for(const j of[...(a.jidla||[]),...(b.jidla||[])]){const p=m.get(j.id);if(!p||novejsi(p,p.upr||0,j,j.upr||0))m.set(j.id,j)}o.jidla=[...m.values()].filter(j=>!js[j.id]||(j.upr||0)>js[j.id]).sort((x,y)=>x.id<y.id?-1:1);c.jidla=Math.max(cas(a,'jidla'),cas(b,'jidla'))}
  return{...o,upr:Math.max(a.upr||0,b.upr||0),c,...(Object.keys(js).length?{js}:{})}}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2600)}

/* ---------- výpočty ---------- */
const hod=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(t||'');return m?+m[1]+m[2]/60:null};
const hm=h=>{h=((h%24)+24)%24;let m=Math.round(h*60);return `${Math.floor(m/60)%24}:${String(m%60).padStart(2,'0')}`};
function noc(d){const a=hod(d.usnul),b=hod(d.vstal);return a===null||b===null?null:((b-a)+24)%24}
function spanek(d){const n=noc(d);return n===null?null:n+(d.nap||0)/60}
const akceDne=s=>zive(S.akce).filter(a=>a.od<=s&&(a.do||a.od)>=s);
const plan=s=>S.nast.tyden[dt(s).getDay()]||[];
function typ(s){const d=D(s);if(d.typ)return d.typ;if(akceDne(s).some(a=>a.typ==='zavod'))return'zavod';const n=(d.tren||plan(s)).length;return n>1?'dvou':n?'jedno':'volno'}
function vahaTydne(po){const v=[];for(let i=0;i<7;i++){const x=D(plus(po,i)).vaha;if(x)v.push(x)}return{n:v.length,p:avg(v)}}
function vahaProCil(s){let po=pondeli(s);for(let i=0;i<8;i++){const w=vahaTydne(plus(po,-7*i));if(w.n)return w.p}return S.nast.vaha}
const SOU='Součet dne z jiné aplikace';
function soucet(d){const r={lo:0,hi:0,b:0,s:0,t:0,n:0},c=(d.jidla||[]).filter(j=>j.nazev===SOU);for(const j of c.length?c:d.jidla||[]){r.lo+=j.lo||0;r.hi+=j.hi||0;r.b+=j.b||0;r.s+=j.s||0;r.t+=j.t||0;r.n++}return r}
const obdobi=s=>zive(S.obdobi).find(o=>o.od<=s&&o.do>=s);
const konec=(s,k)=>{if(s<dnes())return s;const v=D(s)[k];return v===undefined||v===null?plus(s,-1):s};
function serie(kon,n,f){const r=[];for(let i=0;i<n;i++){const x=f(D(plus(kon,-i)));if(x===null||x===undefined)return null;r.push(x)}return r}
function pravidla(s){
  const R=[],k=s<dnes()?s:plus(dnes(),-1);
  let x=serie(k,3,spanek);
  R.push(!x?{st:'malo',n:'Spánek',t:'Potřebuju 3 dny po sobě.'}:x.every(v=>v<7)?{st:'pozor',n:'Spánek je 3 dny pod 7 hodinami',t:'Dnes večerku o 30 minut dřív. Běh a gumy vynech.',id:'spanek'}:{st:'ok',n:'Spánek',t:`Poslední 3 dny v průměru ${fmt(avg(x),1)} h.`});
  const ku=konec(s,'unava'),pred=[];for(let i=4;i<32;i++){const u=D(plus(ku,-i)).unava;if(u!==undefined&&u!==null)pred.push(u)}
  const norm=pred.length>=7?med(pred):null;x=serie(ku,4,d=>d.unava);const x10=serie(ku,10,d=>d.unava);
  R.push(norm===null||!x?{st:'malo',n:'Únava',t:'Potřebuju aspoň 11 zapsaných dní, abych znal tvůj normál.'}:x.every(v=>v>=norm+2)?{st:'pozor',n:'Únava je 4 dny výrazně nad tvým normálem',t:x10&&x10.every(v=>v>=norm+2)?'Trvá to už 10 dní. Pošli trenérovi souhrn týdne a proberte to.':'Pauza v hubnutí, bez běhu a gum. Přidej spánek.',id:'unava'}:{st:'ok',n:'Únava',t:`Tvůj normál je ${fmt(norm,1)}, nic mimořádného.`});
  x=serie(konec(s,'rameno'),3,d=>d.rameno);
  R.push(!x?{st:'malo',n:'Ramena',t:'Potřebuju 3 dny po sobě.'}:x.every(v=>v>=4)?{st:'pozor',n:'Ramena bolí 3 dny po sobě 4/10 a víc',t:'Bez gum a domluv fyzioterapii.',id:'rameno'}:{st:'ok',n:'Ramena',t:'Bez trvalé bolesti.'});
  let po=pondeli(s);if(vahaTydne(po).n<3)po=plus(po,-7);const w=[0,1,2].map(i=>vahaTydne(plus(po,-7*i)));
  R.push(w.some(y=>y.n<2)?{st:'malo',n:'Tempo hubnutí',t:'Potřebuju 3 týdny, v každém aspoň 2 vážení.'}:w[1].p-w[0].p>.7&&w[2].p-w[1].p>.7?{st:'pozor',n:'Váha klesá 2 týdny rychleji než 0,7 kg týdně',t:'Přidej jídlo ve dvoufázových dnech, hlavně sacharidy kolem tréninků.',id:'vaha'}:{st:'ok',n:'Tempo hubnutí',t:`Změna proti minulému týdnu ${znam(w[0].p-w[1].p,1)} kg.`});
  const T=zive(S.testy).filter(t=>t.cas&&t.datum<=s).sort((a,b)=>a.datum<b.datum?-1:1),po3=T.length?T.filter(t=>t.nazev===T[T.length-1].nazev).slice(-3):[];
  const sp=(a,b)=>{const r=[];for(let i=a;i<b;i++){const v=spanek(D(plus(k,-i)));if(v!==null)r.push(v)}return r};const s1=sp(0,14),s2=sp(14,42);
  let nem=false;for(let i=0;i<14;i++)nem=nem||!!D(plus(s,-i)).nemoc;
  const horsi=po3.length===3&&po3[1].cas>po3[0].cas&&po3[2].cas>po3[0].cas,hs=s1.length>6&&s2.length>6&&avg(s1)<avg(s2)-.5;
  R.push(po3.length<3?{st:'malo',n:'Testy',t:'Potřebuju 3 stejné testy.'}:horsi&&(hs||nem)?{st:'pozor',n:'Dva horší testy a k tomu horší spánek nebo nemoc',t:'Ukonči hubnutí a objednej se k lékaři.',id:'test'}:{st:'ok',n:'Testy',t:horsi?'Dva horší testy po sobě. Spánek i zdraví drží, sleduj to.':'Bez opakovaného zhoršení.'});
  return R}
const znam=(n,d)=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n),d);
function vydej(){ // odhad z příjmu a trendu váhy za 28 dní
  const X=[],Y=[],E=[];for(let i=1;i<=28;i++){const s=plus(dnes(),-i),d=D(s);if(d.vaha){X.push(-i);Y.push(d.vaha)}if(d.uplny&&d.jidla?.length){const j=soucet(d);E.push((j.lo+j.hi)/2)}}
  if(E.length<14||Y.length<6||Math.max(...X)-Math.min(...X)<14)return{e:E.length,v:Y.length};
  const mx=avg(X),my=avg(Y);let a=0,b=0;X.forEach((x,i)=>{a+=(x-mx)*(Y[i]-my);b+=(x-mx)**2});return{kc:avg(E)-a/b*7700}}
function tyden(po){const r={po,sp:[],un:[],zat:0,vodaMin:0,km:0,beh:0,kc:[],car:[],uplne:0,zapis:0};
  for(let i=0;i<7;i++){const s=plus(po,i),d=D(s);const h=spanek(d);if(h!==null)r.sp.push(h);if(d.unava!=null)r.un.push(d.unava);
    for(const t of d.tren||[]){if(t.km){if(jeVoda(t))r.km+=t.km;else if(t.typ==='Běh')r.beh+=t.km}}
    for(const t of d.tren||[])if(t.rpe!=null){r.zat+=t.rpe*t.min;if(/voda|závod/i.test(t.typ))r.vodaMin+=t.min}
    if(d.upr)r.zapis++;if(d.uplny&&d.jidla?.length){const j=soucet(d),v=vahaProCil(s);r.uplne++;r.kc.push((j.lo+j.hi)/2);if(v)r.car.push({t:typ(s),g:j.s/v})}}
  r.v=vahaTydne(po);r.v0=vahaTydne(plus(po,-7));return r}
function priorita(w,kon){const a=pravidla(kon).filter(r=>r.st==='pozor');const por=['test','rameno','unava','spanek','vaha'];a.sort((x,y)=>por.indexOf(x.id)-por.indexOf(y.id));if(a[0])return a[0];
  const dv=w.car.filter(c=>c.t==='dvou').map(c=>c.g);if(dv.length&&avg(dv)<S.nast.sach.dvou[0])return{n:'Víc sacharidů ve dvoufázových dnech',t:`Průměr je ${fmt(avg(dv),1)} g/kg. Přidej hlavně mezi tréninky a k snídani.`};
  if(w.sp.length>2&&avg(w.sp)<7)return{n:'Spánek před ranní vodou',t:`Průměr je ${fmt(avg(w.sp),1)} h včetně odpoledního spánku.`};
  if(w.zapis<4)return{n:'Zápis',t:'Stačí ráno spánek, únava a ramena. Bez dat nejde nic poznat.'};
  return{n:'Drž, co funguje',t:'Žádné pravidlo se nespustilo a data nevypadají na problém.'}}

/* ---------- obrázky, barvy, metriky ---------- */
const OBR={Voda:'🏊',Posilovna:'🏋️',Běh:'🏃',Gumy:'💪',Závod:'🏁'},OAK={zavod:'🏁',soustredeni:'🌍',mereni:'📏',jine:'📌'};
const JO=[[/součet/i,'🧮'],[/joňt|ionť|izo|enduranz|sponser/i,'🥤'],[/gel|tyčink|gutar/i,'⚡'],[/protein|shake|kakao/i,'🥛'],[/jogurt|tvaroh|skyr|mléko|kefír/i,'🥣'],[/mysli|müsli|vločk|kaš/i,'🥣'],[/pizz/i,'🍕'],[/burger/i,'🍔'],[/kuř|krůt|kach/i,'🍗'],[/hověz|vepř|maso|steak|řízek|guláš|šunk/i,'🥩'],[/losos|ryb|tuň|treska/i,'🐟'],[/rýž|rizot/i,'🍚'],[/těstov|špaget|lasag|nudl/i,'🍝'],[/bramb|hranolk/i,'🥔'],[/vejc|vajíč|omelet/i,'🍳'],[/polév|vývar/i,'🍲'],[/chléb|chleb|rohlík|pečiv|toast|bagel|houst/i,'🍞'],[/sýr|mozzar/i,'🧀'],[/salát|zelenin|okurk|rajč/i,'🥗'],[/banán/i,'🍌'],[/jablk|ovoc|hrušk/i,'🍎'],[/med\b/i,'🍯'],[/ořech|mandl|arašíd/i,'🥜'],[/čokol|sušenk|dort|koláč|buch/i,'🍫'],[/káv|čaj/i,'☕'],[/džus|limo|kol[ay]/i,'🧃']];
const jo=n=>(JO.find(x=>x[0].test(n))||[0,'🍽️'])[1];
const STUP=['#14746f','#1b7566','#2a7657','#4a7239','#6a6c1f','#8a6110','#9a570f','#a04c2e','#9c4056','#8d3a78','#74398f'];
const SLOVO={unava:['svěží','svěží','svěží','v pohodě','v pohodě','unavený','unavený','hodně unavený','hodně unavený','vyřízený','vyřízený'],t:['volno','velmi lehké','lehké','střední','spíš těžké','těžké','těžké','velmi těžké','velmi těžké','extrémní','maximum']};
const MET={
 spanek:{n:'Spánek',j:'h',d:1,c:'--m-sp',f:s=>spanek(D(s)),cil:()=>S.nast.cilSpanku},
 zatez:{n:'Zátěž',j:'',d:0,c:'--m-za',sum:1,f:s=>{const T=(D(s).tren||[]).filter(t=>t.rpe!=null);return T.length?T.reduce((a,t)=>a+t.min*t.rpe,0):null},pop:'minuty × náročnost'},
 sach:{n:'Sacharidy',j:'g',d:0,c:'--m-sa',f:s=>D(s).jidla?.length?soucet(D(s)).s:null,celek:1},
 unava:{n:'Únava',j:'/10',d:1,c:'--m-un',f:s=>D(s).unava??null},
 vaha:{n:'Váha',j:'kg',d:1,c:'--m-va',f:s=>D(s).vaha||null,bod:1}};
MET.km={n:'Plavání',j:'km',d:1,c:'--m-km',sum:1,f:s=>{const T=(D(s).tren||[]).filter(t=>jeVoda(t)&&t.km);return T.length?T.reduce((a,t)=>a+t.km,0):null}};
const jeVoda=t=>/^(voda|závod)$/i.test(t.typ);
const ZAM={'':'nevybráno',vytrvalost:'Vytrvalost',prah:'Práh, VY3',rychlost:'Rychlost',technika:'Technika, volně',mix:'Smíšený'};
const POPIS={Voda:'8× 400 m po 5:00, průměr 4:32',Posilovna:'Dřep 4× 5 (100 kg), shyby 4× 8',Běh:'Volně po rovině',Gumy:'3× 20 tahů, střední guma'};
function trenPole(t,i){const p=k=>`tp:${i}:${k}`,km=jeVoda(t)||t.typ==='Běh',tep=`${inp(p('tep'),'Průměrný tep',t.tep,{d:1})}${inp(p('max'),'Nejvyšší tep',t.max,{d:1})}`,po=`<label>Popis<textarea data-i="${p('popis')}" data-k="${p('popis')}" rows="2" style="min-height:62px" placeholder="${esc(POPIS[t.typ]||'')}">${esc(t.popis)}</textarea></label>`;
  return (km?`<div class="g2 f">${inp(p('km'),'Vzdálenost (km)',t.km,{d:1})}${jeVoda(t)?`<label class="chk" style="align-self:end"><input type="checkbox" data-i="${p('zat')}" data-k="${p('zat')}" ${t.zat?'checked':''}>Zátěžovky</label>`:''}</div>`:'')+(km?`<details><summary>Tep${jeVoda(t)?', zaměření':''} a popis</summary><div class="g2">${tep}${jeVoda(t)?vyb(p('zam'),'Zaměření',t.zam||'',ZAM):''}</div><div class="f" style="margin-top:12px">${po}</div></details>`:`<div class="f">${po}</div>`)}
/* Srovnání tréninků ve vodě se zátěžovkami a bez nich, vždy jen v rámci stejného zaměření */
function zatez(kon){const G={};for(let i=0;i<84;i++)for(const t of D(plus(kon,-i)).tren||[]){if(t.typ!=='Voda'||t.rpe==null||!t.zam)continue;const g=G[t.zam]??={a:[],n:[]};g[t.zat?'a':'n'].push(t)}
  const L=Object.entries(G).filter(([,g])=>g.a.length&&g.n.length);
  if(!L.length)return'<p class="mut">U tréninků ve vodě zapiš náročnost, zaměření a případně Zátěžovky. Srovnání se ukáže, jakmile budeš mít stejné zaměření s nimi i bez nich.</p>';
  const pr=(T,f,d)=>{const v=T.map(f).filter(x=>x!=null&&Number.isFinite(x));return v.length?fmt(avg(v),d):'–'},R=[['Tréninků',T=>T.length],['Průměrný tep',T=>pr(T,t=>t.tep,0)],['Náročnost 0–10',T=>pr(T,t=>t.rpe,1)],['Km za hodinu',T=>pr(T,t=>t.km&&t.min?t.km/t.min*60:null,2)]];
  return L.map(([z,g])=>`<h3>${ZAM[z]}</h3><div class="tw"><table><tr><th></th><th class="n">Se zátěžovkami</th><th class="n">Bez nich</th></tr>${R.map(([n,f])=>`<tr><td>${n}</td><td class="n">${f(g.a)}</td><td class="n">${f(g.n)}</td></tr>`).join('')}</table></div>${Math.min(g.a.length,g.n.length)<5?'<p class="mut">Zatím málo tréninků, počkej aspoň na 5 v každém sloupci.</p>':''}`).join('')+'<p class="mut" style="margin-top:8px">Posledních 12 týdnů. Km za hodinu zahrnují i pauzy. Rozdíl může dělat i obsah tréninku, ne jen zátěžovky.</p>'}
let met='spanek',mes=null,kden=null,bylo=0;
const hodn=(m,v)=>`${fmt(v,m.d)}${m.j==='/10'?'':' '}${m.j}`.trim();

/* Kolik z dnešního zápisu je hotovo */
function kroky(){const d=D(den),T=d.tren||plan(den),r=[{n:'Spánek',ok:noc(d)!==null,x:'rano'},{n:'Pocit',ok:d.unava!=null&&d.rameno!=null,x:'rano'}];if(T.length)r.push({n:'Trénink',ok:T.every(t=>t.rpe!=null),x:'trenink'});r.push({n:'Jídlo',ok:!!d.uplny,x:'jidlo'});return r}
const podil=()=>{const k=kroky();return k.filter(x=>x.ok).length/k.length};
const PLAVEC='<svg class="pl" viewBox="0 0 96 60" aria-hidden="true"><path d="M8 41q14-9 34-6l16 5-6 9q-24 3-44-3z" fill="#e9b48c"/><path d="M4 40q8-3 16 0l-2 8q-8 1-14-3z" fill="#12344d"/><g class="ruka"><path d="M50 38Q52 14 72 17" fill="none" stroke="#e9b48c" stroke-width="8" stroke-linecap="round"/></g><circle cx="68" cy="37" r="10" fill="#e9b48c"/><path d="M58 37a10 10 0 0 1 18-6q-8 5-18 6z" fill="#ffb238"/><path d="M70 36h9" stroke="#12344d" stroke-width="4" stroke-linecap="round"/></svg>';
const VLNA=(t,c)=>`<svg class="vlna ${t}" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path fill="${c}" d="M0 20${Array(12).fill('q25-16 50 0t50 0').join('')}V60H0z"/></svg>`;
function hero(){const t=typ(den),K=kroky(),h=K.filter(x=>x.ok).length,n=zive(S.akce).filter(a=>a.typ==='zavod'&&(a.do||a.od)>=den).sort((a,b)=>a.od<b.od?-1:1)[0],dd=n?rozdil(den,n.od):null;
  return `<section class="hero ${t}"><div class="ht"><div><div class="hm">${TYPY[t]}${t==='volno'||t==='zavod'?'':' den'}</div>${n?dd>0?`<div class="hc"><b>${dd}</b> ${sklon(dd,'den','dny','dní')}</div><div class="hm">${esc(n.nazev)}</div>`:`<div class="hc"><b>Dnes</b></div><div class="hm">${esc(n.nazev)}</div>`:'<div class="hc"><b>Dobrý den</b></div>'}</div></div>
  <div class="draha" role="img" aria-label="Zápis dne: hotovo ${h} ze ${K.length}">${VLNA('v1','rgba(255,255,255,.16)')}<div class="pos" id="pos">${PLAVEC}</div>${VLNA('v2','rgba(255,255,255,.26)')}</div>
  <div class="hk">${K.map(k=>`<button data-a="skok" data-x="${k.x}" class="${k.ok?'ok':''}">${k.ok?'✓':'○'} ${k.n}</button>`).join('')}</div></section>`}
function plav(){const e=$('#pos');if(!e)return;const p=podil(),L=x=>`calc((100% - 92px)*${x})`;e.style.transition='none';e.style.left=L(bylo);void e.offsetWidth;e.style.transition='';e.style.left=L(p);bylo=p}
const kruh=(n,h,cil,txt,pod,c,a)=>{const p=Math.max(0,Math.min(1,cil?h/cil:0)),O=213.6;return `<button class="kr" data-a="${a[0]}" data-x="${a[1]}" aria-label="${esc(n)}: ${esc(txt)}, ${esc(pod)}"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="34" fill="none" stroke="var(--soft)" stroke-width="9"/>${p?`<circle class="oblouk" cx="42" cy="42" r="34" fill="none" stroke="var(${c})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${O*p} ${O}" transform="rotate(-90 42 42)"/>`:''}<text x="42" y="47" text-anchor="middle" class="kt">${esc(txt)}</text></svg><b>${n}</b><small>${pod}</small></button>`};
function kruhy(){const d=D(den),j=soucet(d),v=vahaProCil(den),sp=spanek(d),g=(k)=>v?Math.round((k==='b'?S.nast.bilk:S.nast.sach[typ(den)])[0]*v/5)*5:0;
  return kruh('Spánek',sp||0,S.nast.cilSpanku,sp===null?'–':fmt(sp,1)+' h',`cíl ${fmt(S.nast.cilSpanku,1)} h`,'--m-sp',['skok','rano'])+kruh('Sacharidy',j.s,g('s'),fmt(j.s)+' g',v?`od ${fmt(g('s'))} g`:'zapiš váhu','--m-sa',['jdi','jidlo'])+kruh('Bílkoviny',j.b,g('b'),fmt(j.b)+' g',v?`od ${fmt(g('b'))} g`:'zapiš váhu','--m-bi',['jdi','jidlo'])}

/* ---------- části stránky ---------- */
const IK={dnes:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',jidlo:'<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7v3h3zM17 13v8"/>',tyden:'<path d="M4 20V4M4 20h16M8 16l4-5 3 3 5-7"/>',kalendar:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',zavody:'<path d="M2 17c2 0 2-1.5 4-1.5S8 17 10 17s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 21c2 0 2-1.5 4-1.5S8 21 10 21s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M5 13l6-4-3-3 5-2"/><circle cx="17" cy="10" r="2"/>',nast:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'};
const NAZ={dnes:'Dnes',jidlo:'Jídlo',tyden:'Týden',kalendar:'Kalendář',zavody:'Závody',nast:'Data'};
function nav(){$('nav').innerHTML=Object.keys(NAZ).map(k=>`<button data-a="jdi" data-x="${k}" data-k="nav-${k}" ${pohled===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${IK[k]}</svg>${NAZ[k]}</button>`).join('')}
const skala=(id,nadpis,h,pop='')=>{const w=SLOVO[/^t\d/.test(id)?'t':id];return `<div class="f"><div class="lab"><b>${nadpis}</b> ${h!=null&&w?`<span class="slovo" style="--c:${STUP[h]}">${w[h]}</span>`:pop}</div><div class="sc" role="group" aria-label="${esc(nadpis)}">${[...Array(11).keys()].map(i=>`<button style="--c:${STUP[i]}" data-a="sk" data-x="${id}" data-n="${i}" data-k="${id}-${i}" aria-pressed="${h===i}">${i}</button>`).join('')}</div></div>`};
const inp=(id,l,h,o={})=>`<label>${l}<input data-i="${id}" data-k="${id}" ${o.t?`type="${o.t}"`:'type="text"'} ${o.d?'inputmode="decimal"':''} ${o.p?`placeholder="${esc(o.p)}"`:''} value="${esc(o.d&&h!=null?String(h).replace('.',','):h)}" autocomplete="off"></label>`;
const vyb=(id,l,h,o)=>`<label>${l}<select data-i="${id}" data-k="${id}">${Object.entries(o).map(([k,v])=>`<option value="${esc(k)}" ${k===String(h)?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const hlava=(t,m,l)=>`<div class="top">${l?`<button class="btn ic" data-a="${l}" data-x="-1" data-k="zpet" aria-label="Předchozí">‹</button>`:''}<h1>${t}<small>${m}</small></h1>${Y&&l==='den'?`<button id="sbtn" class="btn ic ${bezi?'toci':''} ${chybaS?'chyba':''}" data-a="sync" data-k="sync" aria-label="Synchronizovat"><span>⟳</span></button>`:''}${l?`<button class="btn ic" data-a="${l}" data-x="1" data-k="dal" aria-label="Další">›</button>`:''}</div>`;
const nazevDne=()=>{const r=rozdil(dnes(),den);return r===0?'Dnes':r===-1?'Včera':r===1?'Zítra':DNY[dt(den).getDay()].replace(/^./,c=>c.toUpperCase())};

function sachKarta(){const d=D(den),j=soucet(d),v=vahaProCil(den),t=typ(den);if(!v)return'<p class="mut">Zapiš váhu, ať spočítám rozmezí pro sacharidy a bílkoviny.</p>';
  const r=S.nast.sach[t].map(x=>Math.round(x*v/5)*5),b=S.nast.bilk.map(x=>Math.round(x*v/5)*5);
  const pruh=(n,ma,g)=>{const mx=g[1]*1.2;return `<div class="f"><div class="lab"><b>${n} ${fmt(ma)} g</b> z ${fmt(g[0])}–${fmt(g[1])} g</div><div class="bar" role="img" aria-label="${n} ${fmt(ma)} gramů, rozmezí ${g[0]} až ${g[1]} gramů"><u style="left:${g[0]/mx*100}%;width:${(g[1]-g[0])/mx*100}%"></u><i style="width:${Math.min(100,ma/mx*100)}%;background:var(${n==='Sacharidy'?'--m-sa':'--m-bi'})"></i></div></div>`};
  return pruh('Sacharidy',j.s,r)+pruh('Bílkoviny',j.b,b)+`<p class="mut">${j.n?`Energie ${MEZ({lo:Math.round(j.lo/10)*10,hi:Math.round(j.hi/10)*10})}, tuky ${fmt(j.t)} g. `:''}Rozmezí je návrh, potvrď ho s nutričním specialistou.</p>`}
function zamereni(){const p=den<=dnes()?pravidla(den).filter(r=>r.st==='pozor'):[];const zi=plus(den,1),rano=(D(zi).tren||plan(zi)).some(t=>t.cas==='ráno');let o='';
  for(const r of p)o+=`<div class="card note"><h2>${esc(r.n)}</h2><p>${esc(r.t)}</p></div>`;
  const ob=obdobi(den);
  let q='';for(const a of akceDne(den))q+=`<p>${OAK[a.typ]} <b>${esc(a.nazev)}</b></p>`;
  if(ob)q+=`<p>⚖️ ${REZIM[ob.rezim]}${ob.pozn?`: ${esc(ob.pozn)}`:''}. Do ${hez(ob.do)}</p>`;
  if(rano)q+=`<p>🌙 Zítra je ranní voda. Usínej kolem <b>${hm(hod(S.nast.budik)-S.nast.cilSpanku)}</b>.</p>`;
  return o+(q?`<div class="card">${q}</div>`:'')}

function vDnes(){const d=D(den),tr=d.tren||plan(den).map(t=>({...t,rpe:null}));const zal=S.zaloha?rozdil(iso(new Date(S.zaloha)),dnes()):null,ma=Object.keys(S.dny).length;
  return hlava(nazevDne(),`${DNY[dt(den).getDay()]} ${hez(den,1)}`,'den')+(!ma&&!S.akce.length?`<div class="card note" style="margin-bottom:12px"><h2>Začni nahráním svého nastavení</h2><p>V části Data nahraj soubor, který jsi dostal k aplikaci. Bez něj je kalendář prázdný.</p><button class="btn" data-a="jdi" data-x="nast">Otevřít Data</button></div>`:'')+
  `<div id="hero">${hero()}</div><div class="cols"><div class="col"><div class="card"><div id="kruhy" class="kruhy">${kruhy()}</div></div><div id="zam" class="col">${zamereni()}</div>
  <div class="card" id="k-rano"><h2>🌅 Ráno</h2><div class="g2">${inp('usnul','Usnul jsem',d.usnul,{t:'time'})}${inp('vstal','Vstal jsem',d.vstal,{t:'time'})}${inp('vaha','Váha (kg)',d.vaha,{d:1})}${inp('tep','Klidový tep',d.tep,{d:1})}</div>
  <p class="mut" id="spi" style="margin-top:8px">${spiText(d)}</p>
  ${skala('unava','Únava',d.unava,'0 čerstvý, 10 vyřízený')}${skala('rameno','Bolest ramen',d.rameno,'0 nic, 10 nejhorší')}
  <details><summary>Další údaje</summary><div class="g2">${inp('nap','Spánek přes den (min)',d.nap,{d:1})}${inp('tuk','Tuk z váhy (%)',d.tuk,{d:1})}${inp('pas','Pas (cm)',d.pas,{d:1})}</div><div class="row"><label class="chk"><input type="checkbox" data-i="nemoc" ${d.nemoc?'checked':''}>Jsem nemocný</label></div><label class="f">Poznámka<textarea data-i="pozn">${esc(d.pozn)}</textarea></label></details></div></div>
  <div class="col"><div class="card" id="k-trenink"><h2>🏊 Tréninky</h2>${tr.length?tr.map((t,i)=>`<div class="f tren"><div class="row"><b style="flex:1">${OBR[t.typ]||'🤸'} ${esc(t.typ)}${t.cas?` ${esc(t.cas)}`:''}</b><input data-i="tmin:${i}" data-k="tmin:${i}" type="text" inputmode="decimal" value="${esc(t.min)}" style="width:68px" aria-label="Minuty"> min <button class="btn s" data-a="tdel" data-x="${i}" aria-label="Odebrat trénink ${esc(t.typ)}">Odebrat</button></div>${skala('t'+i,'Náročnost',t.rpe,'vyplň po tréninku')}${trenPole(t,i)}</div>`).join(''):'<p class="mut">Nic v plánu.</p>'}
  <div class="row"><select id="ntyp" aria-label="Druh tréninku">${['Voda','Posilovna','Běh','Gumy','Závod','Jiné'].map(x=>`<option>${x}</option>`).join('')}</select><button class="btn" data-a="tadd">Přidat</button></div>
  <div class="f" style="margin-top:12px">${vyb('typ','Typ dne',d.typ||'',{'':`Automaticky (${TYPY[typ(den)].toLowerCase()})`,...TYPY})}</div></div>
  <div class="card"><h2>🍽️ Jídlo</h2><p class="mut">Fotku nebo popis odhadne Gemini, častá jídla přidáš jedním klepnutím.</p><div class="row"><button class="btn p" data-a="jdi" data-x="jidlo">Zapsat jídlo</button></div></div>
  ${ma>6&&(zal===null||zal>7)?`<div class="card"><h2>💾 Záloha</h2><p>${zal===null?'Zálohu ještě nemáš.':`Poslední záloha je stará ${zal} dní.`} ${Y?'':'Data jsou jen v tomto zařízení.'}</p><button class="btn" data-a="zal">Stáhnout zálohu</button></div>`:''}</div></div>`}
const spiText=d=>{const n=noc(d);return n===null?'Zapiš čas usnutí a vstávání.':`V noci ${fmt(n,1)} h${d.nap?`, celkem ${fmt(spanek(d),1)} h`:''}.`};

const MEZ=j=>Math.round(j.lo)===Math.round(j.hi)?`${fmt(j.lo)} kcal`:`${fmt(j.lo)}–${fmt(j.hi)} kcal`;
const jRad=j=>`${MEZ(j)}, S ${fmt(j.s)} g, B ${fmt(j.b)} g, T ${fmt(j.t)} g${j.jist?`, jistota ${esc(j.jist)}`:''}`;
function jForm(p,j={}){const v=k=>pismo[p+k]??j[k]??null;return `<div class="g2">${inp(p+'nazev','Název',v('nazev'))}${inp(p+'g','Množství (g)',v('g'),{d:1})}</div><div class="row">${vyb(p+'na','Hodnoty jsou',v('na')||'porce',{porce:'za celou porci','100':'na 100 g'})}${vyb(p+'jed','Energie v',v('jed')||'kcal',{kcal:'kcal',kJ:'kJ'})}</div><div class="g4 f">${inp(p+'e','Energie',v('e'),{d:1})}${inp(p+'s','Sach.',v('s'),{d:1})}${inp(p+'b','Bílk.',v('b'),{d:1})}${inp(p+'t','Tuky',v('t'),{d:1})}</div>`}
function vJidlo(){const d=D(den),L=d.jidla||[],O=zive(S.oblibena).sort((a,b)=>(b.n||0)-(a.n||0));
  return hlava('Jídlo',`${nazevDne()}, ${hez(den)}`,'den')+`<div class="cols"><div class="col"><div class="card"><div id="sach">${sachKarta()}</div><label class="chk"><input type="checkbox" data-i="uplny" ${d.uplny?'checked':''}>Den je zapsaný celý</label><p class="mut">Neúplné dny do průměrů nepočítám.</p></div>
  <div class="card"><h2>Zapsáno</h2>${L.length?L.map((j,i)=>edit===j.id?`<div class="li"><div>${eForm(j)}</div></div>`:`<div class="li"><span class="em">${jo(j.nazev)}</span><div><b>${esc(j.nazev)}</b>${j.g?` ${fmt(j.g)} g`:''}<br><span class="mut">${jRad(j)}${j.popis?`<br>${esc(j.popis)}`:''}</span></div><button class="btn s" data-a="jed" data-x="${j.id}" aria-label="Upravit ${esc(j.nazev)}">Upravit</button></div>`).join(''):'<p class="mut">Zatím nic.</p>'}</div></div>
  <div class="col"><div class="card"><h2>Častá jídla</h2>${O.length?`<div class="chips">${O.map(o=>`<button class="chip" data-a="oadd" data-x="${o.id}" data-k="o-${o.id}"><span class="em">${jo(o.nazev)}</span><span>${esc(o.nazev)}<br><small>${o.g?fmt(o.g)+' g, ':''}${MEZ(o)}</small></span></button>`).join('')}</div><details style="margin-top:12px"><summary>Odebrat z častých</summary>${O.map(o=>`<div class="li"><div>${esc(o.nazev)}</div><button class="btn s" data-a="odel" data-x="${o.id}">Odebrat</button></div>`).join('')}</details>`:'<p class="mut">U zapsaného jídla zvol Upravit a pak Uložit mezi častá. Příště ho přidáš jedním klepnutím.</p>'}</div>
  <div class="card"><h2>Přidat jídlo</h2>
  <details data-d="ai" ${pismo.dAi?'open':''}><summary>Odhad z fotky nebo popisu (Gemini, Claude)</summary><ol style="padding-left:20px;margin:0 0 10px"><li>Napiš gramáž, olej a omáčku, pokud je znáš. Zbytek popíše AI sama.</li><li>Zkopíruj celé zadání a vlož ho do Gemini nebo Claudu, k tomu případně fotku.</li><li>Celou odpověď vlož dolů. Název i slovní popis se vyplní samy.</li></ol><label>1. Co o jídle víš (nepovinné)<textarea data-i="ai:popis" placeholder="Kuře s rýží, asi 200 g masa, lžíce oleje">${esc(pismo['ai:popis'])}</textarea></label><label class="f" style="margin-top:12px">2. Zadání pro Gemini nebo Claude (poznámka se doplní sama)<textarea id="zad" data-k="zad" readonly rows="8" style="font-size:14px">${esc(zadani())}</textarea></label><div class="row f"><button class="btn p" data-a="aikop">Zkopírovat zadání</button></div><label class="f" style="margin-top:12px">3. Odpověď<textarea placeholder="Sem vlož celou odpověď" data-i="ai:odp">${esc(pismo['ai:odp'])}</textarea></label><div class="row f"><button class="btn p" data-a="aicti">Načíst odpověď</button></div>
  ${nabidka?`<h3>Zkontroluj odhad</h3>${inp('ai:jm','Název jídla',pismo['ai:jm'])}<label class="f" style="margin-top:12px">Slovní popis (vyplnil se sám, můžeš ho upravit)<textarea data-i="ai:pp" data-k="ai:pp">${esc(pismo['ai:pp'])}</textarea></label><div class="row f"><button class="btn s" data-a="ppkop">Zkopírovat popis</button></div>${nabidka.map((j,i)=>`<div class="li"><div><b>${esc(j.nazev)}</b> ${j.g?fmt(j.g)+' g':''}<br><span class="mut">${jRad(j)}</span>${j.pozor?`<br><span class="mut">Makra nesedí s energií, ověř je.</span>`:''}</div><button class="btn s" data-a="aiven" data-x="${i}">Vynechat</button></div>`).join('')}<div class="row f"><button class="btn p" data-a="aijedno">${nabidka.length>1?'Přidat jako jedno jídlo':'Přidat do dne'}</button>${nabidka.length>1?'<button class="btn" data-a="aiuloz">Přidat po složkách</button>':''}</div>`:''}</details>
  <details data-d="ru" ${pismo.dRu?'open':''}><summary>Ručně z etikety nebo tabulek</summary>${jForm('r:')}<div class="row f"><button class="btn p" data-a="radd">Přidat</button></div></details>
  <details data-d="so" ${pismo.dSo?'open':''}><summary>Součet celého dne z jiné aplikace</summary><p class="mut">Třeba z Kalorických Tabulek. Když ho zapíšeš, počítá se místo jednotlivých položek dne.</p><div class="row">${vyb('c:jed','Energie v',pismo['c:jed']||'kcal',{kcal:'kcal',kJ:'kJ'})}</div><div class="g4 f">${inp('c:e','Energie',pismo['c:e'],{d:1})}${inp('c:s','Sach.',pismo['c:s'],{d:1})}${inp('c:b','Bílk.',pismo['c:b'],{d:1})}${inp('c:t','Tuky',pismo['c:t'],{d:1})}</div><div class="row f"><button class="btn p" data-a="cadd">Uložit součet</button></div></details></div></div></div>`}
function eForm(j){const p='e:';return `<div class="g2">${inp(p+'nazev','Název',j.nazev)}${inp(p+'g','Množství (g)',j.g,{d:1})}</div><p class="mut" style="margin-top:6px">Když změníš jen množství, hodnoty přepočítám.</p><div class="g2">${inp(p+'lo','Kcal od',Math.round(j.lo),{d:1})}${inp(p+'hi','Kcal do',Math.round(j.hi),{d:1})}</div><div class="g2" style="margin-top:12px;grid-template-columns:repeat(3,minmax(0,1fr))">${inp(p+'s','Sach.',zao(j.s),{d:1})}${inp(p+'b','Bílk.',zao(j.b),{d:1})}${inp(p+'t','Tuky',zao(j.t),{d:1})}</div><label class="f" style="margin-top:12px">Popis<textarea data-i="e:popis">${esc(j.popis)}</textarea></label><div class="row f"><button class="btn p" data-a="euloz" data-x="${j.id}">Uložit</button><button class="btn" data-a="ofav" data-x="${j.id}">Uložit mezi častá</button><button class="btn" data-a="edel" data-x="${j.id}">Smazat</button></div>`}
const zao=n=>n==null?null:Math.round(n*10)/10;

function denGraf(po){const m=MET[met],V=[...Array(7).keys()].map(i=>{const s=plus(po,i);return{s,v:m.f(s),ne:m.celek&&!D(s).uplny}}),ma=V.filter(x=>x.v!=null);
  if(!ma.length)return`<p class="prazdno">Tenhle týden tu ještě nic není.</p>`;
  const W=innerWidth<860?340:480,H=196,cil=m.cil?.(),nej=Math.max(...ma.map(x=>x.v),cil||0),lo=m.bod?Math.min(...ma.map(x=>x.v))-1:0,hi=m.bod?nej+1:met==='unava'?10:nej*1.12||1,kr=(W-20)/7,Y=v=>22+(hi-v)/(hi-lo)*(H-54);let g='';
  if(cil)g+=`<line x1="10" x2="${W-10}" y1="${Y(cil)}" y2="${Y(cil)}" stroke="var(--mut)" stroke-dasharray="4 4"/><text x="${W-10}" y="${Y(cil)-5}" text-anchor="end">cíl ${fmt(cil,1)} ${m.j}</text>`;
  g+=`<line x1="10" x2="${W-10}" y1="${H-32}" y2="${H-32}" stroke="var(--line)"/>`;
  V.forEach((x,i)=>{const cx=10+kr*i+kr/2,vy=x.s===den;g+=`<g data-a="gden" data-x="${x.s}" data-k="g-${i}" role="button" tabindex="0" aria-label="${DNY[dt(x.s).getDay()]}: ${x.v==null?'bez údaje':hodn(m,x.v)}"><rect x="${cx-kr/2}" y="0" width="${kr}" height="${H}" rx="10" fill="${vy?'var(--soft)':'transparent'}"/>`;
    if(x.v!=null){const y=Y(x.v),b=Math.min(34,kr-12),v=Math.max(0,H-32-y);g+=m.bod?`<circle cx="${cx}" cy="${y}" r="6" fill="var(${m.c})"/>`:`<path class="sl" d="M${cx-b/2} ${H-32}v${-Math.max(0,v-4)}q0-4 4-4h${b-8}q4 0 4 4v${Math.max(0,v-4)}z" fill="var(${m.c})" ${x.ne?'opacity=".45"':''}/>`;if(vy||x.v===Math.max(...ma.map(z=>z.v)))g+=`<text class="hod" x="${cx}" y="${y-(m.bod?12:6)}" text-anchor="middle">${fmt(x.v,m.d)}</text>`}
    g+=`<text x="${cx}" y="${H-12}" text-anchor="middle" ${vy?'class="hod"':''}>${['Po','Út','St','Čt','Pá','So','Ne'][i]}</text></g>`});
  const x=V.find(z=>z.s===den);return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${m.n} po dnech">${g}</svg><div class="row det"><span style="flex:1"><b>${DNY[dt(den).getDay()]} ${hez(den)}:</b> ${x.v==null?'bez údaje':hodn(m,x.v)}${x.v!=null&&x.ne?', den není zapsaný celý':''}</span><button class="btn s" data-a="otevri" data-x="${den}">Otevřít den</button></div>`}
function graf(kon){const m=MET[met],B=[],zac=plus(pondeli(kon),-7*11);for(let i=0;i<12;i++){const po=plus(zac,7*i),v=[];for(let k=0;k<7;k++){const s=plus(po,k),x=m.f(s);if(x!=null&&!(m.celek&&!D(s).uplny))v.push(x)}if(v.length)B.push({x:i*7+3,y:m.sum?v.reduce((a,b)=>a+b,0):avg(v),po,n:v.length})}
  if(B.length<2)return'<p class="prazdno">Trend se ukáže, až budeš mít údaje ze dvou týdnů.</p>';
  const P=[];if(m.bod)for(let i=0;i<84;i++){const v=m.f(plus(zac,i));if(v)P.push([i,v])}
  const ys=[...B.map(b=>b.y),...P.map(p=>p[1])],rz=Math.max(...ys)-Math.min(...ys)||1,krk=[.2,.5,1,2,5,10,20,50,100,200,500,1000,2000,5000,1e4].find(k=>rz/k<=4)||2e4,lo=Math.floor(Math.min(...ys)/krk)*krk,hi=Math.max(lo+krk,Math.ceil(Math.max(...ys)/krk)*krk),W=innerWidth<860?340:480,H=200,X=x=>46+x/83*(W-62),Y=y=>12+(hi-y)/(hi-lo)*(H-44);let g='';
  for(let y=lo;y<=hi+1e-9;y+=krk)g+=`<line x1="46" x2="${W-16}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text x="40" y="${Y(y)+4}" text-anchor="end">${fmt(y,krk<1?1:0)}</text>`;
  for(let i=0;i<12;i+=3)g+=`<text x="${X(i*7+3)}" y="${H-8}" text-anchor="middle">${hez(plus(zac,7*i))}</text>`;
  g+=P.map(p=>`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="var(--mut)" opacity=".55"/>`).join('')+`<polyline class="cara" pathLength="1" fill="none" stroke="var(${m.c})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${B.map(b=>X(b.x)+','+Y(b.y)).join(' ')}"/>`;
  g+=B.map(b=>{const t=`Týden od ${hez(b.po)}: ${hodn(m,b.y)}`;return `<g data-tip="${t}" tabindex="0" role="img" aria-label="${t}"><circle cx="${X(b.x)}" cy="${Y(b.y)}" r="15" fill="transparent"/><circle cx="${X(b.x)}" cy="${Y(b.y)}" r="4.5" fill="var(${m.c})" stroke="var(--card)" stroke-width="2"/></g>`}).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${m.n}, 12 týdnů">${g}</svg><div id="tip">${m.sum?'Součet za týden':'Týdenní průměr'}${m.bod?', šedé tečky jsou jednotlivá vážení':''}. Klepni na bod.</div><details><summary>Tabulka</summary><div class="tw"><table><tr><th>Týden od</th><th class="n">${m.n}</th><th class="n">Dní</th></tr>${B.slice().reverse().map(b=>`<tr><td>${hez(b.po)}</td><td class="n">${hodn(m,b.y)}</td><td class="n">${b.n}</td></tr>`).join('')}</table></div></details>`}
const grafy=po=>`<div class="card"><h2>📊 Grafy</h2><div class="pily" role="group" aria-label="Co zobrazit">${Object.entries(MET).map(([k,m])=>`<button data-a="met" data-x="${k}" data-k="met-${k}" aria-pressed="${met===k}" style="--c:var(${m.c})"><i></i>${m.n}</button>`).join('')}</div><h3>Den po dni</h3>${denGraf(po)}<h3>Posledních 12 týdnů</h3>${graf(konecTydne(po))}</div>`;
const st=(n,h,m='')=>`<div><div class="lab">${n}</div><div class="big">${h}</div><div class="mut">${m}</div></div>`;
function konecTydne(po){const k=plus(po,6);return k>dnes()?dnes():k}
function vTyden(){const po=pondeli(den),w=tyden(po),k=konecTydne(po),pr=priorita(w,k),e=vydej(),ty=S.tydny[po]||{},sk=t=>w.car.filter(c=>c.t===t).map(c=>c.g);
  return hlava('Týden',rozsah(po,plus(po,6)),'tyd')+`<div class="cols"><div class="col"><div class="card note"><div class="mut">🎯 Hlavní priorita</div><h2>${esc(pr.n)}</h2><p>${esc(pr.t)}</p></div>
  <div class="card"><h2>Souhrn</h2><div class="stats">${st('Spánek',w.sp.length?fmt(avg(w.sp),1)+' h':'–',`${w.sp.length} ${sklon(w.sp.length,'den','dny','dní')}`)}${st('Únava',fmt(avg(w.un),1),'průměr 0–10')}${st('Voda',fmt(w.vodaMin/60,1)+' h','jen ohodnocené tréninky')}${st('Plavání',w.km?fmt(w.km,1)+' km':'–',w.beh?`běh ${fmt(w.beh,1)} km`:'ze zapsaných tréninků')}${st('Zátěž',fmt(w.zat),'minuty × náročnost')}${st('Váha',w.v.n?fmt(w.v.p,1)+' kg':'–',w.v.n&&w.v0.n?znam(w.v.p-w.v0.p,1)+' kg za týden':`${w.v.n}× vážení`)}${st('Energie',w.kc.length?fmt(Math.round(avg(w.kc)/50)*50):'–',`kcal denně, ${w.uplne} ${sklon(w.uplne,'celý den','celé dny','celých dní')}`)}</div>
  <h3>Sacharidy podle dne</h3><div class="tw"><table><tr><th>Den</th><th class="n">Průměr</th><th class="n">Rozmezí</th></tr>${Object.keys(TYPY).map(t=>`<tr><td>${TYPY[t]}</td><td class="n">${sk(t).length?fmt(avg(sk(t)),1):'–'}</td><td class="n">${S.nast.sach[t].map(x=>fmt(x,x%1?1:0)).join('–')} g/kg</td></tr>`).join('')}</table></div></div></div>
  <div class="col">${grafy(po)}
  <div class="card"><h2>Pravidla</h2>${pravidla(k).map(r=>`<div class="li"><div><b>${{ok:'✅ V pořádku',pozor:'⚠️ Pozor',malo:'⏳ Málo dat'}[r.st]}:</b> ${esc(r.n)}<br><span class="mut">${esc(r.t)}</span></div></div>`).join('')}</div>
  <div class="card"><h2>Skutečný výdej</h2>${e.kc?`<p class="big">${fmt(Math.round((e.kc-250)/50)*50)}–${fmt(Math.round((e.kc+250)/50)*50)} kcal</p><p class="mut">Denní průměr z příjmu a vývoje váhy za 28 dní. Je to odhad, zkreslí ho nezapsané jídlo i voda v těle.</p>`:`<p class="mut">Spočítám ho z 28 dní: aspoň 14 celých dní jídla (máš ${e.e}) a 6 vážení (máš ${e.v}).</p>`}</div>
  <div class="card"><h2>🩳 Zátěžovky: s nimi a bez nich</h2>${zatez(k)}</div>
  <div class="card"><h2>Z Yarmillu</h2><div class="g2">${inp('y:km','Kilometry',ty.km,{d:1})}${inp('y:vy3','VY3 (km)',ty.vy3,{d:1})}</div><div class="row f"><button class="btn p" data-a="souhrn">Zkopírovat souhrn týdne</button></div><p class="mut" style="margin-top:8px">Souhrn vlož do chatu s Claudem k rozboru. Před odesláním trenérovi vymaž, co sdílet nechceš.</p></div></div></div>`}

function mesic(){const d0=dnes();mes??=d0.slice(0,7)+'-01';kden??=d0;const zac=pondeli(mes),N=[];for(let i=0;i<42;i++){const s=plus(zac,i);if(i>=35&&s.slice(0,7)!==mes.slice(0,7))break;N.push(s)}
  const m=dt(mes).toLocaleDateString('cs-CZ',{month:'long',year:'numeric'}),A=akceDne(kden),o=obdobi(kden);
  return `<div class="card"><div class="top" style="margin-bottom:8px"><button class="btn ic" data-a="mes" data-x="-1" data-k="m-" aria-label="Předchozí měsíc">‹</button><h2 style="flex:1;margin:0;text-align:center">${m}</h2><button class="btn ic" data-a="mes" data-x="1" data-k="m+" aria-label="Další měsíc">›</button></div>
  <div class="mrizka">${['Po','Út','St','Čt','Pá','So','Ne'].map(x=>`<span>${x}</span>`).join('')}${N.map(s=>{const a=akceDne(s)[0],r=obdobi(s)?.rezim||'';return `<button data-a="kden" data-x="${s}" data-k="kd-${s}" class="${r} ${a?.typ==='zavod'?'zav':''} ${s===d0?'dnes':''} ${s.slice(0,7)!==mes.slice(0,7)?'jiny':''}" aria-pressed="${s===kden}" aria-label="${hez(s,1)}${a?', '+esc(a.nazev):''}${D(s).upr?', zapsáno':''}">${dt(s).getDate()}<em>${a?OAK[a.typ]:D(s).upr?'•':''}</em></button>`}).join('')}</div>
  <div class="leg"><span><i class="mirne"></i>mírné hubnutí</span><span><i class="drzet"></i>držet</span><span><i class="stav"></i>podle stavu</span><span><i class="zav"></i>závod</span><span>• zapsáno</span></div>
  <div class="row det"><span style="flex:1"><b>${DNY[dt(kden).getDay()]} ${hez(kden)}</b><br>${A.map(a=>`${OAK[a.typ]} ${esc(a.nazev)}`).join('<br>')||TYPY[typ(kden)]}${o?`<br><span class="mut">${REZIM[o.rezim]}</span>`:''}</span><button class="btn s" data-a="otevri" data-x="${kden}">Otevřít den</button></div></div>`}
function vKal(){const d0=dnes(),A=zive(S.akce).sort((a,b)=>a.od<b.od?-1:1),bud=A.filter(a=>(a.do||a.od)>=d0),min=A.filter(a=>(a.do||a.od)<d0).reverse(),O=zive(S.obdobi).sort((a,b)=>a.od<b.od?-1:1);
  const r=a=>{const n=rozdil(d0,a.od);return `<div class="li">${n>0?`<span class="odp ${a.typ}"><b>${n}</b>${sklon(n,'den','dny','dní')}</span>`:`<span class="em">${OAK[a.typ]}</span>`}<div><b>${esc(a.nazev)}</b><br><span class="mut">${rozsah(a.od,a.do)}, ${AKCE[a.typ].toLowerCase()}${a.pozn?`. ${esc(a.pozn)}`:''}</span></div><button class="btn s" data-a="kdel" data-x="${a.id}" aria-label="Smazat ${esc(a.nazev)}">Smazat</button></div>`};
  return hlava('Kalendář','Závody, soustředění a režim váhy')+`<div class="cols"><div class="col">${mesic()}<div class="card"><h2>Co tě čeká</h2>${bud.map(r).join('')||'<p class="mut">Zatím nic.</p>'}${min.length?`<details><summary>Minulé (${min.length})</summary>${min.map(r).join('')}</details>`:''}</div></div>
  <div class="col"><div class="card"><h2>Přidat akci</h2>${inp('k:nazev','Název',pismo['k:nazev'])}<div class="g2" style="margin-top:12px">${inp('k:od','Od',pismo['k:od'],{t:'date'})}${inp('k:do','Do',pismo['k:do'],{t:'date'})}${vyb('k:typ','Typ',pismo['k:typ']||'zavod',AKCE)}</div><div class="row f"><button class="btn p" data-a="kadd">Přidat</button></div></div>
  <div class="card"><h2>Režim váhy</h2>${O.map(o=>`<div class="li"><div><b>${REZIM[o.rezim]}</b>${o.od<=d0&&o.do>=d0?' (teď)':''}<br><span class="mut">${rozsah(o.od,o.do)}${o.pozn?`, ${esc(o.pozn)}`:''}</span></div><button class="btn s" data-a="bdel" data-x="${o.id}">Smazat</button></div>`).join('')||'<p class="mut">Zatím nic.</p>'}<details><summary>Přidat období</summary><div class="g2">${inp('b:od','Od',pismo['b:od'],{t:'date'})}${inp('b:do','Do',pismo['b:do'],{t:'date'})}${vyb('b:rezim','Režim',pismo['b:rezim']||'drzet',REZIM)}</div><div class="f" style="margin-top:12px">${inp('b:pozn','Poznámka',pismo['b:pozn'])}</div><div class="row f"><button class="btn p" data-a="badd">Přidat</button></div></details></div></div></div>`}

const KP=[['datum','Datum','date'],['zavod','Závod'],['vysledek','Čas a místo'],['tuhnuti','Tuhnutí rukou','sk'],['zacatek','Kdy to začalo'],['dech','Potíže s dechem','sk'],['rozcv','Rozcvičení (co, jak dlouho)'],['cekani','Čekání na start (min)'],['lek','Lék před závodem (co, kolik, kdy)'],['kofein','Kofein (co, kolik, kdy)'],['jidlo','Jídlo a pití před i během'],['spanek','Spánek noc před (h)'],['unava','Únava před závodem','sk'],['voda','Teplota vody, vlny, proud'],['kola','Pozice po kolech'],['pozn','Poznámka']];
function pozice(t){const P=(String(t||'').match(/\d+/g)||[]).map(Number);if(P.length<3||P.some(x=>x>300))return'';const W=300,H=84,a=Math.min(...P),b=Math.max(...P),X=i=>26+i*(W-52)/(P.length-1),Y=v=>24+(v-a)/((b-a)||1)*(H-46);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:360px;display:block" role="img" aria-label="Pozice po kolech: ${P.join(', ')}"><polyline class="cara" pathLength="1" fill="none" stroke="var(--m-za)" stroke-width="2.5" stroke-linejoin="round" points="${P.map((v,i)=>X(i)+','+Y(v)).join(' ')}"/>${P.map((v,i)=>`<circle cx="${X(i)}" cy="${Y(v)}" r="4.5" fill="var(--m-za)" stroke="var(--card)" stroke-width="2"/><text class="hod" x="${X(i)}" y="${Y(v)-9}" text-anchor="middle">${v}.</text><text x="${X(i)}" y="${H-2}" text-anchor="middle">${i+1}</text>`).join('')}</svg><span class="mut">Pozice po kolech, výš je lépe</span>`}
function vZav(){const K=zive(S.karty).sort((a,b)=>a.datum<b.datum?1:-1),T=zive(S.testy).sort((a,b)=>a.datum<b.datum?1:-1),c=edit?.startsWith?.('karta:')?(K.find(x=>x.id===edit.slice(6))||{}):null;
  if(c)return hlava(c.id?'Karta závodu':'Nová karta','Vyplň hned po závodě, dokud si to pamatuješ')+`<div class="card">${KP.map(([k,l,t])=>t==='sk'?skala('z:'+k,l,pismo['z:'+k]??null,'0 vůbec, 10 nejhorší'):`<div class="f">${inp('z:'+k,l,pismo['z:'+k]??'',{t})}</div>`).join('')}<div class="row"><button class="btn p" data-a="zuloz">Uložit</button><button class="btn" data-a="zzpet">Zpět</button>${c.id?`<button class="btn" data-a="zdel" data-x="${c.id}">Smazat</button>`:''}</div></div>`;
  const tu=K.filter(k=>k.tuhnuti>=4),be=K.filter(k=>k.tuhnuti!=null&&k.tuhnuti<4);const sl=(L,k)=>L.map(x=>x[k]).filter(x=>x!=null&&x!=='').map(x=>esc(x)).join('<br>')||'–';
  return hlava('Závody a testy','Hledáme, co je jiné, když ruce ztuhnou')+`<div class="cols"><div class="col"><div class="card"><h2>🏁 Karty závodů</h2><button class="btn p" data-a="znova">Nová karta</button><div style="margin-top:10px">${K.map(k=>`<div class="li"><div><b>${esc(k.zavod)}</b><br><span class="mut">${k.datum?hez(k.datum,1):''}${k.vysledek?`, ${esc(k.vysledek)}`:''}, ${k.tuhnuti!=null&&k.tuhnuti!==''?`tuhnutí ${k.tuhnuti}/10`:k.stav?esc(k.stav):'tuhnutí nevyplněno'}</span>${pozice(k.kola)}</div><button class="btn s" data-a="zed" data-x="${k.id}">Otevřít</button></div>`).join('')||'<p class="mut">Zatím nic.</p>'}</div></div></div>
  <div class="col"><div class="card"><h2>🔍 Srovnání</h2>${tu.length&&be.length?`<div class="tw"><table><tr><th></th><th>S tuhnutím (${tu.length})</th><th>Bez tuhnutí (${be.length})</th></tr>${['rozcv','cekani','lek','kofein','jidlo','spanek','unava','dech','voda'].map(k=>`<tr><th>${KP.find(x=>x[0]===k)[1]}</th><td>${sl(tu,k)}</td><td>${sl(be,k)}</td></tr>`).join('')}</table></div><p class="mut" style="margin-top:8px">Z pár závodů příčinu nepoznáš, jen co stojí za ověření.</p>`:'<p class="mut">Ukáže se, až budeš mít aspoň jeden závod s tuhnutím 4 a víc a jeden bez něj.</p>'}</div>
  <div class="card"><h2>⏱️ Testy</h2>${T.map(t=>`<div class="li"><div><b>${mmss(t.cas)}</b> ${esc(t.nazev)}<br><span class="mut">${hez(t.datum,1)}${t.pozn?`, ${esc(t.pozn)}`:''}</span></div><button class="btn s" data-a="xdel" data-x="${t.id}">Smazat</button></div>`).join('')}<details ${T.length?'':'open'}><summary>Přidat test</summary><div class="g2">${inp('x:datum','Datum',pismo['x:datum']??dnes(),{t:'date'})}${inp('x:nazev','Test',pismo['x:nazev']??'400 + 4× 400 m, průměr')}${inp('x:cas','Čas (m:ss,0)',pismo['x:cas'])}</div><div class="f" style="margin-top:12px">${inp('x:pozn','Tuhnutí, dech, bazén, poznámka',pismo['x:pozn'])}</div><div class="row f"><button class="btn p" data-a="xadd">Přidat</button></div></details></div></div></div>`}
const mmss=s=>s==null?'–':`${Math.floor(s/60)}:${(s%60).toFixed(1).padStart(4,'0').replace('.',',')}`;
const cas=t=>{const m=/^(?:(\d+):)?(\d+)(?:[.,](\d+))?$/.exec(String(t||'').trim());return m?(+(m[1]||0))*60+parseFloat(m[2]+'.'+(m[3]||0)):null};

function vNast(){const n=S.nast;return hlava('Data a nastavení',`Zapsaných dní: ${Object.keys(S.dny).length}`)+`<div class="cols"><div class="col">${sKarta()}<div class="card"><h2>Záloha</h2><p>Soubor se všemi zápisy. Nahraný soubor se sloučí s tím, co tu už je.</p><p class="mut">${S.zaloha?`Poslední záloha ${new Date(S.zaloha).toLocaleString('cs-CZ')}`:'Zálohu ještě nemáš.'}</p><div class="row"><button class="btn p" data-a="zal">Stáhnout zálohu</button><button class="btn" data-a="nahraj">Nahrát zálohu nebo nastavení</button><button class="btn" data-a="csv">Dny do CSV</button><button class="btn" data-a="csvt">Tréninky do CSV</button></div><input type="file" id="soubor" accept=".json,application/json" hidden></div>
  <div class="card"><h2>Rozmezí jídla (g na kg váhy)</h2>${Object.keys(TYPY).map(t=>`<div class="row"><b style="flex:1">Sacharidy, ${TYPY[t].toLowerCase()}</b><input data-i="n:sach:${t}:0" style="width:68px" inputmode="decimal" value="${String(n.sach[t][0]).replace('.',',')}" aria-label="od">–<input data-i="n:sach:${t}:1" style="width:68px" inputmode="decimal" value="${String(n.sach[t][1]).replace('.',',')}" aria-label="do"></div>`).join('')}<div class="row"><b style="flex:1">Bílkoviny</b><input data-i="n:bilk:0" style="width:68px" inputmode="decimal" value="${String(n.bilk[0]).replace('.',',')}" aria-label="od">–<input data-i="n:bilk:1" style="width:68px" inputmode="decimal" value="${String(n.bilk[1]).replace('.',',')}" aria-label="do"></div></div></div>
  <div class="col"><div class="card"><h2>Běžný týden</h2><div class="g2">${inp('n:budik','Budík na ranní vodu',n.budik,{t:'time'})}${inp('n:cilSpanku','Cíl spánku (h)',n.cilSpanku,{d:1})}</div>${[1,2,3,4,5,6,0].map(d=>`<div class="li"><div><b>${DNY[d]}</b><br>${(n.tyden[d]||[]).map((t,i)=>`<button class="btn s" style="margin:4px 4px 0 0" data-a="wdel" data-x="${d}:${i}" aria-label="Odebrat ${esc(t.typ)} ${esc(t.cas)}">${esc(t.typ)} ${esc(t.cas)}, ${t.min} min ×</button>`).join('')||'<span class="mut">volno</span>'}</div></div>`).join('')}<div class="row"><select id="wd" aria-label="Den">${[1,2,3,4,5,6,0].map(d=>`<option value="${d}">${DNY[d]}</option>`).join('')}</select><select id="wt" aria-label="Druh">${['Voda','Posilovna','Běh','Gumy'].map(x=>`<option>${x}</option>`).join('')}</select><select id="wc" aria-label="Kdy"><option>ráno</option><option>dopoledne</option><option>odpoledne</option></select><input id="wm" inputmode="numeric" value="120" style="width:72px" aria-label="Minuty"><button class="btn" data-a="wadd">Přidat</button></div></div>
  <div class="card"><h2>Verze aplikace</h2><p>Máš verzi ${VERZE}.</p><p class="mut">Po nahrání nových souborů na GitHub počkej pár minut a klepni na tlačítko. Zápisy zůstanou.</p><button class="btn" data-a="aktual">Načíst nejnovější verzi</button></div>
  <div class="card"><h2>Smazat vše</h2><p class="mut">Smaže data v tomto zařízení. Předtím si stáhni zálohu.</p><button class="btn" data-a="smaz">Smazat všechna data</button></div></div></div>`}

/* ---------- vykreslení ---------- */
const V={dnes:vDnes,jidlo:vJidlo,tyden:vTyden,kalendar:vKal,zavody:vZav,nast:vNast};
let ant;function kresli(nahoru){const k=document.activeElement?.dataset?.k,y=scrollY,ot=[...document.querySelectorAll('details')].map(d=>d.open),puv=$('#v').dataset.p;nav();$('#v').innerHTML=V[pohled]();plav();
  const tady=pohled+(edit||'');if(puv!==tady){const v=$('#v');v.classList.remove('an');void v.offsetWidth;v.classList.add('an');clearTimeout(ant);ant=setTimeout(()=>v.classList.remove('an'),1100)}if(puv===tady)document.querySelectorAll('details').forEach((d,i)=>{if(ot[i])d.open=true});$('#v').dataset.p=tady;
  scrollTo(0,nahoru?0:y);if(k&&!nahoru)document.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({preventScroll:true})}
function zive2(){const he=$('#hero'),kr=$('#kruhy');if(he){he.innerHTML=hero();plav()}if(kr)kr.innerHTML=kruhy();const z=$('#zam'),s=$('#sach'),p=$('#spi');if(z)z.innerHTML=zamereni();if(s)s.innerHTML=sachKarta();if(p)p.textContent=spiText(D(den))}

/* ---------- jídlo ---------- */
function prevod(p){const f=k=>num(pismo[p+k]),g=f('g'),na=pismo[p+'na']||'porce';let e=f('e');if(e===null){toast('Doplň energii.');return null}if(na==='100'&&!g){toast('U hodnot na 100 g doplň množství.');return null}
  if((pismo[p+'jed']||'kcal')==='kJ')e/=4.184;const m=na==='100'?g/100:1;return{lo:e*m,hi:e*m,s:(f('s')||0)*m,b:(f('b')||0)*m,t:(f('t')||0)*m,g}}
function pridej(L){zmen(den,{jidla:[...(D(den).jidla||[]),...L.map(j=>({id:uid(),...j}))]})}
const vymaz=p=>Object.keys(pismo).filter(k=>k.startsWith(p)).forEach(k=>delete pismo[k]);
function zadani(){return `Odhadni výživové hodnoty jídla z fotky nebo popisu.
Moje poznámka: ${(pismo['ai:popis']||'').trim()||'(viz fotka)'}

Postup:
1. Když chybí něco, co odhad výrazně mění (gramáž, olej, omáčka), polož mi nejvýš 2 krátké otázky a počkej na odpověď.
2. U baleného jídla použij etiketu, u ostatního běžné tabulky potravin. Čísla si nevymýšlej. Když si nejsi jistý, rozšiř rozmezí energie a napiš nízkou jistotu.
3. Pak odpověz přesně v tomto tvaru, nejdřív slovní popis a pod ním JSON v bloku kódu:
Popis: kuřecí prsa pečená 200 g; rýže vařená 250 g; olej 10 g
{"jidlo":"Kuře s rýží","popis":"kuřecí prsa pečená 200 g; rýže vařená 250 g; olej 10 g","polozky":[{"nazev":"rýže vařená","g":250,"kcal_min":300,"kcal_max":350,"b":6,"s":70,"t":1,"jistota":"střední"}]}

Pravidla zápisu:
- jidlo: krátký název celého jídla, 2 až 5 slov.
- Popis nad JSON i popis uvnitř JSON jsou stejný text: všechny složky ve tvaru "potravina úprava množství g", oddělené středníkem, od největší po nejmenší. Uveď i olej, omáčku a nápoj. Co jen odhaduješ, označ "asi".
- polozky: stejné složky ve stejném pořadí jako v popisu. nazev piš malými písmeny jako "potravina úprava", například "brambory vařené". Olej a omáčku dej zvlášť.
- g je hmotnost hotového jídla na talíři. Hodnoty jsou za celou snědenou porci: b = bílkoviny, s = sacharidy, t = tuky, vše v gramech.
- jistota: nízká, střední, nebo vysoká.`}
let nabInfo=null;
const popisZ=L=>L.map(j=>j.nazev+(j.g?` ${fmt(j.g)} g`:'')).join('; ');
function ctiAI(t){let j;const sl=/^[\s>*_#]*popis[*_]*\s*:[*_]*\s*(.+)$/im.exec(t.split(/[{[]/)[0])?.[1]?.replace(/[*_]+$/,'').trim()||'';
  const kus=[...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m=>m[1]),a=t.indexOf('['),o=t.indexOf('{');if(a>=0&&(o<0||a<o))kus.push(t.slice(a,t.lastIndexOf(']')+1));if(o>=0)kus.push(t.slice(o,t.lastIndexOf('}')+1));
  for(const k of kus){try{const x=JSON.parse(k.trim());if(x&&typeof x==='object'){j=x;break}}catch{}}if(!j)return null;
  const info=!Array.isArray(j)&&j&&(j.jidlo||j.popis)?{jidlo:String(j.jidlo||'').trim().slice(0,80),popis:String(j.popis||sl).trim().slice(0,500)}:sl?{jidlo:'',popis:sl.slice(0,500)}:null;if(!Array.isArray(j))j=j?.polozky||j?.jidla||[j];if(!Array.isArray(j))return null;const r=[];for(const x of j){if(!x||typeof x!=='object')continue;let lo=num(x.kcal_min??x.kcal),hi=num(x.kcal_max??x.kcal);if(lo===null&&hi===null)continue;lo??=hi;hi??=lo;if(lo>hi)[lo,hi]=[hi,lo];
    const q={nazev:String(x.nazev||'Jídlo').slice(0,120),g:num(x.g),lo,hi,b:Math.max(0,num(x.b)||0),s:Math.max(0,num(x.s)||0),t:Math.max(0,num(x.t)||0),jist:['nízká','střední','vysoká'].includes(x.jistota)?x.jistota:''};if(lo<0||hi>10000)continue;
    const m=4*q.b+4*q.s+9*q.t;q.pozor=m<lo*.75-20||m>hi*1.25+20;r.push(q)}if(r.length)nabInfo=info;return r.length?r:null}
async function kopiruj(t,m){try{await navigator.clipboard.writeText(t);toast(m)}catch{const a=document.createElement('textarea');a.value=t;document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();toast(ok?m:'Kopírování se nepovedlo.')}}

/* ---------- záloha ---------- */
async function stahni(nazev,txt,typ){const b=new Blob([txt],{type:typ}),f=new File([b],nazev,{type:typ});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return true}catch(e){if(e.name==='AbortError')return false}}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nazev;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);return true}
function slouc(N){let n=0;for(const[k,d]of Object.entries(N.dny||{}))if(/^\d{4}-\d\d-\d\d$/.test(k)&&d&&typeof d==='object'){const v=sloucDen(S.dny[k],d);if(kan(v)!==kan(S.dny[k])){S.dny[k]=v;n++}}
  for(const[k,d]of Object.entries(N.tydny||{}))if(!S.tydny[k]||novejsi(S.tydny[k],S.tydny[k].upr||0,d,d.upr||0))S.tydny[k]=d;
  for(const l of['oblibena','akce','obdobi','karty','testy']){const m=new Map(S[l].map(x=>[x.id,x]));for(const x of N[l]||[])if(x?.id&&(!m.has(x.id)||novejsi(m.get(x.id),m.get(x.id).upr||0,x,x.upr||0)))m.set(x.id,x);S[l]=[...m.values()].sort((x,y)=>x.id<y.id?-1:1)}
  if(N.nast&&novejsi(S.nast,S.nast.upr||0,N.nast,N.nast.upr||0))S.nast=dopln({nast:N.nast}).nast;uloz();return n}

/* ---------- synchronizace: soukromý repozitář na GitHubu, obsah je zašifrovaný (AES-GCM) ---------- */
const KEY2='plav-sync-v1';let Y=null,bezi=false,ceka=false,casovac,chybaS='';
try{Y=JSON.parse(localStorage.getItem(KEY2))}catch{}
const ulozY=()=>{try{Y?localStorage.setItem(KEY2,JSON.stringify(Y)):localStorage.removeItem(KEY2)}catch{}};
const b64=u=>{let r='';for(let i=0;i<u.length;i+=32768)r+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(r)},zb64=t=>Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0));
const klic=()=>crypto.subtle.importKey('raw',zb64(Y.k),'AES-GCM',false,['encrypt','decrypt']);
async function sifruj(t){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await klic(),new TextEncoder().encode(t))),o=new Uint8Array(12+c.length);o.set(iv);o.set(c,12);return b64(o)}
async function desifruj(t){const u=zb64(t);try{return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},await klic(),u.subarray(12)))}catch{throw Error('Data nejdou rozšifrovat. Zadej kód z prvního zařízení.')}}
async function otisk(t){return b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))))}
async function gh(c,o={}){let q;try{q=await fetch('https://api.github.com/repos/'+Y.r+c,{cache:'no-store',...o,headers:{Authorization:'Bearer '+Y.t,Accept:'application/vnd.github+json',...(o.body?{'Content-Type':'application/json'}:{})}})}catch{throw Error('GitHub teď není dostupný. Zkus to později.')}
  if(q.status===401)throw Error('Klíč neplatí nebo vypršel. Vytvoř nový.');if(q.status===403||q.status===429)throw Error('GitHub přístup odmítl. Zkontroluj oprávnění Contents: Read and write.');return q}
const casti=()=>{const r={zaklad:{nast:S.nast,tydny:S.tydny,oblibena:S.oblibena,akce:S.akce,obdobi:S.obdobi,karty:S.karty,testy:S.testy}};for(const[k,d]of Object.entries(S.dny))(r[k.slice(0,7)]??={dny:{}}).dny[k]=d;return r};
async function seznam(){const q=await gh('/contents/');if(q.status===404)return{};if(!q.ok)throw Error('GitHub vrátil chybu '+q.status+'.');const l=await q.json();return Object.fromEntries((Array.isArray(l)?l:[]).filter(f=>/^(zaklad|\d{4}-\d\d)\.denik$/.test(f.name)).map(f=>[f.name.slice(0,-6),f.sha]))}
async function kolo(){const L=await seznam();let n=0;
  for(const[k,sha]of Object.entries(L)){if(Y.sha[k]===sha)continue;const q=await gh('/git/blobs/'+sha);if(!q.ok)throw Error('Stažení se nepovedlo ('+q.status+').');const t=await desifruj(new TextDecoder().decode(zb64((await q.json()).content)));n+=slouc(JSON.parse(t));Y.sha[k]=sha;Y.ot[k]=await otisk(t);ulozY()}
  for(const k of Object.keys(casti())){const t=kan(casti()[k]),o=await otisk(t);if(L[k]&&Y.ot[k]===o)continue;const q=await gh(`/contents/${k}.denik`,{method:'PUT',body:JSON.stringify({message:'Záloha deníku',content:btoa(await sifruj(t)),...(L[k]?{sha:L[k]}:{})})});
    if(q.status===409||q.status===422)return{znovu:true,n};if(!q.ok)throw Error(q.status===404?'Klíč nesmí do repozitáře zapisovat. Nastav Contents: Read and write.':'Odeslání se nepovedlo ('+q.status+').');Y.sha[k]=(await q.json()).content.sha;Y.ot[k]=o;ulozY()}
  return{n}}
async function synchronizuj(rucne){if(!Y)return;if(bezi){ceka=true;return}if(!navigator.onLine){if(rucne)toast('Jsi bez internetu. Zápisy odešlu později.');return}
  bezi=true;ceka=false;clearTimeout(casovac);stavS();let n=0;try{let i=0,v;do{v=await kolo();n+=v.n}while(v.znovu&&++i<4);if(v.znovu)throw Error('Obě zařízení ukládala najednou. Zkus to znovu.');Y.kdy=Date.now();ulozY();chybaS='';if(rucne)toast(n?`Synchronizováno, změněných dní: ${n}.`:'Synchronizováno.')}catch(e){chybaS=e.message||'Synchronizace se nepovedla.';if(rucne)toast(chybaS)}
  bezi=false;const p=document.activeElement,pise=/^(INPUT|TEXTAREA|SELECT)$/.test(p?.tagName||'')&&p.type!=='checkbox';if((n||pohled==='nast')&&!edit&&!pise)kresli();else stavS();if(ceka)naplanuj()}
function naplanuj(){if(!Y)return;if(bezi){ceka=true;return}clearTimeout(casovac);casovac=setTimeout(()=>synchronizuj(),45e3);ceka=true}
const popisS=()=>bezi?'Synchronizuji…':chybaS?chybaS:Y?.kdy?`Naposledy ${new Date(Y.kdy).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}`:'Zatím neproběhla';
function stavS(){const e=$('#stavS'),b=$('#sbtn');if(e)e.textContent=popisS();if(b){b.classList.toggle('toci',bezi);b.classList.toggle('chyba',!!chybaS)}}
const kodS=()=>'DENIK1.'+b64(new TextEncoder().encode(JSON.stringify({r:Y.r,t:Y.t,k:Y.k})));
async function pripoj(nove){Y={sha:{},ot:{},kdy:null,...nove};try{const q=await gh('');if(q.status===404)throw Error('Repozitář nevidím. Zkontroluj název a že má k němu klíč přístup.');if(!q.ok)throw Error('GitHub vrátil chybu '+q.status+'.');if(!(await q.json()).private)throw Error('Repozitář je veřejný. Pro data založ nový jako Private.');const L=await seznam();
    if(!Y.k){if(Object.keys(L).length)throw Error('V repozitáři už data jsou. Použij kód z prvního zařízení.');Y.k=b64(crypto.getRandomValues(new Uint8Array(32)))}else if(L.zaklad){const b=await gh('/git/blobs/'+L.zaklad);await desifruj(new TextDecoder().decode(zb64((await b.json()).content)))}
    ulozY();vymaz('s:');await synchronizuj(true);kresli()}catch(e){Y=null;ulozY();toast(e.message);kresli()}}
function sKarta(){if(!crypto?.subtle)return'';return `<div class="card"><h2>🔄 Synchronizace mobil a PC</h2>${Y?`<p id="stavS">${esc(popisS())}</p><p class="mut">Probíhá sama po otevření a chvíli po zápisu. Data jsou na GitHubu zašifrovaná.</p><div class="row"><button class="btn p" data-a="sync">Synchronizovat teď</button></div><details><summary>Přidat druhé zařízení</summary><p>Zkopíruj kód a na druhém zařízení ho vlož do Data → Synchronizace.</p><p class="mut">Kód otevírá tvoje data. Neposílej ho do chatu ani nikomu jinému. Ulož si ho do správce hesel, bez něj data z GitHubu nepřečteš.</p><button class="btn" data-a="skod">Zkopírovat kód</button></details><details><summary>Odpojit toto zařízení</summary><p class="mut">Zápisy tu zůstanou, jen se přestanou posílat.</p><button class="btn" data-a="sodpoj">Odpojit</button></details>`:
  `<p>Zápisy z mobilu uvidíš na PC a naopak. Nastavuje se jednou.</p><details><summary>První zařízení</summary><ol style="padding-left:20px;margin:0 0 10px"><li>Založ <a href="https://github.com/new?name=denik-data&visibility=private" target="_blank" rel="noopener">soukromý repozitář</a> denik-data (Private).</li><li>Vytvoř <a href="https://github.com/settings/personal-access-tokens/new?name=Plavecky%20denik&contents=write&expires_in=365" target="_blank" rel="noopener">přístupový klíč</a> jen pro něj, s oprávněním Contents: Read and write.</li><li>Obojí vyplň tady.</li></ol>${inp('s:r','Repozitář (jméno/denik-data)',pismo['s:r'])}<div class="f" style="margin-top:12px">${inp('s:t','Přístupový klíč',pismo['s:t'],{t:'password'})}</div><div class="row f"><button class="btn p" data-a="sprvni">Zapnout</button></div></details><details><summary>Druhé zařízení (mám kód)</summary>${inp('s:kod','Kód z prvního zařízení',pismo['s:kod'],{t:'password'})}<div class="row f"><button class="btn p" data-a="sdruhe">Připojit</button></div></details>`}</div>`}
function csv(){const h=['datum','typ','spanek_noc_h','spanek_den_min','klidovy_tep','unava','rameno','vaha_kg','tuk_pct','pas_cm','nemoc','trenink_min','zatez','kcal_min','kcal_max','bilkoviny_g','sacharidy_g','tuky_g','den_uplny'];const c=x=>x==null?'':typeof x==='number'?String(Math.round(x*100)/100):x;
  return h.join(',')+'\n'+Object.keys(S.dny).sort().map(s=>{const d=D(s),j=soucet(d),T=(d.tren||[]).filter(t=>t.rpe!=null),ma=j.n>0;return[s,typ(s),noc(d),d.nap,d.tep,d.unava,d.rameno,d.vaha,d.tuk,d.pas,d.nemoc?1:0,T.length?T.reduce((a,t)=>a+t.min,0):'',T.length?T.reduce((a,t)=>a+t.min*t.rpe,0):'',ma?j.lo:'',ma?j.hi:'',ma?j.b:'',ma?j.s:'',ma?j.t:'',d.uplny?1:0].map(c).join(',')}).join('\n')}
function csvT(){const q=x=>{x=x==null?'':typeof x==='number'?String(Math.round(x*100)/100):String(x);if(/^[=+@-]/.test(x))x="'"+x;return/[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x};return'datum,druh,kdy,minuty,km,narocnost,tep_prumer,tep_max,zatezovky,zamereni,popis\n'+Object.keys(S.dny).sort().flatMap(s=>(D(s).tren||[]).filter(t=>t.rpe!=null||t.km||t.popis).map(t=>[s,t.typ,t.cas,t.min,t.km,t.rpe,t.tep,t.max,jeVoda(t)?(t.zat?1:0):'',t.zam,t.popis].map(q).join(','))).join('\n')}
function souhrn(){const po=pondeli(den),w=tyden(po),k=konecTydne(po),y=S.tydny[po]||{},p=priorita(w,k),ob=obdobi(k);const L=[`Týden ${rozsah(po,plus(po,6))}`,`Spánek: ${fmt(avg(w.sp),1)} h (${w.sp.length} dní), únava ${fmt(avg(w.un),1)}/10`,`Zátěž (minuty × náročnost): ${fmt(w.zat)}, voda ${fmt(w.vodaMin/60,1)} h, ${y.km!=null?`${fmt(y.km,1)} km, VY3 ${fmt(y.vy3,1)} km`:w.km?`${fmt(w.km,1)} km podle deníku`:'km nezapsané'}${w.beh?`, běh ${fmt(w.beh,1)} km`:''}`,`Váha: ${fmt(w.v.p,1)} kg (${w.v.n}× vážení)${w.v0.n&&w.v.n?`, změna ${znam(w.v.p-w.v0.p,1)} kg`:''}`,`Energie: ${w.kc.length?fmt(avg(w.kc)):'–'} kcal denně (${w.uplne} celých dní)`,`Sacharidy: ${w.car.map(c=>`${TYPY[c.t].toLowerCase()} ${fmt(c.g,1)} g/kg`).join(', ')||'–'}`,ob?`Režim: ${REZIM[ob.rezim]}`:'','','Dny:'];
  for(let i=0;i<7;i++){const s=plus(po,i),d=D(s);if(!d.upr)continue;const j=soucet(d);L.push(`${DNY[dt(s).getDay()]} ${hez(s)}: spánek ${fmt(spanek(d),1)} h, únava ${d.unava??'–'}, ramena ${d.rameno??'–'}, ${(d.tren||[]).filter(t=>t.rpe!=null).map(t=>`${t.typ} ${t.min} min ${t.rpe}/10${t.km?` ${fmt(t.km,1)} km`:''}${t.tep?` tep ${t.tep}`:''}${t.zat?' zátěžovky':''}${t.popis?` (${t.popis})`:''}`).join(', ')||'bez hodnocení tréninku'}${j.n?`, ${fmt(j.lo)}–${fmt(j.hi)} kcal, S ${fmt(j.s)} g, B ${fmt(j.b)} g${d.uplny?'':' (neúplné)'}`:''}${d.nemoc?', nemoc':''}${d.pozn?`, pozn.: ${d.pozn}`:''}`)}
  L.push('',`Priorita podle aplikace: ${p.n}. ${p.t}`,...pravidla(k).filter(r=>r.st==='pozor').map(r=>`Pravidlo: ${r.n}`));return L.join('\n').replace(/\n{3,}/g,'\n\n')}

/* ---------- události ---------- */
const trenink=()=>(D(den).tren||plan(den)).map(t=>({rpe:null,...t}));
const smazani=(l,id)=>{const x=S[l].find(y=>y.id===id);if(x){x.del=true;x.upr=Date.now();uloz()}};
const AK={
 jdi(x){pohled=x;edit=null;nabidka=null;kresli(1)},
 skok(x){if(x==='jidlo')return AK.jdi(x);$('#k-'+x)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})},
 met(x){met=x;kresli();$('#v').classList.add('an');clearTimeout(ant);ant=setTimeout(()=>$('#v').classList.remove('an'),1100)},
 gden(x){den=x;kresli()},
 otevri(x){den=x;AK.jdi('dnes')},
 mes(x){const d=dt(mes);d.setMonth(d.getMonth()+(+x));mes=iso(d);kresli()},
 kden(x){kden=x;if(x.slice(0,7)!==mes.slice(0,7))mes=x.slice(0,7)+'-01';kresli()},
 den(x){den=plus(den,+x);edit=null;nabidka=null;kresli()},
 tyd(x){den=plus(den,7*x);kresli()},
 sk(x,b){const n=+b.dataset.n;if(x.startsWith('z:')){pismo[x]=pismo[x]===n?null:n}else if(/^t\d+$/.test(x)){const T=trenink(),t=T[+x.slice(1)];t.rpe=t.rpe===n?null:n;zmen(den,{tren:T})}else zmen(den,{[x]:D(den)[x]===n?null:n});kresli()},
 tdel(x){const T=trenink();T.splice(+x,1);zmen(den,{tren:T});kresli()},
 tadd(){const t=$('#ntyp').value;zmen(den,{tren:[...trenink(),{typ:t,cas:'',min:{Voda:120,Gumy:20,Běh:40}[t]||60,rpe:null}]});kresli()},
 jed(x){edit=x;kresli()},
 euloz(x){const L=(D(den).jidla||[]).map(j=>{if(j.id!==x)return j;const f=k=>{const e=$(`[data-i="e:${k}"]`);return e?e.value:null},g=num(f('g')),q={...j,nazev:f('nazev').trim()||j.nazev,g};const st0={lo:Math.round(j.lo),hi:Math.round(j.hi),s:zao(j.s),b:zao(j.b),t:zao(j.t)};let zm=false;for(const k in st0){const n=num(f(k))??0;if(n!==st0[k]){q[k]=Math.max(0,n);zm=true}}if(!zm&&j.g&&g&&g!==j.g){for(const k in st0)q[k]=j[k]*g/j.g;if(q.popis&&f('popis')===q.popis)q.popis=''}const np=(f('popis')||'').trim();if(np!==(j.popis||''))q.popis=np;if(q.lo>q.hi)[q.lo,q.hi]=[q.hi,q.lo];return q});edit=null;zmen(den,{jidla:L});kresli()},
 edel(x){edit=null;zmen(den,{jidla:(D(den).jidla||[]).filter(j=>j.id!==x)});kresli()},
 ofav(x){AK.euloz(x);const j=(D(den).jidla||[]).find(y=>y.id===x);const st=zive(S.oblibena).find(o=>o.nazev===j.nazev),o={...j,id:st?.id||uid(),n:st?.n||1,upr:Date.now()};S.oblibena=S.oblibena.filter(y=>y.id!==o.id).concat(o);uloz();toast('Uloženo mezi častá.');kresli()},
 oadd(x){const o=S.oblibena.find(y=>y.id===x);o.n=(o.n||0)+1;o.upr=Date.now();const{id,n,upr,del,...j}=o;pridej([j]);toast(`Přidáno: ${o.nazev}`);kresli()},
 odel(x){smazani('oblibena',x);kresli()},
 radd(){const j=prevod('r:');if(!j)return;pridej([{nazev:(pismo['r:nazev']||'').trim()||'Jídlo',...j,jist:''}]);vymaz('r:');toast('Přidáno.');kresli()},
 cadd(){const j=prevod('c:');if(!j)return;const N=SOU;zmen(den,{jidla:[...(D(den).jidla||[]).filter(y=>y.nazev!==N),{id:uid(),nazev:N,...j,jist:''}],uplny:true});vymaz('c:');toast('Součet uložen, den je označený jako celý.');kresli()},
 aikop(){kopiruj(zadani(),'Zadání je zkopírované.')},
 aicti(){const r=ctiAI(pismo['ai:odp']||'');if(!r)return toast('V odpovědi jsem nenašel čísla. Zkopíruj ji celou.');nabidka=r;pismo['ai:jm']=nabInfo?.jidlo||(r.length===1?r[0].nazev:r.slice(0,3).map(j=>j.nazev).join(', '));pismo['ai:pp']=nabInfo?.popis||popisZ(r);if(!(pismo['ai:popis']||'').trim())pismo['ai:popis']=pismo['ai:pp'];kresli()},
 ppkop(){kopiruj(pismo['ai:pp']||'','Popis je zkopírovaný.')},
 aiven(x){const c=(pismo['ai:pp']||'').split(/\s*;\s*/);if(c.length===nabidka.length){c.splice(+x,1);pismo['ai:pp']=c.join('; ')}nabidka.splice(+x,1);if(!nabidka.length)nabidka=null;kresli()},
 aijedno(){const L=nabidka,z=k=>L.reduce((a,j)=>a+(j[k]||0),0),P=['nízká','střední','vysoká'],q=L.map(j=>P.indexOf(j.jist)).filter(i=>i>=0),n=(pismo['ai:jm']||'').trim()||L[0].nazev;pridej([{nazev:n,g:L.every(j=>j.g)?z('g'):null,lo:z('lo'),hi:z('hi'),b:z('b'),s:z('s'),t:z('t'),jist:q.length?P[Math.min(...q)]:'',popis:(pismo['ai:pp']||'').trim()}]);nabidka=null;nabInfo=null;vymaz('ai:');toast('Přidáno.');kresli()},
 aiuloz(){pridej(nabidka.map(({pozor,...j})=>j));nabidka=null;nabInfo=null;vymaz('ai:');toast('Přidáno.');kresli()},
 kadd(){const n=(pismo['k:nazev']||'').trim(),od=pismo['k:od'];if(!n||!od)return toast('Doplň název a datum.');let d=pismo['k:do']||od;if(d<od)d=od;S.akce.push({id:uid(),upr:Date.now(),nazev:n,od,do:d,typ:pismo['k:typ']||'zavod'});uloz();vymaz('k:');kresli()},
 kdel(x){if(confirm('Smazat akci?')){smazani('akce',x);kresli()}},
 badd(){const od=pismo['b:od'],d=pismo['b:do'];if(!od||!d||d<od)return toast('Doplň obě data ve správném pořadí.');S.obdobi.push({id:uid(),upr:Date.now(),od,do:d,rezim:pismo['b:rezim']||'drzet',pozn:pismo['b:pozn']||''});uloz();vymaz('b:');kresli()},
 bdel(x){if(confirm('Smazat období?')){smazani('obdobi',x);kresli()}},
 znova(){vymaz('z:');pismo['z:datum']=dnes();edit='karta:nova';kresli(1)},
 zed(x){vymaz('z:');const k=S.karty.find(y=>y.id===x);for(const[p]of KP)if(k[p]!=null)pismo['z:'+p]=k[p];edit='karta:'+x;kresli(1)},
 zzpet(){edit=null;kresli(1)},
 zuloz(){const id=edit.slice(6),st=S.karty.find(y=>y.id===id),k={...(st||{}),id:st?id:uid(),upr:Date.now()};for(const[p]of KP)k[p]=pismo['z:'+p]??null;if(!k.zavod||!k.datum)return toast('Doplň závod a datum.');S.karty=S.karty.filter(y=>y.id!==k.id).concat(k);uloz();edit=null;vymaz('z:');toast('Karta je uložená.');kresli(1)},
 zdel(x){if(confirm('Smazat kartu?')){smazani('karty',x);edit=null;kresli(1)}},
 xadd(){const c=cas(pismo['x:cas']);if(c===null)return toast('Čas zapiš jako 4:32,5.');S.testy.push({id:uid(),upr:Date.now(),datum:pismo['x:datum']||dnes(),nazev:pismo['x:nazev']||'400 + 4× 400 m, průměr',cas:c,pozn:pismo['x:pozn']||''});uloz();vymaz('x:');kresli()},
 xdel(x){if(confirm('Smazat test?')){smazani('testy',x);kresli()}},
 souhrn(){kopiruj(souhrn(),'Souhrn je zkopírovaný.')},
 async zal(){const st=S.zaloha;S.zaloha=Date.now();if(await stahni(`plavecky-denik-zaloha-${dnes()}.json`,JSON.stringify(S),'application/json')){uloz()}else S.zaloha=st;kresli()},
 csv(){stahni(`plavecky-denik-${dnes()}.csv`,'\ufeff'+csv(),'text/csv')},
 csvt(){stahni(`plavecky-denik-treninky-${dnes()}.csv`,'\ufeff'+csvT(),'text/csv')},
 sync(){synchronizuj(true)},
 skod(){kopiruj(kodS(),'Kód je zkopírovaný.')},
 sodpoj(){if(confirm('Odpojit synchronizaci v tomto zařízení?')){Y=null;chybaS='';ulozY();clearTimeout(casovac);kresli()}},
 sprvni(){let x=(pismo['s:r']||'').trim().replace(/^https?:\/\/github\.com\//,'').replace(/(\.git)?\/?$/,'');const t=(pismo['s:t']||'').trim();if(!/^[\w.-]+\/[\w.-]+$/.test(x))return toast('Repozitář napiš jako jméno/denik-data.');if(!t)return toast('Doplň přístupový klíč.');toast('Připojuji…');pripoj({r:x,t})},
 sdruhe(){try{const m=/DENIK1\.([\w+/=]+)/.exec(pismo['s:kod']||''),o=JSON.parse(new TextDecoder().decode(zb64(m[1])));if(!o.r||!o.t||!o.k)throw 0;toast('Připojuji…');pripoj({r:o.r,t:o.t,k:o.k})}catch{toast('Kód není celý. Zkopíruj ho znovu.')}},
 nahraj(){$('#soubor').click()},
 wdel(x){const[d,i]=x.split(':');S.nast.tyden[d].splice(+i,1);S.nast.upr=Date.now();uloz();kresli()},
 wadd(){const d=$('#wd').value;S.nast.tyden[d]=[...(S.nast.tyden[d]||[]),{typ:$('#wt').value,cas:$('#wc').value,min:num($('#wm').value)||60}];S.nast.upr=Date.now();uloz();kresli()},
 async aktual(){if(!navigator.onLine)return toast('Jsi bez internetu.');try{for(const f of['index.html','app.js'])await fetch(f,{cache:'reload'});for(const k of await caches.keys())if(k.startsWith('denik-'))await caches.delete(k);for(const g of await navigator.serviceWorker.getRegistrations())if(new URL(g.scope).pathname===new URL('./',location.href).pathname)await g.unregister()}catch{}location.replace(location.pathname+'?v='+Date.now())},
 smaz(){if(confirm('Opravdu smazat všechna data v tomto zařízení? Synchronizace se tu odpojí.')){Y=null;ulozY();clearTimeout(casovac);localStorage.removeItem(KEY);S=VYCHOZI();kresli(1)}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)AK[b.dataset.a]?.(b.dataset.x,b)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('g[data-a]')){e.preventDefault();AK[e.target.dataset.a](e.target.dataset.x,e.target)}});
document.addEventListener('toggle',e=>{const k={ai:'dAi',ru:'dRu',so:'dSo'}[e.target.dataset?.d];if(k)pismo[k]=e.target.open},true);
const DESET=['vaha','tep','nap','tuk','pas'],MEZE={vaha:[40,200],tep:[25,150],nap:[0,300],tuk:[2,60],pas:[50,160]};
document.addEventListener('input',e=>{const i=e.target.dataset?.i;if(!i)return;const v=e.target.type==='checkbox'?e.target.checked:e.target.value;
  if(/^[rckbzxs]:|^ai:/.test(i)){pismo[i]=v;if(i==='ai:popis'&&$('#zad'))$('#zad').value=zadani();return}
  if(i.startsWith('e:'))return;
  if(i.startsWith('tp:')){const[,x,k]=i.split(':'),T=trenink(),t=T[+x];if(!t)return;if(k==='zat')t.zat=v;else if(k==='popis'||k==='zam')t[k]=v;else{const n=num(v),m=k==='km'?[0,100]:[30,230];if(n!==null&&(n<m[0]||n>m[1]))return;t[k]=n}zmen(den,{tren:T});return}
  if(i.startsWith('tmin:')){const T=trenink(),n=num(v);if(n!==null&&n>=0&&n<=600){T[+i.slice(5)].min=n;zmen(den,{tren:T})}return}
  if(i.startsWith('y:')){const p=pondeli(den);S.tydny[p]={...(S.tydny[p]||{}),[i.slice(2)]:num(v),upr:Date.now()};uloz();return}
  if(i.startsWith('n:')){const c=i.split(':').slice(1);if(c.length===1){const n=c[0]==='budik'?v:num(v);if(n)S.nast[c[0]]=n}else{const n=num(v);if(n!==null&&n>0){if(c[0]==='bilk')S.nast.bilk[+c[1]]=n;else S.nast.sach[c[1]][+c[2]]=n}}S.nast.upr=Date.now();uloz();return}
  if(DESET.includes(i)){const n=num(v),m=MEZE[i];if(n!==null&&(n<m[0]||n>m[1]))return;zmen(den,{[i]:n})}else zmen(den,{[i]:v===''?null:v});
  if(i!=='pozn')zive2()});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='soubor'&&t.files[0]){const f=t.files[0];f.text().then(x=>{const N=JSON.parse(x);if(!N||N.v!==1)throw 0;const n=slouc(N);toast(n?`Nahráno, nových nebo novějších dní: ${n}.`:'Nahráno.');kresli()}).catch(()=>toast('Tohle není záloha z deníku.'));t.value=''}
  else if(t.dataset?.i&&DESET.includes(t.dataset.i)){const n=num(t.value),m=MEZE[t.dataset.i];if(t.value.trim()&&(n===null||n<m[0]||n>m[1]))toast(`Zkontroluj hodnotu, čekám ${m[0]}–${m[1]}.`)}
  else if(/^tp:\d+:(km|tep|max)$/.test(t.dataset?.i||'')){const n=num(t.value),k=t.dataset.i.endsWith('km'),m=k?[0,100]:[30,230];if(t.value.trim()&&(n===null||n<m[0]||n>m[1]))toast(k?'Vzdálenost piš v kilometrech, třeba 5,8.':'Tep čekám mezi 30 a 230.')}
  else if(t.dataset?.i==='typ')kresli()});
for(const u of['pointerover','focusin','click'])document.addEventListener(u,e=>{const g=e.target.closest?.('[data-tip]');if(g&&$('#tip'))$('#tip').textContent=g.dataset.tip});
let posl=dnes();document.addEventListener('visibilitychange',()=>{if(Y&&document.hidden&&ceka)synchronizuj();if(Y&&!document.hidden&&Date.now()-(Y.kdy||0)>12e4)synchronizuj();if(!document.hidden&&posl!==dnes()){if(den===posl)den=dnes();posl=dnes();kresli()}});
addEventListener('online',()=>synchronizuj());
addEventListener('storage',e=>{if(e.key===KEY2){try{Y=JSON.parse(e.newValue)}catch{}}if(e.key===KEY){S=nacti();kresli()}});
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&isSecureContext&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
kresli();
if(Y)setTimeout(()=>synchronizuj(),800);
