// CINE CHARADES — ROUND FLOW UPDATE (2026-12-15)

// ===== REPAIRED BUILD: guest actions, join handling, state resets, and safe rendering =====
// ===== FIREBASE: paste your keys here (databaseURL required). Empty = Demo mode (BroadcastChannel, works across tabs of the same browser) =====
const FIREBASE_CONFIG={apiKey:"",authDomain:"",databaseURL:"",projectId:""};
// ===== DATABASE MANAGEMENT API =====
// Set this to your deployed Cloudflare Worker URL (without a trailing slash).
// Example: https://cine-charades-database.<your-account>.workers.dev
const DATABASE_WRITE_API_URL = '';
// ===== GAME DATABASE: paste/extend items using this exact schema =====
let GAME_DATABASE = [];
const OPT={
  difficulty:['Lite','Medium','Cinephile','Legends'],
  decade:['Pre-1950','1950s–1960s','1960s–1970s','1970s–1980s','1980s–1990s','1990s–2000s','2000s–2010s','2010s–2020s','2020s–Present'],
  genre:['Action','Romance','Comedy','Thriller','Drama','Horror','Musical','Biopic','Sci-Fi/Fantasy'],
  language:['Hindi','Tamil','Telugu','Malayalam','Kannada','Punjabi','Marathi','Bengali','English','Japanese','Mandarin','Korean','French','Spanish','German','Gujarati','Odia','Urdu','Bhojpuri','Assamese','Sanskrit','Russian','Italian','Arabic','Portuguese','Thai','Turkish','Indonesian','Other'],
  country:['India','USA','UK','Japan','China','South Korea','France','Spain','Germany','Canada','Australia','Italy','Russia','Iran','Pakistan','Bangladesh','Indonesia','Thailand','Turkey','Nigeria','Egypt','Brazil','Mexico','New Zealand','Hong Kong','Taiwan','Sweden','Denmark','Norway','Netherlands','International/Other','Other']
};
const CREW={actors:'Actors',directors:'Directors',producers:'Producers',musicComposers:'Music Composers',studio:'Studio / Production House'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,14);
function uniqueName(raw, used){const base=cleanName(raw)||'Player';let name=base,n=2;while(used.has(name.toLowerCase()))name=`${base.slice(0,Math.max(1,14-String(n).length-1))} ${n++}`;used.add(name.toLowerCase());return name;}
let mode='',view='home',me='',code='',muted=false,hint=false,lastS=0,bz='',joinT,joinStatus='',S=newS();
let viewHistory=[];
let editorMode='add',editorMovieId=null,editorGenres=[],adminSearchQuery='',adminNotice='',adminKey='',databaseToast='',adminBusy=false;
const joinedClients=new Set();
function newS(){const f={};for(const k in OPT)f[k]=[];const c={};for(const k in CREW)c[k]=[];return{phase:'lobby',players:['Player 1','Player 2'],set:{rounds:3,inf:false,time:0,guess:'',pen:false,team:false,tc:2},tm:[],f,c,scores:{},corr:{},turn:0,used:[],customCards:[],card:null,endAt:0,left:0,roundScores:{},roundComplete:0,lastPlayer:'',lastTurnStatus:''}}
const T=()=>S.set.time||60;
const pool=()=>GAME_DATABASE.filter(c=>(!S.set.guess||S.set.guess=='Mix'||c.type==S.set.guess)&&['difficulty','decade','language','country'].every(k=>!S.f[k].length||S.f[k].includes(c[k]))&&(!S.f.genre.length||c.genre.some(g=>S.f.genre.includes(g)))&&Object.keys(CREW).every(k=>!S.c[k].length||[].concat(c[k]).some(x=>S.c[k].includes(x))));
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

