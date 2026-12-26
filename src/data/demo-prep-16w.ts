import type {
  CheckIn,
  Day,
  Health,
  Joint,
  Library,
  Macros,
  Measurements,
  PeakLog,
  PlanItem,
  Profile,
  Recovery,
  Target,
  TrainingSet,
} from '@/types'
import { buildMenu, convertedWeight } from '@/lib/mealPlan'
import { intakeFor, targetsFor } from '@/lib/diet'
import { peakTarget } from '@/lib/stage'
import { sessionFor, taperItems } from '@/lib/training'
import { addDays, clamp, diffDays, round } from '@/lib/time'
import { loadGuide } from './load-guides'
import { demoDate, demoShow, demoStart } from './registry'

// 陆衡是虚构的成年自然健美爱好者。日期、读数和主观感受均为模拟，不能作为个人处方。
// 每行按周一至周日记晨重。保留腿日后的回升、第 9～10 周的平台和赛前的小幅回升。
const mornings = [
  [94.6, 94.4, 94.7, 94.3, 94.2, 93.9, 94.1],
  [93.7, 93.9, 94, 93.6, 93.7, 93.3, 93.6],
  [93.2, 93, 93.4, 92.9, 93.1, 92.8, 93],
  [92.6, 92.6, 92.8, 92.5, 92.2, 92.3, 92.5],
  [92, 92.2, 92.1, 91.9, 91.7, 91.6, 91.9],
  [91.5, 91.3, 91.6, 91.1, 91, 91.2, 91.3],
  [90.9, 90.7, 91, 90.8, 90.4, 90.5, 90.7],
  [90.3, 90.1, 90.2, 89.9, 89.8, 89.9, 90],
  [89.6, 89.4, 89.7, 89.4, 89.3, 89.5, 89.5],
  [89.4, 89.5, 89.6, 89.4, 89.3, 89.4, 89.3],
  [88.9, 88.8, 89, 88.8, 88.9, 88.5, 88.7],
  [88.6, 88.4, 88.5, 88.1, 88.2, 87.8, 88],
  [87.7, 87.6, 87.9, 87.5, 87.6, 87.4, 87.6],
  [87.2, 87, 87.5, 87, 86.9, 86.7, 87],
  [86.7, 86.5, 86.8, 86.5, 86.3, 86.2, 86],
  [86.3, 86.1, 85.8, 86, 86.4, 86.5, 86.4],
].flat()

// 每项扰动只依赖日期序号和字段编号。增加食材或补记一组不会改变其他日的数据。
function jitter(day: number, field: number, radius: number) {
  let s = Math.imul(day + 1, 0x9e3779b1) ^ Math.imul(field + 1, 0x85ebca6b)
  s = Math.imul(s ^ (s >>> 16), 0x7feb352d)
  s = Math.imul(s ^ (s >>> 15), 0x846ca68b)
  return ((s ^ (s >>> 16)) / 0x80000000) * radius
}

// 周一复量，最后一行是比赛日。其他日期用插值模拟卷尺读数，肩峰间直线宽度固定。
// 每行依次为体脂估值、肩围、胸围、腰围、臂围、大腿围和小腿围。
const tape = [
  [16.5, 134.1, 119.7, 88.4, 44.4, 66.1, 41.9],
  [15.9, 133.9, 119.3, 87.6, 44.2, 65.8, 41.8],
  [15.4, 133.6, 118.8, 86.7, 44.3, 65.5, 41.7],
  [14.9, 133.4, 118.6, 86, 44, 65.4, 41.5],
  [14.3, 133.1, 118.1, 85.3, 43.9, 65, 41.6],
  [13.9, 133.2, 118.3, 84.5, 44, 64.9, 41.4],
  [13.4, 132.7, 117.5, 83.9, 43.8, 64.6, 41.3],
  [12.8, 132.1, 117.1, 83.3, 43.5, 64.4, 41.1],
  [12.3, 132.3, 117.3, 82.6, 43.6, 64.2, 41.2],
  [12.3, 132.2, 117, 82.5, 43.5, 64.3, 41.1],
  [12, 131.9, 116.8, 82.4, 43.4, 64, 40.9],
  [11.5, 131.5, 116.4, 81.5, 43.3, 63.8, 41],
  [11.1, 131.2, 116, 80.9, 43.1, 63.4, 40.7],
  [10.5, 130.8, 115.6, 80.1, 43, 63.2, 40.6],
  [10, 130.4, 115.4, 79.6, 42.9, 63, 40.5],
  [9.7, 130.2, 115, 79, 42.6, 62.6, 40.3],
  [9.7, 130.9, 115.6, 79.2, 42.9, 62.9, 40.5],
]

