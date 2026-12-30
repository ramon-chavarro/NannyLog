const shell = ['/', '/app.js','/hours.js','/style.css','/icon.svg','/manifest.webmanifest']
self.addEventListener('install',event=>event.waitUntil(caches.open('shell-v1').then(c=>c.addAll(shell))))
self.addEventListener('fetch',event=>{
  if (shell.includes(new URL(event.request.url).pathname))
    event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)))
})
