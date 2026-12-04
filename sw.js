/* Сервис-воркер «Мунлендера»: запуск игры с «Домашнего экрана» iPhone без сети.
   Игра остаётся одним HTML-файлом, но сервис-воркер по правилам браузеров не может жить внутри страницы,
   поэтому он лежит рядом и работает только когда игра открыта по https (на телефоне; http подойдёт лишь для localhost),
   а не напрямую с диска. Как это работает: при первом открытии по сети страница сама кладёт себя в кэш (конец игры),
   дальше навигацию в этой папке сервис-воркер отдаёт из кэша, а при наличии сети в фоне обновляет копию. */
'use strict';
const CACHE='moon-lander-v1';
const docKey=u=>u.origin+u.pathname;                       // адрес страницы без параметров и якоря
const dirOf=p=>p.slice(0,p.lastIndexOf('/')+1);

self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(()=>self.skipWaiting())) });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())) });

const OFFLINE_PAGE='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Мунлендер</title>'
 +'<body style="margin:0;background:#000;color:#fff;font:16px -apple-system,system-ui,sans-serif;padding:24px;min-height:100vh;display:grid;align-content:center;gap:8px">'
 +'<h1 style="font-size:22px;margin:0">Нет сети</h1><p style="margin:0;color:#bbb;line-height:1.5">Игра ещё не сохранена на это устройство. Откройте её один раз с интернетом.</p></body>';

self.addEventListener('fetch',e=>{ const r=e.request;
 if(r.method!=='GET'||r.mode!=='navigate')return;           // игра не грузит ни одного стороннего ресурса — важны только навигации
 let u; try{u=new URL(r.url)}catch(err){return} if(u.origin!==self.location.origin)return;
 e.respondWith((async()=>{ const c=await caches.open(CACHE), key=docKey(u);
  const hit=await c.match(key,{ignoreSearch:true});
  if(hit){ // офлайн-first: сразу отдаём сохранённую копию, а при наличии сети тихо обновляем её к следующему запуску
   fetch(r).then(res=>{ if(res&&res.ok)return c.put(key,res) }).catch(()=>{});
   return hit }
  try{ const res=await fetch(r); if(res.ok)await c.put(key,res.clone()); return res }
  catch(err){ // сети нет и точного совпадения нет (адрес могли открыть в ином виде): берём сохранённую игру из той же папки
   for(const k of await c.keys()){ if(dirOf(new URL(k.url).pathname)!==dirOf(u.pathname))continue;
    const doc=await c.match(k); if(doc&&(doc.headers.get('content-type')||'').includes('text/html'))return doc }
   return new Response(OFFLINE_PAGE,{status:503,headers:{'content-type':'text/html; charset=utf-8'}}) }
 })().catch(()=>new Response(OFFLINE_PAGE,{status:503,headers:{'content-type':'text/html; charset=utf-8'}})));
});