function fallbackBuzz(){tone(190,.34,'sawtooth',.22,0,65);tone(115,.42,'square',.16,.08,55)}
function playHooter(){
 if(muted)return;
 try{
  hooterAudio.pause();
  hooterAudio.currentTime=0;
  hooterAudio.muted=false;
  const playback=hooterAudio.play();
  if(playback&&typeof playback.catch==='function')playback.catch(error=>{
   console.warn('Could not play hooter.mp3; using the built-in buzzer instead:',error);
   fallbackBuzz();
  });
 }catch(error){console.warn('Hooter playback failed; using the built-in buzzer instead:',error);fallbackBuzz()}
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
  if(m.accepted){me=m.name;joinStatus='';}
  else{joinStatus=m.reason||'Unable to join';alert(joinStatus);mode='';view='online';S=newS();R()}
 }
 else if(mode=='guest'&&m.t=='state'&&m.S&&typeof m.S=='object'){
  const previous=S;
  if(previous.phase=='play'&&m.S.phase!=='play'&&previous.endAt-Date.now()<2000&&bz!=previous.turn+':'+previous.endAt){bz=previous.turn+':'+previous.endAt;SFX.buzz()}
  S=m.S;R();
 }
}
// ===== Engine (host / local) =====
const actor=()=>S.players[S.turn%S.players.length];
const commit=()=>{R();if(mode=='host')Net.send({t:'state',S})};
function nextCard(){
 hint=false;lastS=0;
 // Custom picks are dealt first, then the filtered library. If the deck runs out, reshuffle without ending the player's timed turn.
 const customAll=S.customCards||[],regularAll=pool();
 const customAvailable=customAll.filter(c=>!S.used.includes(c.id));
 const regularAvailable=regularAll.filter(c=>!S.used.includes(c.id));
 let av=customAvailable.length?customAvailable:regularAvailable;
 if(!av.length){
  const previousId=S.card?.id;
  S.used=[];
  const completeDeck=[...customAll,...regularAll];
  av=previousId!=null&&completeDeck.length>1?completeDeck.filter(c=>c.id!==previousId):completeDeck;
  if(!av.length){S.phase='exh';S.card=null;return}
 }
 const c=av[Math.random()*av.length|0];S.used.push(c.id);S.card=c
}
function endTurn(reason='timeout'){
 if(S.phase!=='play')return;
 const player=actor(),n=S.players.length,completedRound=Math.floor(S.turn/Math.max(n,1))+1;
 S.lastPlayer=player;S.lastTurnStatus=reason;S.turn++;S.card=null;hint=false;lastS=0;
 if(S.turn%n===0){
  S.roundComplete=completedRound;
  S.roundScores[completedRound]=Object.fromEntries(S.players.map(name=>[name,Number(S.scores[name]||0)]));
  S.phase=(!S.set.inf&&completedRound>=S.set.rounds)?'final':'roundscore';
 }else S.phase='shield';
}
function act(a){const p=actor();if(!p)return;
 if(S.phase=='shield'&&a=='go'){S.endAt=Date.now()+T()*1e3;S.phase='play';nextCard()}
 else if(S.phase=='play'&&(a=='ok'||a=='skip')){
  if(Date.now()>=S.endAt){SFX.buzz();endTurn('timeout')}
  else{if(a=='ok'){S.scores[p]=(S.scores[p]||0)+10;S.corr[p]=(S.corr[p]||0)+1}else if(S.set.pen)S.scores[p]=(S.scores[p]||0)-5;nextCard()}
 }
 else if(S.phase=='roundscore'&&a=='nextRound'){S.phase='shield';S.lastTurnStatus='';S.lastPlayer=''}
 else if(S.phase=='exh'){if(a=='re'){S.used=[];S.endAt=Date.now()+S.left;S.phase='play';nextCard()}else endTurn('timeout')}
 commit()}
function startMatch(){if(!pool().length&&!(S.customCards||[]).length)return;const used=new Set();S.players=S.players.map((p,i)=>uniqueName(cleanName(p)||'Player '+(i+1),used));hint=false;lastS=0;
 if(S.set.team){const L=[...Array(S.set.tc)].map(()=>[]);S.players.forEach((p,i)=>L[tmOf(i)].push([p,tmOf(i)]));const o=[];for(let j=0;o.length<S.players.length;j++)L.forEach(l=>l[j]&&o.push(l[j]));S.players=o.map(x=>x[0]);S.tm=o.map(x=>x[1])}
 S.scores={};S.corr={};S.players.forEach(p=>{S.scores[p]=0;S.corr[p]=0});S.turn=0;S.used=[];S.roundScores={};S.roundComplete=0;S.lastPlayer='';S.lastTurnStatus='';S.phase='shield';commit()}
setInterval(()=>{if(S.phase!='play')return;const rem=S.endAt-Date.now(),k=S.turn+':'+S.endAt,t=$('#tm'),s=Math.ceil(rem/1e3);
 if(t){t.textContent=Math.max(0,s);t.classList.toggle('hot',rem<=10000);const bar=$('#bar');if(bar)bar.style.width=Math.max(0,rem/(T()*10))+'%'}
 if(rem>0&&rem<=10000&&s!=lastS){lastS=s;SFX.tick()}
 if(rem<=0&&bz!=k){bz=k;SFX.buzz();if(mode!='guest'){endTurn('timeout');commit()}}},200);
