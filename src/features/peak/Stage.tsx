import { useState } from 'react'
import { ChevronDown, ChevronRight, ClipboardCheck, ShieldAlert } from 'lucide-react'
import { references } from '@/data'
import { useApp } from '@/state'
import type { StageTask } from '@/types'
import { Card, Done, Gloss, Progress, Science, Tag, Title } from '@/ui'
import { Links } from './Links'
import { checklist, stageHistory, toggleCheck } from './records'
import s from './practice.module.css'

const practiceTasks = new Set(['stage-posing-order', 'stage-warm-up', 'stage-pump'])

function Step({ item, previous }: { item: StageTask; previous?: string }) {
  const { day, brain } = useApp()
  const safety = item.id === 'stage-readiness'
  const [open, setOpen] = useState(safety || item.when === '舞台上色' || item.when === '后台热身')
  const blocked = brain.pause && practiceTasks.has(item.id)
  const done = !!day.completed?.includes(item.id)
  const title = (
    <span className={s.taskLabel}>
      <span>{item.task}</span>
      {previous && (
        <small>
          {done ? '前次确认' : '最近确认'} <time dateTime={previous}>{previous}</time>
        </small>
      )}
    </span>
  )
  return (
    <div className={s.task}>
      <div className={s.taskHead}>
        {blocked ? (
          <p className={s.blocked}>
            <ShieldAlert size={19} />
            {title} · {done ? '已记，暂停练习' : '已暂停'}
          </p>
        ) : (
          <Done done={done} onClick={() => toggleCheck(day, item.id)}>
            {title}
          </Done>
        )}
        {!blocked && !safety && (
          <button
            type="button"
            aria-label={(open ? '收起' : '查看') + item.task + '详情'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown size={18} />
          </button>
        )}
      </div>
      {!blocked && open && (
        <p className={s.detail}>
          <Gloss>{item.detail}</Gloss>
        </p>
      )}
    </div>
  )
}

export default function Stage() {
  const { day, date, lib, profile } = useApp()
  const groups = checklist(lib.stageTasks, day.completed)
  const season = stageHistory(profile, lib.stageTasks, date)
  const count = groups.reduce((n, group) => n + group.count, 0)
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      groups.findIndex((g) => g.count < g.items.length),
    ),
  )
  const group = groups[index]
  const labels = [...new Set(group.items.map((task) => task.when))]
  const [rules, , skin, sunless, , fluids] = references['posing/practice']
  return (
    <div className={s.layout}>
      <Card className={s.picker}>
        <Title icon={<ClipboardCheck size={20} />} sub={'打卡保存在 ' + date + '，可切换日期复查。'}>
          舞台准备
        </Title>
        <div className={s.season}>
          <div className="between">
            <strong>本赛季已确认</strong>
            <b className="gold">
              {season.count} / {lib.stageTasks.length}
            </b>
          </div>
          <Progress label="本赛季舞台清单确认进度" value={season.count} max={lib.stageTasks.length} />
          <small>
            {season.through < season.start
              ? '赛季从 ' + season.start + ' 开始'
              : season.start + ' 至 ' + season.through + '，每项只计一次。'}
          </small>
        </div>
        <div className="between">
          <span>当日已确认</span>
          <b>
            {count} / {lib.stageTasks.length}
          </b>
        </div>
        <Progress
          label="当日舞台清单确认进度"
          value={count}
          max={lib.stageTasks.length}
          tone={count === lib.stageTasks.length ? 'green' : 'blue'}
        />
        <div className={s.options} role="group" aria-label="清单分组">
          {groups.map((item, i) => (
            <button type="button" key={item.name} aria-pressed={index === i} onClick={() => setIndex(i)}>
              <span className={s.index}>{String(i + 1).padStart(2, '0')}</span>
              <span>
                <strong>{item.name}</strong>
                <small>
                  已确认 {item.count} / {item.items.length}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
        <p className="meta">按本场赛程核对。油彩提前试用，充血热身可跳过，有不适先找现场医护。</p>
        <Science label="赛事与安全依据">
          <Links
            items={[
              ['IFBB Pro 规程', rules],
              ['AAD 外用产品试用', skin],
              ['FDA 舞台美黑防护', sunless],
              ['NATA 运动补液', fluids],
            ]}
          />
        </Science>
      </Card>
      <Card>
        <Title
          sub="勾选确认，展开查看具体做法。"
          action={
            <Tag tone={group.count === group.items.length ? 'green' : 'muted'}>
              {group.count} / {group.items.length}
            </Tag>
          }
        >
          {group.name}
        </Title>
        {labels.map((when) => (
          <div key={when} className={s.timeGroup}>
            <h3>{when}</h3>
            {group.items
              .filter((task) => task.when === when)
              .map((task) => (
                <Step key={task.id} item={task} previous={season.prior.get(task.id)} />
              ))}
          </div>
        ))}
      </Card>
    </div>
  )
}
