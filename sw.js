// 인터넷이 되면 항상 서버에서 최신 파일을 받아 쓰고(받은 파일은 저장), 안 되면 저장해 둔 파일을 씀
// 파일을 고치면 CACHE 숫자를 올리고, 새 도구 페이지를 만들면 FILES에도 넣기
const CACHE='lbkg-v10';
const FILES=['./','index.html','unit.html','memo.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
const WAIT_MS=4000; // 이 시간 안에 서버 응답이 없으면 저장된 파일을 먼저 보여줌

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));
  self.skipWaiting();
});

self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch',e=>{
  const req=e.request;
  const url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin)return; // 다른 요청은 브라우저가 알아서 처리
  const key=url.origin+url.pathname;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const net=fetch(key,{cache:'no-cache'}).then(res=>{
      // 리다이렉트된 응답은 화면 이동에 바로 못 쓰므로 새 응답으로 감싸기
      if(res.redirected)res=new Response(res.body,{status:res.status,statusText:res.statusText,headers:res.headers});
      if(res.ok)cache.put(key,res.clone());
      return res;
    });
    net.catch(()=>{});
    try{
      return await Promise.race([net,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),WAIT_MS))]);
    }catch(err){
      const hit=await cache.match(key,{ignoreSearch:true});
      return hit||net;
    }
  })());
});
