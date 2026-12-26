import { createRoot } from 'react-dom/client'
import './ui/base.css'
import App from './App'
import { lib, demo } from '@/data'
import { initialize, notify } from '@/state'
import { pref } from '@/state/persistence'
import { setupInstall } from './shell/install'

const root = createRoot(document.getElementById('root')!)
async function boot() {
  setupInstall()
  await initialize(lib, demo)
  root.render(<App />)
  if (pref('reconnect') === 'yes') {
    void import('./state/cloud')
      .then((m) => m.restoreCloud())
      .catch(() => notify('云同步暂时不可用，可在设置里重试。', 'gold'))
  }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', {
        scope: './',
        updateViaCache: 'none',
      })
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller)
            notify('已下载新版，关闭所有 FORMA 页面再打开即可使用。', 'blue')
        })
      })
    } catch {
      notify('离线缓存未启用，在线使用不受影响。', 'gold')
    }
  }
}
void boot().catch(() => {
  root.render(
    <main className="panel stack" style={{ maxWidth: 500, margin: '14vh auto' }}>
      <h1>暂时无法打开 FORMA</h1>
      <p>检查网络连接，重新打开页面。请保留浏览器中的档案数据。</p>
      <button className="btn btn-gold" onClick={() => location.reload()}>
        重新加载
      </button>
    </main>,
  )
})
