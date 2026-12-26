import { exercisesForEquipment } from '@/data/connections'
import { alternateNames } from '@/data/search-words'
import { normalizeQuery } from '@/lib/search'
import { categories } from '@/types'
import type { Equipment, Library, Profile } from '@/types'

export type Line = Equipment['line']
export type MetricLine = Exclude<Line, '穿戴辅助'>
export type Group = Equipment['category'] | ''
export type Filters = {
  query: string
  group: Group
  line: Line | ''
  saved: boolean
  noted: boolean
  planned: boolean
}
export const emptyFilters: Filters = {
  query: '',
  group: '',
  line: '',
  saved: false,
  noted: false,
  planned: false,
}
export const lines: readonly Line[] = [
  '弧形杠杆',
  '滑轮牵引',
  '直线导轨',
  '凸轮传动',
  '重力垂直',
  '人体支撑',
  '穿戴辅助',
]
export const groups: readonly Group[] = ['', ...categories]

// Descriptions use both word orders for limb length and several common names
// for the same part. Only expand whole search terms, never rewrite the source.
const equivalents = [
  ['座位', '座椅', '座高', '座椅高度', '座位高度', '调座', '升座', '降座'],
  ['长臂', '臂长', '臂较长'],
  ['短臂', '臂短', '臂较短'],
  ['长腿', '腿长', '腿较长'],
  ['短腿', '腿短', '腿较短'],
  ['握把', '握柄', '把手', '手柄'],
  ['档位', '挡位'],
  ['插销', '锁销', '调节销'],
]

export function hasModel(machine: Equipment) {
  return machine.category !== '护具与配件' && machine.line !== '穿戴辅助'
}

function normalize(value: string) {
  return normalizeQuery(value).replace(/(\d)度/g, '$1')
}

export function catalog(lib: Library) {
  return lib.equipment.map((machine) => {
    const { id, name, en, category, line, checks, simple, fit, modifications, safety, bias, mechanics } =
      machine
    const { direct, related, tip } = exercisesForEquipment(id, lib)
    const identity = [name, en, id, alternateNames[id] ?? ''].map(normalize)
    const fields = [
      { label: '分类', value: category },
      { label: '力线', value: line },
      { label: '身材适配', value: fit },
      { label: '调节方法', value: modifications },
      { label: '使用方法', value: simple },
      { label: '安全检查', value: [safety, ...checks].join(' ') },
      { label: '训练侧重', value: bias },
      { label: '受力原理', value: mechanics },
      { label: '辅助用法', value: tip ?? '' },
      { label: '关联动作', value: [...direct, ...related].map((ex) => ex.name + ' ' + ex.en).join(' ') },
    ].map(({ label, value }) => ({ label, text: normalize(value) }))
    return { machine, direct, related, identity, fields }
  })
}

export function findEquipment(
  index: ReturnType<typeof catalog>,
  filters: Filters,
  profile: Profile,
  today: Set<string>,
) {
  const words = filters.query.split(/\s+/).map(normalize).filter(Boolean)
  const whole = words.join('')
  const terms = words.map((word) => equivalents.find((group) => group.includes(word)) ?? [word])
  return index
    .flatMap((entry) => {
      const { machine, identity, fields, direct, related } = entry
      const note = profile.equipmentNotes?.[machine.id]?.trim()
      const planned = direct.some((ex) => today.has(ex.id))
      const support = related.some((ex) => today.has(ex.id))
      if (
        (filters.group && machine.category !== filters.group) ||
        (filters.line && machine.line !== filters.line) ||
        (filters.saved && !profile.favorites.includes(machine.id)) ||
        (filters.noted && !note) ||
        (filters.planned && !planned && !support)
      )
        return []
      const rest = terms.filter(
        (variants) => !identity.some((value) => variants.some((word) => value.includes(word))),
      )
      const matches = rest.map(
        (variants) =>
          fields.find((f) => variants.some((word) => f.text.includes(word)))?.label ??
          (note && variants.some((word) => normalize(note).includes(word)) ? '调档笔记' : undefined),
      )
      if (matches.some((label) => !label)) return []
      // Keep contents of private notes out of search previews.
      const rank =
        !whole || identity.includes(whole)
          ? 0
          : identity.some((value) => value.startsWith(whole))
            ? 1
            : !rest.length
              ? 2
              : 3 + rest.length
      const hint = matches.find((label) => label !== '分类' && label !== '力线')
      return [{ machine, planned, support, note: !!note, count: direct.length + related.length, rank, hint }]
    })
    .sort((a, b) => a.rank - b.rank)
}
