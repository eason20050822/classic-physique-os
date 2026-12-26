import type { Food } from '@/types'

type FoodRecord = readonly [
  id: string,
  name: string,
  group: Food['category'],
  basis: Food['basis'],
  portion: number,
  yieldFactor: number,
  note: string,
  fdcId: number,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
  sodium: number,
  potassium: number,
]

export function foodRecords(input: FoodRecord[]) {
  const fdcIds: Record<string, number> = {}
  const foods: Food[] = input.map(
    ([
      id,
      name,
      category,
      basis,
      portion,
      yieldFactor,
      note,
      fdcId,
      protein,
      carbs,
      fat,
      fiber,
      sodium,
      potassium,
    ]) => {
      fdcIds[id] = fdcId
      return {
        id,
        name,
        category,
        basis,
        portion,
        yieldFactor,
        note,
        protein,
        carbs,
        fat,
        fiber,
        sodium,
        potassium,
      }
    },
  )
  return { foods, fdcIds }
}
