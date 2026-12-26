import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import {
  ExerciseSchema,
  EquipmentSchema,
  FoodSchema,
  ProgramSchema,
  SupplementSchema,
  PeriSchema,
  PoseSchema,
  PeakPlanSchema,
  DrillSchema,
  StageTaskSchema,
  ProfileSchema,
} from '../src/types/index'
import { exerciseNames, equipmentNames } from '../src/data/registry'

const file = process.argv[2]?.replaceAll('\\', '/')
if (!file) throw new Error('pass one data module path')
const data = await import(pathToFileURL(path.resolve(file)).href)
function validate(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input)
  if (!result.success) {
    console.error(result.error.issues)
    process.exitCode = 1
  } else console.log(file, Array.isArray(input) ? input.length : 'profile', 'valid')
}
if (file.includes('demo-prep'))
  validate(
    ProfileSchema,
    typeof data.default === 'function'
      ? data.default((await import(pathToFileURL(path.resolve('src/data/index.ts')).href)).lib)
      : data.default,
  )
else if (file.includes('practice')) {
  validate(DrillSchema.array(), data.drills)
  validate(StageTaskSchema.array(), data.stageTasks)
} else {
  const type = file.includes('exercises/')
    ? ExerciseSchema
    : file.includes('equipment/')
      ? EquipmentSchema
      : file.includes('programs/')
        ? ProgramSchema
        : file.includes('peri.ts')
          ? PeriSchema
          : file.includes('supplements.ts')
            ? SupplementSchema
            : file.includes('nutrition/')
              ? FoodSchema
              : file.includes('posing/')
                ? PoseSchema
                : PeakPlanSchema
  validate(type.array(), data.default)
  if (type === ExerciseSchema)
    for (const ex of ExerciseSchema.array().parse(data.default)) {
      if (
        !exerciseNames[ex.id] ||
        !equipmentNames[ex.equipment] ||
        ex.alternatives.some((i) => !exerciseNames[i] || i === ex.id)
      )
        throw new Error('bad reference ' + ex.id)
    }
  if (type === EquipmentSchema)
    for (const e of EquipmentSchema.array().parse(data.default))
      if (!equipmentNames[e.id]) throw new Error('bad id ' + e.id)
}
if (data.references) validate(z.array(z.url({ protocol: /^https$/ })).min(1), data.references)
