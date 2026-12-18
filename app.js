// CINE CHARADES — MODERN INTERACTIVE STAGE (2026-12-18)

// ===== FIREBASE: paste your keys here (databaseURL required). Empty = Demo mode (BroadcastChannel, works across tabs of the same browser) =====
const FIREBASE_CONFIG={apiKey:"",authDomain:"",databaseURL:"",projectId:""};
// ===== DATABASE MANAGEMENT API =====
// Set this to your deployed Cloudflare Worker URL (without a trailing slash).
// Example: https://cine-charades-database.<your-account>.workers.dev
const DATABASE_WRITE_API_URL = 'https://cine-charades-database.anishbhattacharjee4.workers.dev/';
// ===== GAME DATABASE: loaded from database.txt =====
let GAME_DATABASE = [];
const OPT={
  difficulty:['Lite','Medium','Cinephile','Legends'],
  decade:['Pre-1950','1950s–1960s','1960s–1970s','1970s–1980s','1980s–1990s','1990s–2000s','2000s–2010s','2010s–2020s','2020s–Present'],
  genre:['Action','Romance','Comedy','Thriller','Drama','Horror','Musical','Biopic','Sci-Fi/Fantasy'],
  language:['Hindi','English','Tamil','Telugu','Malayalam','Kannada','Punjabi','Marathi','Bengali','Gujarati','Odia','Urdu','Bhojpuri','Assamese','Sanskrit'],
  country:['India','USA','UK']
};
const CREW={actors:'Actors',directors:'Directors',producers:'Producers',musicComposers:'Music Composers',studio:'Studio / Production House'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,14);
function uniqueName(raw, used){const base=cleanName(raw)||'Player';let name=base,n=2;while(used.has(name.toLowerCase()))name=`${base.slice(0,Math.max(1,14-String(n).length-1))} ${n++}`;used.add(name.toLowerCase());return name;}

const INITIAL_HASH=location.hash||'';
const INITIAL_INVITE_CODE=/^#[A-Za-z]{4}$/.test(INITIAL_HASH)?INITIAL_HASH.slice(1).toUpperCase():'';
let mode='',view='home',me='',code='',muted=false,hint=false,elimOpen=false,lastS=0,bz='',joinT,joinStatus='',S=newS();
let viewHistory=[];
const NAV_SESSION=Math.random().toString(36).slice(2,10);
let navIdx=0,historyApiSupported=false,navUsesHashFallback=false,ignoreHashChange=0,lastPopAt=0,lastPopHash='';
let editorMode='add',editorMovieId=null,editorGenres=[],adminSearchQuery='',adminNotice='',adminKey='',databaseToast='',adminBusy=false;
let lobbyFilterTab='core',rulesOpen=false,previewIdx=0,previewPool=[];
const joinedClients=new Set();

function newS(){const f={};for(const k in OPT)f[k]=[];const c={};for(const k in CREW)c[k]=[];return{phase:'lobby',players:['Player 1','Player 2'],eliminated:[],set:{time:60,guess:'',pen:false,team:false,tc:2},tm:[],f,c,scores:{},corr:{},turn:0,movieNum:1,used:[],customCards:[],card:null,endAt:0,left:0}}
const T=()=>S.set.time||60;
const pool=()=>GAME_DATABASE.filter(c=>(!S.set.guess||S.set.guess=='Mix'||c.type==S.set.guess)&&['difficulty','decade','language','country'].every(k=>!S.f[k].length||S.f[k].includes(c[k]))&&(!S.f.genre.length||c.genre.some(g=>S.f.genre.includes(g)))&&Object.keys(CREW).every(k=>!S.c[k].length||[].concat(c[k]).some(x=>S.c[k].includes(x))));

function showToast(message){
 const root=$('#toast-root');
 if(!root||!message)return;
 const el=document.createElement('div');
 el.className='toast';
 el.textContent=message;
 root.appendChild(el);
 setTimeout(()=>{el.style.opacity='0';el.style.transform='translateY(6px)';el.style.transition='opacity .2s,transform .2s';setTimeout(()=>el.remove(),220)},2600);
}

// ===== Audio: uploaded hooter.mp3 + synthesized UI sounds =====
let AC;
const tone=(f,d,t='sine',v=.2,s=0,e=f)=>{
 if(muted)return;
 try{
  AC=AC||new(window.AudioContext||webkitAudioContext)();
  if(AC.state==='suspended')AC.resume();
  const o=AC.createOscillator(),g=AC.createGain(),t0=AC.currentTime+s;
  o.type=t;o.frequency.setValueAtTime(f,t0);
  o.frequency.exponentialRampToValueAtTime(e,t0+d);
  g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+d);
  o.connect(g);g.connect(AC.destination);o.start(t0);o.stop(t0+d);
 }catch(e){console.warn('UI sound failed:',e)}
};

// Keep hooter.mp3 in the same repository folder as index.html and app.js.
const hooterAudio=new Audio('./hooter.mp3');
hooterAudio.preload='auto';
hooterAudio.setAttribute('playsinline','');
let hooterUnlocked=false;

// Mobile browsers require audio to be unlocked during a user gesture.
function unlockHooter(){
 if(hooterUnlocked)return;
 const wasMuted=hooterAudio.muted;
 hooterAudio.muted=true;
 const attempt=hooterAudio.play();
 if(attempt&&typeof attempt.then==='function'){
  attempt.then(()=>{
   hooterAudio.pause();
   try{hooterAudio.currentTime=0}catch(e){}
   hooterAudio.muted=wasMuted;
   hooterUnlocked=true;
  }).catch(error=>{
   hooterAudio.muted=wasMuted;
   console.warn('Hooter audio has not been unlocked yet:',error);
  });
 }
}

function playHooter(){
 if(muted)return;
 try{
  hooterAudio.pause();
  hooterAudio.currentTime=0;
  hooterAudio.muted=false;
  const playback=hooterAudio.play();
  if(playback&&typeof playback.catch==='function')playback.catch(error=>{
   console.warn('Could not play hooter.mp3. Check the file path and browser audio permission:',error);
  });
 }catch(error){console.warn('Hooter playback failed:',error)}
}

const SFX={
 tick:()=>tone(1200,.05,'square',.08),
 buzz:playHooter,
 ok:()=>{tone(660,.15,'triangle');tone(880,.3,'triangle',.2,.12)},
 skip:()=>tone(900,.25,'sine',.12,0,200)
};

// ===== Network: BroadcastChannel demo, or Firebase RTDB if configured =====
const Net={id:Math.random().toString(36).slice(2),t0:Date.now(),
open(c,cb){this.cb=cb;this.ready=Promise.resolve();
 if(FIREBASE_CONFIG.apiKey&&FIREBASE_CONFIG.databaseURL){const L=u=>new Promise(r=>{const s=document.createElement('script');s.src=u;s.onload=r;document.head.appendChild(s)}),B='https://cdn.jsdelivr.net/npm/firebase@10.12.2/';
  this.ready=L(B+'firebase-app-compat.js').then(()=>L(B+'firebase-database-compat.js')).then(()=>{firebase.initializeApp(FIREBASE_CONFIG);this.ref=firebase.database().ref('rooms/'+c+'/msgs');this.ref.on('child_added',s=>{const m=s.val();if(m&&m.id!=this.id&&m.ts>this.t0-5000)cb(JSON.parse(m.d))})})}
 else{if(typeof BroadcastChannel=='undefined')throw new Error('This browser does not support BroadcastChannel.');this.bc=new BroadcastChannel('cine-'+c);this.bc.onmessage=e=>cb(e.data)}},
send(m){this.ready.then(()=>{if(this.ref)this.ref.push({id:this.id,ts:Date.now(),d:JSON.stringify(m)});else this.bc.postMessage(m)})}};

function onMsg(m){
 if(!m||typeof m!=='object')return;
 if(mode=='host'){
  if(m.t=='join'){
   const raw=cleanName(m.name);let accepted=false,assigned='',reason='';
   if(m.clientId&&joinedClients.has(m.clientId))return;
   if(!raw)reason='Enter a valid player name';
   else if(S.phase!='lobby')reason='The match has already started';
   else if(S.players.length>=16)reason='Room is full';
   else{assigned=uniqueName(raw,new Set(S.players.map(x=>x.toLowerCase())));S.players.push(assigned);if(m.clientId)joinedClients.add(m.clientId);accepted=true;commit()}
   Net.send({t:'join-result',to:m.clientId,accepted,name:assigned,reason});
  }
  if(m.t=='act'&&m.name==actor()&&['go','ok','skip','re','x'].includes(m.a))act(m.a);
 }
 else if(mode=='guest'&&m.t=='join-result'&&m.to==Net.id){
  clearInterval(joinT);
  if(m.accepted){me=m.name;joinStatus='';showToast(`Joined room ${code} as ${me}`);}
  else{returnToOnlineWithReason(m.reason||'Unable to join')}
 }
 else if(mode=='guest'&&m.t=='state'&&m.S&&typeof m.S=='object'){
  const previous=S;
  if(previous.phase=='play'&&(m.S.movieNum>previous.movieNum||m.S.phase=='final')&&previous.endAt-Date.now()<1500&&bz!=previous.movieNum+':'+previous.endAt){bz=previous.movieNum+':'+previous.endAt;SFX.buzz()}
  S=m.S;R();
 }
}

// ===== Engine (host / local) =====
const actor=()=>S.players[S.turn]||'';
const commit=()=>{R();if(mode=='host')Net.send({t:'state',S})};
function nextCard(){
 hint=false;lastS=0;
 // Manually queued movies are dealt before the regular filtered deck, so a chosen title is guaranteed to appear.
 const customAvailable=(S.customCards||[]).filter(c=>!S.used.includes(c.id));
 const regularAvailable=pool().filter(c=>!S.used.includes(c.id));
 const av=customAvailable.length?customAvailable:regularAvailable;
 if(!av.length){S.left=Math.max(0,S.endAt-Date.now());S.phase='exh';S.card=null;return}
 const c=av[Math.random()*av.length|0];S.used.push(c.id);S.card=c
}
function endTurn(){
 hint=false;lastS=0;S.card=null;S.endAt=0;
 if(!S.players.length){S.phase='final';return}
 S.turn=(S.turn+1)%S.players.length;
 S.movieNum=(S.movieNum||1)+1;
 S.phase='shield';
}
function act(a){const p=actor();if(!p)return;
 if(S.phase=='shield'&&a=='go'){S.endAt=Date.now()+T()*1e3;S.phase='play';nextCard()}
 else if(S.phase=='play'){if(a=='ok'){S.scores[p]=(S.scores[p]||0)+10;S.corr[p]=(S.corr[p]||0)+1}else if(S.set.pen)S.scores[p]=(S.scores[p]||0)-5;endTurn()}
 else if(S.phase=='exh'){if(a=='re'){S.used=[];S.endAt=Date.now()+T()*1e3;S.phase='play';nextCard()}else endTurn()}
 commit()}
