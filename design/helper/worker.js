// One short-lived pairing per Studio tab. No storage, browsing history or network permissions.
const pending=new Map();
chrome.runtime.onMessage.addListener((msg,sender)=>{
 if(sender.frameId!==0||sender.tab?.id==null||!sender.url)return;
 const url=new URL(sender.url);
 for(const [key,req] of pending)if(req.expires<=Date.now())pending.delete(key);
 if(url.origin==='https://shaded-dude.github.io'&&url.pathname==='/ticket-cut/studio.html'&&
    /^[a-f0-9-]{36}$/.test(msg?.request)){
  for(const [key,req] of pending)if(req.tab===sender.tab.id)pending.delete(key);
  pending.set(msg.request,{tab:sender.tab.id,filmId:msg.filmId,kind:msg.kind,expires:Date.now()+60000});
  return;
 }
 const req=pending.get(msg?.reply);
 if(!req||url.origin!=='https://www.themoviedb.org'||!url.pathname.startsWith('/movie/'))return;
 if(req.filmId!==msg.filmId||req.kind!==msg.kind||!Array.isArray(msg.rows)||msg.rows.length>1000)return;
 pending.delete(msg.reply);
 chrome.tabs.sendMessage(req.tab,msg,{frameId:0}).then(()=>{
  if(msg.rows.length)return chrome.tabs.update(req.tab,{active:true});
 }).catch(()=>{});
});
