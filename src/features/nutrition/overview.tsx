import { useState } from 'react'
import { Calculator, Droplets, Flame, Pencil, Plus, Trash2 } from 'lucide-react'
import { energy, nutrients } from '@/lib/diet'
import { macroKeys } from '@/lib/mealPlan'
import { clamp, fmt, round, signed } from '@/lib/time'
import { editDay, notify, patchDay, useApp } from '@/state'
import { dayTypes, MacroSchema } from '@/types'
import type { Intake, Macros, Target } from '@/types'
import { Button, Card, Insight, Modal, Num, Progress, Tag, Term } from '@/ui'
import { Basis, Confirm, nutrientText } from './shared'
import type { Decision } from './shared'
import s from './nutrition.module.css'

function EnergyDial({ intake, target }: { intake?: Intake; target: Target }) {
  const n = intake?.kcal
  const fill = clamp((n ?? 0) / target.kcal, 0, 1)
  const diff = n === undefined ? undefined : Math.round(n - target.kcal)
  const caption =
    diff === undefined
      ? '等待记录'
      : diff === 0
        ? '接近目标'
        : (diff > 0 ? '超出 ' : '剩余 ') + Math.abs(diff) + ' kcal'
  return (
    <div
      className={s.dial}
      role="img"
      aria-label={'已摄入 ' + fmt(n, 0) + ' 千卡，目标 ' + target.kcal + ' 千卡，' + caption}
    >
      <div className={s.dialPlot}>
        <svg viewBox="0 0 180 162" aria-hidden="true">
          <circle
            cx="90"
            cy="90"
            r="78"
            fill="none"
            stroke="var(--line)"
            strokeWidth="10"
            pathLength="360"
            strokeDasharray="272 360"
            strokeLinecap="round"
            transform="rotate(134 90 90)"
          />
          {fill > 0 && (
            <circle
              cx="90"
              cy="90"
              r="78"
              fill="none"
              stroke="var(--gold)"
              strokeWidth="10"
              pathLength="360"
              strokeDasharray={272 * fill + ' 360'}
              strokeLinecap="round"
              transform="rotate(134 90 90)"
            />
          )}
          {Array.from({ length: 25 }, (_, i) => (
            <path
              key={i}
              d={'M90 22v' + (i % 6 === 0 ? 6 : 3)}
              transform={'rotate(' + (-136 + (i * 272) / 24) + ' 90 90)'}
              stroke={i / 24 <= fill && fill > 0 ? 'var(--gold)' : 'var(--border)'}
              strokeWidth="1.5"
            />
          ))}
        </svg>
        <div className={s.dialText}>
          <span className="meta">摄入 kcal</span>
          <span className="figure">{fmt(n, 0)}</span>
          <span className="meta">目标 {target.kcal}</span>
        </div>
      </div>
      <span className={s.dialCaption}>{caption}</span>
    </div>
  )
}

