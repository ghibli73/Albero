// Albero di famiglia: serve i file cifrati dopo averli aperti con la chiave salvata sul dispositivo.
const VER='93e9e5231d',SHELL='guscio-'+VER,DATA='dati-1';
const TYPES={html:'text/html; charset=utf-8',json:'application/json',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',pdf:'application/pdf',css:'text/css',js:'text/javascript',svg:'image/svg+xml',webp:'image/webp'};
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(['./','manifest.webmanifest','icona-192.png','icona-512.png'])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('guscio-')&&x!=SHELL).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const key=()=>new Promise((ok,no)=>{const r=indexedDB.open('albero',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>no(r.error);r.onsuccess=()=>{const q=r.result.transaction('k').objectStore('k').get('ck');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)}});
const dec=async(k,buf)=>crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},k,buf.slice(12));
let idx=null,idxAt=0;
async function index(k){
  if(idx&&Date.now()-idxAt<60000)return idx;const c=await caches.open(DATA);let r;
  try{r=await fetch('dati/indice',{cache:'no-store'});if(!r.ok)throw 0;c.put('dati/indice',r.clone())}catch(e){r=await c.match('dati/indice');if(!r)throw e}
  idx=JSON.parse(new TextDecoder().decode(await dec(k,await r.arrayBuffer()))).files;idxAt=Date.now();
  const keep=new Set(Object.values(idx).map(n=>new URL('dati/'+n,self.registration.scope).href));keep.add(new URL('dati/indice',self.registration.scope).href);
  c.keys().then(ks=>ks.forEach(q=>{if(!keep.has(q.url))c.delete(q)}));return idx}
async function app(path){
  const k=await key();if(!k)return Response.redirect(self.registration.scope,302);
  let files;try{files=await index(k)}catch(e){return e&&e.name=='OperationError'?Response.redirect(self.registration.scope+'?blocca=1',302):new Response('Non in linea: apri l’albero una volta con la connessione attiva.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})}
  path=decodeURIComponent(path)||'index.html';const n=files[path];if(!n)return new Response('Non trovato',{status:404});
  const c=await caches.open(DATA);let r=await c.match('dati/'+n);
  if(!r){r=await fetch('dati/'+n);if(!r.ok)return new Response('Non trovato',{status:404});c.put('dati/'+n,r.clone())}
  const b=await dec(k,await r.arrayBuffer());
  return new Response(b,{headers:{'content-type':TYPES[path.split('.').pop().toLowerCase()]||'application/octet-stream','cache-control':'no-store'}})}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url),sc=new URL(self.registration.scope);if(u.origin!=sc.origin||!u.pathname.startsWith(sc.pathname)||e.request.method!='GET')return;
  const p=u.pathname.slice(sc.pathname.length);
  if(p=='app'){e.respondWith(Response.redirect(sc.href+'app/',302));return}
  if(p.startsWith('app/')){e.respondWith(app(p.slice(4)).catch(()=>new Response('Errore',{status:500})));return}
  if(p.startsWith('dati/'))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cl=r.clone();caches.open(SHELL).then(c=>c.put(e.request,cl))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});
