import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const assets = (await readdir('dist', { recursive: true, withFileTypes: true })).filter(
  (d) => d.isFile() && !['sw.js', '_headers', '.nojekyll'].includes(d.name),
)
const names = assets
  .map((a) => (a.parentPath + '/' + a.name).replaceAll('\\', '/').replace(/^dist\//, './'))
  .sort()
const hash = createHash('sha256')
for (const name of names) hash.update(name).update(await readFile('dist/' + name))
const key = 'forma-' + hash.digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  `
const PREFIX='forma@'+self.registration.scope+'@'
const CACHE=PREFIX+${JSON.stringify(key)}
const files=${JSON.stringify(names)}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const names=await caches.keys()
  await Promise.all(names.filter(n=>n.startsWith(PREFIX)&&n!==CACHE).map(n=>caches.delete(n)))
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
  const path='./'+url.pathname.slice(new URL(self.registration.scope).pathname.length)
  const file=e.request.mode==='navigate'?'./index.html':path
  if(!files.includes(file))return
  e.respondWith(caches.open(CACHE).then(async c=>(await c.match(file))||fetch(e.request)))
})
`,
)
console.log('Offline cache', key, names.length, 'files')