function eliminatePlayer(rawIndex){
 const i=Number(rawIndex);
 if(!Number.isInteger(i)||i<0||i>=S.players.length)return;
 const name=S.players[i],team=S.set.team?tmOf(i):null;
 S.eliminated=S.eliminated||[];
 S.eliminated.push({name,team});
 S.players.splice(i,1);
 if(S.tm&&S.tm.length>i)S.tm.splice(i,1);
 elimOpen=false;
 if(!S.players.length){hint=false;lastS=0;S.card=null;S.endAt=0;S.phase='final'}
 else if(i<S.turn){S.turn--}
 else if(i===S.turn){
  if(S.turn>=S.players.length)S.turn=0;
  hint=false;lastS=0;S.card=null;S.endAt=0;
  if(S.phase==='play'||S.phase==='exh')S.phase='shield';
 }
 commit();
}
function startMatch(){if(!pool().length&&!(S.customCards||[]).length)return;const used=new Set();S.players=S.players.map((p,i)=>uniqueName(cleanName(p)||'Player '+(i+1),used));hint=false;lastS=0;elimOpen=false;
 if(S.set.team){const L=[...Array(S.set.tc)].map(()=>[]);S.players.forEach((p,i)=>L[tmOf(i)].push([p,tmOf(i)]));const o=[];for(let j=0;o.length<S.players.length;j++)L.forEach(l=>l[j]&&o.push(l[j]));S.players=o.map(x=>x[0]);S.tm=o.map(x=>x[1])}
 S.eliminated=[];S.scores={};S.corr={};S.players.forEach(p=>{S.scores[p]=0;S.corr[p]=0});S.turn=0;S.movieNum=1;S.used=[];S.card=null;S.endAt=0;S.phase='shield';commit()}

const TIMER_CIRC=2*Math.PI*58;
setInterval(()=>{if(S.phase!='play')return;const rem=S.endAt-Date.now(),k=(S.movieNum||1)+':'+S.endAt,t=$('#tm'),s=Math.ceil(rem/1e3);
 const pct=Math.max(0,Math.min(1,rem/(T()*1000)));
 if(t){
  t.textContent=Math.max(0,s);
  const isHot=rem<=10000;
  t.classList.toggle('hot',isHot);
  const stage=$('.timer-stage');if(stage)stage.classList.toggle('hot',isHot);
  const bar=$('#bar');if(bar)bar.style.width=(pct*100)+'%';
  const ring=$('#tm-ring');if(ring)ring.style.strokeDashoffset=String(TIMER_CIRC*(1-pct));
 }
 if(rem>0&&rem<=10000&&s!=lastS){lastS=s;SFX.tick()}
 if(rem<=0&&bz!=k){bz=k;SFX.buzz();if(mode!='guest')endTurn(),commit()}},200);

// ===== Rendering Helpers =====
const chips=k=>`<div class="chips">${OPT[k].map(o=>`<button type="button" class="chip ${S.f[k].includes(o)?'on':''}" data-a="chip" data-v="${k}|${o}">${o}</button>`).join('')}</div><div class="mini"><a data-a="all" data-v="${k}">Select all</a> · <a data-a="clr" data-v="${k}">Clear</a> (none = any)</div>`;
const crew=k=>{const all=[...new Set(GAME_DATABASE.flatMap(c=>[].concat(c[k])))].sort();return `<div class="filter-group"><div class="filter-group-head"><label>${CREW[k]}</label><span class="mini">${S.c[k].length?S.c[k].length+' selected':'Any'}</span></div><div class="chips">${S.c[k].map(x=>`<button type="button" class="chip on" data-a="rm" data-v="${esc(k)}|${esc(x)}">${esc(x)} ✕</button>`).join('')||'<span class="mini">Any / All</span>'}</div><input list="dl-${k}" data-c="${k}" placeholder="Search ${CREW[k]}…"><datalist id="dl-${k}">${all.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div>`};
const TN=['🔴 Team 1','🔵 Team 2','🟢 Team 3','🟡 Team 4'];
const tmOf=i=>((S.tm[i]??i)%S.set.tc);
const tpts=t=>S.players.reduce((a,p,i)=>a+(tmOf(i)==t?(S.scores[p]||0):0),0)+(S.eliminated||[]).reduce((a,e)=>a+(e.team==t?(S.scores[e.name]||0):0),0);
const tRank=()=>[...Array(S.set.tc).keys()].sort((a,b)=>tpts(b)-tpts(a));
const sb=()=>{
 const cur=actor();
 const activeRows=[...S.players].sort((a,b)=>(S.scores[b]||0)-(S.scores[a]||0)).map(p=>{
  const isTurn=p===cur&&S.phase!=='final';
  return `<div class="sb ${isTurn?'sb-active':''}"><span>${isTurn?'▶ ':''}${esc(p)}${isTurn?' <em class="sb-tag">Playing</em>':''}</span><span>${S.scores[p]||0} pts · ${S.corr[p]||0} ✓</span></div>`;
 }).join('');
 const elimRows=[...(S.eliminated||[])].sort((a,b)=>(S.scores[b.name]||0)-(S.scores[a.name]||0)).map(e=>`<div class="sb sb-elim"><span>${esc(e.name)} <em class="sb-tag">Eliminated</em></span><span>${S.scores[e.name]||0} pts · ${S.corr[e.name]||0} ✓</span></div>`).join('');
 return (S.set.team?tRank().map(t=>`<div class="sb"><b>${TN[t]}</b><b>${tpts(t)} pts</b></div>`).join('')+'<div class="mini" style="margin:10px 0 4px">Players</div>':'')+activeRows+elimRows;
};
function scorecardMarkup(){
 const activeCount=S.players.length;
 return `<section class="scorecard-panel"><div class="scorecard-head"><h2>Live Scorecard</h2><span class="mini">${activeCount} active player${activeCount===1?'':'s'}</span></div>${sb()}</section>`;
}
function matchControlsMarkup(own){
 if(!own)return '';
 return `<section id="match-controls" class="match-controls">
  <div class="match-controls-row">
   <button type="button" class="btn alt" data-a="toggleElim">${elimOpen?'✕ Cancel eliminate':'🚫 Eliminate a player'}</button>
   <button type="button" class="btn no" data-a="endm">🏁 End the game</button>
  </div>
  ${elimOpen?`<div class="elim-panel"><div class="mini">Select a player to eliminate from the rest of the match:</div><div class="elim-list">${S.players.map((p,i)=>`<button type="button" class="chip elim-btn" data-a="elim" data-v="${i}">${esc(p)}${i===S.turn?' (Up now)':''} · ✕</button>`).join('')}</div></div>`:''}
 </section>`;
}
const stepper=(id,v)=>`<span class="step"><button type="button" data-a="step" data-v="${id}-" aria-label="Decrease">−</button> <b>${v}</b> <button type="button" data-a="step" data-v="${id}+" aria-label="Increase">+</button></span>`;
function cleanupMatchSession(){
 clearCf();clearInterval(joinT);joinedClients.clear();elimOpen=false;hint=false;lastS=0;mode='';code='';S=newS();
}
function resetToHomeState(){
 cleanupMatchSession();joinStatus='';movieQuery='';movieSearchNotice='';view='home';viewHistory=[];adminNotice='';adminSearchQuery='';databaseToast='';adminKey='';rulesOpen=false;
}
function navSnapshot(extra={}){
 return{cineNav:true,session:NAV_SESSION,idx:navIdx,view,rules:rulesOpen,history:[...viewHistory],editorMode,editorMovieId,...extra};
}
function routeHash(v=view,r=rulesOpen){
 let base='#/home';
 if(v==='online')base='#/online';
 else if(v==='game')base=mode==='host'?'#/room':mode==='guest'?'#/join':'#/play';
 else if(v==='movieSearch')base='#/library';
 else if(v==='movieEditor')base=editorMode==='edit'?'#/edit-movie':'#/add-movie';
 else if(!r)return INITIAL_HASH||'#/home';
 return r?`${base}+rules`:base;
}
function hasSessionHistory(){
 try{return Boolean(window.history?.state?.cineNav&&window.history.state.session===NAV_SESSION)}catch(e){return false}
}
function canGoHistoryBack(){
 return navIdx>0&&(hasSessionHistory()||navUsesHashFallback);
}
function replaceNavState(extra={}){
 try{
  if(window.history&&typeof window.history.replaceState==='function'){
   if(navIdx===0&&view==='home'&&!rulesOpen&&!INITIAL_HASH)window.history.replaceState(navSnapshot(extra),'');
   else window.history.replaceState(navSnapshot(extra),'',routeHash());
   historyApiSupported=hasSessionHistory();
  }
 }catch(e){}
}
function pushNavState(extra={}){
 const targetHash=routeHash();
 try{
  if(window.history&&typeof window.history.pushState==='function'){
   navIdx+=1;
   window.history.pushState(navSnapshot(extra),'',targetHash);
   if(hasSessionHistory()){historyApiSupported=true;navUsesHashFallback=false;return true}
   navIdx=Math.max(0,navIdx-1);
  }
 }catch(e){navIdx=Math.max(0,navIdx-1)}
 try{
  if(window.location.hash!==targetHash){
   navIdx+=1;
   navUsesHashFallback=true;
   ignoreHashChange+=1;
   window.location.hash=targetHash;
   return true;
  }
 }catch(e){navIdx=Math.max(0,navIdx-1)}
 return false;
}
function returnHomeWithToast(message=''){
 const stepsBack=canGoHistoryBack()?navIdx:0;
 resetToHomeState();
 databaseToast=message;
 navIdx=0;
 R();
 window.scrollTo(0,0);
 if(stepsBack>0){try{window.history.go(-stepsBack)}catch(e){replaceNavState()}}
 else replaceNavState();
}
function returnToOnlineWithReason(reason){
 joinStatus=reason;
 cleanupMatchSession();
 if(view==='game'&&viewHistory[viewHistory.length-1]==='online'&&canGoHistoryBack()){
  try{window.history.back();return}catch(e){}
 }
 view='online';viewHistory=['home'];replaceNavState();R();
}
const navigate=next=>{
 rulesOpen=false;
 if(view===next){replaceNavState();R();return}
 viewHistory.push(view);
 view=next;
 pushNavState();
 R();
 window.scrollTo(0,0);
};
function applyHashRoute(rawHash){
 const raw=String(rawHash||'');
 const wantRules=/\+rules$/.test(raw);
 const clean=raw.replace(/\+rules$/,'');
 let nextView='home';
 if(clean==='#/online')nextView='online';
 else if(clean==='#/play'||clean==='#/room'||clean==='#/join')nextView='game';
 else if(clean==='#/library')nextView='movieSearch';
 else if(clean==='#/add-movie'||clean==='#/edit-movie')nextView='movieEditor';
 const prevView=view,wasRulesOpen=rulesOpen;
 navIdx=Math.max(0,navIdx-1);
 rulesOpen=wantRules;
 if(nextView==='home'){
  if(prevView!=='home'){
   resetToHomeState();
   rulesOpen=wantRules;
   R();
   window.scrollTo(0,0);
  }else if(wasRulesOpen!==rulesOpen){
   R();
  }
  return;
 }
 if(prevView==='game'&&nextView!=='game')cleanupMatchSession();
 view=nextView;
 if(viewHistory[viewHistory.length-1]===nextView)viewHistory.pop();
 if(nextView==='movieEditor'){
  editorMode=clean==='#/edit-movie'?'edit':'add';
  if(editorMode==='add'&&prevView!=='movieEditor')editorGenres=[];
 }
 if(nextView==='game'&&!mode)mode='local';
 R();
 if(prevView!==nextView)window.scrollTo(0,0);
}
replaceNavState();
window.addEventListener('popstate',e=>{
 lastPopAt=Date.now();
 lastPopHash=location.hash||'';
 const target=e.state,prevView=view,wasRulesOpen=rulesOpen;
 if(!target||!target.cineNav||target.session!==NAV_SESSION){
  if(!historyApiSupported){applyHashRoute(location.hash);return}
  if(prevView!=='home'||wasRulesOpen){resetToHomeState();navIdx=0;replaceNavState();R();window.scrollTo(0,0)}
  return;
 }
 navIdx=Number.isFinite(target.idx)?target.idx:0;
 rulesOpen=Boolean(target.rules);
 const nextView=target.view||'home';
 if(nextView==='home'){
  if(prevView!=='home'){
   resetToHomeState();
   rulesOpen=Boolean(target.rules);
   R();
   window.scrollTo(0,0);
  }else if(wasRulesOpen!==rulesOpen){
   R();
  }
  return;
 }
 if(prevView==='game'&&nextView!=='game')cleanupMatchSession();
 view=nextView;
 viewHistory=Array.isArray(target.history)?[...target.history]:[];
 if(nextView==='movieEditor'){
  editorMode=target.editorMode||'add';
  editorMovieId=target.editorMovieId??null;
  if(editorMode==='edit'&&editorMovieId!=null){
   const movie=GAME_DATABASE.find(c=>c.type==='Movie'&&String(c.id)===String(editorMovieId));
   if(movie)editorGenres=[].concat(movie.genre||[]);
  }else if(prevView!=='movieEditor'){
   editorGenres=[];
  }
 }
 if(nextView==='game'&&!mode)mode='local';
 R();
 if(prevView!==nextView)window.scrollTo(0,0);
});
window.addEventListener('hashchange',()=>{
 if(ignoreHashChange>0){ignoreHashChange--;return}
 if(Date.now()-lastPopAt<80&&(location.hash||'')===lastPopHash)return;
 applyHashRoute(location.hash);
});
const decadeFromYear=year=>{const y=Number(year);if(!Number.isFinite(y))return '2020s–Present';if(y<1950)return 'Pre-1950';if(y>=2020)return '2020s–Present';const start=Math.floor(y/10)*10;return `${start}s–${start+10}s`};
const splitPeople=value=>String(value||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,30);
const movieYearOptions=()=>{const currentYear=new Date().getFullYear();return Array.from({length:currentYear-1888+1},(_,i)=>currentYear-i)};
const selectOptions=(items,selected)=>items.map(item=>`<option value="${esc(item)}" ${String(item)===String(selected)?'selected':''}>${esc(item)}</option>`).join('');

