// Listen only to a user click on the gallery link. No access to ticket fields is needed.
if(location.pathname==='/ticket-cut/studio.html'){
 const link=document.getElementById('tmdbSearch');
 if(link){
  let pending;
  link.addEventListener('click',event=>{
   if(!event.isTrusted||event.defaultPrevented)return;
   const url=new URL(link.href);
   if(url.origin!=='https://www.themoviedb.org')return;
   const m=url.pathname.match(/^\/movie\/([1-9]\d{0,9})(?:-[\w-]+)?\/images\/(poster|logo|backdrop)s$/);
   if(!m)return;
   const id=crypto.randomUUID();
   pending=id;
   url.hash='ticket-cut-'+id;
   link.href=url.href;
   chrome.runtime.sendMessage({request:id,filmId:Number(m[1]),kind:m[2]}).catch(()=>{});
   setTimeout(()=>{if(pending===id){url.hash='';link.href=url.href}},0);
  },true);
  chrome.runtime.onMessage.addListener(data=>{
   if(!pending||data?.reply!==pending)return;
   pending=null;
   document.dispatchEvent(new CustomEvent('ticket-cut-gallery',{detail:data}));
  });
  document.documentElement.dataset.ticketCutHelper='1';
  document.dispatchEvent(new Event('ticket-cut-helper-ready'));
 }
}
