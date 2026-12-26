import { useState } from 'react'
import { Check, ChevronRight, CircleCheck, ShieldCheck, Wind } from 'lucide-react'
import { references } from '@/data'
import { addDays, dayLabel } from '@/lib/time'
import { useApp } from '@/state'
import { Card, Done, Gloss, Progress, Science, Tag, Title } from '@/ui'
import { Links } from './Links'
import { RoundTimer } from './RoundTimer'
import type { Cues } from './RoundTimer'
import { practiceHistory, shortDate, toggleCheck } from './records'
import s from './practice.module.css'

const timing: Record<string, Cues> = {
  'vacuum-supine': [
    ['轻收小腹', 2],
    ['自然换气', 3],
    ['松腹', 2],
  ],
  'vacuum-quadruped': [
    ['轻提小腹', 2],
    ['自然换气', 4],
    ['放松', 2],
  ],
  'vacuum-standing': [
    ['轻轻收腹', 2],
    ['站稳换气', 3],
    ['松腹', 2],
  ],
  'vacuum-arm-raise': [
    ['轻收腹抬肘', 2],
    ['自然换气', 3],
    ['落臂松腹', 2],
  ],
  'vacuum-transition': [
    ['摆好脚位', 2],
    ['收腹展臂', 2],
    ['定住换气', 3],
    ['松腹落臂', 2],
  ],
}

function PracticeDays({ days, date }: { days: Set<string>; date: string }) {
  return (
    <div className={s.days}>
      <div className="between">
        <h3>近 14 天练习</h3>
        <small>累计打卡 {days.size} 天</small>
      </div>
      <ol>
        {Array.from({ length: 14 }, (_, i) => addDays(date, i - 13)).map((iso) => {
          const done = days.has(iso)
          const label = dayLabel(iso) + (done ? ' 已练习' : ' 未打卡')
          return (
            <li key={iso} aria-current={date === iso ? 'date' : undefined} aria-label={label} title={label}>
              <span className={done ? s.checked : ''}>{done ? <Check size={15} /> : '·'}</span>
              <small>{shortDate(iso)}</small>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default function Vacuum() {
  const { lib, date, profile, day, brain } = useApp()
  const { ids, days, previous, suggested } = practiceHistory(profile, lib.drills, date)
  const recorded = lib.drills.find((d) => day.completed?.includes(d.id))
  const [choice, select] = useState<string>()
  const stage = lib.drills.find((d) => d.id === choice) ?? recorded ?? suggested
  const done = recorded === stage
  const [heading, cue] = stage.name.split(' · ')
  function check() {
    if (
      recorded &&
      !done &&
      !window.confirm('当天已经打卡「' + recorded.name + '」。改为「' + stage.name + '」？')
    )
      return
    toggleCheck(day, stage.id, ids)
  }
  return (
    <>
      <div className={s.layout}>
        <Card className={s.picker}>
          <Title icon={<Wind size={21} />} sub="按实际打卡天数推荐，能轻松换气再进阶。">
            14 天真空腹
          </Title>
          <div className="between">
            <span className="meta">练习天数</span>
            <b>{Math.min(days.size, 14)} / 14</b>
          </div>
          <Progress
            value={days.size}
            max={14}
            tone={days.size >= 14 ? 'green' : 'gold'}
            label="真空腹打卡天数"
          />
          <div className={s.options} role="group" aria-label="真空腹进阶阶段">
            {lib.drills.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === stage.id}
                onClick={() => select(item.id)}
              >
                <span className={s.index}>{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <strong>{item.name.split(' · ')[0]}</strong>
                  <small>{item.days}</small>
                </span>
                {item === recorded ? (
                  <CircleCheck size={19} className="positive" aria-label="已打卡" />
                ) : item === suggested ? (
                  <Tag>建议</Tag>
                ) : (
                  <ChevronRight size={17} />
                )}
              </button>
            ))}
          </div>
          <p className="meta">此前已练 {previous} 天，每天只选一个阶段。可回到更轻松的姿势，漏练无需补量。</p>
        </Card>
        <Card className={s.lesson}>
          <div className="between">
            <h2>{heading}</h2>
            <Tag tone={done ? 'green' : 'gold'}>{done ? '当日已练' : stage.days}</Tag>
          </div>
          <div>
            <h3 className="gold">{cue}</h3>
            <p>
              <Gloss>{stage.simple}</Gloss>
            </p>
          </div>
          <div>
            <h3>动作与换气</h3>
            <p>
              <Gloss>{stage.technique}</Gloss>
            </p>
          </div>
          <div>
            <h3>练习量与进阶标准</h3>
            <p>
              <Gloss>{stage.progression}</Gloss>
            </p>
          </div>
          <div className={s.safety}>
            <ShieldCheck size={18} />
            <p>
              <Gloss>{stage.safety}</Gloss>
            </p>
          </div>
          {!brain.pause && (
            <>
              <RoundTimer key={stage.id} cues={timing[stage.id]} />
              <div className={s.checkRow}>
                <Done done={done} onClick={check}>
                  {done ? '已完成本阶段练习' : recorded ? '改为打卡当前阶段' : '完成当日练习'}
                </Done>
                <small>{date}</small>
              </div>
            </>
          )}
        </Card>
      </div>
      <Card>
        <PracticeDays days={days} date={date} />
        <Science label="如何使用进阶天数">
          <p>
            14 天是排练示例，按勾选过真空腹练习的日期计数。前四个阶段各安排三次练习，第五阶段从第 13
            次起。能顺畅换气、控制收放时再进阶。跟练只计单次，休息和总量见所选阶段。
          </p>
          <Links
            items={[
              ['腹部收紧动作研究', references['posing/practice'][1]],
              ['AHA 运动与热身', references['posing/practice'][4]],
            ]}
          />
        </Science>
      </Card>
    </>
  )
}
