// Resolve TMDB URLs against the same verified film index as the scanner.
// Ignore arbitrary hostnames, credentials, redirects and unrelated query parameters.
function tmdbMovieLink(text){
 const m=text.trim().match(/^https:\/\/(?:www\.)?themoviedb\.org\/movie\/([1-9]\d{0,9})(?:-[^/?#\s]+)?(?:\/images\/(poster|backdrop|logo)s)?\/?(?:[?#][^\s]*)?$/i);
 if(!m)return null;
 const lang=new URL(text.trim()).searchParams.get('image_language');
 return {id:Number(m[1]),kind:m[2]?.toLowerCase(),lang:/^[a-z]{2}$/.test(lang||'')?lang:''};
}
async function movieById(id){
 const empty={records:[],note:'This TMDB movie is missing from the current index. Try its title.'};
 async function readGroup(path){
  const r=await fetch('https://shaded-dude.github.io/ticket-cut/lookup/v1/'+path+'.bin',
   {credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(11000)});
  if(!r.ok||!r.body)throw Error();
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
 }
 try{
  const locations=await readGroup('ids/'+(id%128)),group=locations[id];
  if(!Number.isInteger(group)||group<0||group>512)return empty;
  const [,rows]=await readGroup(String(group));
  const record=rows.find(row=>row[0]===id);if(!record)return empty;
  const [,title,year,original,,path,external]=record;
  return {records:[{id,title,year,original,poster:posterPath(path),imdb:known({imdb:external})?external:''}]};
 }catch{return {records:[],note:'Could not check the TMDB link. Retry or search by title.'}}
}
const tmdbLanguage=$('tmdbLang'),tmdbLink=$('tmdbSearch');
const tmdbReady=()=>document.documentElement.dataset.ticketCutHelper==='1';
const tmdbStudio=()=>location.origin==='https://shaded-dude.github.io'&&location.pathname==='/ticket-cut/studio.html';
const langNames=new Intl.DisplayNames(['en'],{type:'language'});
function addTMDBLanguage(code){
 if(!/^[a-z]{2}$/.test(code)||Array.from(tmdbLanguage.options).some(x=>x.value===code))return;
 tmdbLanguage.add(new Option(langNames.of(code),code));
}
const moreLanguages=['ar','cs','da','de','el','es','fa','fi','fr','he','hi','hu','id','it','ja','ko','ms','nl','no','pl','pt','ro','ru','sv','tr','uk','vi','zh'];
moreLanguages.sort((a,b)=>langNames.of(a).localeCompare(langNames.of(b))).forEach(addTMDBLanguage);
function resetTMDB(lang){
 addTMDBLanguage(lang);tmdbLanguage.value=lang;
 $('tmdbGuide').hidden=true;$('tmdbHelp').setAttribute('aria-expanded','false');
}
function updateTMDB(){
 const c=card(),lang=tmdbLanguage.value;
 $('tmdbTools').hidden=!c.filmId;
 if(!c.filmId)return;
 const slug=(c.filmName||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'')
  .replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const movie=c.filmId+(slug?'-'+slug:'');
 tmdbLink.href='https://www.themoviedb.org/movie/'+movie+'/images/'+kind+'s'+(lang?'?image_language='+lang:'');
 tmdbLink.title='Search TMDB '+kind+'s for '+(c.filmName||c.title);
 $('tmdbInstall').hidden=tmdbReady()||!tmdbStudio();
 $('tmdbStatus').textContent=tmdbReady()?'Automatic import enabled. TMDB opens in a new tab.':'Open the full '+kind+' gallery, then paste one image or the whole page here.';
}
tmdbLanguage.onchange=updateTMDB;
$('tmdbChange').onclick=()=>$('search').click();
$('tmdbHelp').onclick=()=>{
 const guide=$('tmdbGuide');guide.hidden=!guide.hidden;
 $('tmdbHelp').setAttribute('aria-expanded',String(!guide.hidden));
};
tmdbLink.onclick=()=>{
 $('tmdbStatus').textContent=tmdbReady()?'Waiting for the TMDB gallery… If it does not return, copy the page and paste here.':
 'On TMDB, use Ctrl+A and Ctrl+C. Return here and press Ctrl+V to import the gallery.';
};
function requestMovie(url){
 const input=$('query');$('search').click();input.value=url;searchNow();input.focus();
}
function readTMDBPaste(data){
 const text=data.getData('text/plain').trim(),html=data.getData('text/html');
 const link=tmdbMovieLink(text);
 if(link){
  if(card().filmId!==link.id){requestMovie(text);return true}
  addTMDBLanguage(link.lang);tmdbLanguage.value=link.lang;
  artTab(link.kind||kind);
  $('tmdbStatus').textContent='Movie matched. Choose Search TMDB to open this gallery.';
  return true;
 }
 if(!html)return false;
 // Work on inert strings only. Do not execute pasted HTML, parse it as a document,
 // or request any page resources except validated TMDB image paths.
 const records=[];
 for(const match of html.matchAll(/<(?:li|div|article)\b[^<>]{0,2600}\bdata-image-url\s*=[^<>]{0,2400}>/gi)){
  const attr=name=>match[0].match(new RegExp('\\bdata-'+name+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]','i'))?.[1]||'';
  records.push({url:attr('image-url'),width:attr('image-width'),height:attr('image-height'),lang:attr('language'),kind:attr('image-kind')});
  if(records.length>=1000)break;
 }
 // Some browsers omit data attributes when copying a selection.
 if(!records.length){
  const originals=html.matchAll(/https:\/\/image\.tmdb\.org\/t\/p\/original\/[\w-]{5,90}\.(?:jpe?g|png|svg|webp)/gi);
  for(const url of new Set(Array.from(originals,m=>m[0]).slice(0,3000)))records.push({url,kind});
  if(records.length<2)return false;
 }
 const page=html.match(/\/movie\/([1-9]\d{0,9})(?:-[^/"'<>?#\s]+)?\/images\/(poster|logo|backdrop)s\b/i);
 if(page&&Number(page[1])!==card().filmId){
  $('posterResult').textContent='This page is for a different movie. Choose Change film first.';return true;
 }
 importTMDBRows(records);return true;
}
function tmdbChoice(r){
 if(!r||typeof r.url!=='string'||r.url.length>300)return null;
 const path=pastedPaths(r.url)[0];if(!path)return null;
 const lang=String(r.lang||'').toLowerCase().split(/[-_]/)[0];
 const dimension=v=>Number.isInteger(+v)&&+v>0&&+v<=30000?+v:0;
 return {source:'TMDB',path,lang:/^[a-z]{2}$/.test(lang)?lang:'',w:dimension(r.width),h:dimension(r.height)};
}
function mergeGallery(book,k,options){
 const group=book[k],rows=group.rows,existing=new Map(rows.filter(x=>x.a.source==='TMDB').map(x=>[x.a.path,x]));
 for(const a of options){
  const url=Art.artURL(book.c,k,a);
  if(!url)continue;
  const size=k==='poster'?'w342':k==='backdrop'?'w780':'w500';
  const thumbnail='https://image.tmdb.org/t/p/'+size+a.path;
  const old=existing.get(a.path);
  if(old){
   old.a=a;old.button=null;old.thumbnail=thumbnail;
   if(a.w&&a.h){old.w=a.w;old.h=a.h}
   continue;
  }
  // Only fetch thumbnails as they scroll into view. Selection loads the editor image.
  const current=chosen(book.c,k);
  const row={url,a,thumbnail,w:a.w,h:a.h,
   rank:group.index++,current:current.source==='TMDB'&&current.path===a.path};
  group.urls.add(url);rows.push(row);existing.set(a.path,row);
 }
}
function importTMDBRows(raw){
 const k=kind,book=catalog,items=new Map();
 for(const entry of raw.slice(0,1000)){
  if(entry?.kind&&entry.kind!==k)continue;
  const a=tmdbChoice(entry);if(a)items.set(a.path,a);
 }
 if(!items.size){$('posterResult').textContent='No matching '+k+'s. Check the artwork tab and try copying the page again.';return}
 const saved=extras(book.c).galleries[k]??=new Map();
 for(const [path,a] of items)saved.set(path,a);
 const group=book[k],size=group.rows.length;
 mergeGallery(book,k,items.values());
 $('artSource').value=$('artLanguage').value='';
 artUpdate(k);
 $('artSource').value='TMDB';
 const langs=new Set([...items.values()].map(a=>a.lang));
 if(langs.size===1&&[...langs][0])$('artLanguage').value=language([...items.values()][0]);
 paintGrid();
 const first=group.rows.find(r=>r.a.source==='TMDB'&&items.has(r.a.path));
 if(first)selectArt(first);
 $('posterURL').value='';$('posterResult').textContent='';
 $('tmdbStatus').textContent=items.size+' TMDB '+k+(items.size===1?'':'s')+' found · '+(group.rows.length-size)+' new. Select an image to preview it.';
 if(langs.size===1&&[...langs][0]){
  const code=[...langs][0];addTMDBLanguage(code);tmdbLanguage.value=code;
  const url=new URL(tmdbLink.href);url.searchParams.set('image_language',code);tmdbLink.href=url.href;
 }
 document.querySelector('.artCatalog').scrollTop=0;
 document.querySelector('.artBody').scrollTop=0;
}
document.addEventListener('ticket-cut-helper-ready',()=>{if(artDialog.open)updateTMDB()});
document.addEventListener('ticket-cut-gallery',e=>{
 if(!artDialog.open||!tmdbReady()||finder.open)return;
 const results=e.detail;
 if(results?.filmId!==card().filmId||results.kind!==kind||!Array.isArray(results.rows))return;
 if(!results.rows.length){
  $('tmdbStatus').textContent='No images loaded. Check the TMDB tab for browser verification or try another language. You can copy the page and paste it here.';
  return;
 }
 importTMDBRows(results.rows);
});
