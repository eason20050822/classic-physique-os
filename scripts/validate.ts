import { strict as assert } from 'node:assert'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import type { z } from 'zod'
import {
  ExerciseSchema,
  EquipmentSchema,
  FoodSchema,
  ProgramSchema,
  DrillSchema,
  PoseSchema,
  PeriSchema,
  SupplementSchema,
  StageTaskSchema,
  PeakPlanSchema,
  muscles,
  categories,
  views,
  source,
} from '../src/types'
import {
  exerciseNames,
  equipmentNames,
  demoStart,
  demoShow,
  demoDate,
  programIds,
} from '../src/data/registry'
import { demo, lib, fdcIds, references } from '../src/data'
import buildDemo from '../src/data/demo-prep-16w'
import { startProfile } from '../src/lib/onboarding'
import { weeklyReport } from '../src/lib/report'
import { validProfile, parseBackup, backupJSON } from '../src/state/persistence'
import { addDays } from '../src/lib/time'
import { supportingLinks, exercisesForEquipment } from '../src/data/connections'
import { extraCandidates } from '../src/data/load-guides'
import { citation, modulesCN } from '../src/data/sources'
import { evidence } from '../src/data/evidence'
import { healthLinks } from '../src/data/health'
import { pantry, menus } from '../src/data/menu'
import { dictionary, regex } from '../src/data/dictionary'
import { searchCatalog } from '../src/lib/search'
import { alternateNames } from '../src/data/search-words'
import { intakeFor, nutrients } from '../src/lib/diet'
import { assess } from '../src/lib/brain'
const checks: Record<string, number> = {}
function unique(items: string[], label: string) {
  const seen = new Set<string>()
  for (const value of items) {
    assert(!seen.has(value), label + ' 重复 ' + value)
    seen.add(value)
  }
}
// Extensionless paths must resolve to the same module on GitHub Linux and local Windows.
unique(
  readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.[jt]sx?$/.test(name))
    .map((name) =>
      name
        .replace(/\.[jt]sx?$/, '')
        .normalize('NFC')
        .toLowerCase(),
    ),
  'Windows 模块名冲突',
)
function catalog(name: string, model: z.ZodType, items: { id: string; name?: string }[], min: number) {
  const parsed = model.array().min(min).safeParse(items)
  if (!parsed.success) throw new Error(name + ' ' + JSON.stringify(parsed.error.issues.slice(0, 10)))
  unique(
    items.map((v) => v.id),
    name,
  )
  unique(
    items.map((v) => v.name ?? v.id),
    name + ' 中文名',
  )
  assert(
    !/\bTODO\b|示例文字|待补充|lorem ipsum|待填写|占位文案/i.test(JSON.stringify(items)),
    name + ' 存在占位内容',
  )
  checks[name] = items.length
}
catalog('动作', ExerciseSchema, lib.exercises, 150)
catalog('器械', EquipmentSchema, lib.equipment, 35)
catalog('食材', FoodSchema, lib.foods, 80)
catalog('计划', ProgramSchema, lib.programs, 5)
catalog('围训练餐', PeriSchema, lib.peri, 6)
catalog('补剂', SupplementSchema, lib.supplements, 10)
catalog('规定造型', PoseSchema, lib.poses, 5)
catalog('真空腹进阶', DrillSchema, lib.drills, 4)
catalog('舞台清单', StageTaskSchema, lib.stageTasks, 10)
PeakPlanSchema.array().length(8).parse(lib.peakPlan)
assert.deepEqual(
  lib.peakPlan.map((v) => v.offset),
  [-7, -6, -5, -4, -3, -2, -1, 0],
)
for (const name of muscles)
  assert(
    lib.exercises.some((e) => e.muscle === name),
    '缺少主肌群 ' + name,
  )
for (const name of categories)
  assert(
    lib.equipment.some((e) => e.category === name),
    '缺少器械类别 ' + name,
  )
