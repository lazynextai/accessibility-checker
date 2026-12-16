// Render the real product routes entirely in process with a tiny fake service binding.
// No production requests, customer data, credentials or outbound access.
import worker from '../worker.js';
const storage = new Map();
const base = 'https://checker.lazynext.com';
const env = {
  PLATFORM_TOKEN: 'fixture',
  PLATFORM: {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const body = await request.json();
      if (path === '/kv/get') return Response.json({value:storage.get(body.key) ?? null});
      if (path === '/kv/put') {storage.set(body.key,body.value);return Response.json({ok:true});}
      if (path === '/render') return Response.json({
        html: '<!doctype html><html lang="en"><title>Preview</title><body><main><h1>Contact</h1><img src="hero.png"></main></body></html>',
        viewport:body.viewport, focus:[], styles:[], facts:{},
      });
      if (path === '/query') return Response.json({results:[]});
      throw new Error('Unexpected fixture call');
    },
  },
};
globalThis.fetch = () => { throw new Error('No external requests in the demonstration'); };
async function capture(path, options) {
  const response = await worker.fetch(new Request(base+path,options),env);
  return {status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()};
}
const post = {method:'POST',body:JSON.stringify({url:'https://example.org/',viewport:'mobile'}),headers:{'content-type':'application/json'}};
const first = await capture('/scan',post);
const target = new URL(JSON.parse(first.body).report).pathname;
await capture('/scan',post);
await capture('/scan',post);
console.log(JSON.stringify({
  '/':await capture('/'), '/scan':first, '/limited':await capture('/scan',post),
  [target]:await capture(target), '/favicon.svg':await capture('/favicon.svg'),
  [target.replace('report','badge')+'.svg']:await capture(target.replace('report','badge')+'.svg'),
  '/directree-badge.svg':await capture('/directree-badge.svg'),
  '/manifest.json':await capture('/manifest.json'),
}));