function reading(i: number) {
  const w = Math.floor(i / 7)
  const t = (i % 7) / (w === 15 ? 6 : 7)
  function interpolate(col: number, variation: number) {
    const delta = t > 0 && t < 1 ? jitter(i, col, variation) : 0
    return round(tape[w][col] * (1 - t) + tape[w + 1][col] * t + delta)
  }
  const measurements: Required<Measurements> = {
    shoulderWidth: 44.1,
    shoulders: interpolate(1, 0.22),
    chest: interpolate(2, 0.18),
    waist: interpolate(3, 0.14),
    arm: interpolate(4, 0.1),
    thigh: interpolate(5, 0.16),
    calf: interpolate(6, 0.09),
  }
  return { weight: mornings[i], bodyFat: interpolate(0, 0), measurements }
}

function photoLog(row: number, scores: Omit<CheckIn, 'photos'>): CheckIn {
  return {
    ...scores,
    photos: {
      正面: `demo-${row}-1`,
      侧面: `demo-${row}-2`,
      背面: `demo-${row}-3`,
      真空腹: `demo-${row}-4`,
    },
  }
}

function checkIn(date: string): CheckIn | undefined {
  switch (date) {
    case demoStart:
      return photoLog(1, {
        fullness: 4,
        dryness: 2,
        separation: 2,
        pump: 3,
        notes: '在地板上贴了两条胶带，标好脚尖和脚架的位置。正面有点耸肩，摆到背面时右脚总往里收。',
      })
    case addDays(demoStart, 49):
      return photoLog(2, {
        fullness: 3,
        dryness: 3,
        separation: 3,
        pump: 2,
        notes: '侧面看腰带上方平了些。背展时脚能踩准标记了，手肘抬得太高又会把脖子藏住。今天拍完就收工。',
      })
    case demoDate:
      return photoLog(3, {
        fullness: 4,
        dryness: 3,
        separation: 4,
        pump: 3,
        notes:
          '早饭前按原机位拍了两轮。肩背轮廓比上个月清楚，真空腹换气时右肩还是会抬。下一轮先找好脚位再举手。',
      })
    case demoShow:
      return photoLog(4, {
        fullness: 4,
        dryness: 4,
        separation: 4,
        pump: 4,
        notes:
          '出发前最后一次在家拍。侧胸站得比第一周稳，转身后能接上背展。第二次换气前放松，留点精神给台上。',
      })
  }
}

