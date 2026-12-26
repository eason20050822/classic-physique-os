// Rebuild the compact SR Legacy lookup from the raw public USDA release.
// Run python scripts/usda.py once, followed by npx tsx scripts/index-food.ts.
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { FoodSchema } from '../src/types'
import { nutrients } from '../src/lib/diet'
import type { Macros } from '../src/types'
type RecordRow = Macros & { description: string }
const raw = JSON.parse(readFileSync('artifacts/usda.json', 'utf8')) as Record<string, RecordRow>
const table: Record<string, RecordRow> = {}
const names: Record<string, string> = {}
for (const module of ['protein', 'starch', 'produce', 'extras']) {
  const { default: records, fdcIds } = await import(
    pathToFileURL(path.resolve('src/data/nutrition/' + module + '.ts')).href
  )
  for (const food of FoodSchema.array().min(24).parse(records)) {
    const id = String(fdcIds[food.id])
    const entry = raw[id]
    assert(entry, food.id + ' missing USDA row')
    assert(!table[id], food.name + ' duplicate FDC id ' + id)
    for (const k of nutrients) assert.equal(food[k], entry[k], food.name + ' ' + k)
    table[id] = entry
    names[food.id] = entry.description
  }
}
writeFileSync('docs/FOOD_VALUES.json', JSON.stringify(table, null, 2) + '\n')
writeFileSync('src/data/food-names.json', JSON.stringify(names, null, 2) + '\n')
console.log('USDA SR Legacy ·', Object.keys(table).length, 'verified records')
