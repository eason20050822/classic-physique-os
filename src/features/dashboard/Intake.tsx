import { ChevronRight } from 'lucide-react'
import { energy } from '@/lib/diet'
import { navigate, useApp } from '@/state'
import type { Intake } from '@/types'
import { Button, Card, Progress, Title } from '@/ui'
import styles from './charts.module.css'

const macros = [
  { key: 'protein', label: '蛋白质', tone: 'blue' },
  { key: 'carbs', label: '碳水', tone: 'gold' },
  { key: 'fat', label: '脂肪', tone: 'green' },
] as const
const amount = (v: number | undefined) => (v === undefined ? '—' : Math.round(v).toLocaleString('zh-CN'))

function EnergyRing({ intake }: { intake?: Intake }) {
  const parts = macros
    .map(({ key, label, tone }) => {
      const kcal = intake ? energy({ protein: 0, carbs: 0, fat: 0, [key]: intake[key] }) : 0
      return { key, label, tone, kcal }
    })
    .filter((m) => m.kcal > 0)
  const total = parts.reduce((sum, m) => sum + m.kcal, 0)
  const gap = parts.length > 1 ? 0.95 : 0
  const legend = parts.map((m) => m.label + '占 ' + Math.round((100 * m.kcal) / total) + '%').join('，')
  const description = intake
    ? '已摄入 ' + amount(intake.kcal) + ' 千卡' + (legend ? '，' + legend : '')
    : '尚未记录饮食'
  return (
    <div className={styles.donut}>
      <svg viewBox="0 0 120 120" role="img" aria-label={description}>
        <title>{description}</title>
        <g transform="rotate(-90 60 60)" fill="none" strokeWidth="10.5">
          {!parts.length && <circle cx="60" cy="60" r="54" stroke="var(--line)" />}
          {parts.map(({ key, tone, kcal }, i) => {
            const before = parts.slice(0, i).reduce((n, m) => n + m.kcal, 0)
            const share = (100 * kcal) / total
            const space = Math.min(gap, share * 0.3)
            return (
              <circle
                key={key}
                cx="60"
                cy="60"
                r="54"
                pathLength="100"
                stroke={'var(--' + tone + ')'}
                strokeDasharray={share - space + ' 100'}
                strokeDashoffset={-((100 * before) / total + space / 2)}
              />
            )
          })}
        </g>
      </svg>
      <div aria-hidden="true">
        <strong className="figure">{amount(intake?.kcal)}</strong>
        <span className="meta">{intake ? 'kcal' : '待记录'}</span>
      </div>
    </div>
  )
}

export function IntakeCard() {
  const {
    brain: { target, intake },
    day,
  } = useApp()
  const balance = intake ? Math.round(target.kcal) - Math.round(intake.kcal) : undefined
  const planCount = new Set(day.menu?.map((m) => m.meal)).size
  return (
    <Card className={styles.nutrition}>
      <Title
        action={
          <Button variant="ghost" className={styles.details} onClick={() => navigate('nutrition')}>
            {intake ? '饮食详情' : '记录饮食'} <ChevronRight size={16} />
          </Button>
        }
      >
        今日摄入
        <span className={styles.cycle}>{target.cycle === '平衡' ? '平衡日' : target.cycle + '日'}</span>
      </Title>
      <div className={styles.portions}>
        <EnergyRing intake={intake} />
        <dl className={styles.macros}>
          {macros.map(({ key, label, tone }) => (
            <div key={key} className={styles.macro}>
              <dt>
                <i style={{ background: 'var(--' + tone + ')' }} />
                {label}
              </dt>
              <dd>
                <span>
                  <b>{amount(intake?.[key])}</b> / {amount(target[key])} g
                </span>
                {intake ? (
                  <Progress max={target[key]} value={intake[key]} label={label + '摄入进度'} tone={tone} />
                ) : (
                  <div className="meter" />
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={styles.energySummary}>
        <span>
          目标 <b>{amount(target.kcal)}</b> kcal
        </span>
        {balance !== undefined ? (
          <span>
            {balance === 0 ? (
              '已达到目标'
            ) : (
              <>
                {balance > 0 ? '剩余' : '超出'} <b>{amount(Math.abs(balance))}</b> kcal
              </>
            )}
          </span>
        ) : (
          <span>{planCount ? '已计划 ' + planCount + ' 餐' : '尚未记录'}</span>
        )}
      </div>
    </Card>
  )
}
