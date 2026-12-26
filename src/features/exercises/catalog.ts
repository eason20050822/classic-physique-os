import { atlasPoints } from '@/data/illustrations'
import { alternateNames } from '@/data/search-words'
import { normalizeQuery } from '@/lib/search'
import type { Exercise, Joint, Library, Muscle, PlanItem } from '@/types'

export type Filters = {
  query: string
  muscle: Muscle | ''
  region: string
  kind: Exercise['kind'] | ''
  equipment: string
  level: Exercise['level'] | ''
  curve: Exercise['curve'] | ''
  avoid: Joint[]
  saved: boolean
  planned: boolean
}

export const initialFilters: Filters = {
  query: '',
  muscle: '',
  region: '',
  kind: '',
  equipment: '',
  level: '',
  curve: '',
  avoid: [],
  saved: false,
  planned: false,
}

const keywords = (text: string) => text.trim().split(/\s+/).map(normalizeQuery).filter(Boolean)

// The exercise library is static. Compile its searchable fields once, keeping
// individual fields separate so unrelated fragments never form a false match.
export function catalog(lib: Library) {
  return lib.exercises.map((ex) => {
    const machine = lib.machine[ex.equipment]
    const names = [ex.name, ex.en, ex.id].map(normalizeQuery)
    const area = normalizeQuery(ex.region)
    const fields = [
      ex.name,
      ex.en,
      ex.id,
      ex.region,
      alternateNames[ex.id],
      ex.muscle,
      atlasPoints[ex.muscle].label,
      ...ex.secondary,
      ex.kind,
      ex.curve,
      ex.level,
      machine.name,
      machine.en,
      alternateNames[machine.id],
    ].filter(Boolean)
    const terms = fields.map(normalizeQuery)
    // Short queries such as RDL must not match across words in "Forward Lean".
    const tokens = new Set(
      fields.flatMap((field) => [
        ...keywords(field),
        ...(field
          .normalize('NFKC')
          .toLowerCase()
          .match(/[a-z0-9]+/g) ?? []),
      ]),
    )
    const prefixes = [...tokens].filter((word) => /^[a-z0-9]/.test(word))
    return { ex, names, terms, prefixes, area }
  })
}

export function findExercises(
  index: ReturnType<typeof catalog>,
  filters: Filters,
  saved: Set<string>,
  items: PlanItem[],
) {
  const words = keywords(filters.query)
  const phrase = words.join('')
  const area = keywords(filters.region)
  const order = new Map(items.map((item, i) => [item.exerciseId, i]))
  const matches = index.filter(
    ({ ex, terms, prefixes, area: region }) =>
      (!filters.muscle || ex.muscle === filters.muscle) &&
      (!filters.kind || ex.kind === filters.kind) &&
      (!filters.level || ex.level === filters.level) &&
      (!filters.curve || ex.curve === filters.curve) &&
      (!filters.equipment || ex.equipment === filters.equipment) &&
      (!filters.saved || saved.has(ex.id)) &&
      (!filters.planned || order.has(ex.id)) &&
      !ex.caution.some((j) => filters.avoid.includes(j)) &&
      area.every((word) => region.includes(word)) &&
      words.every((word) =>
        /^[a-z0-9]{1,4}$/.test(word)
          ? prefixes.some((token) => token.startsWith(word))
          : terms.some((term) => term.includes(word)),
      ),
  )
  const rank = (names: string[]) =>
    !phrase
      ? 0
      : names.includes(phrase)
        ? 0
        : names.some((name) => name.startsWith(phrase))
          ? 1
          : names.some((name) => name.includes(phrase))
            ? 2
            : words.every((word) => names.some((name) => name.includes(word)))
              ? 3
              : 4
  return matches
    .sort(
      (a, b) =>
        rank(a.names) - rank(b.names) ||
        (order.get(a.ex.id) ?? items.length) - (order.get(b.ex.id) ?? items.length),
    )
    .map(({ ex }) => ex)
}
