const $=id=>document.getElementById(id);
const preview=$('preview'),context=$('work'),stage=$('stage'),finder=$('finder');
const onlineEnabled=()=>navigator.onLine!==false;
const items=[],memo=new Map(),histories=new WeakMap(),controls=[];
let current=0,media=null,paintID=0,boxes={},drag=null,queryID=0,timer,toastTimer,frame,allowMeta=false;
const card=()=>items[current];
const label=c=>c.title||'Untitled film';
const safe=s=>String(s||'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,100);
const fileName=c=>safe(c.date+' '+label(c))||'Poster';
const known=c=>/^tt[0-9]{7,10}$/.test(c.imdb);
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
function notice(text,hold=false){
 clearTimeout(toastTimer);$('status').textContent=text;$('status').hidden=!text;
 if(!hold)toastTimer=setTimeout(()=>$('status').hidden=true,4600);
}
function active(c){
 // MetaHub receives only IMDb identifiers for enabled batches or the built-in sample.
 return allowMeta||c.demo?c:{...c,imdb:''};
}
function historyFor(c){
 if(!histories.has(c))histories.set(c,{past:[],future:[]});
 return histories.get(c);
}
function state(c){
 return {title:c.title,date:c.date,caption:c.caption,poster:c.poster,imdb:c.imdb,filmId:c.filmId,
  filmName:c.filmName,art:{...c.art},cover:c.cover,extra:c.extra,preferPoster:c.preferPoster,style:{...c.style}};
}
function saveEdit(c=card(),key=''){
 const h=historyFor(c),t=Date.now();
 if(!key||h.key!==key||t-h.time>500){
  h.past.push(state(c));if(h.past.length>45)h.past.shift();
 }
 h.key=key;h.time=t;h.future=[];historyButtons();
}
function historyButtons(){
 const h=historyFor(card());$('undo').disabled=!h.past.length;$('redo').disabled=!h.future.length;
}
function travel(from,to){
 const c=card(),h=historyFor(c);if(!h[from].length)return;
 h[to].push(state(c));Object.assign(c,h[from].pop());h.key='';
 if(c.sample){c.ticket=sampleImage(c.title,c.date);thumbnails()}
 sync();refresh();
}
$('undo').onclick=()=>travel('past','future');$('redo').onclick=()=>travel('future','past');
function styleSpan(id,title,min,max,suffix,parent){
 const label=el('label',''),line=el('span',title),value=el('output',''),input=document.createElement('input');
 line.className='row';input.type='range';input.min=min;input.max=max;input.id=id;input.dataset.suffix=suffix;
 input.setAttribute('aria-label',title);value.id=id+'Value';value.htmlFor.value=id;
 line.append(value);label.append(line,input);$(parent+'Controls').append(label);
}
styleSpan('logoSize','Title size',35,175,'%','title');
styleSpan('size','Ticket size',25,175,'%','ticket');
styleSpan('angle','Rotation',-30,30,'°','ticket');
styleSpan('opacity','Image opacity',0,100,'%','art');
styleSpan('shade','Shading',0,100,'%','art');
styleSpan('zoom','Zoom',100,230,'%','art');
styleSpan('focus','Horizontal focus',0,100,'%','art');
styleSpan('vertical','Vertical focus',0,100,'%','art');
function updateValue(input,v){
 if(input.type==='checkbox')input.checked=v;else input.value=v;
 if(input.type==='range')$(input.id+'Value').textContent=v+input.dataset.suffix;
}
for(const k of Object.keys(Art.defaults)){
 const input=$(k);if(!input)continue;
 controls.push(k);
 input.oninput=()=>{
  const c=card();saveEdit(c,k);const old=Art.sources(active(c),c.style);
  c.style[k]=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value;
  updateValue(input,c.style[k]);fields();
  if(k==='mode'||JSON.stringify(old)!==JSON.stringify(Art.sources(active(c),c.style)))refresh();else draw();
 };
}
for(const [id,field] of [['title','title'],['day','date'],['caption','caption']]){
 $(id).oninput=()=>{
  const c=card();saveEdit(c,field);c[field]=$(id).value;
  if(id==='title'&&c.style.mode!=='hide'){
   c.style.mode='text';$('mode').value='text';fields();
  }
  $('filmName').textContent=label(c);
  if(c.sample&&id!=='caption'){
   c.ticket=sampleImage(c.title,c.date);thumbnails();refresh();
  }else{thumbnail(current);draw()}
 };
}
function fields(){
 const s=card().style;
 $('day').disabled=!s.date;$('titleField').hidden=s.mode==='hide';
 $('face').disabled=s.mode==='hide';
 $('logoSize').disabled=s.mode==='hide';
 for(const btn of document.querySelectorAll('[data-layout]'))btn.setAttribute('aria-pressed',btn.dataset.layout===s.layout);
}
for(const btn of document.querySelectorAll('[data-layout]'))btn.onclick=()=>{
 const c=card();saveEdit();c.style.layout=btn.dataset.layout;c.preferPoster=false;
 c.style.shade=c.style.layout==='cinema'?77:c.style.layout==='stub'?0:55;
 c.style.angle=c.style.layout==='stub'?0:-3;
 clearPosition(c);sync();refresh();
};
function clearPosition(c){
 for(const k of ['tx','ty','lx','ly','dx','dy','focus','vertical'])c.style[k]=Art.defaults[k];
}
$('center').onclick=()=>{saveEdit();clearPosition(card());sync();draw()};
$('reset').onclick=()=>{saveEdit();card().style=Art.style();card().caption='';sync();refresh()};
$('apply').onclick=()=>{
 const s=card().style;
 for(const c of items)if(c!==card()){saveEdit(c);c.style={...s}}
 notice('Applied this design to '+items.length+' tickets. Titles, dates and captions are unchanged.');
};
function setMeta(on){
 allowMeta=on;
 if(card().demo&&!on)card().demo=false;
 sync();refresh();
}
$('enable').onclick=()=>setMeta(true);
$('artwork').onchange=()=>setMeta($('artwork').checked);
function thumbnail(i){
 const c=items[i],node=$('strip').children[i];if(!node)return;
 node.title=label(c);node.setAttribute('aria-pressed',String(i===current));
 const title=el('span',label(c));title.append(el('small',c.demo?'Sample ticket':c.date||'Ticket '+(i+1)));
 node.querySelector('span')?.remove();node.append(title);
}
function thumbnails(){
 $('strip').replaceChildren();
 items.forEach((c,i)=>{
  const node=document.createElement('button'),im=new Image();
  im.src=c.ticket;im.alt='';im.loading='lazy';node.append(im);node.onclick=()=>choose(i);
  $('strip').append(node);thumbnail(i);
 });
}
function sync(){
 const c=card();
 $('filmName').textContent=label(c);$('title').value=c.title;$('day').value=c.date;$('caption').value=c.caption;
 $('position').textContent=c.demo?'Demo':(current+1)+' / '+items.length;
 $('prev').disabled=$('next').disabled=items.length<2;
 document.querySelector('.batch').hidden=items.length<2;
 $('apply').textContent='Apply design to all '+items.length;
 $('zip').textContent='ZIP ('+items.length+')';
 $('artwork').checked=allowMeta||!!c.demo;
 $('consent').hidden=allowMeta||!!c.demo;
 for(const k of controls)updateValue($(k),c.style[k]);
 fields();historyButtons();thumbnail(current);scanStatus(c);listPosters(c);
}
function choose(i){
 if(!items.length)return;
 const last=current;current=(i+items.length)%items.length;thumbnail(last);sync();refresh();
 const node=$('strip').children[current];
 if(node)$('strip').scrollLeft=Math.max(0,node.offsetLeft-$('strip').offsetLeft-25);
}
$('prev').onclick=()=>choose(current-1);$('next').onclick=()=>choose(current+1);
function fit(){
 if(!items.length)return;
 const r=Art.ratio(card().style),w=Math.min(stage.clientWidth,stage.clientHeight*r);
 preview.style.width=w+'px';preview.style.height=(w/r)+'px';
 $('sizeHint').textContent='2400 × '+Math.round(2400/r)+' PNG';
}
new ResizeObserver(fit).observe(stage);
function draw(){
 if(!media)return;
 fit();cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>{
  const c=card(),width=Math.min(1900,Math.max(920,Math.round(preview.clientWidth*1.55)));
  boxes=Art.render(preview,c,media,width);
  const notes=[];
  if(media.scene)notes.push((c.art.backdrop?.source||'MetaHub')+' backdrop');
  else if(media.poster)notes.push(media.backup?'Original poster · choice unavailable':(c.art.poster?.source||'TMDB')+' poster');
  else notes.push('Choose a film for artwork');
  if(c.style.mode==='logo'||c.style.mode==='white'){
   notes.push(findingLogo?'Finding logo…':media.logo?(c.art.logo?.source||'MetaHub')+' logo':'No logo · using text');
  }
  if(c.art.backdrop&&!media.scene&&c.style.layout==='cinema'&&!c.preferPoster)notes.push('Backdrop unavailable');
  $('artState').textContent=notes.join(' · ');
 });
}
let findingLogo=false;
async function refresh(){
 const id=++paintID,c=card();drag=null;media=null;boxes={};cancelAnimationFrame(frame);
 $('loading').textContent='Loading artwork…';$('loading').hidden=false;
 $('download').disabled=true;fit();preview.style.opacity='.4';
 const pending=wantsLogo(c)?ensureLogo(c):null;
 findingLogo=!!pending;
 const result=await Art.load(active(c),c.style);
 if(id!==paintID)return;
 media=result;preview.style.opacity='1';$('loading').hidden=true;
 $('download').disabled=false;draw();
 if(!pending)return;
 await pending;
 if(id!==paintID||c!==card())return;
 if(c.art.logo){
  const logo=await Art.image(Art.artURL(c,'logo',c.art.logo));
  if(id!==paintID||c!==card())return;
  media.logo=logo;
  if(artDialog.open){
   const group=catalog.logo;
   mergeGallery(catalog,'logo',[c.art.logo]);
   for(const row of group.rows){
    const current=row.a.source==='TMDB'&&row.a.path===c.art.logo.path;
    if(row.current!==current){row.current=current;row.button=null}
   }
   artUpdate('logo');
   if(kind!=='logo')selectArt(selection);
  }
 }
 findingLogo=false;draw();
}
function point(e){
 const b=preview.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height];
}
preview.onpointerdown=e=>{
 if(!media||drag||e.button!==0)return;
 const [x,y]=point(e);
 const key=['t','l','d'].find(k=>boxes[k]&&Math.abs(x-boxes[k].x)<=boxes[k].w/2&&Math.abs(y-boxes[k].y)<=boxes[k].h/2);
 drag={x,y,key,start:{...card().style},id:e.pointerId};
 preview.setPointerCapture(e.pointerId);
};
preview.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const [x,y]=point(e),{start,key}=drag,s=card().style,dx=100*(x-drag.x),dy=100*(y-drag.y);
 if(!drag.moved){
  if(Math.abs(dx)+Math.abs(dy)<.4)return;
  saveEdit();drag.moved=true;
 }
 if(key){s[key+'x']=Art.clamp(start[key+'x']+dx,-100,100);s[key+'y']=Art.clamp(start[key+'y']+dy,-100,100)}
 else{
  s.focus=Art.clamp(Math.round(start.focus-dx*2),0,100);s.vertical=Art.clamp(Math.round(start.vertical-dy*2),0,100);
  updateValue($('focus'),s.focus);updateValue($('vertical'),s.vertical);
 }
 draw();
};
preview.onlostpointercapture=()=>{drag=null};
window.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||document.querySelector('main').inert||!items.length||e.target.matches('input,select,textarea'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')choose(current+(e.key==='ArrowLeft'?-1:1));
});

