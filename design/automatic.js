// Each artwork tab loads a film's language groups through the hosted lookup.
// No ticket data or display titles are sent. Keep one pending request per editor.
const autoGallery=(()=>{
 // GitHub Pages hosts only static files. Vercel serves its own same-origin API.
 const pages='https://shaded-dude.github.io';
 const service='https://ticket-cut-gallery.bangpun2010.chatgpt.site';
 const status=$('tmdbStatus'),action=$('autoToggle'),progress=$('autoProgress');
 const sessions=new Map();
 let active=null,running=false,preferred='',nextRequest=0;
 const nouns={poster:'posters',logo:'logos',backdrop:'backdrops'};
 async function page({filmId,k},lang){
  if(!onlineEnabled())return {error:'offline'};
  const group=lang||'default';
  const url=location.origin===pages||location.origin===service
   ?service+'/v1/'+filmId+'/'+k+'/'+group
   :'/api/gallery?'+new URLSearchParams({id:filmId,kind:k,lang:group});
  const r=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(24000)});
  if(!r.ok)return {error:r.status===429?'limited':r.status>=500?'unavailable':'offline'};
  const data=await r.json();
  if(data.id!==filmId||data.kind!==k||!Array.isArray(data.rows)&&!data.error)throw Error('Unmatched artwork');
  return data;
 }
 const available=j=>artDialog.open&&card()===j.c&&j.c.filmId===j.filmId&&catalog===j.book&&kind===j.k&&active===j;
 function show(j){
  if(!available(j))return;
  const s=j.state,n=s.rows.size,total=s.expected;
  const noun=n===1?j.k:nouns[j.k];
  const heading=n?n+(total>n?' of '+total:'')+' '+noun:'Looking for '+noun+'…';
  const issue={limited:'TMDB is limiting requests. Try again later.',verification:'TMDB requested browser verification. Try again later.',
   empty:'No gallery available for this movie.',unavailable:'TMDB is temporarily unavailable.',offline:'Could not reach the gallery service.',
   incomplete:'Some languages were unavailable.'}[s.error];
  const count=s.groups?Math.min(s.groups,s.checked)+' / '+s.groups+' languages':'';
  const done=!s.queue.length;
  status.textContent=[n||!issue?heading:'',issue||(s.paused?'Paused':done?(total>n?'Some images were unavailable':'All available languages'):count)].filter(Boolean).join(' · ');
  progress.hidden=!!issue||done;
  if(total){progress.max=total;progress.value=Math.min(total,n)}
  else progress.removeAttribute('value');
  action.textContent=issue?'Retry':done?'Refresh':s.paused?'Resume':'Pause';
  action.disabled=!!s.waiting&&s.paused;
 }
 function publish(j,rows){
  if(!available(j))return;
  const store=extras(j.c).galleries[j.k]??=new Map();
  const fresh=[];
  for(const a of rows)if(store.get(a.path)!==a){store.set(a.path,a);fresh.push(a)}
  if(fresh.length){
   const scroller=document.querySelector('.artCatalog'),body=document.querySelector('.artBody');
   const top=scroller.scrollTop,mobileTop=body.scrollTop;
   mergeGallery(j.book,j.k,fresh);artUpdate(j.k);
   scroller.scrollTop=top;body.scrollTop=mobileTop;
  }
  show(j);
 }
 function newState(){
  return {rows:new Map(),queue:[''],retry:new Set(),missed:[],checked:0,groups:0,expected:0,paused:false,error:''};
 }
 function record(s,lang,data){
  // A single missing translation should not block subsequent languages.
  // Stop immediately on rate limits and verification requests.
  const missing=data.error==='unavailable'||data.error==='empty'||(!data.error&&(!data.rows.length||data.active&&data.active!==lang));
  if(lang&&missing){
   s.queue.shift();
   if(!s.retry.has(lang)){s.retry.add(lang);s.queue.push(lang)}
   else s.missed.push(lang);
  }else if(data.error){
   s.error=['limited','verification','offline','unavailable','empty'].includes(data.error)?data.error:'unavailable';
   return;
  }else{
   s.queue.shift();s.checked++;
  }
  if(!s.queue.length&&s.missed.length){
   s.queue=s.missed;s.missed=[];s.retry.clear();s.error='incomplete';
  }
  if(lang&&missing)return;
  const added=[];
  for(const entry of data.rows||[]){
   if(typeof entry?.path!=='string'||!/^\/[\w-]{5,90}\.(?:jpe?g|png|webp|svg)$/i.test(entry.path))continue;
   const a=tmdbChoice({...entry,url:'https://image.tmdb.org/t/p/original'+entry.path});
   if(!a||s.rows.has(a.path))continue;
   s.rows.set(a.path,a);added.push(a);
  }
  if(!lang){
   const languages=Object.entries(data.languages||{}).filter(([key,n])=>/^[a-z]{2,3}$/.test(key)&&Number.isInteger(n)&&n>0);
   const priority=code=>code===preferred?5:({en:4,th:3,xx:2})[code]||1;
   languages.sort(([a,n],[b,m])=>priority(b)-priority(a)||m-n);
   const initial=added.length&&(data.active||added[0]?.lang);
   s.queue=languages.map(([code])=>code).filter(code=>code!==initial);
   s.groups=languages.length;s.expected=languages.reduce((sum,[code,n])=>sum+n,0);
   s.checked=s.groups-s.queue.length;
   if(!s.queue.length&&!added.length){s.queue=[''];s.error='empty'}
  }
  return added;
 }
 async function pump(){
  if(running)return;
  running=true;
  try{
   while(active&&available(active)){
    const j=active,s=j.state;
    if(s.paused||s.error||!s.queue.length)break;
    const wait=nextRequest-Date.now();
    if(wait>0){await new Promise(resolve=>setTimeout(resolve,wait));continue}
    const lang=s.queue[0];s.waiting=true;show(j);
    const result=await page(j,lang).catch(()=>({error:'offline'}));
    nextRequest=Date.now()+700;
    s.waiting=false;
    const rows=record(s,lang,result);
    if(active?.state===s)publish(active,rows||[]);
   }
  }finally{running=false}
 }
 function display(){
  const c=card(),k=kind;
  $('tmdbTools').hidden=!c.filmId;
  if(!c.filmId){active=null;return}
  const key=c.filmId+'-'+k;
  if(!sessions.has(key)){
   if(sessions.size>=30)sessions.delete(sessions.keys().next().value);
   sessions.set(key,newState());
  }
  active={key,c,filmId:c.filmId,k,book:catalog,state:sessions.get(key)};
  publish(active,active.state.rows.values());pump();
 }
 action.onclick=()=>{
  if(!active)return;
  const s=active.state;
  if(s.error){s.error='';s.paused=false}
  else if(!s.queue.length){sessions.delete(active.key);display();return}
  else s.paused=!s.paused;
  show(active);pump();
 };
 artDialog.addEventListener('close',()=>{active=null});
 return {display,prefer:code=>{preferred=code}};
})();
function resetTMDB(lang){autoGallery.prefer(lang)}
function updateTMDB(){autoGallery.display()}