function WaterEditor({ close }: { close: () => void }) {
  const { day } = useApp()
  const [ml, setMl] = useState<number | undefined>(
    day.water === undefined ? undefined : round(day.water * 1000),
  )
  const [remove, setRemove] = useState(false)
  if (remove)
    return (
      <Confirm
        close={() => setRemove(false)}
        value={{
          title: '清除饮水记录？',
          body: '当天饮水量将恢复为未记录，巅峰周对应实测也会清空。',
          accept: '确认清除',
          submit: () => {
            if (
              !editDay((d) => {
                delete d.water
              })
            )
              return false
            notify('饮水记录已清除')
            close()
            return true
          },
        }}
      />
    )
  return (
    <Modal open title="修改饮水量" onClose={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (ml === undefined || !Number.isFinite(ml)) return
          if (patchDay({ water: ml / 1000 })) {
            notify('当天饮水量已改为 ' + ml + ' ml')
            close()
          }
        }}
      >
        <Num label="当天累计饮用液体" unit="ml" value={ml} min={0} max={20000} required onChange={setMl} />
        <p className="meta">填写当天喝下的总量。会同步更新巅峰周的饮水实测。</p>
        <div className={s.actions}>
          {day.water !== undefined && (
            <Button variant="ghost" onClick={() => setRemove(true)}>
              <Trash2 />
              清除
            </Button>
          )}
          <Button variant="gold" type="submit">
            保存饮水量
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Water() {
  const {
    day,
    brain: { intake, target },
  } = useApp()
  const [open, setOpen] = useState(false)
  const add = (ml: number) => {
    const after = round((day.water ?? 0) + ml / 1000, 4)
    if (after > 20) {
      notify('超出可记录范围，请核对饮水总量和单位。', 'gold')
      return
    }
    if (patchDay({ water: after })) notify('已记饮水 ' + ml + ' ml，累计 ' + after + ' L')
  }
  return (
    <div className={s.water}>
      <div className="between">
        <h3 className={s.iconHeading}>
          <Droplets size={18} /> 饮水
        </h3>
        <Button className={'small ' + s.editWater} variant="ghost" onClick={() => setOpen(true)}>
          <Pencil />
          修改水量
        </Button>
      </div>
      <div className={'between ' + s.waterActions}>
        <span className={s.waterNum}>
          <span className="figure">{day.water === undefined ? '—' : round(day.water, 3)}</span>
          <small> / {target.water} L</small>
        </span>
        <div>
          {[250, 500].map((ml) => (
            <Button key={ml} aria-label={'记录饮水 ' + ml + ' 毫升'} onClick={() => add(ml)}>
              +{ml} ml
            </Button>
          ))}
        </div>
      </div>
      <Progress label="饮用液体参考值" value={day.water ?? 0} max={target.water} tone="blue" />
      <div className={s.minerals}>
        {(['fiber', 'sodium', 'potassium'] as const).map((k) => (
          <div key={k}>
            <span className="meta">{nutrientText[k].name}</span>
            <div>
              <span className="figure">{fmt(intake?.[k], k === 'fiber' ? 1 : 0)}</span>{' '}
              <small>{nutrientText[k].unit}</small>
            </div>
            <span className="meta">
              {k === 'sodium' ? '参考界值 ' : k === 'fiber' ? '目标 ' : '参考 '}
              {target[k]}
            </span>
          </div>
        ))}
      </div>
      {open && <WaterEditor key={day.water} close={() => setOpen(false)} />}
    </div>
  )
}

function SummaryDialog({ close }: { close: () => void }) {
  const {
    brain: { intake },
    day,
  } = useApp()
  const [values, setValues] = useState<Partial<Macros>>(() =>
    intake ? Object.fromEntries(nutrients.map((k) => [k, round(intake[k], 2)])) : {},
  )
  const [decision, ask] = useState<Decision>()
  const parsed = MacroSchema.safeParse(values)
  const save = (macros: Macros) => {
    if (!patchDay({ meals: [], macros })) return false
    notify('已按全天汇总记录 ' + Math.round(energy(macros)) + ' kcal')
    close()
    return true
  }
  if (decision) return <Confirm value={decision} close={() => ask(undefined)} />
  return (
    <Modal title="全天汇总" open onClose={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!parsed.success) return
          if (day.meals.length) {
            ask({
              title: '用汇总替换逐餐记录？',
              body:
                '将删除当天 ' + day.meals.length + ' 项实吃明细，改用这份汇总计算摄入。当天计划和饮水不变。',
              accept: '确认替换',
              submit: () => save(parsed.data),
            })
          } else save(parsed.data)
        }}
      >
        <div>
          <h3 className="between">
            全天实际摄入{' '}
            <span className="gold">{parsed.success ? Math.round(energy(parsed.data)) : '—'} kcal</span>
          </h3>
          <p className="meta">
            {day.meals.length
              ? '已填入逐餐合计。改用汇总会清除实吃明细，保留计划和饮水。'
              : '填写全天合计，六项都需要有记录。热量由蛋白质、碳水和脂肪换算。'}
          </p>
        </div>
        <div className={s.formGrid}>
          {nutrients.map((k) => (
            <Num
              key={k}
              label={nutrientText[k].name}
              unit={nutrientText[k].unit}
              min={0}
              max={nutrientText[k].max}
              required
              value={values[k]}
              onChange={(n) => setValues({ ...values, [k]: n })}
            />
          ))}
        </div>
        <div className={s.actions}>
          {day.macros && !day.meals.length && (
            <Button
              variant="ghost"
              onClick={() =>
                ask({
                  title: '清除全天汇总？',
                  body: '当天饮食将恢复为未记录。计划和饮水保留。',
                  accept: '清除汇总',
                  submit: () => {
                    if (
                      !editDay((d) => {
                        delete d.macros
                      })
                    )
                      return false
                    notify('已清除全天汇总')
                    close()
                    return true
                  },
                })
              }
            >
              <Trash2 />
              清除汇总
            </Button>
          )}
          <Button variant="gold" type="submit">
            {day.meals.length ? '改用全天汇总' : '保存汇总'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Cycle() {
  const { brain, day, lib } = useApp()
  const { target, phase, session, dayType } = brain
  const mandatory =
    phase === '巅峰周' && !session.items.length && lib.peakPlan.some((p) => p.offset === -brain.daysLeft)
  const explain = target.protected
    ? '保护模式已暂停自动减脂。'
    : phase === '巅峰周'
      ? '巅峰周按赛程调节碳水，不再叠加训练日差异。'
      : phase === '恢复'
        ? '恢复期采用平衡分配。'
        : target.cycle === '高碳'
          ? '腿和全身日多安排一些主食。'
          : target.cycle === '低碳'
            ? '休息日下调主食，蛋白质照常安排。'
            : '常规训练日按阶段目标安排主食。'
  return (
    <div className={s.cycle}>
      <div className={s.cycleSettings}>
        <div className="row">
          <Tag>
            {phase} · {target.cycle}
          </Tag>
          <select
            aria-label="训练日类型"
            disabled={mandatory}
            value={mandatory ? '' : (day.dayType ?? '')}
            onChange={(e) => {
              const value = dayTypes.find((t) => t === e.target.value)
              if (patchDay({ dayType: value }))
                notify((value ? '已切换为' + value + '日' : '已跟随训练计划') + '，原餐单和实吃保持不变。')
            }}
          >
            <option value="">{mandatory ? '赛前休息' : '跟随计划 · ' + session.type + '日'}</option>
            {dayTypes.map((type) => (
              <option value={type} key={type}>
                {type}日
              </option>
            ))}
          </select>
        </div>
        <span className="meta">{explain}</span>
      </div>
      <Basis topic="日消耗与碳循环" label="目标怎么算">
        <p className="gold">
          {dayType}日 · <Term>RMR</Term> {target.rmr} kcal · <Term>TDEE</Term> {target.tdee} kcal ·
          目标比维持热量 {signed(target.kcal - target.tdee, 0)} kcal
        </p>
        <p>
          切换日类型会同步当天训练和热量目标，原课表动作、餐单与实吃记录保留。需要匹配新目标时请重新生成餐单。
        </p>
      </Basis>
      <Basis topic="饮水、钠钾与巅峰周" label="饮水与钠钾" />
    </div>
  )
}

export function Overview({ addFood }: { addFood: () => void }) {
  const { brain, day } = useApp()
  const { intake, target } = brain
  const [summary, setSummary] = useState(false)
  const concern = brain.alerts.find((a) => a.to === 'nutrition')
  return (
    <>
      <Card className={s.overview}>
        <div className={s.overviewHead}>
          <div className="row">
            <h2 className={s.iconHeading}>
              <Flame size={20} />
              实际摄入
            </h2>
            <Tag tone={intake ? 'green' : 'muted'}>
              {day.meals.length
                ? '已记 ' + new Set(day.meals.map((m) => m.meal)).size + ' 餐'
                : day.macros
                  ? '按汇总'
                  : '未记录'}
            </Tag>
          </div>
          <div className={s.logActions}>
            <Button variant="ghost" onClick={() => setSummary(true)}>
              <Calculator />
              全天汇总
            </Button>
            <Button variant="gold" onClick={addFood}>
              <Plus />
              记食物
            </Button>
          </div>
        </div>
        <div className={s.readings}>
          <div className={s.mainStats}>
            <EnergyDial intake={intake} target={target} />
            <div className={s.meters}>
              {macroKeys.map((k) => {
                const n = intake?.[k]
                const extra = n === undefined ? 0 : round(n - target[k])
                const { name, tone } = nutrientText[k]
                return (
                  <div
                    key={k}
                    title={
                      n === undefined ? '尚无记录' : (extra > 0 ? '超出 ' : '剩余 ') + Math.abs(extra) + ' g'
                    }
                  >
                    <div className={s.meterValue}>
                      <span>{name}</span>
                      <span>
                        <strong className="figure">{fmt(n, 0)}</strong>
                        <small> / {target[k]} g</small>
                      </span>
                    </div>
                    <Progress
                      label={name + ' · 已记 ' + fmt(n) + ' g，目标 ' + target[k] + ' g'}
                      value={n ?? 0}
                      max={target[k]}
                      tone={tone}
                    />
                  </div>
                )
              })}
            </div>
          </div>
          <Water />
        </div>
        <Cycle />
      </Card>
      {concern && <Insight advice={concern} />}
      {summary && <SummaryDialog key={JSON.stringify(intake)} close={() => setSummary(false)} />}
    </>
  )
}
