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
const HOME_THEME_KEY='cineCharadesHomeThemeIdx';
const HOME_THEMES=[
 {
  id:'ddlj',
  style:'ddlj',
  title:'Dilwale Dulhania Le Jayenge',
  year:1995,
  decade:'1990s–2000s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Romance','Musical'],
  director:'Aditya Chopra',
  quote:'“Bade bade deshon mein aisi chhoti chhoti baatein hoti rehti hain.”',
  scene:'./themes/ddlj.jpg',
  vars:{
   '--home-panel':'rgba(104,20,33,.86)',
   '--home-panel-hover':'rgba(128,26,42,.92)',
   '--home-poster-bg':'linear-gradient(160deg,rgba(118,22,36,.92),rgba(72,11,20,.95))',
   '--home-border':'rgba(244,199,98,.68)',
   '--home-border-inner':'rgba(255,226,148,.34)',
   '--home-accent':'#f4c24a',
   '--home-accent-bright':'#ffe088',
   '--home-accent-glow':'rgba(245,193,64,.36)',
   '--home-cta-bg':'linear-gradient(135deg,#ffd966 0%,#f0a824 100%)',
   '--home-cta-border':'#ffe999',
   '--home-cta-ink':'#3d1208',
   '--home-cta-sub':'rgba(61,18,8,.78)',
   '--home-badge-bg':'rgba(98,18,30,.88)',
   '--home-badge-ink':'#ffe396',
   '--home-live-dot':'#65e69a',
   '--home-title-font':"'Berkshire Swash','Cormorant Garamond',serif",
   '--home-title-track':'-0.5px',
   '--home-title-solid':'#ffe28a',
   '--home-title-grad':'linear-gradient(180deg,#fff3c4 0%,#f8c852 55%,#d4851d 100%)',
   '--home-copy-color':'#fff8ec',
   '--home-quote-color':'#fff1c2',
   '--home-ring-color':'rgba(255,212,102,.52)',
   '--home-ring-outer':'rgba(255,212,102,.12)',
   '--home-ring-glow':'rgba(255,198,64,.22)',
   '--home-tag-bg':'rgba(255,244,218,.94)',
   '--home-tag-border':'rgba(244,199,98,.85)',
   '--home-tag-ink':'#5c121e',
   '--home-scrim-left':'rgba(78,24,18,.52)',
   '--home-scrim-mid':'rgba(82,36,12,.14)',
   '--home-scrim-right':'rgba(64,22,16,.28)'
  }
 },
 {
  id:'hp2',
  style:'hogwarts',
  title:'Harry Potter and the Chamber of Secrets',
  year:2002,
  decade:'2000s–2010s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Mystery'],
  director:'Chris Columbus',
  quote:'“It is our choices, Harry, that show what we truly are, far more than our abilities.”',
  scene:'./themes/hp2.jpg',
  vars:{
   '--home-panel':'rgba(20,33,34,.84)',
   '--home-panel-hover':'rgba(28,46,48,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(24,40,41,.92),rgba(12,20,21,.96))',
   '--home-border':'rgba(196,162,102,.56)',
   '--home-border-inner':'rgba(218,186,128,.24)',
   '--home-accent':'#c8a464',
   '--home-accent-bright':'#e6ca90',
   '--home-accent-glow':'rgba(198,160,92,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e5bf74 0%,#b4863c 100%)',
   '--home-cta-border':'#f2d8a0',
   '--home-cta-ink':'#1c160d',
   '--home-cta-sub':'rgba(28,22,13,.8)',
   '--home-badge-bg':'rgba(22,34,34,.86)',
   '--home-badge-ink':'#ebd2a0',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#dfd8c8',
   '--home-title-grad':'linear-gradient(180deg,#f5efe2 0%,#cbc2b0 56%,#8a8372 100%)',
   '--home-copy-color':'#ece6d9',
   '--home-quote-color':'#f6efe0',
   '--home-ring-color':'rgba(196,162,102,.38)',
   '--home-ring-outer':'rgba(126,162,148,.07)',
   '--home-ring-glow':'rgba(196,162,102,.14)',
   '--home-tag-bg':'rgba(222,192,132,.92)',
   '--home-tag-border':'rgba(196,162,102,.8)',
   '--home-tag-ink':'#1d2422',
   '--home-scrim-left':'rgba(9,16,18,.78)',
   '--home-scrim-mid':'rgba(9,16,18,.44)',
   '--home-scrim-right':'rgba(9,16,18,.52)'
  }
 },
 {
  id:'hp8',
  style:'hogwarts',
  title:'Harry Potter and the Deathly Hallows – Part 2',
  year:2011,
  decade:'2010s–2020s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Action'],
  director:'David Yates',
  quote:'“Of course it is happening inside your head, Harry, but why on earth should that mean that it is not real?”',
  scene:'./themes/hp8.jpg',
  vars:{
   '--home-panel':'rgba(27,31,36,.84)',
   '--home-panel-hover':'rgba(37,42,49,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(31,35,40,.92),rgba(16,18,22,.96))',
   '--home-border':'rgba(202,168,108,.56)',
   '--home-border-inner':'rgba(222,192,138,.24)',
   '--home-accent':'#c8a66a',
   '--home-accent-bright':'#e8cc94',
   '--home-accent-glow':'rgba(204,166,100,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e6c27a 0%,#b88a42 100%)',
   '--home-cta-border':'#f4dca8',
   '--home-cta-ink':'#1a150e',
   '--home-cta-sub':'rgba(26,21,14,.8)',
   '--home-badge-bg':'rgba(30,33,38,.86)',
   '--home-badge-ink':'#edd4a4',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#e5dfd2',
   '--home-title-grad':'linear-gradient(180deg,#f7f3ea 0%,#cfc8bc 56%,#8d887c 100%)',
   '--home-copy-color':'#eee9df',
   '--home-quote-color':'#f8f2e6',
   '--home-ring-color':'rgba(202,168,108,.36)',
   '--home-ring-outer':'rgba(160,168,176,.06)',
   '--home-ring-glow':'rgba(202,168,108,.12)',
   '--home-tag-bg':'rgba(226,198,142,.92)',
   '--home-tag-border':'rgba(202,168,108,.8)',
   '--home-tag-ink':'#1f2024',
   '--home-scrim-left':'rgba(12,15,19,.74)',
   '--home-scrim-mid':'rgba(14,17,22,.36)',
   '--home-scrim-right':'rgba(12,15,19,.46)'
  }
 },
 {
  id:'hp6',
  style:'hogwarts',
  title:'Harry Potter and the Half-Blood Prince',
  year:2009,
  decade:'2000s–2010s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Drama'],
  director:'David Yates',
  quote:'“It is the unknown we fear when we look upon death and darkness, nothing more.”',
  scene:'./themes/hp6.jpg',
  vars:{
   '--home-panel':'rgba(26,32,33,.84)',
   '--home-panel-hover':'rgba(36,44,45,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(31,36,34,.92),rgba(16,19,19,.96))',
   '--home-border':'rgba(196,158,96,.55)',
   '--home-border-inner':'rgba(218,184,126,.22)',
   '--home-accent':'#c69f5d',
   '--home-accent-bright':'#e8c688',
   '--home-accent-glow':'rgba(200,158,90,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e7c073 0%,#b68639 100%)',
   '--home-cta-border':'#f4d9a2',
   '--home-cta-ink':'#1b140c',
   '--home-cta-sub':'rgba(27,20,12,.8)',
   '--home-badge-bg':'rgba(32,36,34,.86)',
   '--home-badge-ink':'#ecd09b',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#e2ddd1',
   '--home-title-grad':'linear-gradient(180deg,#f5f1e6 0%,#ccc4b4 56%,#8a8376 100%)',
   '--home-copy-color':'#ede8dc',
   '--home-quote-color':'#f6efe2',
   '--home-ring-color':'rgba(196,158,96,.36)',
   '--home-ring-outer':'rgba(148,162,158,.06)',
   '--home-ring-glow':'rgba(196,158,96,.12)',
   '--home-tag-bg':'rgba(222,190,128,.92)',
   '--home-tag-border':'rgba(196,158,96,.8)',
   '--home-tag-ink':'#1c201f',
   '--home-scrim-left':'rgba(12,15,16,.72)',
   '--home-scrim-mid':'rgba(16,20,20,.34)',
   '--home-scrim-right':'rgba(12,15,16,.44)'
  }
 },
 {
  id:'hp5',
  style:'hogwarts',
  title:'Harry Potter and the Order of the Phoenix',
  year:2007,
  decade:'2000s–2010s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Drama'],
  director:'David Yates',
  quote:'“We’ve all got both light and dark inside us. What matters is the part we choose to act on.”',
  scene:'./themes/hp5.jpg',
  vars:{
   '--home-panel':'rgba(15,30,39,.84)',
   '--home-panel-hover':'rgba(22,42,54,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(19,38,48,.92),rgba(10,20,27,.96))',
   '--home-border':'rgba(189,158,104,.55)',
   '--home-border-inner':'rgba(216,188,136,.24)',
   '--home-accent':'#c4a266',
   '--home-accent-bright':'#e6c890',
   '--home-accent-glow':'rgba(196,162,102,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e5bf74 0%,#b4853b 100%)',
   '--home-cta-border':'#f2d89e',
   '--home-cta-ink':'#18130c',
   '--home-cta-sub':'rgba(24,19,12,.8)',
   '--home-badge-bg':'rgba(18,34,42,.86)',
   '--home-badge-ink':'#edd2a0',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#dfd8c6',
   '--home-title-grad':'linear-gradient(180deg,#f5efe0 0%,#cec0a6 55%,#968566 100%)',
   '--home-copy-color':'#eae5da',
   '--home-quote-color':'#f6efe0',
   '--home-ring-color':'rgba(189,158,104,.38)',
   '--home-ring-outer':'rgba(116,168,196,.08)',
   '--home-ring-glow':'rgba(189,158,104,.14)',
   '--home-tag-bg':'rgba(222,192,136,.92)',
   '--home-tag-border':'rgba(189,158,104,.8)',
   '--home-tag-ink':'#122028',
   '--home-scrim-left':'rgba(6,13,19,.74)',
   '--home-scrim-mid':'rgba(6,14,20,.38)',
   '--home-scrim-right':'rgba(6,13,19,.46)'
  }
 },
 {
  id:'hp7',
  style:'hogwarts',
  title:'Harry Potter and the Deathly Hallows – Part 1',
  year:2010,
  decade:'2010s–2020s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Adventure'],
  director:'David Yates',
  quote:'“Where your treasure is, there will your heart be also.”',
  scene:'./themes/hp7.jpg',
  vars:{
   '--home-panel':'rgba(25,35,44,.84)',
   '--home-panel-hover':'rgba(34,47,58,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(31,42,52,.92),rgba(16,22,29,.96))',
   '--home-border':'rgba(196,164,110,.55)',
   '--home-border-inner':'rgba(218,192,142,.24)',
   '--home-accent':'#c6a56d',
   '--home-accent-bright':'#e8cc96',
   '--home-accent-glow':'rgba(198,165,109,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e6c178 0%,#b88a40 100%)',
   '--home-cta-border':'#f3daa6',
   '--home-cta-ink':'#1b150d',
   '--home-cta-sub':'rgba(27,21,13,.8)',
   '--home-badge-bg':'rgba(26,35,44,.86)',
   '--home-badge-ink':'#ecd2a2',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#e6e4de',
   '--home-title-grad':'linear-gradient(180deg,#f8f6f2 0%,#d1d4d6 56%,#949ba2 100%)',
   '--home-copy-color':'#f0eee9',
   '--home-quote-color':'#faf7f0',
   '--home-ring-color':'rgba(196,164,110,.36)',
   '--home-ring-outer':'rgba(176,198,218,.08)',
   '--home-ring-glow':'rgba(196,164,110,.14)',
   '--home-tag-bg':'rgba(226,198,144,.92)',
   '--home-tag-border':'rgba(196,164,110,.8)',
   '--home-tag-ink':'#1a242c',
   '--home-scrim-left':'rgba(12,18,26,.72)',
   '--home-scrim-mid':'rgba(14,21,29,.34)',
   '--home-scrim-right':'rgba(12,18,26,.44)'
  }
 },
 {
  id:'hp3',
  style:'hogwarts',
  title:'Harry Potter and the Prisoner of Azkaban',
  year:2004,
  decade:'2000s–2010s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Mystery'],
  director:'Alfonso Cuarón',
  quote:'“Happiness can be found, even in the darkest of times, if one only remembers to turn on the light.”',
  scene:'./themes/hp3.jpg',
  vars:{
   '--home-panel':'rgba(21,31,38,.84)',
   '--home-panel-hover':'rgba(30,43,52,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(25,36,44,.92),rgba(13,19,24,.96))',
   '--home-border':'rgba(200,168,108,.56)',
   '--home-border-inner':'rgba(220,192,138,.24)',
   '--home-accent':'#c8a66a',
   '--home-accent-bright':'#e8cc94',
   '--home-accent-glow':'rgba(200,166,106,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e6c178 0%,#b88940 100%)',
   '--home-cta-border':'#f4dba8',
   '--home-cta-ink':'#1a140d',
   '--home-cta-sub':'rgba(26,20,13,.8)',
   '--home-badge-bg':'rgba(22,31,38,.86)',
   '--home-badge-ink':'#edd3a2',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#e5e1d8',
   '--home-title-grad':'linear-gradient(180deg,#f7f4ee 0%,#ced1d0 55%,#8e9598 100%)',
   '--home-copy-color':'#efebe2',
   '--home-quote-color':'#f8f4ec',
   '--home-ring-color':'rgba(200,168,108,.36)',
   '--home-ring-outer':'rgba(148,184,206,.08)',
   '--home-ring-glow':'rgba(168,204,226,.14)',
   '--home-tag-bg':'rgba(224,196,142,.92)',
   '--home-tag-border':'rgba(200,168,108,.8)',
   '--home-tag-ink':'#18222a',
   '--home-scrim-left':'rgba(8,14,20,.76)',
   '--home-scrim-mid':'rgba(10,16,22,.36)',
   '--home-scrim-right':'rgba(8,14,20,.46)'
  }
 },
 {
  id:'hp1',
  style:'gryffindor',
  title:"Harry Potter and the Philosopher's Stone",
  year:2001,
  decade:'2000s–2010s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Adventure'],
  director:'Chris Columbus',
  quote:'“It does not do to dwell on dreams and forget to live.”',
  scene:'./themes/hp1.jpg',
  vars:{
   '--home-panel':'rgba(62,22,26,.85)',
   '--home-panel-hover':'rgba(80,29,34,.93)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(78,24,28,.93),rgba(42,13,16,.96))',
   '--home-border':'rgba(214,168,92,.58)',
   '--home-border-inner':'rgba(234,196,126,.28)',
   '--home-accent':'#d4a657',
   '--home-accent-bright':'#f2d086',
   '--home-accent-glow':'rgba(214,166,86,.32)',
   '--home-cta-bg':'linear-gradient(135deg,#f0ca78 0%,#c4923d 100%)',
   '--home-cta-border':'#f8dfa2',
   '--home-cta-ink':'#261409',
   '--home-cta-sub':'rgba(38,20,9,.8)',
   '--home-badge-bg':'rgba(54,22,18,.88)',
   '--home-badge-ink':'#f0d49a',
   '--home-live-dot':'#f0c46c',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#ead6ab',
   '--home-title-grad':'linear-gradient(180deg,#fff0ca 0%,#dec082 55%,#9f7b40 100%)',
   '--home-copy-color':'#f3ead8',
   '--home-quote-color':'#fff2d6',
   '--home-ring-color':'rgba(214,168,92,.4)',
   '--home-ring-outer':'rgba(214,168,92,.08)',
   '--home-ring-glow':'rgba(214,168,92,.16)',
   '--home-tag-bg':'rgba(238,208,144,.94)',
   '--home-tag-border':'rgba(214,168,92,.85)',
   '--home-tag-ink':'#381416',
   '--home-scrim-left':'rgba(24,14,10,.76)',
   '--home-scrim-mid':'rgba(22,14,10,.38)',
   '--home-scrim-right':'rgba(24,14,10,.46)'
  }
 },
 {
  id:'raone',
  style:'raone',
  title:'Ra.One',
  year:2011,
  decade:'2010s–2020s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Action','Sci-Fi/Fantasy'],
  director:'Anubhav Sinha',
  quote:'“Tum har saal Raavan ko isliye jalate ho, kyun ki tum jaante ho... woh kabhi nahin marta.”',
  scene:'./themes/raone.jpg',
  vars:{
   '--home-panel':'rgba(12,18,26,.82)',
   '--home-panel-hover':'rgba(18,28,40,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(14,26,38,.92),rgba(8,14,22,.96))',
   '--home-border':'rgba(84,210,255,.46)',
   '--home-border-inner':'rgba(116,226,255,.18)',
   '--home-accent':'#3ed4ff',
   '--home-accent-bright':'#86ebff',
   '--home-accent-glow':'rgba(56,210,255,.36)',
   '--home-cta-bg':'linear-gradient(135deg,#99f0ff 0%,#48c8f5 100%)',
   '--home-cta-border':'#baf6ff',
   '--home-cta-ink':'#051924',
   '--home-cta-sub':'rgba(5,25,36,.76)',
   '--home-badge-bg':'rgba(14,22,32,.86)',
   '--home-badge-ink':'#d8e8f5',
   '--home-live-dot':'#ff4d5a',
   '--home-title-font':"'Orbitron','Plus Jakarta Sans',sans-serif",
   '--home-title-track':'-0.8px',
   '--home-title-solid':'#eef6ff',
   '--home-title-grad':'linear-gradient(180deg,#ffffff 0%,#b8d8f0 60%,#5a8aa8 100%)',
   '--home-copy-color':'#dbe8f4',
   '--home-quote-color':'#eef8ff',
   '--home-ring-color':'rgba(72,218,255,.52)',
   '--home-ring-outer':'rgba(56,210,255,.08)',
   '--home-ring-glow':'rgba(56,210,255,.28)',
   '--home-tag-bg':'rgba(18,34,48,.85)',
   '--home-tag-border':'rgba(86,214,255,.36)',
   '--home-tag-ink':'#dff6ff',
   '--home-scrim-left':'rgba(5,9,14,.76)',
   '--home-scrim-mid':'rgba(6,12,20,.42)',
   '--home-scrim-right':'rgba(5,10,16,.52)'
  }
 },
 {
  id:'hp4',
  style:'hogwarts',
  title:'Harry Potter and the Goblet of Fire',
  year:2005,
  decade:'2000s–2010s',
  language:'English',
  difficulty:'Lite',
  genres:['Fantasy','Adventure'],
  director:'Mike Newell',
  quote:'“Dark and difficult times lie ahead. Soon we must all face the choice between what is right and what is easy.”',
  scene:'./themes/hp4.jpg',
  vars:{
   '--home-panel':'rgba(22,31,37,.84)',
   '--home-panel-hover':'rgba(30,42,50,.92)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(26,35,41,.92),rgba(13,18,22,.96))',
   '--home-border':'rgba(199,165,98,.56)',
   '--home-border-inner':'rgba(220,190,132,.24)',
   '--home-accent':'#c7a562',
   '--home-accent-bright':'#e8ca8c',
   '--home-accent-glow':'rgba(199,165,98,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#e6c176 0%,#b88a3e 100%)',
   '--home-cta-border':'#f3daa6',
   '--home-cta-ink':'#1a140c',
   '--home-cta-sub':'rgba(26,20,12,.8)',
   '--home-badge-bg':'rgba(22,30,36,.86)',
   '--home-badge-ink':'#ecd2a0',
   '--home-live-dot':'#d8b46e',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#e2ddd1',
   '--home-title-grad':'linear-gradient(180deg,#f6f2e8 0%,#cfc8b8 56%,#8d8678 100%)',
   '--home-copy-color':'#eee9dd',
   '--home-quote-color':'#f7f2e6',
   '--home-ring-color':'rgba(199,165,98,.38)',
   '--home-ring-outer':'rgba(98,162,216,.08)',
   '--home-ring-glow':'rgba(98,162,216,.14)',
   '--home-tag-bg':'rgba(224,196,138,.92)',
   '--home-tag-border':'rgba(199,165,98,.8)',
   '--home-tag-ink':'#182127',
   '--home-scrim-left':'rgba(8,14,20,.76)',
   '--home-scrim-mid':'rgba(10,16,22,.38)',
   '--home-scrim-right':'rgba(8,14,20,.48)'
  }
 },
 {
  id:'ddlj-dawn',
  style:'ddlj-dawn',
  title:'Dilwale Dulhania Le Jayenge',
  year:1995,
  decade:'1990s–2000s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Romance','Musical'],
  director:'Aditya Chopra',
  quote:'“Bade bade deshon mein aisi chhoti chhoti baatein hoti rehti hain.”',
  scene:'./themes/ddlj-dawn.jpg',
  vars:{
   '--home-panel':'rgba(34,20,18,.86)',
   '--home-panel-hover':'rgba(48,29,26,.93)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(44,24,22,.92),rgba(22,13,12,.96))',
   '--home-border':'rgba(232,192,126,.44)',
   '--home-border-inner':'rgba(242,212,158,.18)',
   '--home-accent':'#e8be72',
   '--home-accent-bright':'#fae0a4',
   '--home-accent-glow':'rgba(232,190,114,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#ffe28a 0%,#e8b448 100%)',
   '--home-cta-border':'#fff0ba',
   '--home-cta-ink':'#24140a',
   '--home-cta-sub':'rgba(36,20,10,.78)',
   '--home-badge-bg':'rgba(42,25,20,.88)',
   '--home-badge-ink':'#f6dca4',
   '--home-live-dot':'#65e69a',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-1.2px',
   '--home-title-solid':'#f9e9cc',
   '--home-title-grad':'linear-gradient(180deg,#fff7e6 0%,#f1d3a2 58%,#cfa05e 100%)',
   '--home-copy-color':'#f0e6d8',
   '--home-quote-color':'#fbf0da',
   '--home-ring-color':'rgba(236,196,128,.44)',
   '--home-ring-outer':'rgba(236,196,128,.08)',
   '--home-ring-glow':'rgba(236,196,128,.18)',
   '--home-tag-bg':'rgba(245,232,208,.14)',
   '--home-tag-border':'rgba(236,196,128,.42)',
   '--home-tag-ink':'#faecd4',
   '--home-scrim-left':'rgba(24,13,12,.78)',
   '--home-scrim-mid':'rgba(28,15,12,.4)',
   '--home-scrim-right':'rgba(24,14,12,.46)'
  }
 },
 {
  id:'shahenshah',
  style:'shahenshah',
  title:'Shahenshah',
  year:1988,
  decade:'1980s–1990s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Action','Crime'],
  director:'Tinnu Anand',
  quote:'“Rishte mein toh hum tumhare baap lagte hain, naam hai Shahenshah.”',
  scene:'./themes/shahenshah.jpg',
  vars:{
   '--home-panel':'rgba(18,24,31,.86)',
   '--home-panel-hover':'rgba(27,35,45,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(24,31,40,.92),rgba(11,15,20,.96))',
   '--home-border':'rgba(156,169,184,.48)',
   '--home-border-inner':'rgba(245,158,58,.24)',
   '--home-accent':'#f59e2d',
   '--home-accent-bright':'#ffbe5c',
   '--home-accent-glow':'rgba(245,158,58,.32)',
   '--home-cta-bg':'linear-gradient(135deg,#ffa834 0%,#d97414 100%)',
   '--home-cta-border':'#ffc773',
   '--home-cta-ink':'#181006',
   '--home-cta-sub':'rgba(24,16,6,.82)',
   '--home-badge-bg':'rgba(18,24,31,.88)',
   '--home-badge-ink':'#ffca7a',
   '--home-live-dot':'#f59e2d',
   '--home-title-font':"'Plus Jakarta Sans','Oswald',sans-serif",
   '--home-title-track':'-0.5px',
   '--home-title-solid':'#f0f3f7',
   '--home-title-grad':'linear-gradient(180deg,#f7f9fb 0%,#b8c2ce 54%,#9e7648 100%)',
   '--home-copy-color':'#e2e8f0',
   '--home-quote-color':'#ffd89e',
   '--home-ring-color':'rgba(245,158,58,.44)',
   '--home-ring-outer':'rgba(148,163,184,.08)',
   '--home-ring-glow':'rgba(245,158,58,.18)',
   '--home-tag-bg':'rgba(32,40,50,.9)',
   '--home-tag-border':'rgba(156,169,184,.42)',
   '--home-tag-ink':'#e5ebf2',
   '--home-scrim-left':'rgba(8,12,17,.74)',
   '--home-scrim-mid':'rgba(10,15,21,.34)',
   '--home-scrim-right':'rgba(8,12,17,.44)'
  }
 },
 {
  id:'mughal-e-azam',
  style:'mughal',
  title:'Mughal-e-Azam',
  year:1960,
  decade:'1950s–1960s',
  language:'Hindi',
  difficulty:'Legends',
  genres:['Drama','Romance'],
  director:'K. Asif',
  quote:'“Pyaar kiya toh darna kya?”',
  scene:'./themes/mughal-e-azam.jpg',
  vars:{
   '--home-panel':'rgba(44,10,18,.86)',
   '--home-panel-hover':'rgba(60,15,25,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(56,12,23,.93),rgba(26,5,10,.97))',
   '--home-border':'rgba(225,186,106,.56)',
   '--home-border-inner':'rgba(244,214,146,.28)',
   '--home-accent':'#dfc076',
   '--home-accent-bright':'#f5da95',
   '--home-accent-glow':'rgba(225,186,106,.34)',
   '--home-cta-bg':'linear-gradient(135deg,#f4d88f 0%,#cba048 100%)',
   '--home-cta-border':'#fae5ad',
   '--home-cta-ink':'#26080e',
   '--home-cta-sub':'rgba(38,8,14,.8)',
   '--home-badge-bg':'rgba(40,9,16,.88)',
   '--home-badge-ink':'#f5da95',
   '--home-live-dot':'#65e69a',
   '--home-title-font':"'Berkshire Swash','Playfair Display',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#f6dfa2',
   '--home-title-grad':'linear-gradient(180deg,#fff3cc 0%,#e5be6a 56%,#ad7f2c 100%)',
   '--home-copy-color':'#f6ede1',
   '--home-quote-color':'#ffe8b0',
   '--home-ring-color':'rgba(225,186,106,.45)',
   '--home-ring-outer':'rgba(225,186,106,.09)',
   '--home-ring-glow':'rgba(225,186,106,.18)',
   '--home-tag-bg':'rgba(66,18,29,.9)',
   '--home-tag-border':'rgba(225,186,106,.45)',
   '--home-tag-ink':'#f7e6bf',
   '--home-scrim-left':'rgba(22,4,9,.72)',
   '--home-scrim-mid':'rgba(26,5,11,.34)',
   '--home-scrim-right':'rgba(22,4,9,.44)'
  }
 },
 {
  id:'amar-akbar-anthony',
  style:'marquee',
  title:'Amar Akbar Anthony',
  year:1977,
  decade:'1970s–1980s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Comedy','Drama'],
  director:'Manmohan Desai',
  quote:'“My name is Anthony Gonsalves!”',
  scene:'./themes/amar-akbar-anthony.jpg',
  vars:{
   '--home-panel':'rgba(32,16,28,.86)',
   '--home-panel-hover':'rgba(46,23,39,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(44,18,34,.92),rgba(19,9,17,.96))',
   '--home-border':'rgba(245,193,74,.52)',
   '--home-border-inner':'rgba(255,212,102,.24)',
   '--home-accent':'#f2b83e',
   '--home-accent-bright':'#ffd66b',
   '--home-accent-glow':'rgba(245,193,74,.34)',
   '--home-cta-bg':'linear-gradient(135deg,#ffd358 0%,#e09b1e 100%)',
   '--home-cta-border':'#ffe599',
   '--home-cta-ink':'#210d17',
   '--home-cta-sub':'rgba(33,13,23,.8)',
   '--home-badge-bg':'rgba(30,14,25,.88)',
   '--home-badge-ink':'#ffd875',
   '--home-live-dot':'#65e69a',
   '--home-title-font':"'Playfair Display','Cormorant Garamond',serif",
   '--home-title-track':'-0.8px',
   '--home-title-solid':'#ffd15c',
   '--home-title-grad':'linear-gradient(180deg,#ffeba8 0%,#f5b838 58%,#c97d16 100%)',
   '--home-copy-color':'#f8efe6',
   '--home-quote-color':'#ffe7a8',
   '--home-ring-color':'rgba(245,193,74,.44)',
   '--home-ring-outer':'rgba(245,193,74,.08)',
   '--home-ring-glow':'rgba(245,193,74,.18)',
   '--home-tag-bg':'rgba(54,26,44,.9)',
   '--home-tag-border':'rgba(245,193,74,.44)',
   '--home-tag-ink':'#fce8b2',
   '--home-scrim-left':'rgba(20,9,16,.72)',
   '--home-scrim-mid':'rgba(24,10,18,.32)',
   '--home-scrim-right':'rgba(20,9,16,.44)'
  }
 },
 {
  id:'deewar',
  style:'deewar',
  title:'Deewar',
  year:1975,
  decade:'1970s–1980s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Crime','Drama'],
  director:'Yash Chopra',
  quote:'“Mere paas maa hai.”',
  scene:'./themes/deewar.jpg',
  vars:{
   '--home-panel':'rgba(21,27,32,.86)',
   '--home-panel-hover':'rgba(30,38,44,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(26,33,39,.92),rgba(13,17,21,.96))',
   '--home-border':'rgba(218,187,114,.46)',
   '--home-border-inner':'rgba(235,204,134,.2)',
   '--home-accent':'#d9b96d',
   '--home-accent-bright':'#edd089',
   '--home-accent-glow':'rgba(218,187,114,.28)',
   '--home-cta-bg':'linear-gradient(135deg,#efd28b 0%,#c7a04c 100%)',
   '--home-cta-border':'#f6e0a8',
   '--home-cta-ink':'#14191c',
   '--home-cta-sub':'rgba(20,25,28,.8)',
   '--home-badge-bg':'rgba(21,27,32,.88)',
   '--home-badge-ink':'#edd089',
   '--home-live-dot':'#65e69a',
   '--home-title-font':"'Alfa Slab One','Rye',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#efe8da',
   '--home-title-grad':'linear-gradient(180deg,#f5df9c 0%,#d7b058 60%,#9e792b 100%)',
   '--home-copy-color':'#e8e4dc',
   '--home-quote-color':'#f6e6be',
   '--home-ring-color':'rgba(218,187,114,.42)',
   '--home-ring-outer':'rgba(218,187,114,.07)',
   '--home-ring-glow':'rgba(218,187,114,.16)',
   '--home-tag-bg':'rgba(34,42,48,.9)',
   '--home-tag-border':'rgba(218,187,114,.42)',
   '--home-tag-ink':'#f2e2ba',
   '--home-scrim-left':'rgba(12,16,19,.74)',
   '--home-scrim-mid':'rgba(16,22,26,.34)',
   '--home-scrim-right':'rgba(12,16,19,.44)'
  }
 },
 {
  id:'veer-zaara',
  style:'veer-zaara',
  title:'Veer-Zaara',
  year:2004,
  decade:'2000s–2010s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Romance','Drama'],
  director:'Yash Chopra',
  quote:'“Jahan dekhoon... bas Zaara hi Zaara hai.”',
  scene:'./themes/veer-zaara.jpg',
  vars:{
   '--home-panel':'rgba(36,26,16,.86)',
   '--home-panel-hover':'rgba(50,36,22,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(46,32,19,.92),rgba(22,15,9,.96))',
   '--home-border':'rgba(229,200,136,.5)',
   '--home-border-inner':'rgba(246,223,168,.22)',
   '--home-accent':'#dfc17d',
   '--home-accent-bright':'#f5ddb0',
   '--home-accent-glow':'rgba(229,200,136,.3)',
   '--home-cta-bg':'linear-gradient(135deg,#f4de9e 0%,#d2b060 100%)',
   '--home-cta-border':'#faebc2',
   '--home-cta-ink':'#1f150c',
   '--home-cta-sub':'rgba(31,21,12,.8)',
   '--home-badge-bg':'rgba(34,24,14,.88)',
   '--home-badge-ink':'#f5ddb0',
   '--home-live-dot':'#65e69a',
   '--home-title-font':"'Cormorant Garamond','Playfair Display',serif",
   '--home-title-track':'-1.2px',
   '--home-title-solid':'#f6ebd4',
   '--home-title-grad':'linear-gradient(180deg,#fff6df 0%,#ecd08c 58%,#bd9446 100%)',
   '--home-copy-color':'#f3eadc',
   '--home-quote-color':'#fbecc9',
   '--home-ring-color':'rgba(229,200,136,.44)',
   '--home-ring-outer':'rgba(229,200,136,.08)',
   '--home-ring-glow':'rgba(229,200,136,.16)',
   '--home-tag-bg':'rgba(56,40,24,.9)',
   '--home-tag-border':'rgba(229,200,136,.44)',
   '--home-tag-ink':'#f7e6c4',
   '--home-scrim-left':'rgba(20,14,8,.72)',
   '--home-scrim-mid':'rgba(24,17,10,.3)',
   '--home-scrim-right':'rgba(20,14,8,.42)'
  }
 },
 {
  id:'mission-impossible',
  style:'mission',
  title:'Mission: Impossible',
  year:1996,
  decade:'1990s–2000s',
  language:'English',
  difficulty:'Lite',
  genres:['Action','Thriller'],
  director:'Brian De Palma',
  quote:'“Your mission, should you choose to accept it...”',
  scene:'./themes/mission-impossible.jpg',
  vars:{
   '--home-panel':'rgba(15,21,30,.86)',
   '--home-panel-hover':'rgba(23,32,45,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(19,27,38,.92),rgba(9,13,20,.96))',
   '--home-border':'rgba(148,163,184,.38)',
   '--home-border-inner':'rgba(255,115,29,.22)',
   '--home-accent':'#ff731d',
   '--home-accent-bright':'#ff994d',
   '--home-accent-glow':'rgba(255,115,29,.34)',
   '--home-cta-bg':'linear-gradient(135deg,#ff822e 0%,#df4e08 100%)',
   '--home-cta-border':'#ffb078',
   '--home-cta-ink':'#140b06',
   '--home-cta-sub':'rgba(20,11,6,.82)',
   '--home-badge-bg':'rgba(14,20,28,.88)',
   '--home-badge-ink':'#ffb078',
   '--home-live-dot':'#ff4d4d',
   '--home-title-font':"'Plus Jakarta Sans','Oswald',sans-serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#f1f5f9',
   '--home-title-grad':'linear-gradient(180deg,#ffffff 0%,#cbd5e1 58%,#7e8b9b 100%)',
   '--home-copy-color':'#dce4ee',
   '--home-quote-color':'#ffd1ad',
   '--home-ring-color':'rgba(255,115,29,.52)',
   '--home-ring-outer':'rgba(239,68,68,.08)',
   '--home-ring-glow':'rgba(255,115,29,.22)',
   '--home-tag-bg':'rgba(24,33,46,.9)',
   '--home-tag-border':'rgba(148,163,184,.38)',
   '--home-tag-ink':'#e2e8f0',
   '--home-scrim-left':'rgba(6,10,16,.76)',
   '--home-scrim-mid':'rgba(8,13,20,.34)',
   '--home-scrim-right':'rgba(6,10,16,.46)'
  }
 },
 {
  id:'sholay',
  style:'sholay',
  title:'Sholay',
  year:1975,
  decade:'1970s–1980s',
  language:'Hindi',
  difficulty:'Lite',
  genres:['Action','Drama'],
  director:'Ramesh Sippy',
  quote:'“Kitne aadmi the? ... Jo darr gaya, samjho mar gaya.”',
  scene:'./themes/sholay.jpg',
  vars:{
   '--home-panel':'rgba(36,24,15,.88)',
   '--home-panel-hover':'rgba(50,33,20,.94)',
   '--home-poster-bg':'linear-gradient(155deg,rgba(46,31,19,.92),rgba(21,14,9,.96))',
   '--home-border':'rgba(229,185,112,.5)',
   '--home-border-inner':'rgba(255,208,123,.22)',
   '--home-accent':'#ee9e3b',
   '--home-accent-bright':'#ffd07b',
   '--home-accent-glow':'rgba(238,158,59,.32)',
   '--home-cta-bg':'linear-gradient(135deg,#f7c45c 0%,#d78924 100%)',
   '--home-cta-border':'#ffe099',
   '--home-cta-ink':'#211308',
   '--home-cta-sub':'rgba(33,19,8,.8)',
   '--home-badge-bg':'rgba(34,22,13,.88)',
   '--home-badge-ink':'#ffd27d',
   '--home-live-dot':'#f59e2d',
   '--home-title-font':"'Alfa Slab One','Rye',serif",
   '--home-title-track':'-0.6px',
   '--home-title-solid':'#f58832',
   '--home-title-grad':'linear-gradient(180deg,#ffbf5a 0%,#ea6a22 56%,#b53a12 100%)',
   '--home-copy-color':'#f4e8d8',
   '--home-quote-color':'#ffe0ad',
   '--home-ring-color':'rgba(238,158,59,.46)',
   '--home-ring-outer':'rgba(238,158,59,.08)',
   '--home-ring-glow':'rgba(238,158,59,.18)',
   '--home-tag-bg':'rgba(56,37,22,.9)',
   '--home-tag-border':'rgba(229,185,112,.45)',
   '--home-tag-ink':'#fae5c2',
   '--home-scrim-left':'rgba(20,12,7,.72)',
   '--home-scrim-mid':'rgba(24,14,8,.3)',
   '--home-scrim-right':'rgba(20,12,7,.42)'
  }
 }
];
const HOME_THEME_QUEUE_KEY='cineCharadesThemeQueueV2';
function shuffledThemeIndices(excludeIdx){
 const arr=Array.from({length:HOME_THEMES.length},(_,i)=>i);
 for(let i=arr.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [arr[i],arr[j]]=[arr[j],arr[i]];
 }
 if(Number.isInteger(excludeIdx)&&arr[0]===excludeIdx&&arr.length>1){
  [arr[0],arr[arr.length-1]]=[arr[arr.length-1],arr[0]];
 }
 return arr;
}
function readStoredValue(k){
 try{const v=localStorage.getItem(k);if(v!=null)return v}catch(e){}
 try{const v=sessionStorage.getItem(k);if(v!=null)return v}catch(e){}
 return null;
}
function writeStoredValue(k,v){
 try{localStorage.setItem(k,v)}catch(e){}
 try{sessionStorage.setItem(k,v)}catch(e){}
}
function pickInitialHomeThemeIndex(){
 const prevStored=readStoredValue(HOME_THEME_KEY);
 const prevRaw=prevStored===null?-1:Number(prevStored);
 const prev=Number.isInteger(prevRaw)&&prevRaw>=0&&prevRaw<HOME_THEMES.length?prevRaw:-1;
 let queue=[];
 try{
  const parsed=JSON.parse(readStoredValue(HOME_THEME_QUEUE_KEY)||'[]');
  if(Array.isArray(parsed))queue=parsed.filter(n=>Number.isInteger(n)&&n>=0&&n<HOME_THEMES.length&&n!==prev);
 }catch(e){queue=[]}
 if(!queue.length)queue=shuffledThemeIndices(prev);
 const next=queue.shift();
 writeStoredValue(HOME_THEME_QUEUE_KEY,JSON.stringify(queue));
 writeStoredValue(HOME_THEME_KEY,String(next));
 return next;
}
let homeThemeIdx=pickInitialHomeThemeIndex();
previewIdx=homeThemeIdx;
let appliedHomeThemeVars=[];
function applyHomeTheme(active){
 const body=document.body;
 if(!body)return;
 if(!active){
  delete body.dataset.homeTheme;
  delete body.dataset.homeStyle;
  appliedHomeThemeVars.forEach(k=>body.style.removeProperty(k));
  appliedHomeThemeVars=[];
  return;
 }
 body.dataset.homeTheme=active.id;
 body.dataset.homeStyle=active.style;
 appliedHomeThemeVars.forEach(k=>body.style.removeProperty(k));
 appliedHomeThemeVars=['--home-scene-image',...Object.keys(active.vars)];
 body.style.setProperty('--home-scene-image',`url('${active.scene}')`);
 for(const [k,v] of Object.entries(active.vars))body.style.setProperty(k,v);
}
function posterMedallionMarkup(t){
 if(t.style==='raone'){
  return `<div class="poster-medallion" aria-hidden="true"><svg viewBox="0 0 260 260" fill="none">
   <circle cx="130" cy="130" r="122" stroke="#5be0ff" stroke-opacity=".24" stroke-width="1.5" stroke-dasharray="14 8"/>
   <circle cx="130" cy="130" r="110" stroke="#7ce9ff" stroke-opacity=".42" stroke-width="1.2"/>
   <path d="M130 10 A120 120 0 0 1 242 90" stroke="#ff4a5a" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
   <path d="M18 170 A120 120 0 0 1 130 10" stroke="#5be0ff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
  </svg></div>`;
 }
 if(t.style==='mission'){
  return `<div class="poster-medallion" aria-hidden="true"><svg viewBox="0 0 260 260" fill="none">
   <circle cx="130" cy="130" r="120" stroke="#ff731d" stroke-opacity=".38" stroke-width="1.4" stroke-dasharray="18 6 4 6"/>
   <circle cx="130" cy="130" r="102" stroke="#ff994d" stroke-opacity=".48" stroke-width="1.6"/>
   <path d="M130 2 V26 M130 234 V258 M2 130 H26 M234 130 H258" stroke="#ff731d" stroke-opacity=".68" stroke-width="2"/>
  </svg></div>`;
 }
 if(t.style==='mughal'){
  return `<div class="poster-medallion" aria-hidden="true"><svg viewBox="0 0 260 260" fill="none">
   <circle cx="130" cy="130" r="122" stroke="#e5c173" stroke-opacity=".34" stroke-width="1.4"/>
   <circle cx="130" cy="130" r="110" stroke="#f5da95" stroke-opacity=".46" stroke-width="1.6" stroke-dasharray="6 4"/>
   <circle cx="130" cy="130" r="96" stroke="#e5c173" stroke-opacity=".22" stroke-width="1"/>
  </svg></div>`;
 }
 if(t.style==='ddlj'||t.style==='ddlj-dawn'||t.style==='veer-zaara'||t.style==='marquee'||t.style==='shahenshah'||t.style==='deewar'||t.style==='sholay'){
  const c=t.vars['--home-accent-bright']||'#f8cf64';
  return `<div class="poster-medallion" aria-hidden="true"><svg viewBox="0 0 260 260" fill="none">
   <circle cx="130" cy="130" r="122" stroke="${c}" stroke-opacity=".28" stroke-width="1.2"/>
   <circle cx="130" cy="130" r="112" stroke="${c}" stroke-opacity=".48" stroke-width="1.8"/>
   <circle cx="130" cy="130" r="102" stroke="${c}" stroke-opacity=".2" stroke-width="1" stroke-dasharray="4 6"/>
  </svg></div>`;
 }
 const c=t.style==='gryffindor'?'#e6b963':'#c8a66a';
 return `<div class="poster-medallion" aria-hidden="true"><svg viewBox="0 0 260 260" fill="none">
  <circle cx="130" cy="130" r="124" stroke="${c}" stroke-opacity=".34" stroke-width="1.5"/>
  <circle cx="130" cy="130" r="112" stroke="${c}" stroke-opacity=".44" stroke-width="1.4" stroke-dasharray="8 5"/>
  <circle cx="130" cy="130" r="98" stroke="${c}" stroke-opacity=".22" stroke-width="1"/>
  <path d="M130 4 L134 14 L126 14 Z M130 256 L134 246 L126 246 Z M4 130 L14 126 L14 134 Z M256 130 L246 126 L246 134 Z" fill="${c}" fill-opacity=".45"/>
 </svg></div>`;
}
function propImg(file,cls){
 return `<img class="prop-sprite ${cls}" src="./themes/props/${file}" alt="" draggable="false">`;
}
function posterCornerArtMarkup(t){
 const c=t.style==='ddlj'?'#f8cf64':t.style==='ddlj-dawn'?'#e8be72':t.style==='gryffindor'?'#e6b963':(t.vars?.['--home-accent-bright']||'#d9b56c');
 if(t.id==='mughal-e-azam'){
  const spandrel=`<svg class="pca-spandrel" viewBox="0 0 176 108" fill="none">
   <path d="M175 1.5 Q162 5 154 17 Q144 35 126 39 Q109 53 88 55 Q65 65 44 69 Q18 78 1.5 98" stroke="${c}" stroke-opacity=".8" stroke-width="1.45" fill="none"/>
   <path d="M167 1.5 Q155 5 148 16 Q139 31 122 35 Q106 48 86 50 Q64 60 44 64 Q18 72 1.5 90" stroke="${c}" stroke-opacity=".44" stroke-width=".9" fill="none"/>
   <path d="M12 10 C22 4 36 8 42 18 C32 24 20 20 12 10 Z M40 16 C52 8 68 12 74 22 C62 28 48 24 40 16 Z M76 14 C92 6 108 10 116 20 C102 26 86 22 76 14 Z M8 30 C20 26 32 32 36 42 C24 48 12 42 8 30 Z M44 34 C58 28 72 34 78 44 C64 50 50 44 44 34 Z M8 52 C18 48 28 54 30 64 C18 68 10 62 8 52 Z" stroke="${c}" stroke-opacity=".36" stroke-width=".85" fill="${c}" fill-opacity=".12"/>
   <path d="M6 6 Q28 22 52 12 Q78 24 106 10 M12 24 Q34 38 64 26" stroke="${c}" stroke-opacity=".28" stroke-width=".85" fill="none"/>
   <circle cx="11" cy="10" r="2" fill="${c}" fill-opacity=".5"/><circle cx="122" cy="12" r="2" fill="${c}" fill-opacity=".5"/>
   <circle cx="12" cy="64" r="1.8" fill="${c}" fill-opacity=".45"/><circle cx="56" cy="52" r="1.8" fill="${c}" fill-opacity=".45"/>
  </svg>`;
  const botFiligree=`<svg class="pca-filigree" viewBox="0 0 64 64" fill="none">
   <path d="M2 58 V18 Q3 48 18 55 Q26 59 46 60" stroke="${c}" stroke-opacity=".52" stroke-width="1.1"/>
   <path d="M7 55 C9 36 23 42 18 54 C19 44 34 46 37 55" stroke="${c}" stroke-opacity=".54" stroke-width="1" fill="${c}" fill-opacity=".14"/>
   <circle cx="11" cy="53" r="2.1" fill="${c}" fill-opacity=".65"/>
  </svg>`;
  const crown=`<svg class="pca-crown" viewBox="0 0 120 28" fill="none">
   <path d="M2 1.5 Q30 3 46 13 Q55 19 60 25 Q65 19 74 13 Q90 3 118 1.5" stroke="${c}" stroke-opacity=".75" stroke-width="1.35" fill="none"/>
   <path d="M16 1.5 Q38 3 50 11 Q57 16 60 20 Q63 16 70 11 Q82 3 104 1.5" stroke="${c}" stroke-opacity=".38" stroke-width=".9" fill="none"/>
  </svg>`;
  return `<div class="poster-corner-art is-mughal" aria-hidden="true">
   <div class="pca-corner tl">${spandrel}</div>
   <div class="pca-corner tr">${spandrel}</div>
   <div class="pca-corner bl">${botFiligree}</div>
   <div class="pca-corner br">${botFiligree}</div>
   ${crown}
  </div>`;
 }
 if(t.style==='ddlj'||t.style==='ddlj-dawn'||t.style==='hogwarts'||t.style==='gryffindor'){
  const ornate=`<svg class="pca-filigree" viewBox="0 0 48 48" fill="none">
   <path d="M5 36 V11 Q5 5 11 5 H36" stroke="${c}" stroke-opacity=".52" stroke-width="1.15"/>
   <path d="M8 25 C8 14 14 8 25 8 C19 14 14 19 8 25 Z" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-opacity=".55" stroke-width=".9"/>
   <path d="M8 14 Q16 14 16 22 M14 8 Q14 16 22 16" stroke="${c}" stroke-opacity=".46" stroke-width=".85"/>
   <circle cx="9.5" cy="9.5" r="2" fill="${c}" fill-opacity=".72"/>
  </svg>`;
  return `<div class="poster-corner-art" aria-hidden="true">
   <div class="pca-corner tl">${ornate}</div>
   <div class="pca-corner tr">${ornate}</div>
   <div class="pca-corner bl">${ornate}</div>
   <div class="pca-corner br">${ornate}</div>
  </div>`;
 }
 if(t.id==='shahenshah'||t.id==='sholay'||t.id==='amar-akbar-anthony'||t.id==='deewar'||t.id==='veer-zaara'){
  const stud=`<svg class="pca-stud" viewBox="0 0 20 20" fill="none">
   <circle cx="10" cy="10" r="4.5" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-opacity=".62" stroke-width="1.1"/>
   <circle cx="10" cy="10" r="1.6" fill="${c}" fill-opacity=".78"/>
  </svg>`;
  return `<div class="poster-corner-art is-rivets" aria-hidden="true">
   <div class="pca-corner tl">${stud}</div>
   <div class="pca-corner tr">${stud}</div>
   <div class="pca-corner bl">${stud}</div>
   <div class="pca-corner br">${stud}</div>
  </div>`;
 }
 return '';
}
function homeThemePropsMarkup(t){
 const c=t.style==='ddlj'?'#f8cf64':t.style==='ddlj-dawn'?'#e8be72':t.style==='gryffindor'?'#e6b963':(t.vars?.['--home-accent-bright']||'#c8a66a');

 if(t.style==='raone'){
  const sprites=propImg('raone-c1.png','prop-raone-c1')+propImg('raone-c2.png','prop-raone-c2')+propImg('raone-c3.png','prop-raone-c3')+propImg('raone-cube.png','prop-raone-cube');
  return `<div class="poster-props" aria-hidden="true">${sprites}<svg viewBox="0 0 480 400" fill="none">
   <path d="M18 68 V18 H68" stroke="#5be0ff" stroke-width="2.5" stroke-opacity=".85"/>
   <path d="M404 18 H446 M462 42 V72" stroke="#ff4252" stroke-width="2.2" stroke-opacity=".75"/>
   <path d="M446 18 L434 32 M446 18 L458 34 M436 44 L452 54" stroke="#7dd3fc" stroke-width="1.2" stroke-opacity=".42"/>
   <path d="M18 332 V382 H68" stroke="#5be0ff" stroke-width="2.5" stroke-opacity=".85"/>
   <path d="M412 382 H462 V332" stroke="#5be0ff" stroke-width="2.5" stroke-opacity=".85"/>
  </svg></div>`;
 }

 if(t.id==='mission-impossible'){
  const sprites=propImg('mi-sparks.png','is-glow prop-mi-sparks');
  return `<div class="poster-props" aria-hidden="true">${sprites}<svg viewBox="0 0 480 400" fill="none">
   <defs>
    <linearGradient id="mi-cord" x1="362" y1="26" x2="452" y2="28" gradientUnits="userSpaceOnUse">
     <stop offset="0%" stop-color="#222831"/><stop offset="45%" stop-color="#4e5866"/><stop offset="85%" stop-color="#7c5338"/><stop offset="100%" stop-color="#ffb067"/>
    </linearGradient>
    <linearGradient id="mi-cord-hi" x1="362" y1="26" x2="452" y2="28" gradientUnits="userSpaceOnUse">
     <stop offset="0%" stop-color="#64748b" stop-opacity=".55"/><stop offset="70%" stop-color="#94a3b8" stop-opacity=".7"/><stop offset="100%" stop-color="#ffd599" stop-opacity=".95"/>
    </linearGradient>
   </defs>
   <path d="M364 26 Q408 -10 450 26" stroke="#090c10" stroke-width="8.5" stroke-linecap="round"/>
   <path d="M364 26 Q408 -10 450 26" stroke="url(#mi-cord)" stroke-width="6" stroke-linecap="round"/>
   <path d="M364 26 Q408 -10 450 26" stroke="url(#mi-cord-hi)" stroke-width="4.5" stroke-dasharray="2.5 3.5" stroke-linecap="round"/>
   <circle cx="450" cy="26" r="4.5" fill="#fff2cc"/>
  </svg></div>`;
 }

 const isDdlj=t.style==='ddlj'||t.style==='ddlj-dawn';
 let sprites='';
 if(isDdlj){
  sprites=propImg('ddlj-jacket.png','is-behind prop-ddlj-jacket')+
   propImg('ddlj-dove-l.png','is-behind prop-ddlj-dove-l')+
   propImg('ddlj-dove-r.png','is-behind prop-ddlj-dove-r')+
   propImg('ddlj-bell.png','is-behind prop-ddlj-bell')+
   propImg('ddlj-hat.png','prop-ddlj-hat')+
   propImg('ddlj-guitar.png','prop-ddlj-guitar')+
   propImg('ddlj-dupatta.png','prop-ddlj-dupatta');
 }else if(t.id==='hp1'){
  sprites=propImg('hp1-shelf-b.png','is-shelf-b prop-hp1-shelf-b')+
   propImg('hp1-hat.png','prop-hp1-hat')+
   propImg('hp1-key.png','prop-hp1-key')+
   propImg('hp1-letter.png','prop-hp1-letter')+
   propImg('hp1-snitch.png','prop-hp1-snitch');
 }else if(t.id==='hp2'){
  sprites=propImg('hp2-shelf-b.png','is-shelf-b prop-hp2-shelf-b')+
   propImg('hp2-sword.png','prop-hp2-sword');
 }else if(t.id==='hp3'){
  sprites=propImg('hp3-shelf-b.png','is-shelf-b prop-hp3-shelf-b')+
   propImg('hp3-gears.png','is-behind prop-hp3-gears')+
   propImg('hp3-map.png','prop-hp3-map')+
   propImg('hp3-feather.png','prop-hp3-feather')+
   propImg('hp3-hourglass.png','prop-hp3-hourglass');
 }else if(t.id==='hp4'){
  sprites=propImg('hp4-shelf-b.png','is-shelf-b prop-hp4-shelf-b')+
   propImg('hp4-shelf-r.png','is-shelf-r prop-hp4-shelf-r')+
   propImg('hp4-goblet.png','prop-hp4-goblet')+
   propImg('hp4-flame.png','prop-hp4-flame')+
   propImg('hp4-wand.png','prop-hp4-wand')+
   propImg('hp4-egg.png','prop-hp4-egg');
 }else if(t.id==='hp5'){
  sprites=propImg('hp5-shelf-b.png','is-shelf-b prop-hp5-shelf-b')+
   propImg('hp5-shelf-r.png','is-shelf-r prop-hp5-shelf-r')+
   propImg('hp5-orb.png','prop-hp5-orb')+
   propImg('hp5-wand.png','prop-hp5-wand')+
   propImg('hp5-medal.png','prop-hp5-medal');
 }else if(t.id==='hp6'){
  sprites=propImg('hp6-shelf-b.png','is-shelf-b prop-hp6-shelf-b')+
   propImg('hp6-shelf-r.png','is-shelf-r prop-hp6-shelf-r')+
   propImg('hp6-potion.png','prop-hp6-potion')+
   propImg('hp6-book.png','prop-hp6-book')+
   propImg('hp6-locket.png','prop-hp6-locket');
 }else if(t.id==='hp7'){
  sprites=propImg('hp7-shelf-b.png','is-shelf-b prop-hp7-shelf-b')+
   propImg('hp7-shelf-r.png','is-shelf-r prop-hp7-shelf-r')+
   propImg('hp7-deluminator.png','prop-hp7-deluminator')+
   propImg('hp7-book.png','prop-hp7-book')+
   propImg('hp7-locket.png','prop-hp7-locket');
 }else if(t.id==='hp8'){
  sprites=propImg('hp8-shelf-b.png','is-shelf-b prop-hp8-shelf-b')+
   propImg('hp8-shelf-r.png','is-shelf-r prop-hp8-shelf-r')+
   propImg('hp8-diadem.png','prop-hp8-diadem')+
   propImg('hp8-wand.png','prop-hp8-wand')+
   propImg('hp8-ring.png','prop-hp8-ring');
 }

 return sprites?`<div class="poster-props" aria-hidden="true">${sprites}</div>`:'';
}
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
 const featuredTitles=[...new Set(HOME_THEMES.map(t=>t.title))];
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
  const activeTheme=HOME_THEMES[homeThemeIdx%HOME_THEMES.length];
  const sample=GAME_DATABASE.find(c=>c.type==='Movie'&&c.title.toLowerCase()===activeTheme.title.toLowerCase())||{
   type:'Movie',
   title:activeTheme.title,
   year:activeTheme.year,
   decade:activeTheme.decade,
   language:activeTheme.language,
   difficulty:activeTheme.difficulty,
   genre:activeTheme.genres,
   directors:[activeTheme.director]
  };
  const movieTotal=GAME_DATABASE.filter(c=>c.type==='Movie').length;
  const songDialogueTotal=totalCards-movieTotal;
  const reelNum=sample.year||activeTheme.year||String((homeThemeIdx%HOME_THEMES.length)+1).padStart(3,'0');
  const displayGenres=activeTheme.genres||sample.genre||[];
  const displayDiff=activeTheme.difficulty||sample.difficulty||'Lite';
  h=`<section class="hero-shell">
   <div class="hero-grid">
    <div class="hero-copy-col">
     <div class="hero-badge"><i class="pulse-dot"></i> NOW SCREENING · ${totalCards.toLocaleString()} CARDS LIVE</div>
     <h1 class="hero-title">Cine <em>Charades</em></h1>
     <p class="hero-copy"><span class="hero-quote">${esc(activeTheme.quote)}</span> — Lights down, spotlights up. Act out iconic films, chart-topping songs, and legendary dialogues.</p>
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
     <div class="poster-stage-frame">
      ${homeThemePropsMarkup(activeTheme)}
      <div id="hero-poster" class="feature-poster" aria-label="Interactive movie card preview">
       ${posterCornerArtMarkup(activeTheme)}
       ${posterMedallionMarkup(activeTheme)}
       <div class="poster-topline">
        <span class="poster-live-tag"><i class="pulse-dot"></i> FEATURE PREVIEW</span>
        <span>REEL #${esc(reelNum)}</span>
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
        <p class="poster-eyebrow">${esc(sample.type+' · '+(sample.decade||activeTheme.decade))}</p>
        <div class="poster-heading">${esc(sample.title)}</div>
        <div class="poster-meta-pills">
         ${[sample.language||activeTheme.language,displayDiff,...displayGenres.slice(0,2)].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('')}
        </div>
       </div>
       <div class="poster-bottom">
        <span>${sample.directors?.length?'DIR. '+esc(sample.directors[0].toUpperCase()):'DIR. '+esc(activeTheme.director.toUpperCase())}</span>
        <button type="button" class="poster-cycle-btn" data-a="cyclePreview">Next Card ↻</button>
       </div>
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
 applyHomeTheme(view==='home'?HOME_THEMES[homeThemeIdx%HOME_THEMES.length]:null);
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

let thK='',lk='';
function theme(c){
 const k=c?(c.id||c.movieReference||c.title):'';
 if(k==thK)return;
 thK=k;
 if(c){const q=$('#curt');if(q){q.classList.remove('go');void q.offsetWidth;q.classList.add('go')}}
}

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
cyclePreview(){homeThemeIdx=(homeThemeIdx+1)%HOME_THEMES.length;previewIdx=homeThemeIdx;writeStoredValue(HOME_THEME_KEY,String(homeThemeIdx));R()},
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
