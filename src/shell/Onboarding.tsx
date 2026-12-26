import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Timer } from 'lucide-react'
import { startProfile } from '@/lib/onboarding'
import { getPrivate, navigate, notify, replacePrivate, useApp } from '@/state'
import { pref } from '@/state/persistence'
import { Button, Modal, Science, Tag } from '@/ui'
import { today } from '@/lib/time'
import { asStarter, basic, ProfileFields } from './ProfileFields'
import s from './person.module.css'

export default function Onboarding({ close }: { close: () => void }) {
  const { lib } = useApp()
  const [draft, set] = useState(basic)
  const [result, preview] = useState<ReturnType<typeof startProfile>>()
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const existing = getPrivate()
  function calculate() {
    fail('')
    const input = asStarter(draft)
    if (!input) {
      fail('请填写身高、体重、年龄和训练年限。')
      return
    }
    if (input.years > input.age) {
      fail('训练年限不能超过年龄。')
      return
    }
    if (input.goal === '备赛' && input.show && input.show < today()) {
      fail('请选今天或之后的比赛日期。')
      return
    }
    try {
      preview(startProfile(input, lib))
    } catch {
      fail('请核对身高、体重、年龄以及比赛日期的范围。')
    }
  }
  async function save() {
    if (!result || busy) return
    if (
      existing &&
      !confirm(
        '新建将替换本机现有个人档案和照片。' +
          (pref('reconnect') === 'yes' ? '已连接的云端也可能被覆盖。' : '') +
          '建议先在个人设置导出备份。确认替换？',
      )
    )
      return
    setBusy(true)
    try {
      const saving = replacePrivate(result.profile)
      const ok = await saving
      close()
      navigate('dashboard')
      notify(
        ok ? '个人档案已就绪 · ' + result.plan.name : '档案仅保存在当前页面，请导出备份。',
        ok ? 'green' : 'red',
      )
    } catch {
      setBusy(false)
      fail('个人档案保存失败，请检查输入和浏览器存储。')
    }
  }
  return (
    <Modal
      open
      title={result ? '你的起步计划' : '新建个人档案'}
      onClose={() => {
        if (!busy) close()
      }}
    >
      {!result ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            calculate()
          }}
        >
          <div className="between">
            <Tag>
              <Timer size={14} />约 30 秒
            </Tag>
            <small>成人训练 · 可随时修改</small>
          </div>
          <ProfileFields data={draft} set={set} />
          {error && (
            <p role="alert" className="negative">
              {error}
            </p>
          )}
          <Button type="submit" variant="gold">
            生成我的计划
            <ArrowRight />
          </Button>
          <p className={'meta ' + s.privacy}>
            <LockKeyhole size={15} />
            {existing
              ? '已有个人档案。确认替换前，请先备份旧数据。'
              : '档案与体验数据分开，默认仅存此浏览器。记录未加密，同一域名的其他网页可能读到。'}
          </p>
        </form>
      ) : (
        <div className="stack" key="result">
          <div className={s.preview}>
            <div className="between">
              <Tag>{result.person.goal}</Tag>
              <small>每周 {result.planned} 练</small>
            </div>
            <h3>{result.plan.name}</h3>
            <p>{result.why}</p>
            <span className="meta">第 1 天 · {result.plan.days[0].name}</span>
          </div>
          <div>
            <div className="between">
              <h3>首日饮食起点</h3>
              <Tag>{result.target.cycle}</Tag>
            </div>
            <div className={s.kcal}>
              <b className="figure">{result.target.kcal}</b> kcal
            </div>
            <div className={s.macro}>
              <span>蛋白质 {result.target.protein} g</span>
              <span>碳水 {result.target.carbs} g</span>
              <span>脂肪 {result.target.fat} g</span>
            </div>
            {result.target.protected && (
              <p className="gold">已暂停自动热量缺口，建议由运动营养师评估适合你的起点。</p>
            )}
            <Science>
              静息消耗约 {result.target.rmr} kcal，按活动与个人设置估算维持量 {result.target.tdee}{' '}
              kcal。不同训练日会调整碳水。先记录两周，结合均重和训练表现复核。
            </Science>
          </div>
          <div className={s.focus}>
            <h3>优先观察 · {result.focus.priority}</h3>
            <p>{result.focus.action}</p>
            <small>{result.focus.verify}</small>
            <Science>{result.focus.lead}</Science>
          </div>
          {error && (
            <p role="alert" className="negative">
              {error}
            </p>
          )}
          <div className={s.buttons}>
            <Button onClick={() => preview(undefined)} disabled={busy}>
              <ArrowLeft />
              修改
            </Button>
            <Button variant="gold" onClick={() => void save()} disabled={busy}>
              <Check />
              {busy ? '保存中' : existing ? '替换并启用' : '开始使用'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