// 五份完整的虚构报告，单位与 health.ts 一致。肌酐与 eGFR 按同一年龄和方法配对。
function labVisit(i: number): Required<Health> | undefined {
  switch (i) {
    case 0:
      return {
        sbp: 121,
        dbp: 76,
        rhr: 62,
        glucose: 5.1,
        totalC: 4.65,
        ldl: 2.74,
        hdl: 1.42,
        tg: 1.08,
        alt: 28,
        ast: 31,
        creatinine: 94,
        egfr: 96,
        testosterone: 18.7,
        estradiol: 102,
        tsh: 2.16,
        notes: '早上 8 点空腹采样。昨晚没训练，起床后没喝咖啡。血压取坐位两次的平均值。',
      }
    case 28:
      return {
        sbp: 117,
        dbp: 72,
        rhr: 60,
        glucose: 4.9,
        totalC: 4.49,
        ldl: 2.62,
        hdl: 1.46,
        tg: 0.91,
        alt: 24,
        ast: 28,
        creatinine: 90,
        egfr: 102,
        testosterone: 17.5,
        estradiol: 94,
        tsh: 1.92,
        notes: '同一间实验室，早上 8 点半空腹。上周工作组减了量，周日休息。',
      }
    case 56:
      return {
        sbp: 116,
        dbp: 71,
        rhr: 58,
        glucose: 4.8,
        totalC: 4.35,
        ldl: 2.51,
        hdl: 1.43,
        tg: 0.9,
        alt: 26,
        ast: 32,
        creatinine: 96,
        egfr: 94,
        testosterone: 15.6,
        estradiol: 89,
        tsh: 2.03,
        notes: '早上 8 点空腹复测。周六练过臀腿，周日只散步。把这一周的训练记录夹在报告后面。',
      }
    case 77:
      return {
        sbp: 115,
        dbp: 70,
        rhr: 57,
        glucose: 4.9,
        totalC: 4.39,
        ldl: 2.54,
        hdl: 1.47,
        tg: 0.84,
        alt: 23,
        ast: 29,
        creatinine: 92,
        egfr: 99,
        testosterone: 14.2,
        estradiol: 85,
        tsh: 1.87,
        notes: '早上 8 点一刻空腹采样，沿用同一台家用血压计。近两周睡眠和饮食记录也一并留存。',
      }
    case 98:
      return {
        sbp: 118,
        dbp: 71,
        rhr: 59,
        glucose: 4.7,
        totalC: 4.28,
        ldl: 2.47,
        hdl: 1.45,
        tg: 0.79,
        alt: 25,
        ast: 30,
        creatinine: 93,
        egfr: 98,
        testosterone: 13.4,
        estradiol: 80,
        tsh: 1.96,
        notes: '早上 8 点空腹。上周几晚入睡偏迟，昨晚比平时早睡。记下采样时间，方便赛后同条件复查。',
      }
  }
}

// 同一训练馆的常用重量和最小档差。哑铃按单只，挂片器械按挂片总重，杠铃含杆。
const loads: Record<string, [kg: number, step: number]> = {
  'press-01': [40, 2.5],
  'press-07': [90, 5],
  'fly-04': [12.5, 2.5],
  'draise-01': [12.5, 2.5],
  'triceps-01': [32.5, 2.5],
  'core-02': [55, 5],
  'quad-01': [145, 5],
  'glute-07': [22.5, 2.5],
  'quad-04': [70, 5],
  'ham-01': [55, 5],
  'hip-02': [60, 5],
  'calf-01': [90, 5],
  'lat-01': [80, 2.5],
  'row-01': [60, 2.5],
  'row-05': [45, 2.5],
  'draise-02': [7.5, 2.5],
  'draise-07': [45, 5],
  'curl-10': [35, 2.5],
  'dpress-02': [60, 5],
  'draise-03': [35, 5],
  'draise-09': [7.5, 2.5],
  'curl-01': [15, 2.5],
  'triceps-02': [27.5, 2.5],
  'core-08': [15, 2.5],
  'ham-05': [135, 5],
  'glute-02': [130, 5],
  'ham-02': [50, 5],
  'lat-08': [60, 5],
  'row-11': [42.5, 2.5],
  'calf-02': [50, 5],
}

// 五个训练日的首项分别记录，推、拉和下肢的进展不同步。未开练的日期不生成组。
const mainLoads: Record<string, number[]> = {
  'press-01': [37.5, 37.5, 40, 35, 40, 40, 40, 35, 40, 40, 40, 40, 40, 37.5, 37.5, 35],
  'quad-01': [140, 145, 145, 130, 145, 150, 135, 135, 150, 150, 145, 145, 145, 140, 135, 120],
  'lat-01': [77.5, 77.5, 75, 72.5, 80, 80, 80, 75, 80, 80, 80, 80, 82.5, 75, 77.5, 70],
  'dpress-02': [60, 60, 55, 55, 60, 60, 55, 55, 60, 60, 60, 55, 60, 55, 55, 50],
  'ham-05': [130, 135, 130, 120, 135, 140, 130, 125, 135, 135, 135, 125, 130, 130, 120, 110],
}