// ===== Rendering =====
const chips=k=>`<div class="chips">${OPT[k].map(o=>`<button class="chip ${S.f[k].includes(o)?'on':''}" data-a="chip" data-v="${k}|${o}">${o}</button>`).join('')}</div><div class="mini"><a data-a="all" data-v="${k}">Select all</a> · <a data-a="clr" data-v="${k}">Clear</a> (none = any)</div>`;
const crew=k=>{const all=[...new Set(GAME_DATABASE.flatMap(c=>[].concat(c[k])))].sort();return `<label>${CREW[k]}</label><div class="chips">${S.c[k].map(x=>`<button class="chip on" data-a="rm" data-v="${esc(k)}|${esc(x)}">${esc(x)} ✕</button>`).join('')||'<span class="mini">Any / All</span>'}</div><input list="dl-${k}" data-c="${k}" placeholder="Search ${CREW[k]}…"><datalist id="dl-${k}">${all.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`};
const TN=['🔴 Team 1','🔵 Team 2','🟢 Team 3','🟡 Team 4'];
const tmOf=i=>((S.tm[i]??i)%S.set.tc);
const tpts=t=>S.players.reduce((a,p,i)=>a+(tmOf(i)==t?S.scores[p]:0),0);
const tRank=()=>[...Array(S.set.tc).keys()].sort((a,b)=>tpts(b)-tpts(a));
const sb=()=>(S.set.team?tRank().map(t=>`<div class="sb"><b>${TN[t]}</b><b>${tpts(t)} pts</b></div>`).join('')+'<div class="mini" style="margin-top:8px">Players</div>':'')+[...S.players].sort((a,b)=>S.scores[b]-S.scores[a]).map(p=>`<div class="sb"><span>${esc(p)}</span><span>${S.scores[p]} pts · ${S.corr[p]} ✓</span></div>`).join('');
const stepper=(id,v)=>`<span class="step"><button data-a="step" data-v="${id}-">−</button> <b>${v}</b> <button data-a="step" data-v="${id}+">+</button></span>`;
const navigate=next=>{if(view!==next){viewHistory.push(view);try{history.pushState({cineCharades:true,view:next},'',location.href)}catch(e){}}view=next;R()};
const decadeFromYear=year=>{const y=Number(year);if(!Number.isFinite(y))return '2020s–Present';if(y<1950)return 'Pre-1950';if(y>=2020)return '2020s–Present';const start=Math.floor(y/10)*10;return `${start}s–${start+10}s`};
const splitPeople=value=>String(value||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,30);
const movieYearOptions=()=>{const currentYear=new Date().getFullYear();return Array.from({length:currentYear-1888+1},(_,i)=>currentYear-i)};
const selectOptions=(items,selected)=>items.map(item=>`<option value="${esc(item)}" ${String(item)===String(selected)?'selected':''}>${esc(item)}</option>`).join('');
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
  if(editorMode==='edit'){view='movieSearch';adminSearchQuery=saved.title;viewHistory=[];R()}
  else{view='home';viewHistory=[];editorMovieId=null;editorGenres=[];R()}
 }catch(error){adminBusy=false;showAdminNotice(error.message||'Could not save the movie. Please check your settings and try again.');const button=$('.save-movie-button');if(button){button.disabled=false;button.textContent=editorMode==='edit'?'Save movie changes':'＋ Save movie to database';}}
}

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
 return `<section class="movie-search-panel"><h2>Search &amp; add a movie</h2><p class="mini movie-search-intro">Find a title in your film library, or type any movie name to add your own card to this match.</p>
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
 queue.push(card);movieQuery='';movieSearchNotice=`“${name}” has been added and will be dealt before the regular movie deck.`;commit();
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
function R(){
 const top=`<header class="topbar">
  <div class="topbar-leading">${view!=='home'?'<button class="back-button" data-a="back" aria-label="Go back" title="Go back">←</button>':''}<button class="brand-lockup" data-a="home" aria-label="Cine Charades home"><span class="brand-monogram">C</span><span class="brand-copy"><strong>CINE CHARADES</strong><small>THE CINEMA PARTY GAME</small></span></button></div>
  <div class="top-tools">${code?`<span class="room-pill">ROOM ${esc(code)}</span>`:''}<button class="sound-button" data-a="mute" aria-label="Toggle sound">${muted?'◖̟':'♫'}</button></div>
 </header>`;
 let h='';
 if(view=='home')h=`<section class="hero-screen">
  <div class="hero-kicker"><span></span> AN EVENING AT THE MOVIES <span></span></div>
  <p class="hero-overline">THE ART OF THE GUESS</p>
  <h1 class="hero-title">Cine <em>Charades</em></h1>
  <p class="hero-copy">A little drama. A little mystery.<br>One unforgettable night at the movies.</p>
  <div class="feature-poster" aria-label="Cinematic feature panel">
   <div class="poster-frame"></div><div class="poster-topline"><span>THE BIG SCREEN EXPERIENCE</span><span>NO. 001</span></div>
   <div class="poster-content"><div class="reel-mark">✳</div><p class="poster-eyebrow">LIGHTS <i>·</i> CAMERA <i>·</i> ACTION</p><div class="poster-heading">Guess the<br><span>greatest stories.</span></div><p class="poster-note">ICONIC FILMS · SONGS · DIALOGUES</p></div>
   <div class="poster-bottom"><span>YOUR PEOPLE. YOUR MOVIES.</span><span>EST. FOR A GOOD TIME</span></div>
  </div>
  <div class="home-actions"><button class="btn btn-primary" data-a="local"><span class="button-icon">✦</span><span><strong>Pass &amp; Play</strong><small>One phone · Everyone together</small></span><b class="button-arrow">↗</b></button><button class="btn btn-secondary" data-a="online"><span class="button-icon">◎</span><span><strong>Online Room</strong><small>Create a room or join friends</small></span><b class="button-arrow">↗</b></button></div>
  <div class="home-database-actions"><button class="btn btn-secondary" data-a="addMoviePage"><span class="button-icon">＋</span><span><strong>Add Movie</strong><small>Save a new film permanently</small></span><b class="button-arrow">↗</b></button><button class="btn btn-secondary" data-a="editMoviePage"><span class="button-icon">⌕</span><span><strong>Edit Movie</strong><small>Search and update the library</small></span><b class="button-arrow">↗</b></button></div>
  ${databaseToast?`<div class="status-note success-note home-db-notice">${esc(databaseToast)}</div>`:''}
  <div class="hero-footnote"><span>✧</span> MADE FOR MOVIE LOVERS <span>✧</span></div>
 </section>`;
 else if(view=='online')h=`<section class="setup-screen"><div class="section-kicker">YOUR PRIVATE SCREENING</div><h1 class="screen-title">Gather your <em>cast.</em></h1><p class="screen-intro">Create a room for your friends, or step into a room that is already waiting.</p>
  <div class="form-panel"><label for="nm">YOUR NAME</label><input id="nm" placeholder="How should we call you?" maxlength="14" autocomplete="nickname"><button class="btn btn-primary" data-a="create"><span>Create a room</span><b class="button-arrow">↗</b></button></div>
  <div class="join-divider"><span>OR JOIN THE SHOW</span></div>
  <div class="form-panel"><label for="cd">FOUR-LETTER ROOM CODE</label><input id="cd" placeholder="e.g. Q7KM" maxlength="4" value="${/^#[A-Za-z]{4}$/.test(location.hash)?location.hash.slice(1).toUpperCase():''}" autocomplete="off"><button class="btn btn-secondary" data-a="join"><span>Join a room</span><b class="button-arrow">↗</b></button></div>
  ${joinStatus?`<div class="status-note">${esc(joinStatus)}</div>`:''}<button class="back-link" data-a="home">← Back to the marquee</button></section>`;
 else if(view=='movieEditor')h=movieEditorMarkup();
 else if(view=='movieSearch')h=movieAdminSearchMarkup();
 else h=game();
 const k=view+S.phase,a=$('#app'),P=S.players[S.turn%Math.max(S.players.length,1)];
 a.className=k!=lk?'pg':'';lk=k;
 a.innerHTML=top+`<main class="screen screen-${view}">${h}</main><footer class="site-footer"><span> CINE CHARADES </span><i>·</i><span> THE SHOW MUST GO ON </span></footer>`;
 theme(view=='game'&&S.phase=='play'&&(mode=='local'||me==P)?S.card:null)
}
function movieHintMarkup(c){
 const lines=[];
 if(c.type!=='Movie'&&c.movieReference)lines.push(`Film: ${esc(c.movieReference)}`);
 const fields=[['Cast',c.actors],['Director',c.directors],['Producer',c.producers],['Music',c.musicComposers],['Studio',c.studio]];
 for(const [label,value] of fields){
  const names=[].concat(value||[]).map(x=>String(x||'').trim()).filter(Boolean);
  if(names.length)lines.push(`${label}: ${names.map(esc).join(', ')}`);
 }
 return lines.length?lines.join('<br>'):'No cast or crew details have been saved for this movie.';
}
const movieTitleForScore=score=>score>=70?'All Time Blockbuster (ETVV)':score>=60?'Blockbuster':score>=50?'Super Hit':score>=40?'Hit':score>=30?'Semi Hit':score>=20?'Average':score>=10?'Flop':'Disaster';
function scoreChartMarkup(roundNo){
 const rows=S.players.map((player,index)=>({player,index,score:Number(S.scores[player]||0),correct:Number(S.corr[player]||0)}))
  .sort((a,b)=>b.score-a.score||b.correct-a.correct||a.index-b.index);
 const maxScore=Math.max(1,...rows.map(row=>Math.max(0,row.score)));
 const previous=S.roundScores[Math.max(0,roundNo-1)]||{};
 return `<section class="scoreboard-graph" aria-label="Player score bar graph">
  <div class="scoreboard-graph-head"><span>${roundNo?'CUMULATIVE SCORE':'CURRENT SCORE'}</span><span>${rows.length} PLAYERS</span></div>
  ${rows.map((row,rank)=>{
   const width=row.score>0?Math.max(3,row.score/maxScore*100):0;
   const roundPoints=row.score-Number(previous[row.player]||0);
   const delta=roundPoints>0?`+${roundPoints}`:String(roundPoints);
   const title=movieTitleForScore(row.score);
   return `<article class="score-row">
    <div class="score-row-top"><span class="score-rank">${rank===0?'♛':String(rank+1).padStart(2,'0')}</span><strong>${esc(row.player)}</strong><b>${row.score} pts</b></div>
    <div class="score-track"><i style="width:${width}%"></i></div>
    <div class="score-row-bottom"><span class="film-rating">${esc(title)}</span><span>${row.correct} correct · ${delta} this round</span></div>
   </article>`;
  }).join('')}
 </section>`;
}
function game(){
 const n=S.players.length,rd=Math.floor(S.turn/Math.max(n,1))+1,tot=S.set.inf?'∞':S.set.rounds;
 const P=S.players[S.turn%Math.max(n,1)]||'',can=mode=='local'||me==P,own=mode!='guest';
 if(S.phase=='lobby'){
  if(!own)return `<h2>Lobby · waiting for host</h2><div class="box">${S.players.map(p=>`<div class="sb">${esc(p)}${p==me?' (you)':''}</div>`).join('')||esc(joinStatus||'Joining room…')}</div>`;
  const pc=pool().length,queuedCount=(S.customCards||[]).length,canStart=pc+queuedCount>0,g=['Movie','Song','Dialogue','Mix'],link=location.href.split('#')[0]+'#'+code;
  return `<div class="lobby-start"><button class="btn ${canStart&&n>1?'':'alt'}" data-a="start" ${canStart&&n>1?'':'disabled'}>🎬 Start match</button><div class="mini">${pc+queuedCount} playable card${pc+queuedCount===1?'':'s'} available${queuedCount?` · ${queuedCount} custom movie${queuedCount===1?'':'s'} queued`:''}</div></div>`+
  (mode=='host'?`<h2>Room ${code}</h2><div class="box"><div class="mini">${FIREBASE_CONFIG.apiKey?'Firebase live sync':'Demo sync via BroadcastChannel: open this page in another tab and join with the code.'}</div><input readonly value="${link}"><button class="btn alt" data-a="share">Share link</button></div>`:'')+
  `<h2>Players (${n})</h2>${mode=='local'?`<div class="row"><span>Number of players</span>${stepper('p',n)}</div>${S.players.map((p,i)=>`<input data-n="${i}" value="${esc(p)}" maxlength="14">`).join('')}`:`<div class="box">${S.players.map(p=>`<div class="sb">${esc(p)}</div>`).join('')}<div class="mini">Friends appear here as they join (2–16).</div></div>`}
  <h2>Teams</h2><div class="chips"><button class="chip ${S.set.team?'on':''}" data-a="teams">Play in teams</button></div>${S.set.team?`<div class="row"><span>Number of teams</span>${stepper('t',S.set.tc)}</div>${S.players.map((p,i)=>`<div class="sb"><span>${esc(p)}</span><button class="chip on" data-a="tm" data-v="${i}">${TN[tmOf(i)]}</button></div>`).join('')}<div class="mini">Tap a player's team to change it. Turns alternate between teams.</div>`:''}<h2>Match</h2><div class="row"><span>Rounds</span>${stepper('r',S.set.inf?'∞':S.set.rounds)}</div><div class="chips"><button class="chip ${S.set.inf?'on':''}" data-a="inf">Infinite / Free play</button><button class="chip ${S.set.pen?'on':''}" data-a="pen">−5 skip penalty</button></div>
  <label>Time per player (seconds): each player gets a fresh timer every round</label><div class="chips">${[30,45,60,90,120].map(t=>`<button class="chip ${S.set.time==t?'on':''}" data-a="time" data-v="${t}">${t}s</button>`).join('')}</div><input type="number" inputmode="numeric" min="5" max="600" placeholder="Custom seconds (default 60)" value="${[30,45,60,90,120].includes(S.set.time)?'':S.set.time||''}" data-i="time">
  <h2>Guess mode</h2><div class="chips">${g.map(x=>`<button class="chip ${S.set.guess==x?'on':''}" data-a="guess" data-v="${x}">${x=='Mix'?'Mix All':x}</button>`).join('')}</div>
  ${[['difficulty','Difficulty'],['decade','Time period'],['genre','Genre'],['language','Language'],['country','Country']].map(([k,t])=>`<h2>${t}</h2>${chips(k)}`).join('')}
  <h2>Crew &amp; studio</h2>${Object.keys(CREW).map(crew).join('')}
  <div class="mini" style="margin-top:14px">${pc} database card${pc==1?'':'s'} match your filters.${queuedCount?` Your ${queuedCount} custom movie${queuedCount==1?'':'s'} ${queuedCount==1?'is':'are'} added separately and will be played first.`:''}</div>${pc===0&&!queuedCount?'<div class="box mini" style="margin-top:8px">No cards match this combination. Clear your filters or add a custom movie below.</div>':''}
  <button class="btn alt" data-a="clearFilters">↺ Reset all filters</button>${movieSearchPanel()}<button class="btn alt" data-a="home">← Exit</button>`;
 }
 if(S.phase=='shield')return `<div class="round-kicker">ROUND ${rd} OF ${tot}</div>
  <div class="handoff-panel">
   ${S.lastTurnStatus==='timeout'?`<div class="timeover-label">TIME OVER</div><p class="handoff-caption">${esc(S.lastPlayer)}’s turn has ended.</p>`:`<div class="handoff-caption">NEXT UP</div>`}
   <div class="handoff-name">${esc(P)}</div>
   <p class="handoff-instruction">Pass the device to <strong>${esc(P)}</strong>. Everyone else, look away.</p>
  </div>
  ${can?`<button class="btn" data-a="go">🎬 Reveal movie · Start ${T()}s timer</button>`:`<div class="ticket"><div class="t">Waiting for ${esc(P)}…</div><p>Pass the device to the next player.</p></div>`}
  <h2>Live scores</h2>${sb()}${own?'<div class="c mini" style="margin-top:12px"><a data-a="endm">End match &amp; crown winner</a></div>':''}`;
 if(S.phase=='play'){const c=S.card;return `<div class="row"><b>Round ${rd} of ${tot}</b><b>🎭 ${esc(P)}</b></div><div class="tm" id="tm">${Math.max(0,Math.ceil((S.endAt-Date.now())/1e3))}</div><div class="bar"><i id="bar"></i></div>
  ${can?`<div class="ticket"><span class="badge">${esc(c.type)}</span><span class="badge">${esc(c.decade)}</span><span class="badge">${esc(c.difficulty)}</span><div class="t">${esc(c.title)}</div>${hint?`<div class="mini" style="color:#3D0C11;text-align:left">${movieHintMarkup(c)}</div>`:`<a class="mini" data-a="hint" style="color:#b3202f;text-decoration:underline">Show hint</a>`}</div><button class="btn ok" data-a="ok">✅ CORRECT (+10)</button><button class="btn no" data-a="skip">⏭️ SKIP / NEXT MOVIE (${S.set.pen?'−5':'0'})</button>`:`<div class="ticket"><div class="t">${esc(P)} is acting!<br>Shout your guesses 🗣️</div></div>`}<h2>Live scores</h2>${sb()}`}
 if(S.phase=='roundscore')return `<div class="round-score-heading"><div class="section-kicker">THE END OF ROUND ${S.roundComplete}</div><h1 class="screen-title">The box office <em>report.</em></h1><p class="screen-intro">Every player has had one timed turn. Here is the cumulative leaderboard and this round’s points.</p></div>
  ${S.lastTurnStatus==='timeout'?`<div class="status-note timeover-note">Time over for ${esc(S.lastPlayer)}. Round ${S.roundComplete} is complete.</div>`:''}
  ${scoreChartMarkup(S.roundComplete)}
  <div class="round-next-panel"><span class="mini">${S.set.inf?'NEXT ROUND':`ROUND ${S.roundComplete+1} OF ${S.set.rounds}`}</span><strong>${esc(P)}</strong><p>Pass the device to ${esc(P)} for the next round.</p></div>
  ${own?`<button class="btn" data-a="nextRound">Continue to Round ${S.roundComplete+1} ↗</button>`:`<div class="ticket"><div class="t">Waiting for the host…</div></div>`}`;
 if(S.phase=='exh')return `<div class="ticket"><div class="t">No movie cards available</div><p>Clear a filter or add another movie to keep playing.</p></div>${own?`<button class="btn alt" data-a="home">Return to setup</button>`:'<p class="c">Waiting for the host…</p>'}`;
 if(S.phase=='final'){const r=[...S.players].sort((a,b)=>S.scores[b]-S.scores[a]);setTimeout(confetti,50);return `<div class="c"><h2>🏆 Blockbuster Star of the Night</h2><div class="big" style="font-size:48px">${esc(r[0]||'—')}</div><div class="mini">${S.scores[r[0]]||0} points · ${esc(movieTitleForScore(S.scores[r[0]]||0))}</div></div>
  ${S.lastTurnStatus==='timeout'?`<div class="status-note timeover-note">Time over for ${esc(S.lastPlayer)}. All rounds are complete.</div>`:''}<h2>Final leaderboard</h2>${scoreChartMarkup(S.roundComplete||S.set.rounds)}${own?`<button class="btn" data-a="again">🎬 Play again</button>`:''}<button class="btn alt" data-a="home">Home</button>`}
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
 const v=t||['#3D0C11','#1A0509','#F5C518',"'Cinzel Decorative','Playfair Display',serif",'#FFF8E7','#1A0509',''],d=document.documentElement.style;
 [['--mar',0],['--bg',1],['--gold',2],['--tf',3],['--tk',4],['--ti',5]].forEach(([n,i])=>d.setProperty(n,v[i]));
 const b=$('#bg');b.querySelectorAll('.mo').forEach(e=>e.remove());const m=v[6].split(' ').filter(Boolean);
 if(m.length)for(let i=0;i<8;i++){const e=document.createElement('span');e.className='mo';e.textContent=m[i%m.length];e.style.cssText=`left:${(i*13+Math.random()*8)%92}vw;top:${Math.random()*85}vh;font-size:${34+Math.random()*40}px;animation-delay:-${Math.random()*8}s`;b.appendChild(e)}
 const q=$('#curt');q.classList.remove('go');void q.offsetWidth;q.classList.add('go')}
// ===== Actions =====
const A={
mute(){muted=!muted;const button=$('.sound-button');if(button)button.textContent=muted?'◖̟':'♫'},reload(){loadResources()},back(){if(viewHistory.length){history.back();return}A.home()},home(){clearCf();clearInterval(joinT);joinedClients.clear();joinStatus='';movieQuery='';movieSearchNotice='';mode='';view='home';viewHistory=[];code='';S=newS();adminNotice='';adminSearchQuery='';databaseToast='';adminKey='';try{history.replaceState({cineCharades:true,view:'home'},'',location.href)}catch(e){}R()},
addMoviePage(){editorMode='add';editorMovieId=null;editorGenres=[];adminNotice='';navigate('movieEditor')},
editMoviePage(){adminSearchQuery='';adminNotice='';navigate('movieSearch')},
editDatabaseMovie(id){const movie=GAME_DATABASE.find(c=>c.type==='Movie'&&String(c.id)===String(id));if(!movie)return;editorMode='edit';editorMovieId=movie.id;editorGenres=[].concat(movie.genre||[]);adminNotice='';navigate('movieEditor')},
editorGenre(g){const i=editorGenres.indexOf(g);if(i>=0)editorGenres.splice(i,1);else editorGenres.push(g);const button=[...document.querySelectorAll('.editor-genre-chips [data-a="editorGenre"]')].find(item=>item.dataset.v===g);if(button){button.classList.toggle('on',editorGenres.includes(g));button.setAttribute('aria-pressed',String(editorGenres.includes(g)))}},
searchDatabase(){adminSearchQuery=$('#database-search-input')?.value??adminSearchQuery;const results=$('#database-search-results');if(results)results.innerHTML=movieAdminResultsMarkup(adminSearchQuery);$('#database-search-input')?.focus()},
saveMovie(){saveMovieToDatabase()},
local(){movieQuery='';movieSearchNotice='';mode='local';S=newS();navigate('game')},online(){navigate('online')},
create(){movieQuery='';movieSearchNotice='';me=cleanName($('#nm').value)||'Host';code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');mode='host';S=newS();S.players=[me];Net.open(code,onMsg);navigate('game')},
join(){me=cleanName($('#nm').value);code=$('#cd').value.trim().toUpperCase();if(!me||code.length!=4)return;clearInterval(joinT);joinStatus='Connecting…';mode='guest';S=newS();S.players=[];Net.open(code,onMsg);navigate('game');const j=()=>Net.send({t:'join',name:me,clientId:Net.id});j();joinT=setInterval(j,1500);setTimeout(()=>{if(mode=='guest'&&joinStatus==='Connecting…'){clearInterval(joinT);joinStatus='No response from host. Check the room code and connection.';alert(joinStatus);mode='';view='online';viewHistory=[];R()}},12000)},
share(){const u=location.href.split('#')[0]+'#'+code;if(navigator.share)navigator.share({title:'Join my Cine Charades room',text:'Room '+code,url:u}).catch(()=>{});else try{navigator.clipboard.writeText(u)}catch(e){}},
chip(v){const[k,o]=v.split('|'),a=S.f[k],i=a.indexOf(o);i<0?a.push(o):a.splice(i,1);R()},all(k){S.f[k]=[...OPT[k]];R()},clr(k){S.f[k]=[];R()},clearFilters(){for(const k of Object.keys(S.f))S.f[k]=[];for(const k of Object.keys(S.c))S.c[k]=[];S.set.guess='';R()},
rm(v){const[k,o]=v.split('|');S.c[k]=S.c[k].filter(x=>x!=o);R()},
step(v){const k=v[0],d=v[1]=='+'?1:-1;if(k=='p'){const n=S.players.length+d;if(n<2||n>16)return;d>0?S.players.push('Player '+n):S.players.pop()}else if(k=='t')S.set.tc=Math.min(4,Math.max(2,S.set.tc+d));else if(!S.set.inf)S.set.rounds=Math.min(10,Math.max(1,S.set.rounds+d));R()},
inf(){S.set.inf=!S.set.inf;R()},teams(){S.set.team=!S.set.team;R()},tm(i){S.tm[i]=(tmOf(+i)+1)%S.set.tc;R()},pen(){S.set.pen=!S.set.pen;R()},time(v){S.set.time=+v;R()},guess(v){S.set.guess=v;R()},hint(){hint=true;R()},
start(){startMatch()},searchMovies(){movieQuery=$('#movie-search-input')?.value??movieQuery;const results=$('#movie-suggestions');if(results)results.innerHTML=movieSuggestionsMarkup(movieQuery);$('.movie-search-notice')?.remove();movieSearchNotice='';const query=movieQuery.trim();if(query.length>=2){const count=GAME_DATABASE.filter(c=>c.type==='Movie'&&[c.title,c.movieReference].some(v=>String(v||'').toLocaleLowerCase().includes(query.toLocaleLowerCase()))).length;movieSearchNotice=count?`${count} matching movie suggestion${count===1?'':'s'} found. Select one below or add your own title.`:'No matching library title. Add your own title to this match below.';const notice=$('.movie-search-notice');if(notice)notice.textContent=movieSearchNotice;else if(results){const n=document.createElement('div');n.className='status-note movie-search-notice';n.textContent=movieSearchNotice;results.insertAdjacentElement('afterend',n)}}$('#movie-search-input')?.focus()},addMovieSuggestion(id){addMovieSuggestion(id)},addCustomMovie(){addCustomMovie()},removeCustomMovie(id){removeCustomMovie(id)},
go(){unlockHooter();mode=='guest'?Net.send({t:'act',a:'go',name:me}):act('go')},
ok(){SFX.ok();mode=='guest'?Net.send({t:'act',a:'ok',name:me}):act('ok')},skip(){SFX.skip();mode=='guest'?Net.send({t:'act',a:'skip',name:me}):act('skip')},
re(){mode=='guest'?Net.send({t:'act',a:'re',name:me}):act('re')},re0(){mode=='guest'?Net.send({t:'act',a:'x',name:me}):act('x')},endm(){hint=false;S.phase='final';commit()},
again(){clearCf();hint=false;lastS=0;S.phase='lobby';S.turn=0;S.scores={};S.corr={};S.roundScores={};S.roundComplete=0;S.lastPlayer='';S.lastTurnStatus='';S.used=[];S.card=null;commit()},nextRound(){S.phase='shield';S.lastTurnStatus='';S.lastPlayer='';commit()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){const a=b.dataset.a;if(a=='ok'||a=='skip'||a=='go')hint=false;if(Object.prototype.hasOwnProperty.call(A,a))A[a](b.dataset.v)}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='movie-search-input'){movieQuery=t.value;movieSearchNotice='';$('.movie-search-notice')?.remove();const results=$('#movie-suggestions');if(results)results.innerHTML=movieSuggestionsMarkup(movieQuery)}if(t.id==='database-search-input'){adminSearchQuery=t.value;const results=$('#database-search-results');if(results)results.innerHTML=movieAdminResultsMarkup(adminSearchQuery)}if(t.id==='admin-key')adminKey=t.value;if(t.dataset.n!=null&&mode=='local')S.players[+t.dataset.n]=cleanName(t.value);if(t.dataset.i=='time'){const v=+t.value;S.set.time=v?Math.max(5,Math.min(600,v)):0}});
document.addEventListener('keydown',e=>{if(e.target?.id==='movie-search-input'&&e.key==='Enter'){e.preventDefault();A.searchMovies()}});
document.addEventListener('change',e=>{const t=e.target,k=t.dataset.c;if(t.id==='movie-year'){const decade=$('#movie-decade');if(decade)decade.value=decadeFromYear(t.value)}if(t.dataset.i=='time')R();if(k&&t.value.trim()){const value=t.value.trim().slice(0,80);if(!S.c[k].includes(value))S.c[k].push(value);R()}});

// Android / mobile browser Back should unwind the in-app page stack before leaving the site.
window.addEventListener('popstate',()=>{if(!viewHistory.length)return;const previous=viewHistory.pop();if(view==='game'&&previous!=='game'){clearCf();clearInterval(joinT);mode='';code='';S=newS();hint=false;lastS=0}view=previous;R()});

async function loadResources(){
 const app=$('#app');
 app.innerHTML=`<main class="loading-screen"><div class="loading-reel">✳</div><p>PREPARING THE SCREENING</p><span>Loading your film library…</span></main>`;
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
  app.innerHTML=`<main class="load-error"><div class="loading-reel">!</div><p class="section-kicker">SCREENING INTERRUPTED</p><h1 class="screen-title">Film library <em>not ready.</em></h1><p class="screen-intro">${message}<br>Make sure <strong>database.txt</strong> is in the same folder as index.html and app.js, and contains valid JSON.</p><button class="btn btn-primary" data-a="reload">Try again</button></main>`;
 }
}
loadResources();
