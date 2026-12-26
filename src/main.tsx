import { createRoot } from 'react-dom/client'
import './ui/base.css'
import App from './App'
import { lib, demo } from '@/data'
import { initialize, notify, blockedProfiles } from '@/state'
import { pref } from '@/state/persistence'
import { setupInstall } from './shell/install'
import { prepareOffline } from './shell/offline'

const root = createRoot(document.getElementById('root')!)
async function boot() {
  setupInstall()
  await initialize(lib, demo)
  root.render(<App />)
  if (pref('reconnect') === 'yes' && !blockedProfiles().includes('private')) {
    void import('./state/cloud')
      .then((m) => m.restoreCloud())
      .catch(() => notify('云同步暂时不可用，可在设置里重试。', 'gold'))
  }
  void prepareOffline()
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
