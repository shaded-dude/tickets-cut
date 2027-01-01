// Only the explicitly opened gallery participates. Do not fetch other pages.
const token=location.hash.match(/^#ticket-cut-([a-f0-9-]{36})$/);
const film=location.pathname.match(/^\/movie\/([1-9]\d{0,9})(?:-[^/]+)?\/images\/(poster|logo|backdrop)s\/?$/);
function readArtwork(){
 const rows=[];
 for(const node of document.querySelectorAll('[data-image-kind][data-image-url]')){
  const data=node.dataset;
  if(data.imageKind!==film[2]||!/^https:\/\/image\.tmdb\.org\/t\/p\/original\/[\w-]{5,90}\.(?:jpe?g|png|webp|svg)$/i.test(data.imageUrl))continue;
  rows.push({url:data.imageUrl,kind:film[2],lang:(data.language||'').slice(0,8),
   width:Number(data.imageWidth),height:Number(data.imageHeight)});
  if(rows.length===1000)break;
 }
 return rows;
}
if(token&&film){
 const send=rows=>chrome.runtime.sendMessage({reply:token[1],filmId:Number(film[1]),kind:film[2],rows}).catch(()=>{});
 const rows=readArtwork();
 if(rows.length)send(rows);
 else{
  // Give the page time to finish loading. Leave verification and login to the user.
  setTimeout(()=>send(readArtwork()),9000);
 }
}
