// Vercel Function. Take only a numeric movie ID, artwork type and language.
// Upstream requests never forward visitor headers, credentials or query strings.
const tmdb = 'https://www.themoviedb.org';
const validPath = /^\/[a-zA-Z0-9_-]{5,90}\.(jpg|jpeg|png|webp|svg)$/i;
const headers = {
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cache-Control':'no-store'
};
const moviePaths = new Map(), pending = new Map();
let cooldown = 0;
function result(data, status = 200) {
  const h = new Headers(headers);
  if (status === 200 && !data.error) {
    h.set('Cache-Control', 'public, max-age=60');
    h.set('Vercel-CDN-Cache-Control', 'public, s-maxage=7200, stale-while-revalidate=3600');
  }
  return Response.json(data, {status, headers:h});
}
function artwork(path, width, height, lang) {
  if(typeof path !== 'string' || !validPath.test(path)) return;
  if(![+width,+height].every(v=>Number.isInteger(v)&&v>0&&v<=30000))return;
  return {path, width:+width, height:+height, lang:/^[a-z]{2,3}$/.test(lang||'')?lang:'xx'};
}
function publicPage(html, kind, language) {
  const languages = {}, seen = new Set(), rows = [];
  let active = '';
  for(const m of html.matchAll(/<a\b[^<>]{0,1200}\bid=["']image_language_([a-z]{2,3})["'][^<>]{0,300}>[^<]{0,240}<span[^>]{0,250}>\s*(\d{1,6})\s*<\/span>/gi)) {
    if(/\bclass=["'][^"']*\bactive\b/.test(m[0])) active=m[1];
    if(+m[2]>0)languages[m[1]]=+m[2];
  }
  for(const [tag] of html.matchAll(/<(?:li|article|div)\b[^<>]{0,1400}\bdata-image-url=[^<>]{0,1600}>/gi)) {
    const a={};
    for(const m of tag.matchAll(/\bdata-(image-(?:kind|url|width|height)|language)=["']([^"'<>]{0,300})["']/gi))a[m[1]]=m[2];
    // The public logos page labels movie wordmarks as title_logo.
    if(a['image-kind']!==kind&&!(kind==='logo'&&a['image-kind']==='title_logo'))continue;
    const path=a['image-url']?.match(/^https:\/\/image\.tmdb\.org\/t\/p\/original(\/[^/?#]+)$/)?.[1];
    const lang=active==='xx'?'xx':(a.language||active||language).toLowerCase().split(/[-_]/)[0];
    const row=artwork(path,a['image-width'],a['image-height'],lang);
    if(!row||seen.has(path))continue;
    rows.push(row);seen.add(path);
  }
  return {rows,languages,active:active||rows[0]?.lang||language};
}
async function upstream(url,options) {
  const res=await fetch(url,{...options,redirect:'manual'});
  if([401,403,429].includes(res.status)) {
    cooldown=Date.now()+1000*Math.min(3600,Math.max(90,Number(res.headers.get('Retry-After'))||0));
  }
  return res;
}
async function lookup(id,kind,language) {
  const signal = AbortSignal.timeout(19000);
  if(cooldown>Date.now())return {error:'limited'};
  if(process.env.TMDB_READ_TOKEN) {
    // The official movie images call has no language filter and covers all editions.
    const response=await upstream('https://api.themoviedb.org/3/movie/'+id+'/images',
      {signal,headers:{Authorization:'Bearer '+process.env.TMDB_READ_TOKEN,'Accept':'application/json'}});
    if(!response.ok)return failure(response.status);
    const data=await response.json();
    const rows=(data[kind+'s']||[]).map(x=>artwork(x.file_path,x.width,x.height,x.iso_639_1)).filter(Boolean);
    return {rows, languages:{}, active:'', complete:true};
  }
  const suffix=language?'?image_language='+language:'';
  const options={signal,headers:{'Accept':'text/html','User-Agent':'TicketCut/1.0 (+https://github.com/shaded-dude/ticket-cut)'}};
  const key='movie/'+id+'/images/'+kind+'s';
  let path=moviePaths.get(key)?.path||'/'+key;
  for(let i=0;i<3;i++){
    const res=await upstream(tmdb+path+suffix,options);
    if(res.status>=300&&res.status<400&&res.headers.has('Location')){
      const redirect=new URL(res.headers.get('Location'),tmdb);
      if(redirect.origin!==tmdb||!new RegExp('^/movie/'+id+'(?:-[^/]+)?/images/'+kind+'s/?$').test(redirect.pathname))return {error:'unavailable'};
      path=redirect.pathname;
      if(moviePaths.size<250)moviePaths.set(key,{path});
      continue;
    }
    if(!res.ok)return failure(res.status);
    if(Number(res.headers.get('content-length'))>12000000)return {error:'unavailable'};
    const html=await res.text();
    const page=publicPage(html,kind,language);
    if(!page.rows.length&&!Object.keys(page.languages).length){
      return {error:/verification|verify your browser|challenge-platform|access denied/i.test(html)?'verification':'empty'};
    }
    return page;
  }
  return {error:'unavailable'};
}
function failure(status){
  return {error:status===404?'empty':status===429?'limited':status===403?'verification':'unavailable'};
}

export default {
  async fetch(request) {
    if (request.method !== 'GET') return result({error:'method'},405);
    const params = new URL(request.url).searchParams;
    const id = params.get('id'), kind = params.get('kind'), lang = params.get('lang');
    if (params.size !== 3 || !/^[1-9]\d{0,9}$/.test(id || '') ||
        !['poster','backdrop','logo'].includes(kind) || !/^(?:default|[a-z]{2,3})$/.test(lang || '')) {
      return result({error:'invalid'},400);
    }
    const key = [id,kind,lang].join('/');
    try {
      if (!pending.has(key)) {
        const task = lookup(id, kind, lang === 'default' ? '' : lang);
        pending.set(key,task.finally(() => pending.delete(key)));
      }
      return result({id:Number(id),kind,...await pending.get(key)});
    } catch {
      return result({error:'unavailable'},502);
    }
  }
};
