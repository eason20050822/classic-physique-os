import { lazy, Suspense, useState } from 'react'
import {
  ArrowUpRight,
  BookOpenCheck,
  BrainCircuit,
  CalendarDays,
  ChevronRight,
  Download,
  Dumbbell,
  MonitorSmartphone,
  PenLine,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { Button, Card, Modal, Science, Segments, Tag, Title } from '@/ui'
import {
  useApp,
  applyPhase,
  editProfile,
  exportBackup,
  navigate,
  notify,
  openOnboarding,
  setMode,
  setPro,
} from '@/state'
import { openChat } from '@/state/overlays'
import { useInstall, install } from '@/shell/install'
import { useOffline, refreshOffline } from '@/shell/offline'
import { ProfileFields, asStarter, startingValues } from '@/shell/ProfileFields'
import { startProfile } from '@/lib/onboarding'
import { scheduleProgram } from '@/lib/schedule'
import { getDay } from '@/lib/time'
import { pref, remember } from '@/state/persistence'
import { cloudPayload } from '@/state/photos'
import Backups from './Backups'
import s from './settings.module.css'
const CloudPanel = lazy(() => import('./CloudPanel'))

function Edit({ close }: { close: () => void }) {
  const { profile, lib, date, brain } = useApp()
  const original = profile.person
  const [input, set] = useState(() => startingValues(original))
  const [auto, check] = useState(false)
  const [error, fail] = useState('')
  function update() {
    const data = asStarter(input)
    if (!data || data.years > data.age) {
      fail('请复核身高、体重和训练年限。')
      return
    }
    try {
      const { person } = startProfile(data, lib, original.start)
      const result = editProfile((p) => {
        const oldGoal = p.person.goal
        if (oldGoal !== person.goal) applyPhase(p, date, person.phase)
        const start = getDay(p, p.person.start)
        if (person.weight !== original.weight || person.bodyFat !== original.bodyFat) {
          if (person.weight !== original.weight) start.weight = person.weight
          if (person.bodyFat !== original.bodyFat) start.bodyFat = person.bodyFat
          if (!p.days.includes(start)) p.days.push(start)
        }
        p.person = {
          ...person,
          targets: p.person.targets,
          phase: p.person.phase,
          programId: p.person.programId,
        }
        if (auto) scheduleProgram(p, lib, date, person.programId)
      })
      if (result) {
        close()
        notify('个人参数已更新')
      } else fail('请核对比赛日、计划和资料范围。')
    } catch {
      fail('请核对输入，比赛日不能早于起始日。')
    }
  }
  return (
    <Modal open title="编辑档案" onClose={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          update()
        }}
      >
        <p className="meta">
          起始数据对应 {original.start}。更新当天数值请用快速记录。个人参数会参与历史估算。
        </p>
        <ProfileFields data={input} set={set} editing start={original.start} />
        {input.goal !== original.goal && <p className="gold">保存后会按新目标切换 {date} 起的训练阶段。</p>}
        <label className={s.checkbox}>
          <input type="checkbox" checked={auto} onChange={(e) => check(e.target.checked)} />
          按新参数重新推荐并从 {date} 启用计划
        </label>
        <small>未勾选时保留「{brain.plan.name}」。重新启用时保留以往已完成的训练组。</small>
        {error && (
          <p role="alert" className="negative">
            {error}
          </p>
        )}
        <Button variant="gold" type="submit">
          <Save />
          保存档案
        </Button>
      </form>
    </Modal>
  )
}
function Identity() {
  const { profile, mode, brain, date, hasPrivate } = useApp()
  const [editing, set] = useState(false)
  const person = profile.person
  return (
    <div className="stack">
      <Card>
        <Title
          icon={<UserRound size={20} />}
          action={
            <Button className="small" onClick={() => set(true)}>
              <PenLine />
              编辑档案
            </Button>
          }
        >
          基本信息
        </Title>
        <div className="stack">
          <div className={s.stats}>
            {[
              [person.height + ' cm', '身高'],
              [brain.weight + ' kg', '最近体重'],
              [person.age + ' 岁', '年龄'],
              [person.years + ' 年', '训练年限'],
              [person.frequency + ' 天', '每周可训练'],
              [person.goal, '当前目标'],
            ].map(([value, label]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div>
            <button className={s.link} onClick={() => navigate('programs')}>
              <Dumbbell size={18} />
              <span>
                训练计划<b>{brain.plan.name}</b>
              </span>
              <ChevronRight size={17} />
            </button>
            <button className={s.link} onClick={() => navigate('physique')}>
              <CalendarDays size={18} />
              <span>
                {date} · {brain.phase}
                <b>{person.goal === '备赛' ? '比赛日 ' + person.show : '查看形体目标'}</b>
              </span>
              <ChevronRight size={17} />
            </button>
          </div>
          {mode === 'demo' ? (
            <>
              <p>这是虚构的 16 周赛季，你可以自由修改。要开始记录自己的进度，请启用独立的个人档案。</p>
              <Button variant="gold" onClick={() => setMode('private')}>
                {hasPrivate ? '切换到个人档案' : '新建个人档案'}
              </Button>
            </>
          ) : (
            <div className="row">
              <Button onClick={() => setMode('demo')}>切换到体验模式</Button>
              <Button variant="outline" onClick={openOnboarding}>
                重新建档
              </Button>
            </div>
          )}
        </div>
      </Card>
      {editing && <Edit close={() => set(false)} />}
    </div>
  )
}
function Preferences() {
  const { pro } = useApp(),
    pwa = useInstall()
  const offline = useOffline()
  return (
    <div className="stack">
      <Card>
        <Title icon={<BookOpenCheck size={20} />}>解读视角</Title>
        <div className="stack">
          <Segments
            label="默认视角"
            items={[
              { value: 'simple', label: '小白秒懂版' },
              { value: 'pro', label: '专业科学版' },
            ]}
            value={pro ? 'pro' : 'simple'}
            onChange={(v) => setPro(v === 'pro')}
          />
          <div>
            <p>每条建议先告诉你接下来怎么做。点「专业依据」可以了解原因，切到专业版会默认展开说明。</p>
            <Science>术语词典可通过悬停、点按或键盘聚焦调用。全站搜索支持中英文词条和组合短语。</Science>
          </div>
          <Button variant="outline" onClick={() => navigate('sources')}>
            查看术语与算法依据
            <ArrowUpRight />
          </Button>
        </div>
      </Card>
      <Card>
        <Title icon={<MonitorSmartphone size={20} />}>安装与离线</Title>
        <div className="stack">
          <p role="status" className={offline.state === 'ready' ? 'positive' : undefined}>
            {offline.text}
          </p>
          {offline.state !== 'unavailable' && offline.state !== 'waiting' && (
            <Button
              variant="outline"
              disabled={offline.state === 'loading'}
              onClick={() => void refreshOffline()}
            >
              {offline.state === 'incomplete'
                ? '补齐缓存'
                : offline.state === 'failed'
                  ? '重试缓存'
                  : '检查更新'}
            </Button>
          )}
          {pwa === 'installed' && <small>已在独立应用窗口运行。</small>}
          {pwa === 'installable' ? (
            <Button onClick={() => void install()}>
              <Download />
              安装 FORMA
            </Button>
          ) : pwa === 'browser' ? (
            <small>
              在支持安装的浏览器中使用「安装应用」或「添加到主屏幕」。在 iPhone 上可通过 Safari
              的分享菜单添加。
            </small>
          ) : null}
        </div>
      </Card>
      <Card>
        <Title icon={<BrainCircuit size={20} />} action={<Tag tone="green">本地可用</Tag>}>
          智能教练
        </Title>
        <div className="stack">
          <p>训练与饮食建议由本地规则给出。想自由提问，可选用自己的 OpenAI 或 Gemini 中转服务。</p>
          <div className="row">
            <Button onClick={() => navigate('coach')}>查看本地周报</Button>
            <Button variant="outline" onClick={openChat}>
              进阶教练对话
              <ArrowUpRight />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
const choices = [
  { value: 'profile', label: '档案' },
  { value: 'backup', label: '备份与迁移' },
  { value: 'cloud', label: '云同步' },
  { value: 'options', label: '使用偏好' },
] as const
type Tab = (typeof choices)[number]['value']
export default function Settings() {
  const { param } = useApp()
  const initial = choices.find((c) => c.value === param)?.value ?? 'profile'
  return <SettingsPage key={param} initial={initial} />
}
function SettingsPage({ initial }: { initial: Tab }) {
  const { profile, mode } = useApp()
  const [tab, switchTo] = useState<Tab>(initial)
  const [includePhotos, setIncludePhotos] = useState(() => pref('backupPhotos') !== 'no')
  const saveBackup: typeof exportBackup = (data, from) =>
    exportBackup(includePhotos ? data : cloudPayload(data), from)
  function togglePhotos(value: boolean) {
    setIncludePhotos(value)
    if (!remember('backupPhotos', value ? 'yes' : 'no'))
      notify('设备未能记住照片选项，本次仍会按当前选择导出。', 'red')
  }
  return (
    <div className="stack">
      <div className={s.intro}>
        <div className={s.monogram}>
          <UserRound size={26} />
        </div>
        <div className={s.name}>
          <h2>{profile.person.name}</h2>
          <p className="meta">
            {mode === 'demo' ? '体验模式 · 16 周模拟赛季' : '个人模式 · ' + profile.days.length + ' 天记录'}
            {!includePhotos && <span className="gold"> · 导出不含照片</span>}
          </p>
        </div>
        <Button variant="outline" onClick={() => saveBackup(profile, mode)}>
          <Download />
          导出 JSON
        </Button>
      </div>
      <div className={s.switch}>
        <Segments<Tab> label="设置类别" value={tab} items={choices} onChange={switchTo} />
      </div>
      <div className={s.layout}>
        {tab === 'profile' && <Identity />}
        {tab === 'backup' && (
          <Backups includePhotos={includePhotos} togglePhotos={togglePhotos} saveBackup={saveBackup} />
        )}
        {tab === 'cloud' && (
          <Suspense fallback={<p className="muted">正在读取连接状态</p>}>
            <CloudPanel saveBackup={saveBackup} />
          </Suspense>
        )}
        {tab === 'options' && <Preferences />}
        <aside className="stack">
          <Card>
            <Title icon={<ShieldCheck size={20} />}>数据与隐私</Title>
            <div className="stack">
              <p className="meta">记录默认存在此设备。清理浏览器或换手机前，请先导出一份带照片的备份。</p>
              <p className="meta">
                本机档案与备份没有单独加密。共享设备上请使用独立的浏览器用户，妥善保管导出文件。
              </p>
              <p className="meta">
                同步只连接你选定的 Supabase 项目。AI 问答默认关闭，开启后可逐次选择发送范围。
              </p>
              <button className={s.link} onClick={() => switchTo(tab === 'backup' ? 'cloud' : 'backup')}>
                {tab === 'backup' ? '设置云同步' : '管理备份'}
                <ChevronRight size={16} />
              </button>
              <button className={s.link} onClick={openChat}>
                进阶教练对话
                <ArrowUpRight size={16} />
              </button>
            </div>
          </Card>
          <p className="meta">
            FORMA 适用于成年人的训练记录与运动教育。估算结果和训练提示不能替代医护评估。
            <a href="https://github.com/eason20050822/classic-physique-os" target="_blank" rel="noreferrer">
              项目文档 ↗
            </a>
          </p>
        </aside>
      </div>
    </div>
  )
}
