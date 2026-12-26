import { writeFileSync } from 'node:fs'
import { demo, lib } from '../src/data'
import { demoDate } from '../src/data/registry'
import { seasonTimeline } from '../src/data/season-plan'
import { assess } from '../src/lib/brain'
import { intakeFor, mealInProgress } from '../src/lib/diet'
import { addDays, fmt, mean, windowDays } from '../src/lib/time'
import { isWork, weeklyLoads } from '../src/lib/training'
import { loadGuide } from '../src/data/load-guides'

const report = [
  '# FORMA · 16 周体验档案核对表',
  '',
  '所有记录均为虚构的成年人模拟数据，日期仅用于回放。周均重采用这一自然周的已录入晨重。有效组按主肌计算，扣除热身与 RIR 大于 4 的组。摄入按已吃食材或整日汇总换算。默认打开 ' +
    demoDate +
    '，当天餐单与训练处于进行中，平均摄入不计未完成日。以下整季概览可见未来日期，网页当日诊断始终只读所选日期及以前的记录。',
  '',
  '| 周次 | 日期 | 计划重点 | 均重 kg | 平均睡眠 h | 平均摄入 kcal | 有效组 | 形体记录 |',
  '| --- | --- | --- | ---: | ---: | ---: | ---: | --- |',
]
for (const w of seasonTimeline(demo)) {
  const days = windowDays(demo, w.end, 7)
  const calories = mean(days.filter((d) => !mealInProgress(d, w.end)).map((d) => intakeFor(d, lib)?.kcal))
  report.push(
    [
      '',
      w.index + 1,
      w.start.slice(5) + ' 至 ' + w.end.slice(5),
      w.name,
      fmt(w.avg, 2),
      fmt(w.sleep),
      fmt(calories, 0),
      w.sets,
      w.photos.map((d) => d.slice(5)).join('、') || '—',
      '',
    ]
      .join(' | ')
      .trim(),
  )
}
const b = assess(demo, demoDate, lib)
const checked = demo.days.flatMap((day) => day.completed ?? [])
const count = (prefix: string) => checked.filter((key) => key.startsWith(prefix)).length
report.push(
  '',
  '整季练习记录包括真空腹 ' +
    count('vacuum-') +
    ' 天、单式排练 ' +
    count('pose-') +
    ' 次和舞台确认 ' +
    count('stage-') +
    ' 次。排练记录按日期保存，重复排练各自计次。赛季清单按任务去重，共 ' +
    lib.stageTasks.length +
    ' 项。',
  '',
  '## 默认回放日',
  '',
  '比赛还剩 ' +
    b.daysLeft +
    ' 天，当前为第 ' +
    b.week +
    ' 周。' +
    b.session.name +
    '，战备 ' +
    b.readiness +
    ' 分。七日均重 ' +
    fmt(b.avg, 2) +
    ' kg，周均重变化 ' +
    fmt(b.rate, 2) +
    '%。',
  '',
  '| 动作 | 组数 | 目标区间 | 余力 | 休息 |',
  '| --- | ---: | --- | ---: | ---: |',
)
for (const item of b.session.items) {
  const e = lib.exercise[item.exerciseId]
  report.push(
    [
      '',
      e.name,
      item.sets,
      item.minReps + '～' + item.maxReps + loadGuide(e).unit,
      item.rir,
      item.rest + ' 秒',
      '',
    ]
      .join(' | ')
      .trim(),
  )
}
report.push(
  '',
  '## 训练模板',
  '',
  '下表按模板原样统计。单侧动作两侧都完成算一组。日常使用时个人调整、减载与身体状态会影响实际组数。',
  '',
  '| 模板 | 每周训练日 | 计划工作组 | 直接训练量最多的三个肌群 |',
  '| --- | ---: | ---: | --- |',
)
for (const plan of lib.programs) {
  const days = plan.days.map((s, i) => ({
    date: addDays(demo.person.start, i),
    meals: [],
    sets: s.items.flatMap((x) =>
      Array.from({ length: x.sets }, (_, j) => ({
        id: x.exerciseId + '-' + j,
        exerciseId: x.exerciseId,
        kg: 0,
        reps: x.minReps,
        rir: x.rir,
        rest: x.rest,
        warmup: false,
      })),
    ),
  }))
  const loads = weeklyLoads(days, [], lib, demo.person).sort((a, b) => b.sets - a.sets)
  report.push(
    [
      '',
      plan.name,
      days.filter((d) => d.sets.length).length,
      days.flatMap((d) => d.sets).filter(isWork).length,
      loads
        .slice(0, 3)
        .map((v) => v.muscle + ' ' + v.sets)
        .join('、'),
      '',
    ]
      .join(' | ')
      .trim(),
  )
}
const text = report.join('\n') + '\n'
if (process.argv.includes('--write')) writeFileSync('docs/SEASON.md', text)
else console.log(text)
