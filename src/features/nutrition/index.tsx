import { useState } from 'react'
import { BookOpen, ClipboardList, Dumbbell, Pill } from 'lucide-react'
import { navigate, useApp } from '@/state'
import { FoodDialog, Pantry } from './food'
import type { FoodRequest } from './food'
import { SupplementDetails, Supplements, Timing } from './guides'
import { Meals } from './meals'
import { Overview } from './overview'
import { nextMeal } from './shared'
import s from './nutrition.module.css'

const tabs = [
  { key: 'meals', label: '餐单', Icon: ClipboardList },
  { key: 'pantry', label: '食材库', Icon: BookOpen },
  { key: 'timing', label: '围训练', Icon: Dumbbell },
  { key: 'supplements', label: '补剂', Icon: Pill },
] as const
type Tab = (typeof tabs)[number]['key']

export default function Nutrition() {
  const { day, lib, param } = useApp()
  const deepFood = lib.food[param]
  const deepSupplement = lib.supplements.find((row) => row.id === param)
  const [panel, change] = useState<Tab>(deepFood ? 'pantry' : deepSupplement ? 'supplements' : 'meals')
  const [request, edit] = useState<FoodRequest>()
  const meal = nextMeal(day)
  const leave = () => navigate('nutrition')
  return (
    <div className={'stack ' + s.page}>
      <Overview addFood={() => edit({ scope: 'meals', meal })} />
      <div role="group" aria-label="饮食工具" className={s.tabs}>
        {tabs.map(({ key, label, Icon }) => (
          <button type="button" key={key} aria-pressed={panel === key} onClick={() => change(key)}>
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>
      {panel === 'meals' && <Meals edit={edit} />}
      {panel === 'pantry' && <Pantry choose={(food) => edit({ food, meal, scope: 'meals' })} />}
      {panel === 'timing' && <Timing />}
      {panel === 'supplements' && <Supplements />}
      {deepFood ? (
        <FoodDialog key={param} request={{ scope: 'meals', meal, food: deepFood }} close={leave} />
      ) : deepSupplement ? (
        <SupplementDetails item={deepSupplement} close={leave} />
      ) : (
        request && <FoodDialog request={request} close={() => edit(undefined)} />
      )}
    </div>
  )
}