// Select by TMDB ID. A typed display title never silently changes the artwork.
function searchNow(){
 const id=++queryID,q=$('query').value.trim();
 clearTimeout(timer);$('results').replaceChildren();$('feedback').textContent='';
 if(!q)return;
 $('feedback').textContent='Searching TMDB…';
 timer=setTimeout(async()=>{
  const link=tmdbMovieLink(q);
  const r=link?await movieById(link.id):await tmdb.search(q,Number(card().date.slice(0,4)),true);
  if(id!==queryID||!finder.open)return;
  $('feedback').textContent=r.records.length?'Select the film and release year.':r.note;
  for(const film of r.records){
   const row=document.createElement('button'),text=el('span',film.title);
   text.append(el('small',[film.year||'Undated',film.original,film.poster?'':'No TMDB poster'].filter(Boolean).join(' · ')));
   if(film.poster){
    const im=new Image();im.loading='lazy';im.alt='';im.referrerPolicy='no-referrer';im.crossOrigin='anonymous';
    im.onerror=()=>im.remove();im.src=Art.sources(film,Art.defaults).poster;row.append(im);
   }
   row.append(text);row.onclick=()=>{
    const c=card();saveEdit();
    if($('alsoCheck').checked)for(const other of samePrint(c)){
     saveEdit(other);useFilm(other,film);thumbnail(items.indexOf(other));
    }
    useFilm(c,film);c.demo=false;
    if(c.sample){c.ticket=sampleImage(c.title,c.date);thumbnails()}
    finder.close();sync();refresh();
    if(artDialog.open||link?.kind)openArtwork(link?.kind||kind,link?.lang||'');
   };
   $('results').append(row);
  }
 },230);
}
$('query').oninput=searchNow;
$('search').onclick=()=>{
 const n=samePrint(card()).length;
 $('also').hidden=!n;$('alsoCheck').checked=n>0;
 $('alsoText').textContent='Also match '+n+' other ticket'+(n===1?'':'s')+' with this printed title and year';
 $('query').value=card().title||card().scan?.query||'';finder.showModal();$('query').select();searchNow();
};
$('close').onclick=()=>finder.close();
finder.onclose=()=>{clearTimeout(timer);queryID++;$('results').replaceChildren()};
function identify(c){
 const title=posterTitle(c.title),year=Number(c.date.slice(0,4)),key=JSON.stringify([title,year,c.poster]);
 if(!title||c.filmId&&known(c)||c.scan?.needsTitle)return Promise.resolve(null);
 if(!memo.has(key))memo.set(key,(async()=>{
  const {records}=await tmdb.search(title,year);
  if(c.filmId)return records.find(f=>f.id===c.filmId);
  if(known(c))return records.find(f=>f.imdb===c.imdb);
  if(c.poster)return records.find(f=>f.poster===c.poster);
  const q=filmKey(title),exact=records.filter(f=>f.key===q||filmKey(f.original)===q);
  const same=exact.filter(f=>year&&f.year===year);
  return same.length===1?same[0]:exact.length===1?exact[0]:null;
 })());
 return memo.get(key);
}
function clean(c){
 if(!c||typeof c.ticket!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(c.ticket))throw Error('Expected a ticket PNG, JPEG or Ticket Cut poster gallery.');
 const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 return {ticket:c.ticket,art:Art.cleanArt(c.art),filmName:text(c.filmName||c.title,140),style:Art.style(c.style),title:text(c.title,140),caption:text(c.caption,96),
  date:/^\d{4}-\d\d-\d\d$/.test(c.date)?c.date:'',poster:posterPath(c.poster),
  filmId:Number.isSafeInteger(c.filmId)&&c.filmId>0?c.filmId:0,
  extra:Array.isArray(c.extra)?c.extra.slice(0,50).map(posterPath).filter(Boolean):[],
  cover:posterPath(c.cover)||posterPath(c.poster),preferPoster:c.preferPoster===true,
  imdb:known(c)?c.imdb:'',name:safe(c.name)||'Ticket.png'};
}
async function read(file){
 if(/\.html?$/i.test(file.name)){
  // Read the JSON record block only, without parsing imported HTML as a document.
  const text=await file.text(),open='<script type="application/json" id="records">';
  const i=text.indexOf(open),j=text.indexOf('<'+'/script>',i+open.length);
  if(i<0||j<0)throw Error('Choose a Ticket Cut poster gallery or cropped images.');
  const data=JSON.parse(text.slice(i+open.length,j));
  if(!Array.isArray(data)||!data.length)throw Error('This gallery has no tickets.');
  return data.map(clean);
 }
 return [await scanTicket(file)];
}
function lock(on){
 document.querySelector('main').inert=on;document.querySelector('header').inert=on;
}
async function add(batch){
 if(!batch.length)return;
 const queue=batch.slice();
 async function worker(){
  while(queue.length){
   const c=queue.shift(),f=await identify(c);
   if(f){c.filmName=f.title;c.filmId=f.id;c.poster=c.poster||f.poster;c.cover=c.cover||f.poster;c.imdb=f.imdb}
  }
 }
 await Promise.all(Array.from({length:Math.min(batch.length,3)},worker));
 if(items.length===1&&items[0].sample)items.length=0;
 const first=items.length;items.push(...batch);
 thumbnails();choose(first);
}
async function importFiles(list){
 const batch=[];let bad=0;
 lock(true);notice('Preparing tickets…',true);
 try{
  for(const [i,file] of list.entries()){
   notice('Finding ticket edges · '+(i+1)+' / '+list.length,true);
   await new Promise(resolve=>setTimeout(resolve,24));
   try{batch.push(...await read(file))}catch{bad++}
  }
  await add(batch);
  const unmatched=batch.filter(c=>c.scan&&!c.filmId).length;
  notice([bad?bad+' unreadable file(s). Choose ticket images or a saved poster gallery.':'',
   unmatched?unmatched+' ticket'+(unmatched===1?' needs':'s need')+' a movie match. Choose Change film.':''].filter(Boolean).join(' '));
 }finally{lock(false)}
}
$('import').onclick=()=>$('files').click();
$('import').title='Scan ticket images or open a saved Ticket Cut poster gallery';
$('files').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';importFiles(files)};
window.addEventListener('dragover',e=>e.preventDefault());
async function exportGallery(){
 lock(true);
 try{
  for(const [i,c] of items.entries())if(wantsLogo(c)){
   notice('Finding logos · '+(i+1)+' of '+items.length,true);
   await ensureLogo(c);
  }
  const data=items.map(c=>({...state(c),ticket:c.ticket,imdb:active(c).imdb,name:c.name}));
  const payload=JSON.stringify(data).replaceAll('<','\\u003c');
  save(new Blob([GALLERY_HEAD,payload,GALLERY_FOOT],{type:'text/html;charset=utf-8'}),'My poster gallery.html');
  notice('Gallery saved. Reopen it with Add tickets to edit these designs.');
 }finally{lock(false)}
}
$('gallery').onclick=exportGallery;
async function exportPNG(all){
 const batch=all?items:[card()],output=document.createElement('canvas'),entries=[];
 lock(true);
 try{
  for(const [i,c] of batch.entries()){
   notice('Rendering card '+(i+1)+' of '+batch.length+'…',true);
   await ensureLogo(c);
   const images=await Art.load(active(c),c.style);
   if(!images.ticket)throw Error('A scan could not be loaded. Reimport the image.');
   Art.render(output,c,images,2400);
   const filename=(all?String(i+1).padStart(3,'0')+' - ':'')+fileName(c)+'.png';
   entries.push([filename,await png(output)]);
  }
  if(all)save(await zip(entries),'Ticket Cut - Designs.zip');
  else save(entries[0][1],entries[0][0]);
  notice('');
 }catch(err){notice(err.message)}finally{lock(false)}
}
$('download').onclick=()=>exportPNG(false);$('zip').onclick=()=>exportPNG(true);
function sampleImage(title,date){
 const canvas=document.createElement('canvas');canvas.width=530;canvas.height=820;
 const g=canvas.getContext('2d');g.fillStyle='#fff8ed';g.fillRect(0,0,530,820);
 function line(str,y,size,color='#1d2024',font='bold @ Consolas,monospace'){
  g.textAlign='center';g.font=font.replace('@',size+'px');g.fillStyle=color;g.fillText(str,265,y,480);
 }
 g.fillStyle='#ee633c';g.fillRect(0,0,530,182);
 line('★    ★    ★',68,36);line('ORBIT CINEMA',136,53);
 line('A D M I T    O N E',258,28);line(title,367,74,'#1d2024','bold @ Georgia,serif');
 line(date?new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase():'',456,36);line('SPECIAL PRESENTATION',519,25);
 for(let x=10;x<530;x+=24)g.fillRect(x,591,12,3);
 for(let x=70;x<460;x+=8)g.fillRect(x,658,2+x%5,70);
 line('S A M P L E',782,22);
 return canvas.toDataURL();
}
function sample(){
 const c=clean({title:'Interstellar',date:'2014-11-07',ticket:sampleImage('Interstellar','2014-11-07'),name:'Sample ticket.png',imdb:'tt0816692',poster:'/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg'});
 c.demo=true;c.sample=true;c.filmId=157336;items.push(c);thumbnails();choose(0);
}
async function start(){
 const example=location.hash.match(/^#tmdb=([1-9]\d{0,9})$/);
 if(example){
  lock(true);
  const result=await movieById(Number(example[1]));
  lock(false);
  const film=result.records[0];
  if(!film){sample();notice(result.note);return}
  const c=clean({ticket:sampleImage(film.title,''),name:'Sample ticket.png'});
  useFilm(c,film);c.sample=true;items.push(c);thumbnails();choose(0);openArtwork();
  return;
 }
 const token=location.hash.match(/^#from-scan-([a-f0-9-]{36})$/)?.[1];
 if(!token||!window.opener){sample();return}
 lock(true);$('loading').textContent='Getting tickets from Scan studio…';
 const pair=new MessageChannel();
 function fail(text){pair.port1.close();sample();lock(false);notice(text)}
 let limit=setTimeout(()=>fail('Could not connect to the scanner. Use Add tickets to open your gallery.'),120000);
 pair.port1.onmessage=async({data})=>{
  clearTimeout(limit);
  if(data.error){fail(data.error);return}
  if(data.progress){
   $('loading').textContent='Getting ticket '+data.progress+' of '+data.total+'…';
   limit=setTimeout(()=>fail('Transfer interrupted. Retry from the scanner.'),120000);return;
  }
  try{
   if(!Array.isArray(data.cards)||!data.cards.length)throw Error();
   pair.port1.close();await add(data.cards.map(clean));lock(false);
  }catch{fail('Cannot open this batch. Add the cropped files here.')}
 };
 // The ready message contains no scan information. The scanner checks this window and its origin.
 window.opener.postMessage(token,'*',[pair.port2]);
 window.opener=null;history.replaceState(null,'',location.pathname);
}