for (const id of Object.keys(exerciseNames)) assert(lib.exercise[id], id + ' 未登记')
for (const id of Object.keys(equipmentNames)) assert(lib.machine[id], id + ' 未登记')
for (const id of programIds)
  assert(
    lib.programs.some((p) => p.id === id),
    id + ' 模板缺失',
  )
let edges = 0
for (const [id, ids] of supportingLinks) {
  assert(lib.machine[id], '选配件未登记 ' + id)
  unique(ids, '辅助适配 ' + id)
  for (const exercise of ids) assert(lib.exercise[exercise], id + ' 辅助动作缺失 ' + exercise)
  edges += ids.length
}
for (const [id, ids] of Object.entries(extraCandidates)) {
  assert(lib.exercise[id], '替代起点缺失 ' + id)
  for (const dest of ids)
    assert(lib.exercise[dest]?.muscle === lib.exercise[id].muscle, '避痛候选主肌不符 ' + dest)
  edges += ids.length
}
for (const word of Object.keys(dictionary)) assert.deepEqual(word.match(regex), [word])
checks['术语'] = Object.keys(dictionary).length
for (const key of Object.keys(alternateNames))
  assert(lib.exercise[key] || lib.machine[key] || lib.food[key], '搜索别名未归档 ' + key)
for (const [word, wanted] of [
  ['斜蹬', 'quad-03'],
  ['熟米饭', 'steamed-rice'],
  ['RDL', 'ham-05'],
  ['中束 绳索', 'draise-02'],
  ['大飞鸟', 'cable'],
])
  assert(
    searchCatalog(lib, word, 4).some((v) => v.param === wanted),
    '搜索缺少 ' + word,
  )
assert(!searchCatalog(lib, 'RDL').some((v) => v.param === 'press-09'), '英文缩写跨词误匹配')
unique(
  [...lib.foods, ...lib.exercises, ...lib.equipment].map((item) => item.id),
  '收藏对象 ID',
)
for (const [name, fdc] of Object.entries(pantry)) assert.equal(fdcIds[name], fdc, '主食映射错位 ' + name)
for (const theme of menus)
  for (const meal of theme.meals)
    for (const [id, grams] of meal.items) {
      assert(lib.food[id] && grams > 0, '餐单食物异常 ' + id)
      edges++
    }
for (const e of lib.exercises) {
  assert(exerciseNames[e.id] && lib.machine[e.equipment], e.id + ' 器械不匹配')
  unique(e.alternatives, e.id + ' 平替')
  unique(e.caution, e.id + ' 关节')
  assert.equal(exerciseNames[e.id], e.name)
  assert(
    e.alternatives.some((s) => lib.exercise[s]?.muscle === e.muscle),
    e.name + ' 缺同主肌替换',
  )
  assert(
    e.alternatives.some((s) => lib.exercise[s]?.equipment !== e.equipment),
    e.name + ' 缺不同器械替换',
  )
  edges++
  for (const id of e.alternatives) {
    assert(lib.exercise[id] && e.id !== id, e.id + ' 平替不存在或指向自身 ' + id)
    edges++
  }
  assert(
    [e.mechanics, e.motion, e.shape, e.setup, e.adaptation, e.advanced].join('').length >= 155,
    e.id + ' 深度不足',
  )
}
for (const k of ['simple', 'mechanics', 'motion', 'shape', 'setup', 'adaptation'] as const)
  unique(
    lib.exercises.map((e) => e[k]),
    '动作教学 ' + k,
  )