const sore: Record<number, Partial<Record<Joint, number>>> = {
  17: { 肘: 1 },
  18: { 肘: 2 },
  19: { 肘: 1 },
  34: { 膝: 1 },
  44: { 肩: 2 },
  45: { 肩: 1 },
  87: { 下背: 2 },
  88: { 下背: 1 },
  96: { 膝: 2 },
  97: { 膝: 1 },
}
const tired = new Set([16, 18, 19, 43, 44, 45, 46, 47, 91, 93, 95, 96])

// 天数从 0 算起。第 4、8 周整周减量，第 12 周周末缩短训练，第 15 周提前收尾。
// 巅峰周由 sessionFor 统一缩减，不能再按百分比减第二次。
function lighter(i: number) {
  return (
    tired.has(i) ||
    (i >= 19 && i <= 27) ||
    (i >= 45 && i <= 55) ||
    i === 81 ||
    i === 82 ||
    (i >= 95 && i < 104)
  )
}

function workout(i: number, items: PlanItem[], lib: Library): TrainingSet[] {
  const week = Math.floor(i / 7)
  const stage = i >= 104
  const easy = lighter(i) || stage
  const list = lighter(i) ? taperItems(items, 67) : items
  const sets: TrainingSet[] = []
  const progress = [0, 0.4, 0.7, 0, 0.6, 1, 0, 0, 0.8, 0.5, 0.7, 0.4, 0.3, 0, 0, 0][week]
  for (const [order, item] of list.entries()) {
    const { exerciseId, minReps, maxReps } = item
    const ex = lib.exercise[exerciseId]
    if (ex.caution.some((joint) => sore[i]?.[joint])) continue
    const [kg, step] = loads[exerciseId]
    const scaled = (ratio: number) => Math.round((kg * ratio) / step) * step
    const weight =
      ex.kind === '自重' ? 0 : (mainLoads[exerciseId]?.[week] ?? scaled(stage ? 0.84 : easy ? 0.92 : 1))
    const guide = loadGuide(ex)
    function record(reps: number, rir: number, rest: number, load: number, warmup: boolean) {
      sets.push({ id: `set-${i}-${sets.length + 1}`, exerciseId, kg: load, reps, rir, rest, warmup })
    }
    if (weight && guide.estimate && (order < 2 || !sets.length)) {
      const warm = (fraction: number) => Math.max(step, Math.round((weight * fraction) / step) * step)
      if (!sets.length) {
        record(10, 8, 60, warm(0.45), true)
        record(6, 6, 90, warm(0.65), true)
      }
      record(4, 5, 105, warm(0.8), true)
    }
    const room = maxReps - minReps
    const pace = easy ? 0.26 : 0.54 + 0.37 * progress - (tired.has(i) ? 0.34 : 0)
    const first = minReps + Math.round(room * clamp(pace + jitter(i, order + 10, 0.21), 0, 1))
    const lastPulldown = exerciseId === 'lat-01' && week === 10
    for (let n = 0; n < item.sets; n++) {
      const drop = Math.round(n * (0.7 + jitter(i, order + 22, 0.23)))
      const reps = lastPulldown ? maxReps : Math.max(minReps, first - drop)
      let reserve = item.rir + (n === 0 && first === maxReps ? 1 : 0)
      if (easy) reserve = stage || n === 0 ? 4 : 3
      if (lastPulldown) reserve = n < 2 ? 3 : 2
      const seconds = item.rest + 5 * Math.round(jitter(i, 35 + sets.length, 2))
      record(reps, reserve, seconds, weight, false)
    }
  }
  return sets
}

