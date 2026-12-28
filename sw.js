const V='08b498f808',SHELL='fl-shell-'+V,DATA='fl-data',FILES=['./','shell.js','manifest.webmanifest','icon-180.png','icon-512.png','cover.webp'];
const S=self.registration.scope;
self.addEventListener('install',e=>e.waitUntil(caches.open(SHELL).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('fl-shell-')&&x!=SHELL).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!='GET'||!u.href.startsWith(S))return;
 const p=u.pathname.slice(new URL(S).pathname.length);
 if(p=='version.json'||p.startsWith('p/'))return;
 e.respondWith((async()=>{
  if(p.startsWith('app/')){const r=await(await caches.open(DATA)).match(S+(p=='app/'?'app/index.html':p));if(r)return r;
   return e.request.mode=='navigate'?Response.redirect(S,302):new Response('',{status:404})}
  const c=await caches.open(SHELL),r=await c.match(p==''||p=='index.html'?S:S+p);return r||fetch(e.request)})())});
