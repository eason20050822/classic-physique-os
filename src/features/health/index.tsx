import { useMemo, useRef, useState } from 'react'
import { ExternalLink, FileCheck2 } from 'lucide-react'
import { evidence } from '@/data/evidence'
import { healthLinks, labFlags } from '@/data/health'
import { demoStart } from '@/data/registry'
import { useApp } from '@/state'
import type { LabKey } from '@/types'
import { Card, Gloss, Science } from '@/ui'
import Editor from './Editor'
import Report from './Report'
import Summary, { Alerts } from './Summary'
import Trend from './Trend'
import { primaryMetric, recordDays } from './records'
import type { EditTarget } from './records'
import { windowStart } from './historySeries'
import type { WindowKey } from './historySeries'
import s from './health.module.css'

const safety = evidence.find((item) => item.title === '读数异常先做什么')
const sources = [...healthLinks, ...(safety?.links ?? [])]

function References() {
  return (
    <Card className={s.sources}>
      <div>
        <FileCheck2 size={19} />
        <p>先核对报告的单位和参考区间。没有提醒也不能判定指标正常，有疑问请把原始报告交给医生复核。</p>
      </div>
      <Science label="提醒规则与资料来源">
        <p>参考上限或下限只用于本次记录。未填时，部分指标按成人筛查规则提示。自填区间不会关闭紧急提醒。</p>
        {safety && (
          <p>
            <Gloss>{safety.method}</Gloss>
          </p>
        )}
        <div className={s.links}>
          {sources.map(([label, url]) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              {label}
              <ExternalLink size={14} />
            </a>
          ))}
        </div>
      </Science>
    </Card>
  )
}

export default function Health() {
  const { date, mode, day, profile } = useApp()
  const [editor, edit] = useState<EditTarget>()
  const [selected, setSelected] = useState<string>()
  const [metric, setMetric] = useState<LabKey>()
  const [period, setPeriod] = useState<WindowKey>('all')
  const trend = useRef<HTMLDivElement>(null)
  const reportArea = useRef<HTMLDivElement>(null)
  const records = useMemo(() => recordDays(profile.days, date), [profile.days, date])
  const report = records.find((d) => d.date === selected) ?? records.at(-1) ?? day
  const flags = labFlags(report, profile.person.sex)
  const active = metric ?? flags.find((flag) => flag.urgent)?.key ?? flags[0]?.key ?? primaryMetric(report)
  const start = windowStart(date, period)
  const since = start && mode === 'demo' && start < demoStart ? demoStart : start

  function selectDate(when: string) {
    if (since && when < since) setPeriod('all')
    setSelected(when)
  }
  function show(key: LabKey, when: string) {
    setMetric(key)
    selectDate(when)
    trend.current?.focus({ preventScroll: true })
    trend.current?.scrollIntoView({ block: 'nearest' })
  }
  function saved(key: LabKey, urgent: boolean) {
    if (!editor) return
    const when = editor.date
    edit(undefined)
    setMetric(key)
    selectDate(when)
    if (urgent)
      requestAnimationFrame(() => {
        if (when === date) window.scrollTo({ top: 0, behavior: 'instant' })
        else reportArea.current?.scrollIntoView({ block: 'start' })
      })
  }
  return (
    <div className={'stack ' + s.page}>
      <Alerts />
      <Summary records={records} edit={edit} show={show} metric={active} />
      <div className={s.grid}>
        <div ref={trend} className={s.anchor} role="region" aria-label="指标趋势" tabIndex={-1}>
          <Trend
            records={records}
            metric={active}
            choose={setMetric}
            period={period}
            setPeriod={setPeriod}
            since={since}
            selected={report.date}
            pick={(when) => {
              setMetric(active)
              selectDate(when)
            }}
            edit={edit}
          />
        </div>
        <div ref={reportArea} className={s.anchor}>
          <Report
            records={records}
            report={report}
            metric={active}
            choose={setMetric}
            show={show}
            pick={(when) => {
              selectDate(when)
              const day = records.find((item) => item.date === when)
              setMetric(day?.health?.[active] === undefined ? primaryMetric(day) : active)
            }}
            edit={edit}
          />
        </div>
      </div>
      <References />
      {editor && <Editor target={editor} close={() => edit(undefined)} saved={saved} />}
    </div>
  )
}
