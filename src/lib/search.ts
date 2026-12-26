import { alternateNames } from '@/data/search-words'
import { dictionary } from '@/data/dictionary'
import foodNames from '@/data/food-names.json'
import type { Library, Route } from '@/types'

type ResultType = '动作' | '器械' | '食物' | '术语' | '造型' | '计划' | '补剂'
export type SearchHit = { type: ResultType; name: string; brief: string; route: Route; param: string }
type Entry = SearchHit & { norm: string; alias: string; haystack: string; terms: string[]; front: string }
const cache = new WeakMap<Library, Entry[]>()
export const normalizeQuery = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/(\d)°/g, '$1度')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
function build(lib: Library) {
  const rows: Entry[] = []
  function add(type: ResultType, name: string, brief: string, route: Route, param: string, detail = '') {
    const alias = alternateNames[param] ?? ''
    const terms = [type, name, brief, alias, detail].join(' ').normalize('NFKC').toLowerCase()
    rows.push({
      type,
      name,
      brief,
      route,
      param,
      norm: normalizeQuery(name),
      alias: normalizeQuery(alias),
      haystack: [type, name, brief, alias, detail].map(normalizeQuery).join(' '),
      front: normalizeQuery(name + ' ' + brief),
      // Keep both components and joined punctuation forms, e.g. T-Bar and 3.25%.
      terms: [
        ...new Set([
          ...(terms.match(/[a-z0-9]+/g) ?? []),
          ...(terms.match(/[a-z0-9]+(?:[-./‐‑–—][a-z0-9]+)+/g) ?? []).map(normalizeQuery),
        ]),
      ],
    })
  }
  const names: Record<string, string> = foodNames
  for (const e of lib.exercises)
    add(
      '动作',
      e.name,
      e.muscle + ' · ' + e.kind,
      'exercises',
      e.id,
      [e.region, e.en, ...e.secondary, e.curve, e.level].join(' '),
    )
  for (const e of lib.equipment) add('器械', e.name, e.category + ' · ' + e.line, 'equipment', e.id, e.en)
  for (const f of lib.foods) add('食物', f.name, f.category + ' · ' + f.basis, 'nutrition', f.id, names[f.id])
  for (const p of lib.programs)
    add(
      '计划',
      p.name,
      p.days.filter((d) => d.items.length).length + ' 练 / ' + p.days.length + ' 天',
      'programs',
      p.id,
      p.days.map((d) => d.name).join(' '),
    )
  for (const p of lib.poses) add('造型', p.name, '古典规定造型', 'peak', p.id, p.en)
  for (const s of lib.supplements) add('补剂', s.name, 'Tier ' + s.tier, 'nutrition', s.id, '补剂')
  for (const [k, v] of Object.entries(dictionary)) add('术语', k, v, 'sources', k)
  cache.set(lib, rows)
  return rows
}
export function searchCatalog(lib: Library, query: string, limit = 26) {
  const table = cache.get(lib) ?? build(lib)
  const words = query.trim().split(/\s+/).map(normalizeQuery).filter(Boolean).slice(0, 6)
  if (!words.length) return []
  const input = words.join('')
  return table
    .filter((e) =>
      words.every((k) =>
        /^[a-z0-9]{1,4}$/.test(k)
          ? e.terms.some((v) => v.startsWith(k)) || e.norm === k
          : e.haystack.includes(k),
      ),
    )
    .sort((a, b) => {
      const rank = (x: Entry) =>
        x.norm === input
          ? 0
          : x.norm.startsWith(input)
            ? 1
            : x.norm.includes(input)
              ? 2
              : x.alias.includes(input)
                ? 3
                : 4
      const direct = (item: Entry) => words.filter((w) => item.front.includes(w)).length
      return rank(a) - rank(b) || direct(b) - direct(a) || a.name.length - b.name.length
    })
    .slice(0, limit)
}