for (const eq of lib.equipment) {
  assert.equal(equipmentNames[eq.id], eq.name, '未登记 ' + eq.id)
  assert(eq.source && eq.checks.length >= 4, eq.id + ' 缺来源或检查')
  const { direct, related } = exercisesForEquipment(eq.id, lib)
  assert(direct.length + related.length > 0, eq.id + ' 缺关联动作')
  assert(
    [eq.fit, eq.bias, eq.mechanics, eq.modifications, eq.safety].join('').length >= 140,
    eq.id + ' 调校深度不足',
  )
}
for (const plan of lib.programs) {
  assert(
    plan.days.some((d) => d.items.length),
    plan.id + ' 无训练日',
  )
  for (const day of plan.days) {
    assert.equal(day.type === '休息', day.items.length === 0, plan.id + ' ' + day.name + ' 日别不匹配')
    unique(
      day.items.map((item) => item.exerciseId),
      plan.id + ' ' + day.name + ' 重复动作',
    )
    for (const s of day.items) {
      assert(lib.exercise[s.exerciseId], plan.id + ' 不存在动作 ' + s.exerciseId)
      edges++
    }
  }
}
const dataPath = 'artifacts/usda.json'
const original = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, 'utf8')) : undefined
const usda = JSON.parse(readFileSync('docs/FOOD_VALUES.json', 'utf8'))
const originalNames = JSON.parse(readFileSync('src/data/food-names.json', 'utf8'))
assert.equal(Object.keys(usda).length, lib.foods.length)
unique(Object.values(fdcIds).map(String), 'FDC ID')
for (const item of lib.foods) {
  const id = fdcIds[item.id]
  assert(id > 0, item.id + ' 缺少 USDA 来源')
  if (item.basis === '即食') assert.equal(item.yieldFactor, 1, item.id + ' 即食出成率')
  if (original) assert.deepEqual(usda[id], original[id], 'USDA 原表变动 ' + id)
  assert.equal(originalNames[item.id], usda[id].description, 'USDA 名称不匹配 ' + id)
  for (const key of nutrients)
    assert.equal(item[key], usda[id][key], item.id + ' 的 ' + key + ' 未匹配 FDC ' + id)
}
const profile = validProfile(demo, lib)
assert.equal(JSON.stringify(demo) === JSON.stringify(buildDemo(lib)), true, '模拟档案生成必须可精确重现')
for (const window of ['练前', '练中', '练后'])
  assert(lib.peri.filter((p) => p.window === window).length >= 3, window + ' 内容不足')
for (const tier of [1, 2, 3])
  assert(
    lib.supplements.some((p) => p.tier === tier),
    '补剂分级不完整',
  )
const starters = new Set<string>()
for (const goal of ['增肌', '刷脂', '塑形', '备赛'] as const)
  for (const sex of ['男', '女'] as const)
    for (const years of [0, 0.75, 1, 3, 8])
      for (const frequency of [1, 2, 3, 4, 5, 6, 7]) {
        const start = startProfile(
          {
            name: '入门',
            height: 170,
            weight: 70,
            age: 25,
            years,
            sex,
            frequency,
            goal,
            fatEstimated: false,
          },
          lib,
          demoStart,
        )
        assert(start.planned <= frequency, '起步计划超过可训练天数')
        assert.equal(start.profile.days.length, 1)
        assert(!start.profile.days[0].sets.length)
        assert(start.target.kcal > 0 && Number.isFinite(start.target.kcal))
        assert.equal(start.target.kcal, assess(start.profile, demoStart, lib).target.kcal)
        starters.add(start.plan.id)
      }
assert(starters.size >= 8, '个人档案的计划选择覆盖不足')
checks['建档组合'] = 4 * 2 * 5 * 7
assert.equal(profile.days.length, 112)
assert.equal(profile.person.start, demoStart)
assert.equal(profile.person.show, demoShow)
let sessions = 0,
  sets = 0,
  photos = 0,
  peak = 0,
  health = 0