function recovery(i: number, day: Day, peakCardio?: number): Required<Recovery> {
  const weekday = i % 7
  const weekend = weekday >= 5
  const difficult = tired.has(i)
  const easier = lighter(i) || peakCardio !== undefined
  const sleep = round((difficult ? 6.1 : easier ? 7.9 : 7.4) + (weekend ? 0.5 : 0) + jitter(i, 60, 0.55))
  const grade = (v: number) => clamp(Math.round(v), 1, 5)
  const activity = i < 35 ? 8500 : i < 70 ? 9200 : i < 104 ? 10100 : 7100
  const minutes = [20, 0, 20, 25, 15, 0, 30][weekday]
  const effort = day.sets.reduce((total, s) => total + s.rest + s.reps * 3.2 + 15, 0)
  const r: Required<Recovery> = {
    sleep,
    quality: grade(sleep - 3.4 + jitter(i, 61, 0.5)),
    stress: grade((difficult ? 3.8 : weekend ? 1.7 : 2.4) + jitter(i, 62, 0.85)),
    soreness: grade((difficult ? 3.5 : [2, 6].includes(weekday) ? 3 : 2) + jitter(i, 63, 0.9)),
    fatigue: difficult ? 4 : grade((easier ? 1.9 : i >= 56 ? 2.8 : 2.4) + jitter(i, 64, 0.65)),
    pain: { 肩: 0, 肘: 0, 腕: 0, 下背: 0, 膝: 0, 踝: 0, ...sore[i] },
    steps: Math.round(activity + jitter(i, 65, 1280) + (weekend ? 360 : 0)),
    cardio:
      peakCardio !== undefined || easier || weekend
        ? 'LISS'
        : weekday === 2
          ? '骑行'
          : weekday === 4
            ? '椭圆机'
            : '爬坡',
    minutes: peakCardio ?? (minutes && !difficult ? minutes + (i >= 35 && !easier ? 5 : 0) : 0),
    trainingMinutes: effort ? Math.round(effort / 60 + 6 + jitter(i, 66, 3)) : 0,
  }
  if (day.date === demoDate) {
    // 下午刚吃完练前餐，步数按此刻已走的数量计，尚无晚间训练或有氧。
    return { ...r, sleep: 7.8, quality: 4, stress: 2, fatigue: 3, soreness: 3, steps: 7346, minutes: 0 }
  }
  if (peakCardio !== undefined) {
    // 报到和比赛都要早起。取消正式训练后仍保留出行、排练和候场的日常步数。
    const slot = i - 104
    r.sleep = [8, 7.8, 7.5, 7.2, 7.9, 7.6, 7.3, 7.1][slot]
    r.quality = [4, 4, 4, 3, 4, 4, 4, 3][slot]
    r.stress = [2, 2, 3, 3, 2, 3, 3, 4][slot]
    r.fatigue = [3, 3, 2, 3, 2, 2, 2, 2][slot]
    r.soreness = [3, 2, 1, 2, 2, 1, 1, 1][slot]
  }
  return r
}

// 小部分聚餐高于平常份量。与逐餐记账分开，避免同一天把总量和食材加两遍。
const dinners = new Set([6, 25, 39, 55, 76, 89])

function totals(i: number, target: Target): Macros {
  const peak = target.phase === '巅峰周'
  const dinner = dinners.has(i)
  return {
    protein: target.protein + Math.round(jitter(i, 70, peak ? 5 : 10)),
    carbs: target.carbs + Math.round(dinner ? 58 + jitter(i, 71, 8) : jitter(i, 71, peak ? 4 : 22)),
    fat: target.fat + Math.round(dinner ? 16 + jitter(i, 72, 3) : jitter(i, 72, peak ? 3 : 7)),
    fiber: Math.round(target.fiber - 3 + jitter(i, 73, 4)),
    sodium: Math.round((dinner ? 2630 : 2190) + jitter(i, 74, 115)),
    potassium: Math.round(5240 + jitter(i, 75, 570)),
  }
}

