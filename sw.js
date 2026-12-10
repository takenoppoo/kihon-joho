/* 基本情報サイト：アプリ用の入れ物。更新したら VER の数字を増やすと、古い保存が消えます */
var VER='kihon-v30',CORE=['./','index.html','style.css','app.js','calc.js','audio/manifest.js','site.webmanifest','sync_config.js','data_bundle_1.js','data_bundle_2.js','data_bundle_3.js','data_bundle_4.js','icon-192.png','icon-512.png','icon-maskable.png','apple-touch-icon.png','favicon-32.png'].concat([]);
self.addEventListener('install',function(e){e.waitUntil(caches.open(VER).then(function(c){return Promise.all(CORE.map(function(u){return c.add(u).catch(function(){})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==VER}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  var r=e.request;if(r.method!=='GET')return;var u=new URL(r.url);if(u.origin!==location.origin)return;
  var media=/\.(mp3|wav|png|jpg|svg|pdf)$/i.test(u.pathname)&&u.pathname.indexOf('manifest')<0;
  if(media){ /* 音声・図：一度見たら保存して、すぐ出す */
    e.respondWith(caches.match(r).then(function(h){return h||fetch(r).then(function(res){if(res&&res.status===200){var cp=res.clone();caches.open(VER).then(function(c){c.put(r,cp)})}return res})}));return}
  /* ページ・問題データ：まずネットで最新を取り、つながらないときは保存したものを使う */
  e.respondWith(fetch(r).then(function(res){if(res&&res.status===200){var cp=res.clone();caches.open(VER).then(function(c){c.put(r,cp)})}return res}).catch(function(){return caches.match(r).then(function(h){return h||(r.mode==='navigate'?caches.match('index.html'):Response.error())})}));
});
