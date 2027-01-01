import { test } from 'node:test';
import assert from 'node:assert/strict';
import gallery from '../api/gallery.mjs';

const request = (query, init) => new Request('https://example.org/api/gallery?' + query, init);
const query = 'id=42&kind=poster&lang=en';
const page = (type, path) => `
<a id="image_language_en" class="active">English <span>1</span></a>
<a id="image_language_th">Thai <span>2</span></a>
<li data-image-kind="${type}" data-image-url="https://image.tmdb.org/t/p/original/${path}" data-image-width="500" data-image-height="750" data-language="en-US">
`;

test('rejects non-gallery requests without contacting upstream', async t => {
  const calls = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected call') });
  for (const q of [query + '&extra=x',query + '&lang=fr',query.replace('42','0'),
    query.replace('42','1/..'),query.replace('en','en-US'),query.replace('poster','wrong')]) {
    assert.equal((await gallery.fetch(request(q))).status,400);
  }
  assert.equal((await gallery.fetch(request(query,{method:'POST'}))).status,405);
  assert.equal(calls.mock.callCount(),0);
});

test('coalesces requests, follows the movie slug and returns only unique matching paths', async t => {
  const urls = [];
  const calls = t.mock.method(globalThis,'fetch',async (url, options) => {
    urls.push(url);
    if (urls.length === 1) return Response.redirect('https://www.themoviedb.org/movie/42-film/images/posters',302);
    return new Response(page('poster','abc123.jpg').repeat(2) + page('poster','../abc123.jpg') + page('backdrop','other.jpg'));
  });
  const input = request(query, {headers:{cookie:'example', authorization:'example'}});
  const [a,b] = await Promise.all([gallery.fetch(input),gallery.fetch(input)]);
  assert.deepEqual(urls,['https://www.themoviedb.org/movie/42/images/posters?image_language=en',
    'https://www.themoviedb.org/movie/42-film/images/posters?image_language=en']);
  for (const call of calls.mock.calls) {
    const h = new Headers(call.arguments[1].headers);
    assert.equal(h.has('cookie') || h.has('authorization'),false);
  }
  const data = await a.json();
  assert.deepEqual(await b.json(),data);
  assert.deepEqual(data,{id:42,kind:'poster',active:'en',languages:{en:1,th:2},
    rows:[{path:'/abc123.jpg',width:500,height:750,lang:'en'}]});
  assert.match(a.headers.get('vercel-cdn-cache-control'),/s-maxage=/);
});

test('accepts TMDB movie logo labels and refuses redirects away from the same gallery', async t => {
  t.mock.method(globalThis,'fetch',async url => url.includes('/logos')
    ? new Response(page('title_logo','mark123.png')) : Response.redirect('https://example.org/movie/42/images/posters',302));
  const logo = await gallery.fetch(request(query.replace('poster','logo')));
  assert.equal((await logo.json()).rows[0].path,'/mark123.png');
  const bad = await gallery.fetch(request(query));
  assert.equal((await bad.json()).error,'unavailable');
  assert.equal(bad.headers.get('cache-control'),'no-store');
});

test('pauses upstream requests on rate limits and keeps failures out of public cache', async t => {
  const calls = t.mock.method(globalThis,'fetch',async () => new Response('',{status:429}));
  for (let i=0;i<2;i++) {
    const r = await gallery.fetch(request(query));
    assert.equal((await r.json()).error,'limited');
    assert.equal(r.headers.get('cache-control'),'no-store');
  }
  assert.equal(calls.mock.callCount(),1);
});