function foodLog(day: Day, i: number, target: Target, lib: Library) {
  const today = day.date === demoDate
  const peak = target.phase === '巅峰周'
  day.water = today ? 2.1 : round(target.water + (day.sets.length ? 0.23 : 0) + jitter(i, 76, 0.18))
  const detailed = peak ? i === 105 : [0, 2, 5].includes(i % 7)
  if (!today && (!detailed || dinners.has(i))) {
    day.macros = totals(i, target)
    return
  }
  const theme = today || peak ? 'classic' : ['classic', 'potato', 'ovo'][i % 3]
  const count = today || peak || i % 2 === 0 ? 6 : 5
  const plan = buildMenu(theme, count, target, lib)
  const savory = count === 5 && theme !== 'potato' ? [1, 2, 4] : [2, 3, 5]
  // 日常烹调用盐分摊到三顿正餐，原食材中的钠仍由食物表逐项计算。
  for (const meal of savory)
    plan.push({ id: `salt-${i}-${meal}`, foodId: 'salt', meal, grams: 1, cooked: false })
  if (today) {
    // 晚餐一部分米饭、鱼和油改到午餐，午餐用惯常的糙米和鸡胸。
    for (const food of plan) {
      if (food.meal === 3) {
        if (food.foodId === 'brown-rice') food.grams += 25
        if (food.foodId === 'chicken') food.grams += 32
        if (food.foodId === 'olive-oil') food.grams += 2
      }
      if (food.meal === 5) {
        if (food.foodId === 'rice') food.grams -= 25
        if (food.foodId === 'cod') food.grams -= 40
        if (food.foodId === 'olive-oil') food.grams -= 2
      }
    }
  }
  day.mealCount = count
  day.menu = plan
    .sort((a, b) => a.meal - b.meal)
    .map((m, n) => {
      const id = `meal-${i}-${n + 1}`
      const food = lib.food[m.foodId]
      if (['chicken', 'brown-rice', 'potato'].includes(m.foodId)) {
        return {
          ...m,
          id,
          cooked: true,
          yieldFactor: food.yieldFactor,
          grams: convertedWeight(m, food, true),
        }
      }
      return { ...m, id }
    })
  // 已吃的份量独立保存，后续修改备餐计划不改变历史实际摄入。
  day.meals = day.menu
    .filter((m) => !today || m.meal <= 4)
    .map((m, n) => ({
      ...m,
      grams: today || peak || m.grams < 12 ? m.grams : Math.round(m.grams * (1 + jitter(i, 90 + n, 0.07))),
    }))
}

const journal: Record<number, string> = {
  0: '第一周。早起如厕后称重，周一用同一把卷尺复量。档案里的围度和体脂是模拟值，两次复量间按趋势补齐。',
  6: '家里聚餐，主食多吃了一小碗。炒菜用油按分到的份量估算。',
  9: '今天煮了两盒糙米。煮好后先称整锅净重，再分装，周末换个锅要重新记。',
  16: '昨晚赶进度，只睡了六个小时。下拉退了一档，留着余力，今天不骑车。',
  18: '右肘有点不舒服，跳过压到肘垫和伸肘不舒服的动作。这两晚睡得也少，周末把训练缩短。',
  21: '这周把组数收下来，每组都留足余力。昨天踏实睡了一觉。',
  30: '下拉用回靠窗那台。先让手肘往下走，最后几次没有像以前那样往后仰。',
  39: '晚上在外面吃了拌面和煎蛋。面量好估，拌进去的油只能取个大概。',
  44: '抬手时肩前不舒服。今天没做下拉、划船和侧平举，只保留没引起不适的动作。',
  46: '昨晚又醒了两次，缩短肩臂课，结束后直接回家。',
  55: '周末家庭午饭，夹了几次菜。米饭按熟重记，油和调味料按同桌人数分摊。',
  60: '把转身拍了慢放，发现脚还没站稳就开始举手。改成先踩点，再抬肘。',
  68: '晨重这几天在一个小范围里来回。翻了一遍餐盒记录，今天照常吃，晚饭后沿河走一圈。',
  70: '把午饭后坐着刷手机的十来分钟拿出来散步，便当照旧。',
  72: '上次下拉最后两组还差几次，今天四组都做满了。坐垫和握距保持不变。',
  76: '家人来吃饭，添了半碗饭和一小份煎饺。算在晚餐里，明天仍按平常备餐。',
  79: '早起拍完了四个角度。午饭多分了些糙米和鸡胸，练前的香蕉米糊也吃完了。下班去练背。',
  82: '这两天训练收得早，周末留了时间把五个规定动作串成一轮。',
  87: '久坐后下背有点紧，今天休息。没有加练俯身动作。',
  91: '试穿赛裤，检查裤腰。把出行时间记到日历，准备好替换的一条。',
  96: '膝盖还有一点不适，没做腿弯举和提踵，其他动作也减了组。收工后回家休息。',
  98: '这周保留熟悉的动作，减少工作组。周日要核对路程和进场时间。',
}

