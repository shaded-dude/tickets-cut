// One renderer for the editor, full-resolution PNGs and HTML gallery.
const Art=(()=>{
 const defaults={layout:'split',ratio:'4:3',mode:'logo',face:'serif',date:true,angle:-3,
  size:100,logoSize:100,opacity:100,shade:55,focus:50,zoom:100,vertical:50,
  paper:'#19191d',ink:'#fff8ed',accent:'#ffcc97',tx:0,ty:0,lx:0,ly:0,dx:0,dy:0};
 const ranges={angle:[-30,30],size:[25,175],logoSize:[35,175],opacity:[0,100],shade:[0,100],
  focus:[0,100],vertical:[0,100],zoom:[100,230]};
 const options={layout:['split','cinema','stub'],ratio:['4:3','16:9','1:1','4:5'],mode:['logo','white','text','hide'],face:['serif','sans','mono']};
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 function style(raw){
  const s={...defaults};
  for(const k of Object.keys(s)){
   const v=raw?.[k];if(typeof v!==typeof s[k])continue;
   if(options[k]){if(options[k].includes(v))s[k]=v}
   else if(typeof v==='number'&&Number.isFinite(v))s[k]=clamp(v,...(ranges[k]||[-100,100]));
   else if(typeof v==='boolean'||/^#[a-f0-9]{6}$/i.test(v))s[k]=v;
  }
  return s;
 }
 const ratio=s=>{const [a,b]=s.ratio.split(':');return a/b};
 const fmt=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'});
 const cache=new Map();
 function image(src){
  if(!src)return Promise.resolve(null);
  if(cache.has(src))return cache.get(src);
  const online=src.startsWith('https:');
  const task=new Promise(resolve=>{
   const im=new Image();im.referrerPolicy='no-referrer';if(online)im.crossOrigin='anonymous';
   const done=ok=>{clearTimeout(timer);im.onload=im.onerror=null;resolve(ok?im:null)};
   const timer=setTimeout(()=>done(false),15000);
   im.onload=()=>done(im.naturalWidth>4&&im.naturalHeight>4);
   im.onerror=()=>done(false);im.src=src;
  });
  if(online){
   cache.set(src,task);
   if(cache.size>18)cache.delete(cache.keys().next().value);
   task.then(img=>{if(!img&&cache.get(src)===task)cache.delete(src)});
  }
  return task;
 }
 // Restrict imported gallery records to supported artwork providers and raster files.
 const editions=['en','th','zh','ko','ja','es','fr','de','pt','it','id','vi','ru','hi'];
 const validPath=p=>typeof p==='string'&&/^\/[a-zA-Z0-9_-]{5,90}\.(?:jpe?g|png|webp)$/.test(p);
 function cleanChoice(a,kind){
  if(!a||typeof a!=='object')return null;
  const source=a.source;
  const lang=typeof a.lang==='string'&&/^[a-z]{2,3}$/.test(a.lang)?a.lang:'';
  if(source==='TMDB'&&validPath(a.path)){
   const entry={source,path:a.path,lang};
   if([a.w,a.h].every(v=>Number.isInteger(v)&&v>0&&v<=30000)){entry.w=a.w;entry.h=a.h}
   return entry;
  }
  if(source==='MetaHub'&&kind!=='poster')return {source};
  if(source==='Upload'&&typeof a.url==='string'&&a.url.length<=17000000&&
   /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(a.url))return {source,url:a.url,lang};
  if(['Commons','Wikipedia'].includes(source)&&typeof a.url==='string'&&a.url.length<1800&&
     /^https:\/\/upload\.wikimedia\.org\/wikipedia\/(?:commons|[a-z]{2})\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/[^\s?#\\]+\.(?:jpe?g|png|webp)$/i.test(a.url)&&
     !a.url.includes('..')&&typeof a.file==='string'&&a.file.length<=300){
   if(source==='Wikipedia'&&!editions.includes(lang))return null;
   return {source,url:a.url,lang,file:a.file,credit:String(a.credit||'').slice(0,280)};
  }
  return null;
 }
 function cleanArt(raw){
  const out={};
  for(const key of ['poster','backdrop','logo']){
   const choice=cleanChoice(raw?.[key],key);
   if(choice)out[key]=choice;
  }
  return out;
 }
 function attribution(a){
  const host=a.source==='Commons'?'commons.wikimedia.org':a.lang+'.wikipedia.org';
  return 'https://'+host+'/wiki/File:'+encodeURIComponent(a.file.replaceAll(' ','_'));
 }
 function artURL(c,kind,a){
  if(a?.source==='TMDB'&&validPath(a.path)){
   const size=kind==='logo'?(a.w*a.h>12000000?'w500':'original'):kind==='backdrop'?'w1280':'w780';
   return 'https://image.tmdb.org/t/p/'+size+a.path;
  }
  if(a?.source==='MetaHub'&&/^tt[0-9]{7,10}$/.test(c.imdb)&&kind!=='poster'){
   return 'https://images.metahub.space/'+(kind==='logo'?'logo':'background')+'/medium/'+c.imdb+'/img';
  }
  return a?.url||'';
 }
 function sources(c,s){
  const art=c.art||{},meta={source:'MetaHub'};
  function selected(kind,fallback){
   const a=art[kind]||fallback;
   if(a.source==='TMDB'&&validPath(a.path)&&a.w&&a.h&&a.w*a.h<=12000000){
    return 'https://image.tmdb.org/t/p/original'+a.path;
   }
   return artURL(c,kind,a);
  }
  const poster=selected('poster',{source:'TMDB',path:c.poster});
  const logo=s.mode==='logo'||s.mode==='white';
  return {poster,scene:s.layout==='cinema'&&!c.preferPoster?selected('backdrop',meta):'',
   logo:logo?artURL(c,'logo',art.logo||meta):''};
 }
 async function load(c,s){
  const urls=sources(c,s);
  async function artwork(url,k){
   const result=await image(url);
   if(!url||result||!url.includes('/t/p/original/'))return result;
   return image(artURL(c,k,c.art?.[k]));
  }
  const [ticket,poster,scene,logo]=await Promise.all([image(c.ticket),artwork(urls.poster,'poster'),artwork(urls.scene,'backdrop'),image(urls.logo)]);
  const cover=artURL(c,'poster',{source:'TMDB',path:c.cover});
  const backup=!poster&&cover&&cover!==urls.poster?await image(cover):null;
  return {ticket,poster:poster||backup,scene,logo,backup:!!backup};
 }
 function fitText(ctx,text,w,h,size,face,maxLines){
  let lines=[];
  for(let step=0;step<32;step++,size*=.91){
   ctx.font=face.replace('@',size+'px');
   lines=[];let line='';
   for(const word of text.split(/\s+/)){
    const next=line?line+' '+word:word;
    if(line&&ctx.measureText(next).width>w){lines.push(line);line=word}else line=next;
   }
   if(line)lines.push(line);
   if(lines.length<=maxLines&&lines.length*size*1.1<=h&&lines.every(l=>ctx.measureText(l).width<=w))break;
  }
  const lh=size*1.09;
  lines.forEach((line,i)=>ctx.fillText(line,0,(i+.5-lines.length/2)*lh,w));
 }
 function render(canvas,c,assets,width=2000,only=false){
  const s=style(c.style),W=1600,H=W/ratio(s),U=Math.min(W,H*1.32);
  const h=Math.round(width/ratio(s));
  if(canvas.width!==width||canvas.height!==h){canvas.width=width;canvas.height=h}
  const g=canvas.getContext('2d'),boxes={};
  g.setTransform(width/W,0,0,h/H,0,0);g.clearRect(0,0,W,H);
  g.imageSmoothingQuality='high';
  const {ticket,poster,scene,logo}=assets,stub=s.layout==='stub',wide=s.layout==='cinema';
  const art=wide?scene||poster:poster;
  const narrow=H>W,edge=stub?.545:narrow?.47:.5,split=W*edge;
  const cx=!art&&!stub?W*.5:wide?W*.245:split*.5;
  function fill(color,x=0,y=0,w=W,h=H){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function cover(img,x,y,w,h,zoom=100){
   const k=Math.max(w/img.width,h/img.height)*zoom/100;
   const a=img.width*k,b=img.height*k;
   g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
   g.drawImage(img,x+(w-a)*s.focus/100,y+(h-b)*s.vertical/100,a,b);g.restore();
  }
  function layer(k,x,y,w,h,draw){
   x=clamp(x+W*s[k+'x']/100,w/2+14,W-w/2-14);
   y=clamp(y+H*s[k+'y']/100,h/2+14,H-h/2-14);
   boxes[k]={x:x/W,y:y/H,w:w/W,h:h/H};
   g.save();g.translate(x,y);draw();g.restore();
  }
  if(art&&!only){
   g.save();
   if(wide)cover(art,0,0,W,H,s.zoom);
   else if(stub)cover(art,split+36,36,W-split-72,H-72,s.zoom);
   else{
    cover(art,split-60,0,W-split+60,H,s.zoom);
    // Feather the left edge over an enlarged, blurred copy of this same poster.
    const seam=g.createLinearGradient(split-60,0,split+90,0);
    seam.addColorStop(0,'#000');seam.addColorStop(1,'#0000');
    g.globalCompositeOperation='destination-out';fill(seam);
    g.globalCompositeOperation='destination-over';g.filter='blur('+Math.max(4,width*.028)+'px)';
    cover(art,-135,-135,W+270,H+270);
   }
   g.restore();
   g.save();g.globalCompositeOperation='destination-over';fill(s.paper);g.restore();
   g.globalAlpha=1-s.opacity/100;fill(s.paper);g.globalAlpha=1;
   if(!stub){
    const dark=g.createLinearGradient(0,0,W,0),a=s.shade/100;
    dark.addColorStop(0,s.paper);dark.addColorStop(wide?.35:.46,s.paper+'dc');
    dark.addColorStop(wide?.88:.54,s.paper+'00');
    g.globalAlpha=a;fill(dark);g.globalAlpha=1;
   }else{g.globalAlpha=s.shade/370;fill(s.paper,split+36,36,W-split-72,H-72);g.globalAlpha=1}
  }else{
   fill(s.paper);
   const grad=g.createRadialGradient(W*.76,H*.29,0,W*.76,H*.29,W*.75);
   grad.addColorStop(0,s.accent+'43');grad.addColorStop(1,s.paper+'00');fill(grad);
  }
  g.textAlign='center';g.textBaseline='middle';
  if(stub&&!only){
   g.strokeStyle=s.accent;g.globalAlpha=.6;g.lineWidth=2;g.setLineDash([12,14]);g.beginPath();g.moveTo(split,0);g.lineTo(split,H);g.stroke();g.globalAlpha=1;g.setLineDash([]);
   g.save();g.globalCompositeOperation='destination-out';
   for(const y of [0,H]){g.beginPath();g.arc(split,y,32,0,Math.PI*2);g.fill()}g.restore();
  }
  const date=new Date(c.date+'T00:00:00Z');
  if(s.date&&!only&&Number.isFinite(date.getTime())){
   const fs=U*.024;
   layer('d',cx,H*.092,W*.29,fs*1.5,()=>{
    g.font='bold '+fs+'px Consolas,monospace';g.fillStyle=s.accent;
    const t=fmt.format(date).toUpperCase(),gap=fs*.72+g.measureText(t).width/2;
    g.fillText(t,0,0);for(const x of [gap,-gap-fs*1.5])fill(s.accent,x,-1,fs*1.5,2);
   });
  }
  const words=c.title||'',sub=c.caption||'';
  if(!only&&(s.mode!=='hide'||sub)){
   const maxW=(wide?.408:edge-.107)*W*s.logoSize/100,maxH=H*(sub?.188:.244)*s.logoSize/100;
   const show=logo&&['logo','white'].includes(s.mode);
   const scale=show?Math.min(maxW/logo.width,maxH/logo.height):1;
   const w=show?logo.width*scale:maxW,lh=s.mode==='hide'?0:show?logo.height*scale:maxH;
   const sh=sub?U*.057:0;
   layer('l',cx,H*(s.date?.272:.215),Math.max(w,sub?maxW:0),lh+sh,()=>{
    g.translate(0,-sh/2);g.shadowColor='#0007';g.shadowBlur=width*.012;g.shadowOffsetY=width*.002;
    if(show){
     if(s.mode==='white')g.filter='brightness(0) invert(1)';
     g.drawImage(logo,-w/2,-lh/2,w,lh);g.filter='none';
    }else if(s.mode!=='hide'){
     g.fillStyle=s.ink;
     fitText(g,words,w,maxH,U*.064*s.logoSize/100,{sans:'bold @ Arial,sans-serif',serif:'@ Georgia,serif',mono:'bold @ Consolas,monospace'}[s.face],4);
    }
    if(sub){g.translate(0,lh/2+sh*.57);g.fillStyle=s.ink;fitText(g,sub,maxW,sh*.95,U*.024,'italic @ Georgia,serif',2)}
   });
  }
  if(ticket){
   const scale=only?Math.min(W*.89/ticket.width,H*.87/ticket.height):
     Math.min((split-130)/ticket.width,H*.494/ticket.height)*s.size/100;
   const w=ticket.width*scale,h=ticket.height*scale,angle=only?0:s.angle*Math.PI/180;
   const a=Math.abs(Math.cos(angle)),b=Math.abs(Math.sin(angle));
   if(only){g.translate(W*.5,H*.5);g.drawImage(ticket,-w/2,-h/2,w,h)}
   else layer('t',cx,H*.671,w*a+h*b,h*a+w*b,()=>{
    g.rotate(angle);g.shadowColor='#0008';g.shadowBlur=width*.018;g.shadowOffsetY=width*.014;
    g.drawImage(ticket,-w/2,-h/2,w,h);
   });
  }
  return boxes;
 }
 return {style,defaults,load,render,ratio,sources,clamp,image,artURL,cleanChoice,cleanArt,attribution,editions};
})();
