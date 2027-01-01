// Pasted and dropped files take the same path as files chosen on disk.
// Keep full pages in memory for review only. The gallery receives the chosen crop.
const review=$('reviewScan');
function numberedMatch(records,fields){
 const q=filmKey(fields?.title),number=q.match(/^(\D{6,})(\d+)$/);
 if(!number||!fields.date)return null;
 const [,stem,suffix]=number,year=Number(fields.date.slice(0,4));
 // Require independent agreement on the year, a long title fragment and the
 // printed number. Never guess a franchise installment from its popularity.
 const matches=records.filter(r=>r.year===year&&[r.title,r.original].some(title=>{
  const key=filmKey((title||'').replace(/\b(the|an|a)\b/gi,' ').replace(/\bzero\b/gi,'0'));
  return key.includes(stem)&&key.match(/\d+$/)?.[0]===suffix;
 }));
 return matches.length===1?matches[0]:null;
}
function samePrint(c){
 const code=choiceKey({auto:c.scan?.fields});
 if(!code)return [];
 return items.filter(x=>x!==c&&!x.filmId&&x.scan&&choiceKey({auto:x.scan.fields})===code);
}
function useFilm(c,f){
 if(c.filmId!==f.id){c.art={};c.extra=[];c.preferPoster=false}
 else if(c.filmId){c.filmName=c.title=f.title;return}
 c.filmId=f.id;c.filmName=c.title=f.title;c.cover=c.poster=f.poster;c.imdb=f.imdb;
}
async function readFields(c,canvas,initial=false){
 const scan=c.scan;
 let auto=await recognize(canvas,{cut:false});
 if(!auto?.title||!auto?.date){
  // Printed text sometimes runs across two adjoining stubs. Read the
  // scanner's layout analysis without applying its print edits to the scan.
  const plan=await recognize(canvas,{cut:false},true);
  if(plan?.values){
   const v=plan.values;
   const date=/^\d\d\/\d\d\/\d{4}$/.test(v.date)?v.date.split('/').reverse().join('-'):'';
   auto={...v,...auto,title:auto?.title||v.title||'',date:auto?.date||date};
  }
 }
 scan.fields=auto||{};
 scan.query=printedQuery({auto})||'';
 const a={auto:{...auto,date:scan.namedDate||auto?.date||''}};
 const key=choiceKey(a),saved=remembered(key);
 if(initial||a.auto.date)c.date=a.auto.date;
 const title=scan.namedTitle||saved;
 if(title){
  const rec=await galleryMovie({...a,film:title,savedMovieId:scan.namedTitle?0:restoreMovieId(key)}).catch(()=>null);
  if(rec)useFilm(c,rec);
  else if(initial)c.title=title;
  if(rec)c.title=title;
 }else if(scan.query){
  const {records}=await tmdb.search(scan.query,filmYear(a));
  if(webMatch(a,records)){
   const f=rankedMovies(records,auto.title,filmYear(a))[0].rec;
   // A title alone cannot distinguish two different releases of the same name.
   if(!records.some(r=>r.id!==f.id&&r.key===f.key&&r.year===f.year))useFilm(c,f);
  }else{
   const numbered=numberedMatch(records,a.auto);
   if(numbered)useFilm(c,numbered);
  }
 }
 scan.needsTitle=!c.filmId&&!title;
}
async function scanTicket(file){
 const src=await decode(file),base=detectCrop(src),scale=await density(file);
 const named=file.name.match(/^(\d{4}-\d\d-\d\d)_([^_]+?)(?:_|\.[^.]+$)/);
 const fraction=base.width*base.height/(src.W*src.H);
 // Don't clip a stub that was already cut out, or use the scanner's placeholder rectangle.
 const tight=fraction>.94&&Math.abs(base.angle)<.4;
 const valid=!base.missed&&!tight&&base.width>=70&&base.height>=90&&fraction<1.1;
 const suspect=valid&&(base.estimate||base.width/base.height<.37||base.width/base.height>1.75);
 const original=async()=>ticketData(file);
 const canvas=valid?output(src,fresh(base),{cut:true,space:0}):null;
 const crop=canvas?await ticketData(await png(canvas,scale)):'';
 const use=valid&&(!suspect||fraction<.62);
 const c=clean({ticket:use?crop:await original(),name:safe(file.name.replace(/\.[^.]+$/,''))+(use?'-ticket.png':'.'+(file.type.split('/')[1]||'png'))});
 c.scan={file,crop,used:use,suspect,missed:base.missed,tight,namedDate:named?.[1]||'',
  namedTitle:named?.[2].replace(' - ',': ')||''};
 notice('Reading ticket details…',true);
 const pixels=use?canvas:await imageCanvas(c.ticket);
 await readFields(c,pixels,true);
 return c;
}
async function imageCanvas(src){
 const img=new Image();img.src=src;await img.decode();
 const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;
 cv.getContext('2d').drawImage(img,0,0);
 return cv;
}
function scanStatus(c){
 const scan=c.scan;
 $('tips').textContent=c.sample?'Paste or drop a scan to crop it and read the movie title':'Drag the scan, title, date or poster to reposition';
 $('scanInfo').hidden=!scan;
 $('unmatched').hidden=!!c.filmId;
 if(!scan)return;
 $('cropState').textContent=scan.used?(scan.suspect?'Check auto crop':'Auto-cropped'):(scan.missed?'Original · check edges':'Original image');
 $('unmatched').textContent=scan.query?'Match “'+scan.query+'” →':'Choose the movie →';
}
function reviewText(c){
 const s=c.scan,f=s.fields;
 $('useCrop').hidden=!s.crop;
 $('useSource').setAttribute('aria-pressed',String(!s.used));
 $('useCrop').setAttribute('aria-pressed',String(s.used));
 $('readout').textContent=[f.title&&'Printed title “'+f.title+'”',f.date,f.screen&&'Screen '+f.screen,f.seat&&'Seat '+f.seat].filter(Boolean).join(' · ')||'No readable fields. You can enter the movie and date manually.';
}
$('review').onclick=()=>{
 const c=card(),s=c.scan;if(!s)return;
 s.preview=URL.createObjectURL(s.file);
 $('rawView').src=s.preview;$('cutView').src=s.crop||s.preview;
 reviewText(c);review.showModal();
};
review.onclose=()=>{
 const s=card().scan;
 URL.revokeObjectURL(s.preview);$('rawView').removeAttribute('src');$('cutView').removeAttribute('src');
};
$('doneScan').onclick=$('closeScan').onclick=()=>review.close();
async function selectCrop(use){
 const c=card(),s=c.scan;if(s.used===use)return;
 const pixels=use?s.crop:await ticketData(s.file);
 c.ticket=pixels;s.used=use;
 c.name=safe(s.file.name.replace(/\.[^.]+$/,''))+(use?'-ticket.png':'.'+(s.file.type.split('/')[1]||'png'));
 reviewText(c);thumbnails();sync();refresh();
}
$('useSource').onclick=()=>selectCrop(false);$('useCrop').onclick=()=>selectCrop(true);
$('rescan').onclick=async()=>{
 const c=card();review.inert=true;$('readout').textContent='Reading ticket…';
 try{
  const canvas=await imageCanvas(c.ticket);saveEdit();
  await readFields(c,canvas);reviewText(c);sync();refresh();
 }catch{$('readout').textContent='Could not read this image.'}
 finally{review.inert=false}
};
$('unmatched').onclick=()=>$('search').click();
function canImport(){
 return !document.querySelector('main').inert&&!document.querySelector('dialog[open]');
}
function imagesIn(data){
 return Array.from(data?.files||[]).filter(f=>/^image\/(png|jpeg|webp)$/i.test(f.type));
}
window.addEventListener('paste',e=>{
 if($('posterDialog').open){acceptPosters(e,e.clipboardData);return}
 if(!canImport())return;
 const images=imagesIn(e.clipboardData);
 if(!images.length)return; // Normal text pastes still reach the focused input.
 e.preventDefault();importFiles(images);
});
window.addEventListener('drop',e=>{
 e.preventDefault();
 if($('posterDialog').open){acceptPosters(e,e.dataTransfer);return}
 if(canImport()&&e.dataTransfer.files.length)importFiles(e.dataTransfer.files);
});
$('paste').onclick=async()=>{
 if(!canImport())return;
 try{
  if(!navigator.clipboard?.read)throw Error();
  const files=[];
  for(const item of await navigator.clipboard.read()){
   const type=item.types.find(t=>/^image\/(png|jpeg|webp)$/i.test(t));
   if(type)files.push(new File([await item.getType(type)],'Pasted ticket.'+type.slice(6),{type}));
  }
  if(!files.length){notice('Copy a ticket image first, then paste it here.');return}
  if(canImport())await importFiles(files);
 }catch{notice('Press Ctrl+V or ⌘V to paste a ticket, or choose Add tickets.')}
};
