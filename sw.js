/* =====================================================================
   桂林市第三中学成绩管理系统 · 轻量 Service Worker
   目标：缓存静态资源，支持 GitHub Pages 离线访问与「安装到桌面」。
   注意：本系统没有任何后端接口，SW 只缓存下面列出的同源静态文件，
        绝不拦截或上传任何业务数据（业务数据全部在浏览器 LocalStorage）。
   ===================================================================== */
const CACHE_NAME='hsgs-static-v2';
const ASSETS=[
  './',
  './index.html',
  './manifest.json',
  './static/chart.umd.min.js',
  './static/html2pdf.bundle.min.js',
  './static/xlsx.full.min.js',
  './static/icon-192.png',
  './static/icon-512.png'
];

self.addEventListener('install',e=>{
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache=>
      // 逐个添加，单个文件缺失不影响其余资源缓存
      Promise.all(ASSETS.map(u=>cache.add(new Request(u,{cache:'reload'})).catch(()=>null)))
    ).then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(
      keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k))
    )).then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;                       // 不处理非 GET
  const url=new URL(req.url);
  if(url.origin!==self.location.origin) return;      // 不代理任何外部请求

  // 页面导航：网络优先，离线时回退到缓存的 index.html（保持 hash 路由可用）
  if(req.mode==='navigate'){
    e.respondWith(
      fetch(req).then(res=>{
        const copy=res.clone();
        caches.open(CACHE_NAME).then(c=>c.put('./index.html',copy)).catch(()=>{});
        return res;
      }).catch(()=>caches.match('./index.html').then(r=>r||caches.match('./')))
    );
    return;
  }
  // 静态资源：缓存优先，未命中再联网并写入缓存
  e.respondWith(
    caches.match(req).then(hit=>hit||fetch(req).then(res=>{
      if(res&&res.ok&&res.type==='basic'){
        const copy=res.clone();
        caches.open(CACHE_NAME).then(c=>c.put(req,copy)).catch(()=>{});
      }
      return res;
    }).catch(()=>hit))
  );
});