const looks: [vascularity: number, fullness: number, retention: number, notes: string][] = [
  [3, 3, 3, '起床后拍了晨间对照。今天本来就休息，沿河散步，照常吃三顿正餐和加餐。'],
  [3, 3, 3, '推胸只练到动作顺畅，没补额外的组。午饭还是平时的鸡胸糙米便当。'],
  [3, 3, 2, '腿不酸。几项熟悉的动作各走一遍就收工，晚饭后试了侧胸，腹部舒服。'],
  [3, 2, 2, '早上肩部看着略扁，秤上也轻了些。照常吃完早饭，在原来的灯下留了张对照。'],
  [3, 3, 3, '今天休息，装好衣服和餐盒。午饭、晚饭各多盛一点熟悉的米饭，走了一遍进场路线。'],
  [3, 4, 4, '晨重回升，手臂饱满，腹部线条偏软。昨天晚饭比平时晚，今天照旧喝水和调味。'],
  [4, 4, 2, '检录结束，号码牌放进侧袋。回家吃了准备好的晚饭，睡前只在脑子里过了一遍口令。'],
  [4, 4, 2, '上午等候时多坐了一会儿，按叫号时间轻轻热了身。上台后转身没抢拍。全天饮食已包含赛后餐。'],
]

function stageLog(day: Day, lib: Library, offset: number, usualSets: number): Required<PeakLog> {
  const actual = intakeFor(day, lib)
  const cardio = day.recovery?.minutes
  if (!actual || cardio === undefined || day.water === undefined) throw new Error('模拟巅峰周缺少日记录')
  const [vascularity, fullness, retention, notes] = looks[offset + 7]
  const sets = day.sets.filter((s) => !s.warmup).length
  return {
    vascularity,
    fullness,
    retention,
    notes,
    carbs: round(actual.carbs),
    water: day.water,
    sodium: Math.round(actual.sodium),
    potassium: Math.round(actual.potassium),
    load: usualSets ? Math.round((100 * sets) / usualSets) : 0,
    cardio,
  }
}

