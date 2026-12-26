import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ExerciseSchema, joints } from '../src/types'
import type { Exercise, Library } from '../src/types'
import { exerciseNames, equipmentNames } from '../src/data/registry'
import { safeSwaps } from '../src/lib/training'
const dir = path.resolve('src/data/exercises')
const exercises: Exercise[] = []
const modules: string[] = []
for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
  const raw = readFileSync(path.join(dir, file), 'utf8')
  if (!raw.includes('export default') || (raw.match(/id: '[a-z]+-\d\d'/g)?.length ?? 0) < 11) continue
  const values = await import(pathToFileURL(path.join(dir, file)).href)
  const parsed = ExerciseSchema.array().safeParse(values.default)
  if (!parsed.success) {
    console.warn(file, parsed.error.issues)
    continue
  }
  exercises.push(...parsed.data)
  modules.push(file.replace('.ts', ''))
}
const map = Object.fromEntries(exercises.map((e) => [e.id, e]))
const lib = { exercises, exercise: map } as Library
const tally = (key: 'level' | 'muscle' | 'curve' | 'kind') =>
  [...new Set(exercises.map((e) => e[key]))]
    .map((n) => n + ' ' + exercises.filter((e) => e[key] === n).length)
    .join(' / ')
const sum = (f: (e: Exercise) => number) => exercises.reduce((acc, v) => acc + f(v), 0)
const swaps = joints.map((j) => {
  const affected = exercises.filter((e) => e.caution.includes(j))
  const available = affected.filter((e) => safeSwaps([e.id], [j], lib).length)
  return j + ' ' + available.length + '/' + affected.length
})
console.log(
  '完成',
  modules.join(' '),
  '动作',
  exercises.length,
  '错误与纠正',
  sum((e) => e.errors.length),
  '替代',
  sum((e) => e.alternatives.length),
)
console.log(tally('muscle'))
console.log(tally('kind'))
console.log(tally('level'))
console.log(tally('curve'))
console.log('关节标签匹配候选', swaps.join(' / '))
console.log(
  '复核名称',
  exercises.filter((e) => exerciseNames[e.id] !== e.name).map((e) => e.id + ' ' + e.name),
)
console.log(
  '缺失引用',
  exercises.flatMap((e) =>
    [
      !equipmentNames[e.equipment] ? e.equipment : '',
      ...e.alternatives.filter((id) => !exerciseNames[id]),
    ].filter(Boolean),
  ),
)
console.log(
  '主目标不同的替换',
  exercises.flatMap((e) =>
    e.alternatives
      .filter((id) => map[id] && map[id].muscle !== e.muscle)
      .map((id) => e.name + '→' + map[id].name),
  ),
)
console.log(
  '每张卡中文字数区间',
  Math.min(...exercises.map((e) => JSON.stringify(e).match(/[\u4e00-\u9fff]/g)?.length ?? 0)),
  Math.max(...exercises.map((e) => JSON.stringify(e).match(/[\u4e00-\u9fff]/g)?.length ?? 0)),
)
