// Only bundled in the Windows app. A single queue prevents concurrent page
// requests, even when the user changes films while a request is in flight.
(()=>{
 const host=window.chrome?.webview;
 if(!host)return;
 const status=$('tmdbStatus'),line=$('tmdbTools').querySelector('.tmdbLine');
 const badge=el('strong','TMDB'),action=el('button','Pause'),progress=el('progress','');
 badge.className='desktopBadge';action.className='sub';action.id='autoToggle';
 progress.id='autoProgress';progress.setAttribute('aria-label','Gallery languages checked');
 line.replaceChildren(badge,status,action);
 $('tmdbGuide').remove();$('desktopDownload').remove();$('tmdbTools').append(progress);
 const sessions=new Map();
 let sequence=0,inflight=null,active=null,running=false;
 const nouns={poster:'posters',logo:'logos',backdrop:'backdrops'};
 function page(c,k,lang){
  // Use only the matched public identifier. Never send user-edited fields or filenames.
  const id=String(++sequence);
  return new Promise(resolve=>{
   const timer=setTimeout(()=>{inflight=null;resolve({error:'offline'})},35000);
   inflight={id,done:data=>{clearTimeout(timer);inflight=null;resolve(data)}};
   host.postMessage([id,c.filmId,k,lang].join(':'));
  });
 }
 host.addEventListener('message',event=>{
  const msg=event.data;
  if(inflight&&inflight.id===msg?.request)inflight.done(msg.data);
 });
 const available=j=>artDialog.open&&card()===j.c&&catalog===j.book&&kind===j.k&&active===j;
 function show(j){
  if(!available(j))return;
  const s=j.state,n=s.rows.size,total=s.expected;
  const noun=n===1?j.k:nouns[j.k];
  const heading=n?n+(total>n?' of '+total:'')+' '+noun:'Looking for '+noun+'…';
  const issue={limited:'TMDB is limiting requests. Try again later.',verification:'TMDB requested browser verification. Try again later.',
   empty:'No public images were returned.',offline:'Could not reach TMDB. Check your connection.'}[s.error];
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
  return {rows:new Map(),queue:[''],checked:0,groups:0,expected:0,paused:false,error:''};
 }
 function record(s,k,lang,data){
  if(data.error&&!(lang&&data.error==='empty')){s.error=data.error;return}
  const added=[];
  for(const row of data.rows||[]){
   if(row.kind!==k)continue;
   const a=tmdbChoice(row);
   if(!a||s.rows.has(a.path))continue;
   s.rows.set(a.path,a);added.push(a);
  }
  s.queue.shift();s.checked++;
  if(!lang){
   const languages=Object.entries(data.languages||{}).filter(([key,n])=>/^[a-z]{2,3}$/.test(key)&&Number.isInteger(n)&&n>0);
   const priority=code=>({en:4,th:3,xx:2})[code]||1;
   languages.sort(([a,n],[b,m])=>priority(b)-priority(a)||m-n);
   const initial=data.active||added[0]?.lang;
   s.queue=languages.map(([code])=>code).filter(code=>code!==initial);
   s.groups=languages.length;s.expected=languages.reduce((sum,[code,n])=>sum+n,0);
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
    const lang=s.queue[0];s.waiting=true;show(j);
    const result=await page(j.c,j.k,lang).catch(()=>({error:'offline'}));
    s.waiting=false;
    const rows=record(s,j.k,lang,result);
    if(active?.state===s)publish(active,rows||[]);
   }
  }finally{running=false}
 }
 function display(){
  const c=card(),k=kind;
  $('tmdbTools').hidden=!c.filmId;
  if(!c.filmId){active=null;return}
  const key=c.filmId+'-'+k;
  if(!sessions.has(key))sessions.set(key,newState());
  active={key,c,k,book:catalog,state:sessions.get(key)};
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
 // The normal website retains its standard browser import controls.
 resetTMDB=()=>{};
 updateTMDB=display;
})();