// Checkmarks are dated events. A rehearsal is not automatically a completed drill,
// and a later visit to the calendar must never mark a future stage task as done.
const breathSessions = [
  67, 68, 69, 71, 72, 74, 75, 77, 78, 80, 81, 82, 84, 85, 88, 89, 92, 94, 97, 98, 100, 102, 105, 106,
]
const preparation: Record<number, string[]> = {
  12: ['stage-rules', 'stage-schedule'],
  60: ['stage-posing-order'],
  82: ['stage-posing-order', 'stage-music'],
  91: ['stage-trunks'],
  97: ['stage-skin-test'],
  102: ['stage-posing-order'],
  108: ['stage-bag', 'stage-provisions'],
  110: ['stage-check-in', 'stage-number'],
  111: [
    'stage-tan-protection',
    'stage-tan-finish',
    'stage-backstage',
    'stage-hydration',
    'stage-readiness',
    'stage-warm-up',
    'stage-pump',
    'stage-lineup',
    'stage-callout',
    'stage-between-rounds',
    'stage-recovery',
    'stage-cleanup',
  ],
}
function rehearsal(i: number, lib: Library) {
  const completed = [...(preparation[i] ?? [])]
  const index = breathSessions.indexOf(i)
  if (index >= 0) completed.push(lib.drills[Math.min(Math.floor(index / 3), lib.drills.length - 1)].id)
  if ([60, 67, 74, 82, 88, 94, 102].includes(i)) completed.push(...lib.poses.map((pose) => 'pose-' + pose.id))
  else if (i === 106) completed.push('pose-side-chest')
  else if (i >= 21 && i < 104 && i % 7 === 3 && i !== 87)
    completed.push('pose-' + lib.poses[Math.floor(i / 7) % lib.poses.length].id)
  return completed
}
export default function buildDemo(lib: Library): Profile {
  const profile: Profile = {
    version: 1,
    person: {
      name: '陆衡',
      age: 30,
      sex: '男',
      height: 182,
      weight: mornings[0],
      bodyFat: tape[0][0],
      fatEstimated: true,
      years: 8,
      frequency: 5,
      activity: 1.66,
      goal: '备赛',
      phase: '备赛',
      start: demoStart,
      show: demoShow,
      league: 'pro',
      programId: 'classic',
      targets: {
        shoulderWidth: 44.1,
        shoulders: 133,
        chest: 117,
        waist: 80,
        arm: 43.5,
        thigh: 64,
        calf: 41.5,
      },
    },
    favorites: ['lat-01', 'row-01', 'draise-02', 'press-01', 'quad-01', 'ham-05', 'lat-pulley', 'brown-rice'],
    equipmentNotes: {
      'lat-pulley': '靠窗那台。压腿垫第 3 孔，握距比肩稍宽，食指对准外侧滚花起点。',
      't-row': '胸垫第 4 档。双脚站在踏板中间，胸口贴垫时能伸直手臂，重量只记挂片。',
      'rear-deck': '座椅第 5 档，起始位置选第 2 格。握把略低于肩，胸贴垫后再开始。',
    },
    programs: [],
    days: [],
  }
  for (let i = 0; i <= diffDays(demoShow, demoStart); i++) {
    const date = addDays(demoStart, i)
    const offset = diffDays(date, demoShow)
    const peak = lib.peakPlan.find((p) => p.offset === offset)
    const body = reading(i)
    const day: Day = { date, ...body, sets: [], meals: [] }
    if (peak) day.phase = '巅峰周'
    // 计算目标前仅写入截至今天的晨间数据，确保 D−7 的基准体重已可读取。
    profile.days.push(day)
    const { session, plan, sessionIndex, dayType } = sessionFor(profile, date, lib)
    if (date !== demoDate && dayType !== '休息') day.sets = workout(i, session.items, lib)
    day.recovery = recovery(i, day, peak?.cardio)
    const target = peak
      ? peakTarget(profile, lib, date)
      : targetsFor({ ...profile.person, bodyFat: body.bodyFat }, body.weight, dayType, '备赛')
    foodLog(day, i, target, lib)
    if (peak) {
      const usual = plan.days[sessionIndex].items.reduce((n, p) => n + p.sets, 0)
      day.peak = stageLog(day, lib, offset, usual)
    }
    const photo = checkIn(date)
    const health = labVisit(i)
    if (photo) day.checkIn = photo
    if (health) day.health = health
    if (journal[i]) day.notes = journal[i]
    const practice = rehearsal(i, lib)
    if (practice.length) day.completed = practice
  }
  return profile
}

// 文献用于核对模拟趋势和单位，不复刻研究对象的个人数据。
export const references: string[] = [
  'https://pubmed.ncbi.nlm.nih.gov/29490578/',
  'https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults',
]
