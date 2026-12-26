import type {
  Exercise,
  Equipment,
  Food,
  Peri,
  Supplement,
  Program,
  Pose,
  Drill,
  StageTask,
  PeakPlan,
  DayType,
  Session,
  Joint,
  Muscle,
  Phase,
} from './catalog'
import type { Day, Profile, Macros, Measurements } from './profile'
export type Library = {
  exercises: Exercise[]
  equipment: Equipment[]
  foods: Food[]
  peri: Peri[]
  supplements: Supplement[]
  programs: Program[]
  poses: Pose[]
  drills: Drill[]
  stageTasks: StageTask[]
  peakPlan: PeakPlan[]
  exercise: Record<string, Exercise>
  machine: Record<string, Equipment>
  food: Record<string, Food>
}
export const routes = [
  'dashboard',
  'physique',
  'checkin',
  'workout',
  'programs',
  'nutrition',
  'peak',
  'recovery',
  'health',
  'coach',
  'exercises',
  'equipment',
  'settings',
  'sources',
] as const
export type Route = (typeof routes)[number]
export type Mode = 'demo' | 'private'
export type Tone = 'gold' | 'green' | 'red' | 'blue' | 'muted'
export type Advice = { key: string; title: string; simple: string; science: string; tone: Tone; to?: Route }
export type Intake = Macros & { kcal: number }
export type Target = Intake & {
  tdee: number
  rmr: number
  water: number
  cycle: '高碳' | '中碳' | '低碳' | '平衡'
  protected: boolean
  phase: Phase
}
export type Load = {
  muscle: Muscle
  sets: number
  previous: number
  mev: number
  mav: number
  mrv: number
  tone: Tone
  status: '偏少' | '适中' | '偏高' | '过量'
}
export type WeightPoint = { date: string; weight?: number; avg?: number; count: number }
export type Brain = {
  plan: Program
  session: Session
  sessionIndex: number
  dayType: DayType
  phase: Phase
  week: number
  daysLeft: number
  weight: number
  series: WeightPoint[]
  avg?: number
  previousAvg?: number
  rate?: number
  slope?: number
  waistDelta?: number
  measured: Measurements
  strength?: number
  rirDelta?: number
  adherence?: number
  loggedMeals: number
  adherentDays: number
  volume: Load[]
  sleep?: number
  steps?: number
  target: Target
  intake?: Intake
  readiness: number
  confidence: '充足' | '有限' | '待记录'
  readinessText: string
  reasons: string[]
  alerts: Advice[]
  deload: boolean
  pause: boolean
  plateau: boolean
  soreJoints: Joint[]
  swaps: { from: Exercise; to: Exercise; joints: Joint[] }[]
  days7: Day[]
  days14: Day[]
}
export type AppState = {
  mode: Mode
  date: string
  profile: Profile
  day: Day
  brain: Brain
  lib: Library
  pro: boolean
  route: Route
  param: string
  hasPrivate: boolean
  storageError: string
  revision: number
}