for (const [i, d] of profile.days.entries()) {
  assert.equal(d.date, addDays(demoStart, i), '日期应连续')
  assert(d.weight && d.measurements?.waist && d.measurements?.chest, d.date + ' 缺体重围度')
  assert(d.recovery?.sleep && d.recovery.steps, d.date + ' 缺恢复')
  assert(intakeFor(d, lib)?.kcal, d.date + ' 缺饮食')
  if (d.sets.length) {
    sessions++
    sets += d.sets.length
  }
  if (d.health) health++
  if (d.checkIn) {
    for (const view of views) {
      assert(d.checkIn.photos[view], d.date + ' 缺照片 ' + view)
      photos++
    }
  }
  if (d.peak) peak++
  if (i >= 104) assert(d.peak && d.peak.carbs && d.peak.water, d.date + ' 巅峰周记录不完整')
  const b = assess(profile, d.date, lib)
  assert(Number.isFinite(b.readiness) && b.readiness >= 0 && b.readiness <= 100)
  // JSON normally converts NaN and infinities to null. Check each number first.
  JSON.stringify(b, (field, value: unknown) => {
    if (typeof value === 'number') assert(Number.isFinite(value), d.date + ' 教练分析含非有限数值 ' + field)
    return value
  })
}
assert(sessions >= 60 && sets >= 500 && photos >= 16 && health >= 3 && peak >= 8, '模拟赛季密度检查失败')
const rehearsals = profile.days.flatMap((day) => day.completed ?? [])
const checklist = [
  ...lib.drills.map((d) => d.id),
  ...lib.poses.map((p) => 'pose-' + p.id),
  ...lib.stageTasks.map((t) => t.id),
]
assert.deepEqual(new Set(rehearsals), new Set(checklist), '模拟排练缺项或出现无效清单编号')
for (const day of profile.days) {
  const items = day.completed ?? []
  assert.equal(new Set(items).size, items.length, '同一天重复排练打卡')
  assert(items.filter((id) => id.startsWith('vacuum-')).length <= 1, '每天至多一个真空腹阶段')
}
const reproduced = parseBackup(backupJSON(profile, 'demo'), lib)
assert.equal(JSON.stringify(reproduced), JSON.stringify(profile), 'JSON 往返不一致')
const sources = new Set([
  ...Object.values(references).flat(),
  ...lib.peri.map((v) => v.source),
  ...lib.supplements.map((v) => v.source),
  ...lib.equipment.map((v) => v.source!),
  ...healthLinks.map(([, url]) => url),
  ...evidence.flatMap((entry) => entry.links.map(([, url]) => url)),
])
for (const [path, refs] of Object.entries(references)) {
  assert(modulesCN[path], '未登记目录标题 ' + path)
  source.array().min(1).parse(refs)
}
for (const url of sources) {
  source.parse(url)
  const item = citation(url)
  if (item.pmid) assert(item.label.includes('PMID'), '请先运行 python scripts/papers.py 更新 ' + item.pmid)
}
const b = assess(profile, demoDate, lib)
const past = { ...profile, days: profile.days.filter((d) => d.date <= demoDate) }
const earlier = assess(past, demoDate, lib)
assert.deepEqual(earlier, b, '当日汇总不能使用未来记录')
assert.deepEqual(
  weeklyReport(past, demoDate, earlier, lib),
  weeklyReport(profile, demoDate, b, lib),
  '周报不能使用未来记录',
)
assert.equal(b.week, 12)
assert.equal(b.daysLeft, 32)
assert.equal(b.session.items[0].exerciseId, 'lat-01')
assert(b.intake && b.intake.kcal > 0 && b.intake.kcal < b.target.kcal)
console.table({
  ...checks,
  交叉引用: edges,
  来源: sources.size,
  备赛天数: profile.days.length,
  训练天数: sessions,
  训练组: sets,
  对比视角: photos,
  健康记录: health,
  巅峰记录: peak,
  真空腹练习日: rehearsals.filter((r) => r.startsWith('vacuum-')).length,
  单式排练: rehearsals.filter((r) => r.startsWith('pose-')).length,
  舞台确认: rehearsals.filter((r) => r.startsWith('stage-')).length,
})
console.log(
  '起始画面',
  demoDate,
  b.week,
  b.daysLeft,
  b.session.name,
  b.readiness,
  b.adherence,
  b.rate,
  b.alerts.map((a) => a.key),
)
console.log(
  original
    ? 'USDA 原始发布数据与本地子集的六种营养成分逐条核验通过'
    : '已核验 USDA 本地子集的六种营养成分。运行 python scripts/usda.py 可增做原表比对。',
)