// ===== Database Editor & Search Markup =====
function movieEditorMarkup(){
 const old=editorMode==='edit'?GAME_DATABASE.find(c=>String(c.id)===String(editorMovieId)):null;
 const year=old?.year||new Date().getFullYear();
 const value=(key,fallback='')=>old?.[key]??fallback;
 const textArray=key=>[].concat(value(key,[])||[]).join(', ');
 return `<section class="setup-screen database-editor-screen">
  <div class="section-kicker">THE FILM LIBRARY</div>
  <h1 class="screen-title">${editorMode==='edit'?'Edit a':'Add a'} <em>movie.</em></h1>
  <p class="screen-intro">${editorMode==='edit'?'Update the selected film. Your changes will be committed to database.txt.':'Add a film to the permanent game library. The title is required; crew details can be added when known.'}</p>
  <div class="admin-access-panel"><label for="admin-key">DATABASE ADMIN KEY</label><input id="admin-key" type="password" autocomplete="off" placeholder="Enter the access key configured in Cloudflare" value="${esc(adminKey)}"><p class="mini">This key is checked by the secure database service. Your GitHub token is never entered or stored here.</p></div>
  ${!DATABASE_WRITE_API_URL?'<div class="status-note warning-note">Permanent saving is not configured yet. Deploy the included Worker, then set DATABASE_WRITE_API_URL near the top of app.js.</div>':''}
  <div id="admin-inline-notice" class="status-note ${adminNotice.startsWith('Saved')?'success-note':'warning-note'}" ${adminNotice?'':'hidden'}>${esc(adminNotice)}</div>
  <form id="movie-editor-form" class="movie-editor-form" autocomplete="off">
   <label for="movie-title">MOVIE TITLE *</label><input id="movie-title" name="title" required maxlength="120" placeholder="Enter the movie title" value="${esc(value('title'))}">
   <label for="movie-reference">MOVIE REFERENCE / SHORT NAME</label><input id="movie-reference" name="movieReference" maxlength="120" placeholder="Defaults to the movie title" value="${esc(value('movieReference'))}">
   <div class="editor-grid">
    <div><label for="movie-year">YEAR *</label><select id="movie-year" name="year" required>${selectOptions(movieYearOptions(),year)}</select></div>
    <div><label for="movie-difficulty">DIFFICULTY *</label><select id="movie-difficulty" name="difficulty" required>${selectOptions([...new Set([...OPT.difficulty,value('difficulty','Medium')])],value('difficulty','Medium'))}</select></div>
    <div><label for="movie-decade">TIME PERIOD</label><select id="movie-decade" name="decade">${selectOptions([...new Set([...OPT.decade,value('decade',decadeFromYear(year))])],value('decade',decadeFromYear(year)))}</select></div>
    <div><label for="movie-language">LANGUAGE *</label><select id="movie-language" name="language" required>${selectOptions([...new Set([...OPT.language,value('language','Hindi')])],value('language','Hindi'))}</select></div>
    <div><label for="movie-country">COUNTRY *</label><select id="movie-country" name="country" required>${selectOptions([...new Set([...OPT.country,value('country','India')])],value('country','India'))}</select></div>
   </div>
   <label>GENRE * (SELECT ALL THAT APPLY)</label>
   <div class="chips editor-genre-chips">${OPT.genre.map(g=>`<button type="button" class="chip ${editorGenres.includes(g)?'on':''}" data-a="editorGenre" data-v="${esc(g)}" aria-pressed="${editorGenres.includes(g)}">${esc(g)}</button>`).join('')}</div>
   <label for="movie-actors">ACTORS (SEPARATE NAMES WITH COMMAS)</label><textarea id="movie-actors" name="actors" rows="2" placeholder="Actor 1, Actor 2">${esc(textArray('actors'))}</textarea>
   <label for="movie-directors">DIRECTORS</label><textarea id="movie-directors" name="directors" rows="2" placeholder="Director name(s)">${esc(textArray('directors'))}</textarea>
   <label for="movie-producers">PRODUCERS</label><textarea id="movie-producers" name="producers" rows="2" placeholder="Producer name(s)">${esc(textArray('producers'))}</textarea>
   <label for="movie-music">MUSIC COMPOSERS</label><textarea id="movie-music" name="musicComposers" rows="2" placeholder="Composer name(s)">${esc(textArray('musicComposers'))}</textarea>
   <label for="movie-studio">STUDIO / PRODUCTION HOUSE</label><input id="movie-studio" name="studio" maxlength="160" placeholder="Production company" value="${esc(value('studio'))}">
   <button type="button" class="btn btn-primary save-movie-button" data-a="saveMovie">${editorMode==='edit'?'Save movie changes':'＋ Save movie to database'}</button>
   <p class="mini form-footnote">Fields marked * are required. Names in cast and crew fields should be separated by commas.</p>
  </form>
 </section>`;
}
function movieAdminResultsMarkup(raw){
 const q=String(raw||'').trim().toLocaleLowerCase();
 if(!q)return '<div class="movie-search-empty">Start typing a movie title to search the permanent database.</div>';
 const matches=GAME_DATABASE.filter(c=>c.type==='Movie'&&[c.title,c.movieReference].some(v=>String(v||'').toLocaleLowerCase().includes(q)))
  .sort((a,b)=>{const at=String(a.title||'').toLocaleLowerCase(),bt=String(b.title||'').toLocaleLowerCase();return (at===q?-2:at.startsWith(q)?-1:0)-(bt===q?-2:bt.startsWith(q)?-1:0)||at.localeCompare(bt)})
  .slice(0,40);
 if(!matches.length)return '<div class="movie-search-empty">No matching film was found in the loaded database.</div>';
 return matches.map(c=>`<div class="admin-movie-result"><div class="admin-movie-copy"><strong>${esc(c.title)}</strong><small>${esc([c.year,c.language,c.country,c.difficulty].filter(Boolean).join(' · '))}</small></div><button type="button" class="chip on" data-a="editDatabaseMovie" data-v="${esc(c.id)}">Edit</button></div>`).join('');
}
function movieAdminSearchMarkup(){
 return `<section class="setup-screen database-search-screen">
  <div class="section-kicker">THE FILM LIBRARY</div><h1 class="screen-title">Search &amp; <em>edit.</em></h1>
  <p class="screen-intro">Search the existing database by movie title or reference name, then open the record to edit it.</p>
  <div class="admin-library-count">${GAME_DATABASE.filter(c=>c.type==='Movie').length.toLocaleString()} movies in the loaded database</div>
  ${adminNotice?`<div class="status-note ${adminNotice.startsWith('Saved')?'success-note':'warning-note'}">${esc(adminNotice)}</div>`:''}
  <div class="movie-search-controls admin-search-controls"><input id="database-search-input" type="search" autocomplete="off" placeholder="Search movie titles…" value="${esc(adminSearchQuery)}" aria-label="Search the movie database"><button type="button" class="btn movie-search-submit" data-a="searchDatabase">⌕ Search</button></div>
  <div id="database-search-results" class="admin-movie-results" aria-live="polite">${movieAdminResultsMarkup(adminSearchQuery)}</div>
  <button type="button" class="btn alt" data-a="addMoviePage">＋ Add a new movie instead</button>
 </section>`;
}
function showAdminNotice(message,kind='warning'){
 adminNotice=message;
 const target=$('#admin-inline-notice');
 if(target){target.hidden=!message;target.className=`status-note ${kind==='success'?'success-note':'warning-note'}`;target.textContent=message;}
 else R();
}
async function saveMovieToDatabase(){
 if(adminBusy)return;
 if(!DATABASE_WRITE_API_URL){showAdminNotice('Set DATABASE_WRITE_API_URL in app.js after deploying the included Cloudflare Worker.');return}
 const form=$('#movie-editor-form');if(!form)return;
 const fd=new FormData(form),title=String(fd.get('title')||'').trim();
 const year=Number(fd.get('year'));
 const language=String(fd.get('language')||'').trim(),country=String(fd.get('country')||'').trim(),difficulty=String(fd.get('difficulty')||'').trim();
 if(!adminKey.trim()){showAdminNotice('Enter your database admin key before saving.');return}
 if(!title||!year||!language||!country||!difficulty||!editorGenres.length){showAdminNotice('Complete the required fields and select at least one genre.');return}
 const movie={type:'Movie',title,movieReference:String(fd.get('movieReference')||'').trim()||title,year,difficulty,decade:String(fd.get('decade')||decadeFromYear(year)),genre:[...editorGenres],language,country,actors:splitPeople(fd.get('actors')),directors:splitPeople(fd.get('directors')),producers:splitPeople(fd.get('producers')),musicComposers:splitPeople(fd.get('musicComposers')),studio:String(fd.get('studio')||'').trim()};
 const payload={movie};if(editorMode==='edit')payload.movieId=editorMovieId;
 adminBusy=true;showAdminNotice('Saving to GitHub…');const saveButton=$('.save-movie-button');if(saveButton){saveButton.disabled=true;saveButton.textContent='Saving…';}
 try{
  const response=await fetch(`${DATABASE_WRITE_API_URL.replace(/\/$/,'')}/save-movie`,{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Key':adminKey},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||`Database save failed (HTTP ${response.status}).`);
  const saved=result.movie;
  const index=GAME_DATABASE.findIndex(c=>String(c.id)===String(saved.id));
  if(index>=0)GAME_DATABASE[index]=saved;else GAME_DATABASE.push(saved);
  GAME_DATABASE.sort((a,b)=>(Number(a.year)||0)-(Number(b.year)||0)||Number(a.id)-Number(b.id));
  const action=editorMode==='edit'?'updated':'added';
  const message=`Saved: “${saved.title}” was ${action} permanently in database.txt.`;
  adminNotice=message;databaseToast=message;adminBusy=false;
  if(editorMode==='edit'){
   adminSearchQuery=saved.title;
   if(viewHistory[viewHistory.length-1]==='movieSearch'&&canGoHistoryBack()){
    try{window.history.back();return}catch(e){}
   }
   view='movieSearch';viewHistory=['home'];replaceNavState();R();
  }
  else{editorMovieId=null;editorGenres=[];returnHomeWithToast(message)}
 }catch(error){adminBusy=false;showAdminNotice(error.message||'Could not save the movie. Please check your settings and try again.');const button=$('.save-movie-button');if(button){button.disabled=false;button.textContent=editorMode==='edit'?'Save movie changes':'＋ Save movie to database';}}
}

// ===== Custom Movie Search & Queue =====
let movieQuery='',movieSearchNotice='';
function movieSuggestionsMarkup(raw){
 const q=String(raw||'').trim().toLocaleLowerCase();
 if(!q)return '<div class="movie-search-empty">Start typing to see matching movie titles from your film library.</div>';
 if(q.length<2)return '<div class="movie-search-empty">Type at least 2 characters to see suggestions.</div>';
 const matches=GAME_DATABASE.filter(c=>c.type==='Movie'&&[c.title,c.movieReference].some(v=>String(v||'').toLocaleLowerCase().includes(q)))
  .sort((a,b)=>{const at=String(a.title||'').toLocaleLowerCase(),bt=String(b.title||'').toLocaleLowerCase();return (at===q?-2:at.startsWith(q)?-1:0)-(bt===q?-2:bt.startsWith(q)?-1:0)||at.localeCompare(bt)})
  .slice(0,8);
 if(!matches.length)return '<div class="movie-search-empty">No matching title in the loaded library. You can still add it as a custom movie below.</div>';
 return matches.map(c=>`<button type="button" class="movie-suggestion" data-a="addMovieSuggestion" data-v="${encodeURIComponent(String(c.id))}"><span class="movie-suggestion-copy"><strong>${esc(c.title)}</strong><small>${esc([c.language,c.decade,c.difficulty].filter(Boolean).join(' · ')||'Movie')}</small></span><span class="movie-suggestion-add">＋ Add</span></button>`).join('');
}
function movieSearchPanel(){
 const queued=S.customCards||[];
 return `<section class="movie-search-panel"><h2>Search &amp; queue a movie</h2><p class="mini movie-search-intro">Find a title in your film library, or type any movie name to queue it for this match.</p>
  <div class="movie-search-controls"><input id="movie-search-input" type="search" autocomplete="off" placeholder="Search movie titles…" value="${esc(movieQuery)}" aria-label="Search movie titles"><button type="button" class="btn movie-search-submit" data-a="searchMovies">⌕ Search</button></div>
  <div id="movie-suggestions" class="movie-suggestions" aria-live="polite">${movieSuggestionsMarkup(movieQuery)}</div>
  <button type="button" class="btn alt add-custom-movie" data-a="addCustomMovie">＋ Add this title to the match</button>
  ${movieSearchNotice?`<div class="status-note movie-search-notice">${esc(movieSearchNotice)}</div>`:''}
  <div class="queued-movies-heading"><span>Custom movies in this match</span><b>${queued.length}</b></div>
  <div class="queued-movies">${queued.length?queued.map(c=>`<div class="queued-movie"><span>${esc(c.title)}</span><button type="button" aria-label="Remove ${esc(c.title)}" data-a="removeCustomMovie" data-v="${encodeURIComponent(String(c.id))}">Remove</button></div>`).join(''):'<div class="movie-search-empty">No custom movies added yet.</div>'}</div>
 </section>`
}
function queueMovieCard(source,title){
 const name=String(title||source?.title||'').trim().slice(0,100);
 if(!name)return;
 const queue=S.customCards||(S.customCards=[]);
 if(queue.some(c=>String(c.title||'').toLocaleLowerCase()===name.toLocaleLowerCase())){movieSearchNotice=`“${name}” is already in your custom movie list.`;R();return}
 const card=source?{...source}:{type:'Movie',title:name,movieReference:name,difficulty:'Lite',decade:'Custom pick',genre:[],language:'',country:'',studio:'Custom pick',actors:[],directors:[],producers:[],musicComposers:[]};
 card.id=`custom-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
 card.type='Movie';card.title=name;card.movieReference=card.movieReference||name;card.isCustomPick=true;
 card.genre=Array.isArray(card.genre)?card.genre:[];
 for(const key of ['actors','directors','producers','musicComposers'])if(!Array.isArray(card[key]))card[key]=[];
 queue.push(card);movieQuery='';movieSearchNotice=`“${name}” has been added and will be dealt before the regular movie deck.`;showToast(`Queued “${name}”`);commit();
}
function addMovieSuggestion(encodedId){
 let id='';try{id=decodeURIComponent(String(encodedId))}catch(e){id=String(encodedId)}
 const match=GAME_DATABASE.find(c=>String(c.id)===id&&c.type==='Movie');
 if(match)queueMovieCard(match,match.title);
}
function addCustomMovie(){
 const typed=$('#movie-search-input')?.value??movieQuery;
 const name=String(typed).trim().slice(0,100);
 if(!name){movieSearchNotice='Type a movie title first.';R();$('#movie-search-input')?.focus();return}
 const exact=GAME_DATABASE.find(c=>c.type==='Movie'&&String(c.title||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase());
 queueMovieCard(exact||null,name);
}
function removeCustomMovie(encodedId){
 let id='';try{id=decodeURIComponent(String(encodedId))}catch(e){id=String(encodedId)}
 S.customCards=(S.customCards||[]).filter(c=>String(c.id)!==id);movieSearchNotice='Movie removed from the custom list.';commit();
}

// ===== Showcase & Modal Markup =====
function buildPreviewPool(){
 if(previewPool.length)return previewPool;
 const featuredTitles=Object.keys(TH);
 const picks=[];
 for(const name of featuredTitles){
  const found=GAME_DATABASE.find(c=>c.type==='Movie'&&c.movieReference===name);
  if(found)picks.push(found);
 }
 if(!picks.length&&GAME_DATABASE.length){
  for(let i=0;i<Math.min(12,GAME_DATABASE.length);i++)picks.push(GAME_DATABASE[Math.floor(i*(GAME_DATABASE.length/12))]);
 }
 previewPool=picks;
 return previewPool;
}

function rulesModalMarkup(){
 if(!rulesOpen)return '';
 return `<div class="modal-backdrop" data-a="closeRulesBackdrop" role="dialog" aria-modal="true" aria-labelledby="rules-title">
  <div class="modal-card">
   <div class="modal-head">
    <h2 id="rules-title">How to Play Cine Charades</h2>
    <button type="button" class="icon-btn" data-a="closeRules" aria-label="Close rules">✕</button>
   </div>
   <div class="modal-list">
    <div class="modal-item"><strong>1. Choose Your Stage</strong><p>Play <b>Pass &amp; Play</b> together on a single phone, or launch an <b>Online Room</b> and share the 4-letter code with friends.</p></div>
    <div class="modal-item"><strong>2. Tailor the Film Deck</strong><p>Filter by Movie, Song, or Dialogue — plus era, genre, language, difficulty, or specific actors and directors — or queue custom titles.</p></div>
    <div class="modal-item"><strong>3. Act Before the Hooter</strong><p>Pass to the spotlight player, tap to reveal the secret card, and act it out silently before the timer hits zero! +10 pts per correct guess.</p></div>
    <div class="modal-item"><strong>4. Desktop &amp; TV Shortcuts</strong><p><span class="kbd">Space</span> Reveal card · <span class="kbd">C</span> or <span class="kbd">→</span> Correct · <span class="kbd">S</span> Skip · <span class="kbd">H</span> Hint</p></div>
   </div>
   <button type="button" class="btn btn-primary" data-a="closeRules">Got it — back to the show</button>
  </div>
 </div>`;
}

// ===== Main Render =====
function R(){
 const totalCards=GAME_DATABASE.length;
 const totalLangs=new Set(GAME_DATABASE.map(c=>c.language).filter(Boolean)).size;
 const isLivePlay=view==='game'&&S.phase==='play';
 const isGameNav=view==='game';
 const top=`<header class="topbar ${isLivePlay?'is-live':''}">
  <div class="topbar-leading">
   ${view!=='home'?'<button type="button" class="back-button" data-a="back" aria-label="Go back" title="Go back">←</button>':''}
   <button type="button" class="brand-lockup" data-a="home" aria-label="Cine Charades home">
    <span class="brand-monogram" aria-hidden="true">
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
      <circle cx="12" cy="12" r="9.5"/>
      <circle cx="12" cy="12" r="2.6"/>
      <circle cx="12" cy="6.2" r="1.4"/>
      <circle cx="17" cy="9.1" r="1.4"/>
      <circle cx="17" cy="14.9" r="1.4"/>
      <circle cx="12" cy="17.8" r="1.4"/>
      <circle cx="7" cy="14.9" r="1.4"/>
      <circle cx="7" cy="9.1" r="1.4"/>
     </svg>
    </span>
    <span class="brand-copy"><strong>CINE CHARADES</strong><small>INTERACTIVE CINEMA STAGE</small></span>
   </button>
  </div>
  <nav class="top-nav" aria-label="Primary navigation">
   <button type="button" class="nav-pill ${view==='home'?'active':''}" data-a="home">Stage</button>
   <button type="button" class="nav-pill ${isGameNav&&mode==='local'?'active':''}" data-a="local">Pass &amp; Play</button>
   <button type="button" class="nav-pill ${view==='online'||(isGameNav&&mode!=='local')?'active':''}" data-a="online">Online</button>
   <button type="button" class="nav-pill ${view==='movieEditor'?'active':''}" data-a="addMoviePage">Add Film</button>
   <button type="button" class="nav-pill ${view==='movieSearch'?'active':''}" data-a="editMoviePage">Library</button>
  </nav>
  <div class="top-tools">
   ${code?`<button type="button" class="room-pill" data-a="copyCode" title="Copy room invite link">ROOM ${esc(code)} ⧉</button>`:`<span class="library-pill" title="Loaded film cards"><i class="pulse-dot"></i>${totalCards.toLocaleString()} CARDS</span>`}
   <button type="button" class="icon-btn" data-a="openRules" aria-label="How to play" title="How to play">?</button>
   <button type="button" class="sound-button ${muted?'is-muted':''}" data-a="mute" aria-label="${muted?'Unmute sound':'Mute sound'}" title="${muted?'Unmute sound':'Mute sound'}"><span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i></span></button>
  </div>
 </header>`;

 let h='';
 if(view=='home'){
  const previews=buildPreviewPool();
  const sample=previews.length?previews[previewIdx%previews.length]:null;
  const movieTotal=GAME_DATABASE.filter(c=>c.type==='Movie').length;
  const songDialogueTotal=totalCards-movieTotal;
  h=`<section class="hero-shell">
   <div class="hero-grid">
    <div class="hero-copy-col">
     <div class="hero-badge"><i class="pulse-dot"></i> NOW SCREENING · ${totalCards.toLocaleString()} CARDS LIVE</div>
     <h1 class="hero-title">Cine <em>Charades</em></h1>
     <p class="hero-copy">Lights down, spotlights up. Act out iconic films, chart-topping songs, and legendary dialogues in a sleek multiplayer cinema party stage.</p>
     <div class="home-actions">
      <button type="button" class="btn btn-primary" data-a="local"><span class="button-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8Z"/><path d="m4 11 15-4.5-1.2-3.8a1 1 0 0 0-1.2-.6L3.4 6.2a1 1 0 0 0-.6 1.2Z"/><path d="m9 9.5 2-4.2"/><path d="m14.5 7.8 2-4.2"/></svg></span><span><strong>Pass &amp; Play</strong><small>One device · Instant party</small></span><b class="button-arrow">↗</b></button>
      <button type="button" class="btn btn-secondary" data-a="online"><span class="button-icon">◎</span><span><strong>Online Room</strong><small>Host or join with code</small></span><b class="button-arrow">↗</b></button>
     </div>
     <div class="home-database-actions">
      <button type="button" class="btn btn-secondary" data-a="addMoviePage"><span class="button-icon">＋</span><span><strong>Add Movie</strong><small>Save a film permanently</small></span><b class="button-arrow">↗</b></button>
      <button type="button" class="btn btn-secondary" data-a="editMoviePage"><span class="button-icon">⌕</span><span><strong>Edit Library</strong><small>Search &amp; update titles</small></span><b class="button-arrow">↗</b></button>
     </div>
     <div class="hero-utility-row">
      <button type="button" class="text-pill-btn" data-a="openRules"><span>?</span> How to Play &amp; Shortcuts</button>
      <span class="mini">2–16 Players · Solo or Teams</span>
     </div>
     ${databaseToast?`<div class="status-note success-note home-db-notice">${esc(databaseToast)}</div>`:''}
    </div>
    <div class="showcase-stage">
     <div id="hero-poster" class="feature-poster" aria-label="Interactive movie card preview">
      <div class="poster-topline">
       <span class="poster-live-tag"><i class="pulse-dot"></i> FEATURE PREVIEW</span>
       <span>REEL #${String((previewIdx%Math.max(1,previews.length))+1).padStart(3,'0')}</span>
      </div>
      <div class="poster-content">
       <div class="reel-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8">
         <circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.5"/>
         <circle cx="12" cy="6.3" r="1.3"/><circle cx="17" cy="9.2" r="1.3"/>
         <circle cx="17" cy="14.8" r="1.3"/><circle cx="12" cy="17.7" r="1.3"/>
         <circle cx="7" cy="14.8" r="1.3"/><circle cx="7" cy="9.2" r="1.3"/>
        </svg>
       </div>
       <p class="poster-eyebrow">${sample?esc(sample.type+' · '+(sample.decade||'Classic')):'LIGHTS · CAMERA · ACTION'}</p>
       <div class="poster-heading">${sample?esc(sample.title):'Guess the <span>greatest stories.</span>'}</div>
       <div class="poster-meta-pills">
        ${sample?[sample.language,sample.difficulty,...(sample.genre||[]).slice(0,2)].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join(''):'<span>Movies</span><span>Songs</span><span>Dialogues</span>'}
       </div>
      </div>
      <div class="poster-bottom">
       <span>${sample&&sample.directors?.length?'DIR. '+esc(sample.directors[0].toUpperCase()):'YOUR PEOPLE. YOUR MOVIES.'}</span>
       <button type="button" class="poster-cycle-btn" data-a="cyclePreview">Next Card ↻</button>
      </div>
     </div>
    </div>
   </div>

   <div class="hero-stats">
    <div class="stat-tile"><b>${movieTotal.toLocaleString()}</b><span>Curated Films</span></div>
    <div class="stat-tile"><b>${songDialogueTotal.toLocaleString()}</b><span>Songs &amp; Dialogues</span></div>
    <div class="stat-tile"><b>${totalLangs}</b><span>Cinema Languages</span></div>
    <div class="stat-tile"><b>4 Modes</b><span>Movie · Song · Dialogue · Mix</span></div>
   </div>

   <div class="hero-steps">
    <div class="step-card"><span class="step-num">01 / GATHER CAST</span><strong>Local or Online</strong><p>Pass one phone around the room or invite remote friends with a 4-letter screening code.</p></div>
    <div class="step-card"><span class="step-num">02 / BUILD DECK</span><strong>Smart Filters &amp; Custom Picks</strong><p>Filter by language, era, genre, difficulty, or crew — plus queue your own secret movie titles.</p></div>
    <div class="step-card"><span class="step-num">03 / BEAT THE HOOTER</span><strong>Dynamic Stage &amp; Themes</strong><p>Every card transforms the stage palette, timer ring, and atmospheric cinema backdrop.</p></div>
   </div>
  </section>`;
 }
 else if(view=='online'){
  h=`<section class="setup-screen"><div class="section-kicker">YOUR PRIVATE SCREENING</div><h1 class="screen-title">Gather your <em>cast.</em></h1><p class="screen-intro">Create a room for your friends, or step into a room that is already waiting.</p>
   <div class="form-panel"><label for="nm">YOUR NAME</label><input id="nm" placeholder="How should we call you?" maxlength="14" autocomplete="nickname"><button type="button" class="btn btn-primary" data-a="create"><span>Create a room</span><b class="button-arrow">↗</b></button></div>
   <div class="join-divider"><span>OR JOIN THE SHOW</span></div>
   <div class="form-panel"><label for="cd">FOUR-LETTER ROOM CODE</label><input id="cd" placeholder="e.g. Q7KM" maxlength="4" value="${esc(INITIAL_INVITE_CODE||(/^#[A-Za-z]{4}$/.test(location.hash)?location.hash.slice(1).toUpperCase():''))}" autocomplete="off"><button type="button" class="btn btn-secondary" data-a="join"><span>Join a room</span><b class="button-arrow">↗</b></button></div>
   ${joinStatus?`<div class="status-note warning-note">${esc(joinStatus)}</div>`:''}<button type="button" class="back-link" data-a="home">← Back to the marquee</button></section>`;
 }
 else if(view=='movieEditor')h=movieEditorMarkup();
 else if(view=='movieSearch')h=movieAdminSearchMarkup();
 else h=game();

 const k=view+S.phase,a=$('#app'),P=actor();
 a.className=k!=lk?'pg':'';lk=k;
 a.innerHTML=top+`<main class="screen screen-${view}">${h}</main><footer class="site-footer"><span>CINE CHARADES <i>·</i> THE SHOW MUST GO ON</span><span>${totalCards.toLocaleString()} TITLES IN LIBRARY</span></footer>`+rulesModalMarkup();
 theme(view=='game'&&S.phase=='play'&&(mode=='local'||me==P)?S.card:null);
}

// ===== Game View =====
function game(){
 const n=S.players.length,P=actor(),can=mode=='local'||me==P,own=mode!='guest',isEliminatedGuest=mode=='guest'&&me&&(S.eliminated||[]).some(e=>e.name===me);
 if(S.phase=='lobby'){
  if(!own)return `<section class="stage-shell"><div class="card-panel"><h2>Lobby · waiting for host</h2><div class="mini" style="margin-bottom:10px">Stay tuned — the host is configuring the film deck.</div>${S.players.map(p=>`<div class="sb">${esc(p)}${p==me?' <em class="sb-tag">You</em>':''}</div>`).join('')||`<div class="status-note">${esc(joinStatus||'Joining room…')}</div>`}</div></section>`;
  const pc=pool().length,queuedCount=(S.customCards||[]).length,totalPlayable=pc+queuedCount,canStart=totalPlayable>0,g=['Movie','Song','Dialogue','Mix'],link=location.href.split('#')[0]+'#'+code;
  const coreCount=S.f.difficulty.length+S.f.decade.length;
  const genreCount=S.f.genre.length+S.f.language.length+S.f.country.length;
  const crewCount=Object.keys(CREW).reduce((sum,k)=>sum+S.c[k].length,0);
  const totalFilterCount=coreCount+genreCount+crewCount+(S.set.guess?1:0);

  let tabBody='';
  if(lobbyFilterTab==='core'){
   tabBody=`<div class="filter-group"><div class="filter-group-head"><label>Difficulty</label><span class="mini">${S.f.difficulty.length?S.f.difficulty.length+' selected':'Any'}</span></div>${chips('difficulty')}</div>
   <div class="filter-group"><div class="filter-group-head"><label>Time Period</label><span class="mini">${S.f.decade.length?S.f.decade.length+' selected':'Any'}</span></div>${chips('decade')}</div>`;
  }else if(lobbyFilterTab==='genre'){
   tabBody=`<div class="filter-group"><div class="filter-group-head"><label>Genre</label><span class="mini">${S.f.genre.length?S.f.genre.length+' selected':'Any'}</span></div>${chips('genre')}</div>
   <div class="filter-group"><div class="filter-group-head"><label>Language</label><span class="mini">${S.f.language.length?S.f.language.length+' selected':'Any'}</span></div>${chips('language')}</div>
   <div class="filter-group"><div class="filter-group-head"><label>Country</label><span class="mini">${S.f.country.length?S.f.country.length+' selected':'Any'}</span></div>${chips('country')}</div>`;
  }else{
   tabBody=Object.keys(CREW).map(crew).join('');
  }

  return `<div class="lobby-shell">
   <div class="lobby-main">
    ${mode=='host'?`<section class="card-panel">
     <div class="panel-head"><h2>Private Room</h2><span class="mini">${FIREBASE_CONFIG.apiKey?'Firebase live sync':'BroadcastChannel local sync'}</span></div>
     <div class="room-code-banner"><div><div class="mini">SHARE CODE</div><div class="room-code-value">${esc(code)}</div></div><button type="button" class="chip on" data-a="copyCode">Copy Code</button></div>
     <input readonly value="${esc(link)}" aria-label="Room invite link">
     <div class="room-share-actions"><button type="button" class="btn alt" data-a="copyCode">⧉ Copy invite link</button><button type="button" class="btn alt" data-a="share">↗ Share room</button></div>
    </section>`:''}

    <section class="card-panel">
     <div class="panel-head"><h2>Players (${n})</h2>${mode=='local'?stepper('p',n):'<span class="mini">2–16 players</span>'}</div>
     ${mode=='local'?`<div class="player-inputs-grid">${S.players.map((p,i)=>`<input data-n="${i}" value="${esc(p)}" maxlength="14" aria-label="Player ${i+1} name">`).join('')}</div>`:`${S.players.map(p=>`<div class="sb"><span>${esc(p)}</span>${p===me?'<em class="sb-tag">Host</em>':''}</div>`).join('')}<div class="mini" style="margin-top:8px">Friends appear here as they join.</div>`}
     <div class="filter-group" style="margin-top:14px">
      <div class="filter-group-head"><label>Team Mode</label><button type="button" class="chip ${S.set.team?'on':''}" data-a="teams">${S.set.team?'✓ Playing in teams':'Play in teams'}</button></div>
      ${S.set.team?`<div class="row" style="margin:8px 0"><span>Number of teams</span>${stepper('t',S.set.tc)}</div>${S.players.map((p,i)=>`<div class="sb"><span>${esc(p)}</span><button type="button" class="chip on" data-a="tm" data-v="${i}">${TN[tmOf(i)]}</button></div>`).join('')}<div class="mini" style="margin-top:6px">Tap a player's team to cycle. Turns alternate between teams.</div>`:''}
     </div>
    </section>

    <section class="card-panel">
     <div class="panel-head"><h2>Guess Mode, Timer &amp; Rules</h2><button type="button" class="chip ${S.set.pen?'on':''}" data-a="pen">${S.set.pen?'✓ ':''}−5 skip penalty</button></div>
     <label>Card Type</label>
     <div class="chips" style="margin-bottom:14px">${g.map(x=>`<button type="button" class="chip ${S.set.guess==x?'on':''}" data-a="guess" data-v="${x}">${x=='Mix'?'Mix All':x}</button>`).join('')}</div>
     <label>Time per turn (seconds)</label>
     <div class="chips">${[30,45,60,90,120].map(t=>`<button type="button" class="chip ${T()==t?'on':''}" data-a="time" data-v="${t}">${t}s</button>`).join('')}</div>
     <input type="number" inputmode="numeric" min="5" max="600" placeholder="Custom seconds (default 60)" value="${[30,45,60,90,120].includes(T())?'':T()}" data-i="time" aria-label="Custom seconds per turn">
     <div class="mini">Players act 1 card each, one after another, until eliminated or you end the game.</div>
    </section>

    <section class="card-panel">
     <div class="panel-head"><h2>Deck Filter Studio</h2>${totalFilterCount?`<button type="button" class="chip" data-a="clearFilters">↺ Reset (${totalFilterCount})</button>`:'<span class="mini">All cards active</span>'}</div>
     <div class="filter-tabs" role="tablist">
      <button type="button" class="filter-tab ${lobbyFilterTab==='core'?'active':''}" data-a="filterTab" data-v="core">Difficulty &amp; Era${coreCount?` <span class="tab-badge">${coreCount}</span>`:''}</button>
      <button type="button" class="filter-tab ${lobbyFilterTab==='genre'?'active':''}" data-a="filterTab" data-v="genre">Genre &amp; Region${genreCount?` <span class="tab-badge">${genreCount}</span>`:''}</button>
      <button type="button" class="filter-tab ${lobbyFilterTab==='crew'?'active':''}" data-a="filterTab" data-v="crew">Cast &amp; Crew${crewCount?` <span class="tab-badge">${crewCount}</span>`:''}</button>
     </div>
     <div>${tabBody}</div>
    </section>
   </div>

   <aside class="lobby-aside">
    <div class="lobby-start">
     <div class="deck-count-hero">
      <strong>${totalPlayable.toLocaleString()}</strong>
      <span>playable card${totalPlayable===1?'':'s'} ready</span>
     </div>
     <button type="button" class="btn ${canStart&&n>1?'btn-primary':'alt'}" data-a="start" ${canStart&&n>1?'':'disabled'}>🎬 Start match</button>
     <div class="mini" style="margin-top:8px;text-align:center">${pc} filtered${queuedCount?` + ${queuedCount} custom queued`:''}${n<2?' · Need at least 2 players':''}</div>
     ${pc===0&&!queuedCount?'<div class="status-note warning-note">No cards match this filter combo. Reset filters or queue a custom movie below.</div>':''}
    </div>
    ${movieSearchPanel()}
    <button type="button" class="btn alt" data-a="home">← Exit to marquee</button>
   </aside>
  </div>`;
 }

 if(S.phase=='shield')return `<section class="stage-shell">
  ${isEliminatedGuest?'<div class="status-note warning-note">You have been eliminated from this match. You can still follow the live scorecard below.</div>':''}
  <div class="c">
   <div class="section-kicker" style="justify-content:center">ROUND #${S.movieNum||1}</div>
   <div class="big" style="margin-top:6px">${esc(P)}</div>
   ${S.set.team?`<div class="mini" style="margin-top:4px">${TN[tmOf(S.turn)]}</div>`:'<div class="mini" style="margin-top:4px">Up next on stage</div>'}
  </div>
  ${can?`<div class="ticket"><span class="badge">SPOTLIGHT PASS</span><div class="t">🎟️ ${mode=='local'?'Pass the phone to '+esc(P)+'.<br>Others look away!':'Your turn to act!'}</div></div><button type="button" class="btn btn-primary" data-a="go">Tap to reveal &amp; start (${T()}s)</button>`:`<div class="ticket"><span class="badge">STANDBY</span><div class="t">Waiting for ${esc(P)}…</div></div>`}
  ${scorecardMarkup()}
  ${matchControlsMarkup(own)}
 </section>`;

 if(S.phase=='play'){
  const c=S.card,remMs=Math.max(0,S.endAt-Date.now()),secLeft=Math.max(0,Math.ceil(remMs/1e3)),pct=Math.max(0,Math.min(1,remMs/(T()*1000))),isHot=remMs<=10000;
  const dashOffset=(TIMER_CIRC*(1-pct)).toFixed(2);
  return `<section class="stage-shell">
   ${isEliminatedGuest?'<div class="status-note warning-note">You have been eliminated from this match.</div>':''}
   <div class="stage-hud"><b>Movie #${S.movieNum||1} · ${T()}s</b><b>🎭 ${esc(P)}</b></div>
   <div class="timer-stage ${isHot?'hot':''}">
    <div class="timer-ring-wrap">
     <svg class="timer-svg" viewBox="0 0 132 132" aria-hidden="true">
      <circle class="timer-track" cx="66" cy="66" r="58"/>
      <circle id="tm-ring" class="timer-progress" cx="66" cy="66" r="58" stroke-dasharray="${TIMER_CIRC.toFixed(2)}" stroke-dashoffset="${dashOffset}"/>
     </svg>
     <div class="tm ${isHot?'hot':''}" id="tm">${secLeft}</div>
    </div>
    <div class="bar"><i id="bar" style="width:${(pct*100).toFixed(2)}%"></i></div>
   </div>
   ${can?`<div class="ticket"><span class="badge">${esc(c.type)}</span><span class="badge">${esc(c.decade)}</span><span class="badge">${esc(c.difficulty)}</span><div class="t">${esc(c.title)}</div>${hint?`<div class="mini" style="color:#3D0C11">${c.isCustomPick?'Custom movie pick · No cast / crew hints saved':`${c.type!='Movie'?'Film: '+esc(c.movieReference)+' · ':''}${c.actors.slice(0,2).map(esc).join(', ')} · Dir. ${esc(c.directors[0]||'Unknown')}`}</div>`:`<a class="mini" data-a="hint" style="color:#b3202f;text-decoration:underline">Show hint</a>`}</div>
   <div class="play-actions"><button type="button" class="btn ok" data-a="ok">✅ CORRECT (+10)</button><button type="button" class="btn no" data-a="skip">⏭️ SKIP / PASS (${S.set.pen?'−5':'0'})</button></div>`:`<div class="ticket"><span class="badge">LIVE PERFORMANCE</span><div class="t">${esc(P)} is acting!<br>Shout your guesses 🗣️</div></div>`}
   ${scorecardMarkup()}
   ${matchControlsMarkup(own)}
  </section>`;
 }

 if(S.phase=='exh')return `<section class="stage-shell">
  <div class="ticket"><span class="badge">END OF REEL</span><div class="t">Deck exhausted</div><p class="mini">Every card matching your filters has been played.</p></div>
  ${own||can?`<div class="play-actions"><button type="button" class="btn btn-primary" data-a="re">🔀 Reshuffle &amp; continue</button><button type="button" class="btn alt" data-a="re0">Skip to next player</button></div>`:'<p class="c mini">Waiting for the host…</p>'}
  ${scorecardMarkup()}
  ${matchControlsMarkup(own)}
 </section>`;

 if(S.phase=='final'){
  const activeRank=[...S.players].sort((a,b)=>(S.scores[b]||0)-(S.scores[a]||0)),elimRank=[...(S.eliminated||[])].sort((a,b)=>(S.scores[b.name]||0)-(S.scores[a.name]||0)),winnerName=S.set.team?TN[tRank()[0]]:(activeRank[0]||elimRank[0]?.name||'No Winner'),winnerPts=S.set.team?tpts(tRank()[0]):(S.scores[winnerName]||0);
  setTimeout(confetti,50);
  return `<section class="stage-shell">
   <div class="card-panel c">
    <div class="section-kicker" style="justify-content:center">🏆 BLOCKBUSTER STAR OF THE NIGHT</div>
    <div class="big" style="margin:10px 0 4px">${esc(winnerName)}</div>
    <div class="mini">${winnerPts} points</div>
   </div>
   <div class="scorecard-panel">
    <div class="scorecard-head"><h2>Final Leaderboard</h2><span class="mini">Match complete</span></div>
    ${S.set.team?sb():activeRank.map((p,i)=>`<div class="sb ${i===0?'sb-active':''}"><span>${i?i+1+'.':'👑'} ${esc(p)}</span><span>${S.scores[p]||0} pts · ${S.corr[p]||0} correct</span></div>`).join('')+elimRank.map(e=>`<div class="sb sb-elim"><span>${esc(e.name)} <em class="sb-tag">Eliminated</em></span><span>${S.scores[e.name]||0} pts · ${S.corr[e.name]||0} correct</span></div>`).join('')}
   </div>
   <div class="play-actions">
    ${own?`<button type="button" class="btn btn-primary" data-a="again">🎬 Play again</button>`:''}
    <button type="button" class="btn alt" data-a="home">Home</button>
   </div>
  </section>`;
 }
 return '';
}

function confetti(){if($('.cf'))return;for(let i=0;i<45;i++){const e=document.createElement('i');e.className='cf';e.style.cssText=`left:${Math.random()*100}vw;background:${['#F5C518','#d63044','#FFF8E7','#ff8a00'][i%4]};animation-delay:${Math.random()*3}s;animation-duration:${2.5+Math.random()*2}s`;document.body.appendChild(e)}}
const clearCf=()=>document.querySelectorAll('.cf').forEach(e=>e.remove());

// ===== Movie themes: [centre, edge, accent, font, ticket bg, ticket ink, motifs] =====
const TH={
'Dilwale Dulhania Le Jayenge':['#5b4a0f','#1f1a05','#f7c948',"Pacifico,cursive",'#FFF8E7','#5a1030','🌼 🚂 💛'],
'Sholay':['#5a2d0c','#1a0d04','#ff9f1c',"Rye,serif",'#f3deb5','#3b1d08','🐎 🌵 🔫'],
'Mr. India':['#0b1a4a','#050a20','#00e5ff',"Orbitron,sans-serif",'#e8f4ff','#0b1a4a','⚡ 👁️ 🚀'],
'Dil Se..':['#2a1a4a','#0d0820','#ff6b6b',"'Playfair Display',serif",'#ffeef0','#2a1a4a','🚂 🌙 ❄️'],
'Lagaan':['#5c4a1e','#1c1608','#e8a33d',"'Rozha One',serif",'#f5e6c4','#4a3510','🏏 🌾 ☀️'],
'Rockstar':['#2b2b2b','#0a0a0a','#ff3d3d',"'Permanent Marker',cursive",'#eeeeee','#111111','🎸 🔥 🎤'],
'Don':['#101820','#000000','#c0c0c0',"'Special Elite',monospace",'#e6e6e6','#101820','🕶️ ♠️ 💼'],
'Pather Panchali':['#4a4036','#15110d','#d9c7a3',"'Playfair Display',serif",'#efe6d2','#2a241c','🌾 🚆 🍃'],
'Gangs of Wasseypur':['#3a1410','#0d0403','#d94f30',"'Special Elite',monospace",'#e8d8c8','#2a0d08','🔫 🔥 🚬'],
'Garm Hava':['#333333','#0b0b0b','#bbbbbb',"'Playfair Display',serif",'#dddddd','#222222','🕊️ 🏠'],
'Kaagaz Ke Phool':['#2e2e2e','#050505','#e0e0e0',"'Cinzel Decorative',serif",'#eeeeee','#111111','🎬 🌹 🎞️'],
'3 Idiots':['#0d4a5a','#041a20','#ffd23f',"Bungee,sans-serif",'#fffbe6','#0d4a5a','🎓 🛵 💡'],
'Titanic':['#0b2a4a','#030d1a','#9ad1ff',"'Playfair Display',serif",'#eaf4ff','#0b2a4a','🚢 ❄️ 💎'],
'Bunty Aur Babli':['#6a1b4d','#1f0616','#ffb703',"Bungee,sans-serif",'#fff0f6','#6a1b4d','💃 🚂 💰'],
'Devdas':['#5a0f1e','#1a0309','#f5c518',"'Cinzel Decorative',serif",'#fff3df','#4a0b17','🪔 🌹 🍷']};
const GT={Horror:['#1a1a1a','#000','#7CFC00',"'Special Elite',monospace",'#ddd','#111','🦇 👻'],Romance:['#5a1030','#1a0309','#ff8fab',"Pacifico,cursive",'#fff0f4','#5a1030','💖 🌹'],Action:['#3a1410','#0d0403','#ff7b00',"Bungee,sans-serif",'#f1e3d3','#2a0d08','💥 🔥'],'Sci-Fi/Fantasy':['#0b1a4a','#050a20','#00e5ff',"Orbitron,sans-serif",'#e8f4ff','#0b1a4a','🚀 ✨'],Comedy:['#0d4a5a','#041a20','#ffd23f',"Bungee,sans-serif",'#fffbe6','#0d4a5a','😂 🎈']};
let thK='',lk='';
function theme(c){const t=c&&(TH[c.movieReference]||GT[c.genre.find(g=>GT[g])]),k=t?c.movieReference:'';if(k==thK)return;thK=k;
 const v=t||['#2b0d16','#07070c','#e2be76',"'Cormorant Garamond',serif",'#f8f2e6','#181316',''],d=document.documentElement.style;
 [['--mar',0],['--bg',1],['--gold',2],['--tf',3],['--tk',4],['--ti',5]].forEach(([n,i])=>d.setProperty(n,v[i]));
 const b=$('#bg');if(b){b.querySelectorAll('.mo').forEach(e=>e.remove());const m=v[6].split(' ').filter(Boolean);
 if(m.length)for(let i=0;i<8;i++){const e=document.createElement('span');e.className='mo';e.textContent=m[i%m.length];e.style.cssText=`left:${(i*13+Math.random()*8)%92}vw;top:${Math.random()*85}vh;font-size:${34+Math.random()*40}px;animation-delay:-${Math.random()*8}s`;b.appendChild(e)}}
 const q=$('#curt');if(q){q.classList.remove('go');void q.offsetWidth;q.classList.add('go')}}

// ===== Actions =====
const A={
mute(){muted=!muted;const button=$('.sound-button');if(button){button.classList.toggle('is-muted',muted);button.setAttribute('aria-label',muted?'Unmute sound':'Mute sound');button.title=muted?'Unmute sound':'Mute sound'}showToast(muted?'Sound muted':'Sound enabled')},
reload(){loadResources()},
back(){
 if(rulesOpen){A.closeRules();return}
 if(canGoHistoryBack()){try{window.history.back();return}catch(e){}}
 const previous=viewHistory.pop();if(!previous||previous==='home'){A.home();return}if(view==='game'&&previous!=='game')cleanupMatchSession();view=previous;R();window.scrollTo(0,0);
},
home(){returnHomeWithToast('')},
openRules(){if(rulesOpen)return;rulesOpen=true;pushNavState();R()},
closeRules(){
 if(!rulesOpen)return;
 if(navIdx>0&&((hasSessionHistory()&&window.history.state?.rules)||(navUsesHashFallback&&/\+rules$/.test(location.hash)))){try{window.history.back();return}catch(e){}}
 rulesOpen=false;replaceNavState();R();
},
closeRulesBackdrop(){A.closeRules()},
cyclePreview(){previewIdx++;R()},
copyCode(){if(!code)return;const u=location.href.split('#')[0]+'#'+code;if(navigator.clipboard?.writeText){navigator.clipboard.writeText(u).then(()=>showToast(`Copied invite link for ${code}`)).catch(()=>showToast(`Room code: ${code}`))}else{showToast(`Room code: ${code}`)}},
filterTab(tab){lobbyFilterTab=tab||'core';R()},
addMoviePage(){editorMode='add';editorMovieId=null;editorGenres=[];adminNotice='';navigate('movieEditor')},
editMoviePage(){adminSearchQuery='';adminNotice='';navigate('movieSearch')},
editDatabaseMovie(id){const movie=GAME_DATABASE.find(c=>c.type==='Movie'&&String(c.id)===String(id));if(!movie)return;editorMode='edit';editorMovieId=movie.id;editorGenres=[].concat(movie.genre||[]);adminNotice='';navigate('movieEditor')},
editorGenre(g){const i=editorGenres.indexOf(g);if(i>=0)editorGenres.splice(i,1);else editorGenres.push(g);const button=[...document.querySelectorAll('.editor-genre-chips [data-a="editorGenre"]')].find(item=>item.dataset.v===g);if(button){button.classList.toggle('on',editorGenres.includes(g));button.setAttribute('aria-pressed',String(editorGenres.includes(g)))}},
searchDatabase(){adminSearchQuery=$('#database-search-input')?.value??adminSearchQuery;const results=$('#database-search-results');if(results)results.innerHTML=movieAdminResultsMarkup(adminSearchQuery);$('#database-search-input')?.focus()},
saveMovie(){saveMovieToDatabase()},
local(){movieQuery='';movieSearchNotice='';mode='local';code='';S=newS();navigate('game')},
online(){navigate('online')},
create(){joinStatus='';movieQuery='';movieSearchNotice='';me=cleanName($('#nm').value)||'Host';code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');mode='host';S=newS();S.players=[me];Net.open(code,onMsg);navigate('game')},
join(){joinStatus='';me=cleanName($('#nm').value);code=$('#cd').value.trim().toUpperCase();if(!me||code.length!=4){joinStatus='Enter your name and a 4-letter room code.';R();return}clearInterval(joinT);joinStatus='Connecting…';mode='guest';S=newS();S.players=[];Net.open(code,onMsg);navigate('game');const j=()=>Net.send({t:'join',name:me,clientId:Net.id});j();joinT=setInterval(j,1500);setTimeout(()=>{if(view==='game'&&mode=='guest'&&joinStatus==='Connecting…'){clearInterval(joinT);returnToOnlineWithReason('No response from host. Check the room code and connection.')}},12000)},
share(){const u=location.href.split('#')[0]+'#'+code;if(navigator.share)navigator.share({title:'Join my Cine Charades room',text:'Room '+code,url:u}).catch(()=>{});else A.copyCode()},
chip(v){const[k,o]=v.split('|'),a=S.f[k],i=a.indexOf(o);i<0?a.push(o):a.splice(i,1);R()},all(k){S.f[k]=[...OPT[k]];R()},clr(k){S.f[k]=[];R()},clearFilters(){for(const k of Object.keys(S.f))S.f[k]=[];for(const k of Object.keys(S.c))S.c[k]=[];S.set.guess='';showToast('All filters reset');R()},
rm(v){const[k,o]=v.split('|');S.c[k]=S.c[k].filter(x=>x!=o);R()},
step(v){const k=v[0],d=v[1]=='+'?1:-1;if(k=='p'){const n=S.players.length+d;if(n<2||n>16)return;d>0?S.players.push('Player '+n):S.players.pop()}else if(k=='t')S.set.tc=Math.min(4,Math.max(2,S.set.tc+d));R()},
teams(){S.set.team=!S.set.team;R()},tm(i){S.tm[i]=(tmOf(+i)+1)%S.set.tc;R()},pen(){S.set.pen=!S.set.pen;R()},time(v){S.set.time=+v;R()},guess(v){S.set.guess=v;R()},hint(){hint=true;R()},
start(){startMatch()},
searchMovies(){movieQuery=$('#movie-search-input')?.value??movieQuery;const results=$('#movie-suggestions');if(results)results.innerHTML=movieSuggestionsMarkup(movieQuery);$('.movie-search-notice')?.remove();movieSearchNotice='';const query=movieQuery.trim();if(query.length>=2){const count=GAME_DATABASE.filter(c=>c.type==='Movie'&&[c.title,c.movieReference].some(v=>String(v||'').toLocaleLowerCase().includes(query.toLocaleLowerCase()))).length;movieSearchNotice=count?`${count} matching movie suggestion${count===1?'':'s'} found. Select one below or add your own title.`:'No matching library title. Add your own title to this match below.';const notice=$('.movie-search-notice');if(notice)notice.textContent=movieSearchNotice;else if(results){const n=document.createElement('div');n.className='status-note movie-search-notice';n.textContent=movieSearchNotice;results.insertAdjacentElement('afterend',n)}}$('#movie-search-input')?.focus()},
addMovieSuggestion(id){addMovieSuggestion(id)},
addCustomMovie(){addCustomMovie()},
removeCustomMovie(id){removeCustomMovie(id)},
go(){unlockHooter();mode=='guest'?Net.send({t:'act',a:'go',name:me}):act('go')},
ok(){SFX.ok();mode=='guest'?Net.send({t:'act',a:'ok',name:me}):act('ok')},
skip(){SFX.skip();mode=='guest'?Net.send({t:'act',a:'skip',name:me}):act('skip')},
re(){mode=='guest'?Net.send({t:'act',a:'re',name:me}):act('re')},
re0(){mode=='guest'?Net.send({t:'act',a:'x',name:me}):act('x')},
toggleElim(){elimOpen=!elimOpen;const el=$('#match-controls');if(el)el.outerHTML=matchControlsMarkup(mode!='guest');else R()},
elim(v){eliminatePlayer(v)},
endm(){clearCf();hint=false;lastS=0;elimOpen=false;S.card=null;S.endAt=0;S.phase='final';commit()},
again(){clearCf();hint=false;lastS=0;elimOpen=false;(S.eliminated||[]).forEach(e=>{if(!S.players.includes(e.name)){S.players.push(e.name);if(S.set.team)S.tm.push(e.team??0)}});S.eliminated=[];S.phase='lobby';S.turn=0;S.movieNum=1;S.card=null;S.endAt=0;S.scores={};S.corr={};commit()}
};

document.addEventListener('click',e=>{
 if(e.target.classList.contains('modal-backdrop')){A.closeRules();return}
 const b=e.target.closest('[data-a]');
 if(b){
  const a=b.dataset.a;
  if(a=='ok'||a=='skip'||a=='go')hint=false;
  if(Object.prototype.hasOwnProperty.call(A,a))A[a](b.dataset.v);
 }
});

document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='movie-search-input'){movieQuery=t.value;movieSearchNotice='';$('.movie-search-notice')?.remove();const results=$('#movie-suggestions');if(results)results.innerHTML=movieSuggestionsMarkup(movieQuery)}
 if(t.id==='database-search-input'){adminSearchQuery=t.value;const results=$('#database-search-results');if(results)results.innerHTML=movieAdminResultsMarkup(adminSearchQuery)}
 if(t.id==='admin-key')adminKey=t.value;
 if(t.dataset.n!=null&&mode=='local')S.players[+t.dataset.n]=cleanName(t.value);
 if(t.dataset.i=='time'){const v=+t.value;S.set.time=v?Math.max(5,Math.min(600,v)):60}
});

document.addEventListener('keydown',e=>{
 if(e.target?.id==='movie-search-input'&&e.key==='Enter'){e.preventDefault();A.searchMovies();return}
 if(e.key==='Escape'&&rulesOpen){A.closeRules();return}
 const tag=e.target?.tagName;
 if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||rulesOpen)return;
 if(view==='game'){
  const can=mode==='local'||me===actor();
  if(!can)return;
  if(S.phase==='shield'&&(e.key===' '||e.key==='Enter')){e.preventDefault();A.go()}
  else if(S.phase==='play'){
   if(e.key==='ArrowRight'||e.key==='c'||e.key==='C'){e.preventDefault();A.ok()}
   else if(e.key==='s'||e.key==='S'){e.preventDefault();A.skip()}
   else if((e.key==='h'||e.key==='H')&&!hint){e.preventDefault();A.hint()}
  }
 }
});

document.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.c;
 if(t.id==='movie-year'){const decade=$('#movie-decade');if(decade)decade.value=decadeFromYear(t.value)}
 if(t.dataset.i=='time')R();
 if(k&&t.value.trim()){const value=t.value.trim().slice(0,80);if(!S.c[k].includes(value))S.c[k].push(value);R()}
});

// Subtle 3D tilt on Home Feature Poster
document.addEventListener('pointermove',e=>{
 const poster=$('#hero-poster');
 if(!poster||e.pointerType!=='mouse')return;
 const rect=poster.getBoundingClientRect();
 const inside=e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
 if(!inside){poster.style.setProperty('--rx','0deg');poster.style.setProperty('--ry','0deg');return}
 const x=(e.clientX-rect.left)/rect.width-.5;
 const y=(e.clientY-rect.top)/rect.height-.5;
 poster.style.setProperty('--rx',(-y*7).toFixed(2)+'deg');
 poster.style.setProperty('--ry',(x*7).toFixed(2)+'deg');
});

async function loadResources(){
 const app=$('#app');
 app.innerHTML=`<main class="loading-screen"><div class="loading-reel" aria-hidden="true"><svg viewBox="0 0 48 48" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="5"/><circle cx="24" cy="11" r="3"/><circle cx="35.3" cy="17.5" r="3"/><circle cx="35.3" cy="30.5" r="3"/><circle cx="24" cy="37" r="3"/><circle cx="12.7" cy="30.5" r="3"/><circle cx="12.7" cy="17.5" r="3"/></svg></div><p>PREPARING THE SCREENING</p><span>Loading your film library…</span></main>`;
 try{
  // database.txt must be a plain JSON array and sit beside index.html and app.js.
  const response=await fetch(new URL('./database.txt',document.baseURI),{cache:'no-store'});
  if(!response.ok)throw new Error(`Could not load database.txt (HTTP ${response.status})`);
  const raw=await response.text();
  const parsed=JSON.parse(raw.replace(/^\uFEFF/,''));
  if(!Array.isArray(parsed)||!parsed.length)throw new Error('database.txt must contain a non-empty JSON array.');
  const requiredText=['type','title','movieReference','difficulty','decade','language','country','studio'];
  const requiredArrays=['genre','actors','directors','producers','musicComposers'];
  const valid=parsed.every(card=>card&&typeof card==='object'&&!Array.isArray(card)&&Number.isFinite(Number(card.id))&&requiredText.every(key=>typeof card[key]==='string')&&requiredArrays.every(key=>Array.isArray(card[key])&&card[key].every(value=>typeof value==='string')));
  if(!valid)throw new Error('A database record has an invalid ID, text field, or genre / cast / crew array.');
  if(new Set(parsed.map(card=>String(card.id))).size!==parsed.length)throw new Error('Every record in database.txt must have a unique ID.');
  GAME_DATABASE=parsed;
  console.info(`Cine Charades loaded ${GAME_DATABASE.length.toLocaleString()} database records.`);
  R();
 }catch(error){
  console.error('Cine Charades database loading failed:',error);
  const message=esc(error&&error.message?error.message:'Unknown loading error');
  app.innerHTML=`<main class="load-error"><div class="loading-reel">!</div><p class="section-kicker">SCREENING INTERRUPTED</p><h1 class="screen-title">Film library <em>not ready.</em></h1><p class="screen-intro">${message}<br>Make sure <strong>database.txt</strong> is in the same folder as index.html and app.js, and contains valid JSON.</p><button type="button" class="btn btn-primary" data-a="reload">Try again</button></main>`;
 }
}
loadResources();
