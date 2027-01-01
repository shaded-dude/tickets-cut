// The daily index groups artwork paths by TMDB movie ID. The images stay online.
const artFiles=new Map(),artDialog=$('posterDialog'),artKinds=['poster','logo','backdrop'];
const additions=new WeakMap();
let catalog,kind='poster',selection=null,previewID=0;
async function artBucket(id,family){
 if(!id||!onlineEnabled())return [];
 const key=family+'/'+(id%128);
 if(!artFiles.has(key)){
  const task=(async()=>{
   try{
    const r=await fetch('https://shaded-dude.github.io/ticket-cut/lookup/v1/'+key+'.bin',
     {credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
    if(!r.ok||!r.body)throw Error('Missing artwork group');
    return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
   }catch{artFiles.delete(key);return {}}
  })();
  artFiles.set(key,task);
  if(artFiles.size>14)artFiles.delete(artFiles.keys().next().value);
 }
 const rows=await artFiles.get(key);
 return Array.isArray(rows[id])?rows[id].slice(0,20).map(posterPath).filter(Boolean):[];
}
function samplePixels(im){
 const small=document.createElement('canvas');small.width=24;small.height=24;
 const ctx=small.getContext('2d');ctx.imageSmoothingQuality='high';
 ctx.drawImage(im,0,0,24,24);
 return ctx.getImageData(0,0,24,24).data;
}
function duplicate(a,b){
 if(a.url===b.url)return true;
 if(!a.sample||!b.sample)return false;
 if(Math.abs(a.w/a.h-b.w/b.h)>.05)return false;
 let sum=0;
 for(let i=0;i<a.sample.length;i++)sum+=Math.abs(a.sample[i]-b.sample[i]);
 return sum/a.sample.length<2.7;
}
const fromTMDB=path=>({source:'TMDB',path});
function chosen(c,k){
 if(c.art[k])return c.art[k];
 return k==='poster'?fromTMDB(c.poster):{source:'MetaHub'};
}
function modify(c,k,a){
 c.art={...c.art};
 if(a)c.art[k]=a;else delete c.art[k];
 if(k==='logo'){
  if(c.style.mode!=='white')c.style.mode='logo';
 }else{
  c.preferPoster=k==='poster';
  if(k==='poster')c.poster=a?.path||c.cover;
  else if(c.style.layout!=='cinema'){c.style.layout='cinema';c.style.shade=77}
 }
}
function applyArtwork(k,a,batch=false){
 const c=card();
 for(const item of items){
  if(item!==c&&!(batch&&c.filmId&&item.filmId===c.filmId))continue;
  saveEdit(item);modify(item,k,a);
 }
 if(artDialog.open)artDialog.close();
 sync();refresh();
}
function thumb(row){
 const im=new Image();im.alt='';im.referrerPolicy='no-referrer';im.crossOrigin='anonymous';
 im.loading='lazy';im.src=row.thumbnail||row.url;return im;
}
function paintShelf(){
 const {c,poster}=catalog,frag=document.createDocumentFragment();
 for(const [i,row] of poster.rows.slice(0,5).entries()){
  const b=el('button','');b.title=row.a.source+' poster '+(i+1);
  b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',row.current);
  b.onclick=()=>applyArtwork('poster',row.a);b.append(thumb(row));frag.append(b);
 }
 $('variants').replaceChildren(frag);
 $('posterHint').textContent=poster.rows.length?'':poster.loading?'Looking for posters…':c.filmId?'Open the browser for more sources.':'Choose a film or add your own artwork.';
}
function artUpdate(k){
 if(k==='poster')paintShelf();
 if(!artDialog.open)return;
 const group=catalog[k];
 document.querySelector('[data-kind="'+k+'"] span').textContent=group.loading&&!group.rows.length?'…':group.rows.length;
 if(kind===k)paintGrid();
}
// Keep provider order stable even when replies arrive in a different order.
async function gather(book,k,options){
 const group=book[k],c=active(book.c),queue=[];
 for(const a of options){
  if(!a)continue;
  const url=Art.artURL(c,k,a);
  if(!url||group.urls.has(url))continue;
  group.urls.add(url);
  queue.push({url,a,rank:group.index++,current:url===Art.artURL(c,k,chosen(c,k))});
 }
 async function worker(){
  while(queue.length&&catalog===book){
   const row=queue.shift(),im=await Art.image(row.url);
   if(book!==catalog)return;
   if(!im||im.naturalWidth<16||im.naturalHeight<8){group.urls.delete(row.url);continue}
   row.w=im.naturalWidth;row.h=im.naturalHeight;row.sample=samplePixels(im);
   const match=group.rows.findIndex(other=>duplicate(other,row));
   if(match>=0){
    const old=group.rows[match];
    if(old.thumbnail&&old.url===row.url)continue;
    if(!row.current&&(old.current||old.rank<=row.rank||old===selection))continue;
    group.rows.splice(match,1);
   }
   group.rows.push(row);group.rows.sort((a,b)=>a.rank-b.rank);
   artUpdate(k);
  }
 }
 await Promise.all([worker(),worker(),worker()]);
}
function extras(c){
 let box=additions.get(c);
 if(!box||box.filmId!==c.filmId){
  box={filmId:c.filmId,poster:[],logo:[],backdrop:[],galleries:{}};additions.set(c,box);
 }
 return box;
}
async function fill(book,k){
 const c=book.c,group=book[k];if(group.started)return;
 group.started=true;group.loading=true;artUpdate(k);
 const paths=k==='logo'?Promise.resolve([]):artBucket(c.filmId,k+'s');
 const choices=[c.art[k]];
 if(k==='poster')choices.push(...[c.poster,c.cover,...c.extra].map(fromTMDB));
 else choices.push({source:'MetaHub'});
 const initial=gather(book,k,choices.concat(extras(c)[k]));
 await Promise.all([initial,paths.then(list=>gather(book,k,list.map(fromTMDB)))]);
 group.loading=false;
 if(catalog===book)artUpdate(k);
}
function listPosters(c){
 catalog={c,linked:extras(c).linked};
 for(const k of artKinds)catalog[k]={rows:[],urls:new Set(),index:0};
 fill(catalog,'poster');
}
function updateFilter(id,values,all){
 const filter=$(id),value=filter.value,options=[...new Set(values)].sort();
 filter.replaceChildren(new Option(all,''),...options.map(v=>new Option(v,v)));
 filter.value=options.includes(value)?value:'';
}
function language(a){
 if(!a.lang)return 'Untagged';
 if(a.lang==='xx')return 'No language';
 if(a.lang==='zxx')return 'Textless';
 try{return new Intl.DisplayNames(['en'],{type:'language'}).of(a.lang)+(a.source==='Wikipedia'?' article':'')}catch{return a.lang}
}
function paintGrid(){
 const {rows,loading}=catalog[kind],grid=$('posterGrid');
 updateFilter('artSource',rows.map(r=>r.a.source),'All sources');
 updateFilter('artLanguage',rows.map(r=>language(r.a)),'All languages');
 const source=$('artSource').value,lang=$('artLanguage').value;
 const list=rows.filter(({a})=>(!source||source===a.source)&&(!lang||lang===language(a)));
 if($('artSort').value==='size')list.sort((a,b)=>b.w*b.h-a.w*a.h);
 if($('artSort').value==='provider')list.sort((a,b)=>a.a.source.localeCompare(b.a.source));
 const focused=document.activeElement,frag=document.createDocumentFragment();
 for(const [i,r] of list.entries()){
  if(!r.button){
   const b=el('button',''),frame=el('span',''),note=el('span',r.a.source);
   frame.className='artImage';frame.append(thumb(r));
   if(r.current)frame.append(el('b',card().art[kind]||kind==='poster'?'Current':'Default'));
   note.className='artCaption';
   note.append(el('small',[r.w&&r.h?r.w+' × '+r.h:'',r.a.lang?language(r.a):''].filter(Boolean).join(' · ')));
   b.append(frame,note);b.title=r.a.file||r.a.source+' '+kind;
   b.onclick=()=>selectArt(r);
   r.button=b;
  }
  r.button.setAttribute('aria-label',r.a.source+' '+kind+' '+(i+1)+', '+r.w+' × '+r.h);
  frag.append(r.button);
 }
 grid.replaceChildren(frag);
 if(grid.contains(focused))focused.focus({preventScroll:true});
 if(!list.includes(selection))selectArt(list.find(r=>r.current)||list[0]||null);
 else for(const row of list)row.button.setAttribute('aria-pressed',row===selection);
 $('artMessage').textContent=loading?'Checking artwork…':list.length?'':rows.length?'No matches. Try changing the filters.':
  'No '+kind+'s found. Try another source or add an image.';
}
async function selectArt(row){
 selection=row;const id=++previewID,k=kind,c=card();
 for(const r of catalog[k].rows)r.button?.setAttribute('aria-pressed',String(r===row));
 $('artFull').disabled=!row;$('useArt').disabled=true;$('artCredit').replaceChildren();
 $('artInfo').textContent=row?'Loading preview…':'Your current design';
 $('artPreview').style.opacity='.55';
 const draft={...active(c),style:{...c.style}};
 if(row)modify(draft,k,row.a);
 const assets=await Art.load(draft,draft.style);
 if(id!==previewID||!artDialog.open||c!==card())return;
 Art.render($('artPreview'),draft,assets,780);
 $('artPreview').style.opacity='1';
 if(!row)return;
 const valid=k==='poster'?assets.poster&&!assets.backup:k==='logo'?assets.logo:assets.scene;
 $('useArt').disabled=!valid;
 if(valid&&!row.w){
  const image=k==='logo'?assets.logo:k==='backdrop'?assets.scene:assets.poster;
  row.w=image.naturalWidth;row.h=image.naturalHeight;
 }
 $('artInfo').textContent=valid?[row.a.source,row.w+' × '+row.h,k==='backdrop'?'Cinema layout':''].filter(Boolean).join(' · '):'Artwork unavailable. Try another image.';
 if(valid&&row.w<500&&k!=='logo')$('artInfo').append(el('small',' This image may look soft in a large print.'));
 if(row.a.file){
  const link=el('a',row.a.file+' ↗');link.href=Art.attribution(row.a);link.target='_blank';link.rel='noreferrer noopener';
  $('artCredit').append(link,el('small',row.a.credit));
 }
}
function artTab(k){
 kind=k;selection=null;$('posterGrid').dataset.kind=k;
 for(const b of document.querySelectorAll('button[data-kind]'))b.setAttribute('aria-pressed',b.dataset.kind===k);
 $('artSource').value=$('artLanguage').value='';
 $('posterResult').textContent='';$('posterURL').value='';
 $('useArt').textContent='Use '+k;
 $('automaticArt').textContent=k==='logo'?'Auto logo':'Reset '+k;
 $('automaticArt').hidden=k==='logo'?(!card().filmId&&!card().art.logo):!card().art[k]&&!(k==='poster'&&card().poster!==card().cover);
 updateTMDB();
 $('metaOffer').hidden=!!active(card()).imdb||!known(card())||k==='poster';
 document.querySelector('.artCatalog').scrollTop=0;
 document.querySelector('.artBody').scrollTop=0;
 $('wikiMore').hidden=!catalog.linked||k!=='poster';
 paintGrid();
}
function openArtwork(tab='poster',lang=''){
 const c=card(),n=c.filmId?items.filter(x=>x.filmId===c.filmId).length:1;
 $('posterMovie').textContent=label(c);
 $('artBatch').hidden=n<2;$('artBatchCheck').checked=false;
 $('artBatch').querySelector('span').textContent='Apply to all '+n+' tickets for this movie';
 $('moreLinks').open=false;$('artSort').value='best';
 $('wikiSearch').disabled=!c.filmId||!c.filmName||!!catalog.wiki;
 $('wikiHint').textContent=c.filmId&&c.filmName?'Look up “'+c.filmName+'” on Wikidata, Wikipedia and Commons.':'Choose a film to search by title.';
 $('wikiState').textContent=catalog.wikiNote||'';
 $('wikiOther').disabled=!!catalog.international;
 resetTMDB(lang);
 if(!artDialog.open)artDialog.showModal();
 artTab(tab);
 for(const k of artKinds){
  fill(catalog,k);
  const group=catalog[k];
  if(!group.galleryLoaded){
   group.galleryLoaded=true;
   const saved=extras(c).galleries[k];
   if(saved)mergeGallery(catalog,k,[...saved.values()]);
  }
  artUpdate(k);
 }
}
$('moreArt').onclick=()=>openArtwork();
$('changeLogo').onclick=()=>openArtwork('logo');
$('closePosters').onclick=()=>artDialog.close();
artDialog.onclose=()=>{previewID++;selection=null};
for(const b of document.querySelectorAll('button[data-kind]'))b.onclick=()=>artTab(b.dataset.kind);
for(const name of ['artSource','artLanguage','artSort'])$(name).onchange=paintGrid;
$('useArt').onclick=()=>{if(selection)applyArtwork(kind,selection.a,$('artBatchCheck').checked)};
$('automaticArt').onclick=()=>{
 if(kind==='logo'&&!card().art.logo)logoPicks.delete(card().filmId);
 applyArtwork(kind,null,$('artBatchCheck').checked);
};
$('artMeta').onclick=()=>{
 allowMeta=true;$('metaOffer').hidden=true;$('consent').hidden=true;$('artwork').checked=true;
 for(const k of ['logo','backdrop'])gather(catalog,k,[{source:'MetaHub'}]);
 refresh();
};

// A single opt-in query covers all three tabs. Verify the exact movie before
// following localized Wikipedia article links or Wikidata image properties.
async function wikiAPI(host,params){
 const url='https://'+host+'.org/w/api.php?'+new URLSearchParams({...params,format:'json',origin:'*'});
 const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Provider unavailable');
 const body=await r.json();if(body.error)throw Error('Provider busy');
 return body;
}
function wikiKind(file){
 if(/logo|logotipo|wordmark|schriftzug|title.card|titre|logótipo|โลโก้/i.test(file))return 'logo';
 if(/poster|plakat|affiche|cartel|locandina|โปสเตอร์/i.test(file))return 'poster';
 if(/backdrop|wallpaper|film.still|movie.still/i.test(file))return 'backdrop';
 return '';
}
async function addChoices(book,k,options){
 if(book!==catalog)return;
 await gather(book,k,options);
 if(book!==catalog)return;
 const saved=extras(book.c)[k];
 for(const a of options){
  if(saved.length>=75)break;
  if(!book[k].rows.some(r=>r.a===a))continue;
  if(!saved.some(prev=>Art.artURL(book.c,k,prev)===Art.artURL(book.c,k,a)))saved.push(a);
 }
}
function cleanWikiText(value){
 return (value||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim().slice(0,160);
}
async function commonsFiles(book,names){
 if(!names.size||book!==catalog)return;
 const titles=[...names.keys()].slice(0,24).map(t=>'File:'+t).join('|');
 const data=await wikiAPI('commons.wikimedia',{action:'query',prop:'imageinfo',titles,
  iiprop:'url|size|mime|extmetadata',iiextmetadatafilter:'LicenseShortName|Artist',iiurlwidth:960,formatversion:2});
 const choices={poster:[],logo:[],backdrop:[]};
 for(const page of data.query.pages){
  const file=page.title.slice(5),info=page.imageinfo?.[0];
  if(!info)continue;
  const k=names.get(file)||wikiKind(file);
  if(!k||!/^image\/(png|jpeg|webp|svg\+xml)$/.test(info.mime))continue;
  const small=info.mime==='image/svg+xml'||info.size>8500000||info.width*info.height>13000000;
  const url=(small?info.thumburl:info.url)?.split('?')[0];
  const credit=['Artist','LicenseShortName'].map(x=>cleanWikiText(info.extmetadata?.[x]?.value)).filter(Boolean).join(' · ');
  const a=Art.cleanChoice({source:'Commons',file,url,credit},k);
  if(a)choices[k].push(a);
 }
 await Promise.all(artKinds.map(k=>addChoices(book,k,choices[k])));
}
async function wikipediaArt(book,entity,lang){
 const title=entity.sitelinks?.[lang+'wiki']?.title;if(!title||book!==catalog)return;
 const data=await wikiAPI(lang+'.wikipedia',{action:'query',prop:'pageimages',titles:title,
  piprop:'original',pilicense:'any',formatversion:2});
 const im=data.query.pages[0]?.original;
 if(!im||im.width>=im.height||im.width*im.height>12000000)return;
 const url=im.source.split('?')[0],file=decodeURIComponent(url.split('/').pop()).replaceAll('_',' ');
 const a=Art.cleanChoice({source:'Wikipedia',url,file,lang,credit:'Film article image · check file usage terms'},'poster');
 if(a)await addChoices(book,'poster',[a]);
}
async function linkedArt(book,name){
 const search=await wikiAPI('www.wikidata',{action:'wbsearchentities',search:name,language:'en',limit:8});
 const ids=search.search.map(e=>e.id).filter(id=>/^Q\d+$/.test(id)).join('|');
 if(!ids||catalog!==book)return;
 const {entities}=await wikiAPI('www.wikidata',{action:'wbgetentities',ids,props:'claims|sitelinks',sitefilter:Art.editions.map(l=>l+'wiki').join('|')});
 function values(entity,key){
  return (entity.claims?.[key]||[]).filter(x=>x.rank!=='deprecated').map(x=>x.mainsnak.datavalue?.value).filter(v=>typeof v==='string');
 }
 const c=book.c;
 const match=Object.values(entities).find(e=>{
  const ids=values(e,'P4947');
  return ids.length?ids.includes(String(c.filmId)):known(c)&&values(e,'P345').includes(c.imdb);
 });
 if(!match||catalog!==book)return;
 extras(c).linked=book.linked=match.sitelinks;
 $('wikiMore').hidden=kind!=='poster';
 const names=new Map(values(match,'P154').map(file=>[file,'logo']));
 for(const file of values(match,'P18'))if(wikiKind(file))names.set(file,wikiKind(file));
 const replies=await Promise.allSettled([commonsFiles(book,names),wikipediaArt(book,match,'en'),wikipediaArt(book,match,'th')]);
 if(replies.some(r=>r.status==='rejected'))throw Error('Article unavailable');
}
async function searchCommons(book,name){
 const names=new Map();
 for(const type of ['logo','poster']){
  if(book!==catalog)return;
  const result=await wikiAPI('commons.wikimedia',{action:'query',list:'search',srsearch:name+' film '+type,srnamespace:6,srlimit:8});
  for(const item of result.query.search){
   const file=item.title.slice(5),k=wikiKind(file);
   if(k&&filmKey(file).includes(filmKey(name)))names.set(file,k);
  }
  if(names.size){await commonsFiles(book,names);names.clear()}
 }
}
$('wikiSearch').onclick=async()=>{
 const book=catalog,name=book.c.filmName;
 if(!name||!book.c.filmId||book.wiki)return;
 book.wiki=true;$('wikiSearch').disabled=true;
 book.wikiNote=$('wikiState').textContent='Checking all artwork types…';
 const tasks=await Promise.allSettled([linkedArt(book,name),searchCommons(book,name)]);
 if(book!==catalog)return;
 const count=artKinds.reduce((n,k)=>n+book[k].rows.filter(r=>r.a.file).length,0);
 const failed=tasks.some(task=>task.status==='rejected');
 book.wikiNote=$('wikiState').textContent=(count?count+' Wikimedia image'+(count===1?'':'s')+' across all tabs. Check the title before applying.':'No additional images found.')+(failed?' Some sources did not respond.':'');
 book.wiki=false;$('wikiSearch').disabled=false;
};
function pastedPaths(text){
 const links=text.matchAll(/https:\/\/(?:image\.tmdb\.org|media\.themoviedb\.org|www\.themoviedb\.org)\/t\/p\/[\w-]+(\/[\w-]{5,90}\.(?:jpg|jpeg|png|webp|svg))(?=$|[\s"'<>,?#)])/gi);
 return [...new Set(Array.from(links,m=>posterPath(m[1].replace(/\.svg$/i,'.png'))).filter(Boolean))].slice(0,50);
}
function acceptPosters(e,data){
 if(!data||$('artZoom').open||finder.open)return;
 if(readTMDBPaste(data)){e.preventDefault();return}
 const paths=pastedPaths(['text/uri-list','text/plain','text/html'].map(t=>data.getData(t)).join('\n'));
 const files=imagesIn(data);
 if(!paths.length&&!files.length)return;
 e.preventDefault();importArt(paths,paths.length?[]:files);
}
async function importArt(paths,files){
 const book=catalog,k=kind;
 $('posterResult').textContent='Checking images…';
 const options=paths.map(fromTMDB);
 let bytes=0;
 for(const file of files.slice(0,16)){
  if(file.size>12000000||bytes+file.size>48000000)continue;
  bytes+=file.size;
  try{
   const url=await ticketData(file);
   const a=Art.cleanChoice({source:'Upload',url},k);
   if(a)options.push(a);
  }catch{}
 }
 if(book!==catalog||!artDialog.open)return;
 await addChoices(book,k,options);
 if(book!==catalog||!artDialog.open||kind!==k)return;
 const imported=book[k].rows.filter(r=>options.includes(r.a));
 const added=imported.length,row=imported[0];
 $('posterResult').textContent=row?added+' new '+k+(added===1?'':'s')+'. Check the preview.':'No new images. Check for duplicates or choose a file up to 12 MB.';
 if(!row)return;
 $('posterURL').value='';$('artSource').value=$('artLanguage').value='';
 paintGrid();selectArt(row);row.button.scrollIntoView({block:'nearest'});
}
$('addPoster').onsubmit=e=>{
 e.preventDefault();
 const value=$('posterURL').value;
 if(tmdbMovieLink(value)){requestMovie(value);return}
 importArt(pastedPaths(value),[]);
};
$('uploadArt').onclick=()=>$('artFiles').click();
$('artFiles').onchange=e=>{const files=imagesIn(e.target);e.target.value='';importArt([],files)};

// Check other editions only on request, at most two article lookups at a time.
$('wikiOther').onclick=async()=>{
 const book=catalog;
 if(!book.linked||book.international)return;
 const queue=Art.editions.slice(2).filter(lang=>book.linked[lang+'wiki']);
 book.international=true;$('wikiOther').disabled=true;
 const start=book.poster.rows.length;let failed=0;
 book.wikiNote=$('wikiState').textContent='Looking for regional posters…';
 async function worker(){
  while(queue.length&&book===catalog&&artDialog.open){
   try{await wikipediaArt(book,{sitelinks:book.linked},queue.shift())}catch{failed++}
  }
 }
 await Promise.all([worker(),worker()]);
 if(book!==catalog)return;
 const n=book.poster.rows.length-start;
 book.wikiNote=$('wikiState').textContent=(n?n+' new regional poster'+(n===1?'':'s')+'.':'No other distinct posters found.')+(failed?' Some editions were unavailable.':'');
 book.international=false;$('wikiOther').disabled=false;
};
$('artFull').onclick=()=>{
 if(!selection)return;
 $('artZoomSize').textContent=selection.a.source+' · '+selection.w+' × '+selection.h;
 $('zoomToggle').setAttribute('aria-pressed','false');
 $('zoomImage').referrerPolicy='no-referrer';$('zoomImage').crossOrigin='anonymous';
 $('zoomImage').src=selection.thumbnail?'https://image.tmdb.org/t/p/original'+selection.a.path:selection.url;
 $('artZoom').showModal();
};
$('zoomToggle').onclick=()=>{const b=$('zoomToggle');b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')};
$('closeZoom').onclick=()=>$('artZoom').close();
$('artZoom').onclose=()=>$('zoomImage').removeAttribute('src');
$('mobilePreview').onclick=()=>{
 const body=document.querySelector('.artBody'),panel=document.querySelector('.artInspector');
 body.scrollTop=body.scrollTop>=body.scrollHeight-body.clientHeight-2?0:panel.offsetTop;
};
document.querySelector('.artBody').onscroll=e=>{
 const body=e.currentTarget;
 $('mobilePreview').textContent=body.scrollTop>=body.scrollHeight-body.clientHeight-2?'Choices':'Preview';
};
