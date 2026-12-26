import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const assets = (await readdir('dist', { recursive: true, withFileTypes: true })).filter(
  (d) => d.isFile() && !['sw.js', '_headers', '.nojekyll'].includes(d.name),
)
const names = assets
  .map((a) => (a.parentPath + '/' + a.name).replaceAll('\\', '/').replace(/^dist\//, './'))
  .sort()
const hash = createHash('sha256').update(await readFile(new URL(import.meta.url)))
const checksums = {}
for (const name of names) {
  const file = await readFile('dist/' + name)
  hash.update(name).update(file)
  checksums[name] = 'sha256-' + createHash('sha256').update(file).digest('base64')
}
const key = 'forma-' + hash.digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  `
const PREFIX='forma@'+self.registration.scope+'@'
const CACHE=PREFIX+${JSON.stringify(key)}
const files=${JSON.stringify(names)}
const checksums=${JSON.stringify(checksums)}
const fetchFiles=(cache,paths)=>cache.addAll(paths.map(path=>new Request(new URL(path,self.registration.scope),{
  integrity:checksums[path],
  cache:path.startsWith('./assets/')?'default':'reload'
})))
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE)
  try{await fetchFiles(c,files)}catch(error){
    if(!(await c.keys()).length)await caches.delete(CACHE)
    throw error
  }
})()))
self.addEventListener('message',e=>{
  if(e.data==='forma:claim'&&e.source?.url?.startsWith(self.registration.scope)){
    e.waitUntil(self.clients.claim())
    return
  }
  if(!e.ports[0]||!['forma:status','forma:repair'].includes(e.data))return
  e.waitUntil((async()=>{
    const cache=await caches.open(CACHE)
    const present=new Set((await cache.keys()).map(req=>req.url))
    const missing=files.filter(path=>!present.has(new URL(path,self.registration.scope).href))
    if(e.data==='forma:repair'&&missing.length)await fetchFiles(cache,missing)
    e.ports[0].postMessage({total:files.length,missing:e.data==='forma:repair'?0:missing.length})
  })().catch(()=>e.ports[0].postMessage({error:true})))
})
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
