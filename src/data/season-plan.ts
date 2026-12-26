import { addDays, mean, windowDays } from '@/lib/time'
import { isWork } from '@/lib/training'
import type { Profile } from '@/types'

export const prepWeeks = [
  {
    name: '建立基线',
    task: '固定晨重时间、相机机位和主项动作。让同伴按同一方法量一遍围度。',
    check: '本周是否有 4 次以上晨重和一次完整形体记录？',
  },
  {
    name: '固定份量',
    task: '称一锅饭和一批熟肉，计算实际出成率。把食用油、酱料和饮料也纳入记录。',
    check: '两次重复备餐的生熟折算是否一致？',
  },
  {
    name: '找到工作重量',
    task: '比较同一动作的前两次记录。若上次仍能多做几次，先在目标范围内多做 1 次。',
    check: '最后一组的动作幅度和第一组一致吗？',
  },
  {
    name: '检查疲劳',
    task: '复盘睡眠和关节反馈。表现退步又持续疲劳时，先撤掉加练组。',
    check: '同重量能否保留相同余力？',
  },
  {
    name: '重排弱项',
    task: '并排看第 1 周与本周的正面和背面。只选一个需要提高训练优先级的部位。',
    check: '同一周里有没有重复过多的相似动作？',
  },
  {
    name: '核对有氧',
    task: '分开记录有氧时长和步数。查看力量日、休息日的活动量是否相差太大。',
    check: '是否把同一次爬坡的消耗重复加入热量预算？',
  },
  {
    name: '稳定训练餐',
    task: '给训练前留出消化时间。记录哪些主食在腿日也吃得舒服，排除容易腹胀的组合。',
    check: '有没有因训练前吃得太晚而影响表现？',
  },
  {
    name: '赛程中检',
    task: '回看两周均重、腰围与同项力量。若疲劳和不适在累积，优先安排恢复。',
    check: '力量下滑是否和睡眠不足同时出现？',
  },
  {
    name: '练习规定动作',
    task: '用固定机位录完整五个动作，回看手臂、骨盆和脚的相对位置。',
    check: '转到背面时，两侧肩高和足部重心是否稳定？',
  },
  {
    name: '处理平台',
    task: '先核对最近 10 天晨重和饮食完整性。腰围有变化时，多观察一周再决定要不要调整。',
    check: '近期步数下降、睡眠变化或漏记是否足以解释趋势？',
  },
  {
    name: '模拟舞台灯光',
    task: '分别在正面光与顶光下排练，记录最容易丢掉腿部张力的转身。',
    check: '比较时是否用了同一组灯光与焦距？',
  },
  {
    name: '维持训练表现',
    task: '优先保留主项的可控重量和动作幅度。疲劳明显时先减少辅助动作组数。',
    check: '主项的重量、次数与余力能否同时保持？',
  },
  {
    name: '演练比赛流程',
    task: '按预计叫号时间练一遍进食、候场和热身。只用平时耐受的食物。',
    check: '能否舒适完成五个造型，候场期间是否需要额外休息？',
  },
  {
    name: '准备行程',
    task: '核对赛事组别、现场称量时间、场地、服装和交通。预留误差，避免最后临时赶体重。',
    check: '身高档和体重上限是否确认为本场所用版本？',
  },
  {
    name: '收尾与恢复',
    task: '撤掉容易引起长时间酸痛的新动作。确认油彩测试、食物运输和后场装备。',
    check: '腿部训练到比赛日之间有没有足够的恢复时间？',
  },
  {
    name: '巅峰周与上台',
    task: '沿用演练过的日程，轻练、短暂充血、正常饮水。赛后尽快恢复规律饮食和睡眠。',
    check: '是否已安排返程、赛后餐和后续恢复支持？',
  },
] as const

export function seasonTimeline(profile: Profile) {
  return prepWeeks.map((week, index) => {
    const start = addDays(profile.person.start, index * 7),
      end = addDays(start, 6)
    const days = windowDays(profile, end, 7)
    return {
      ...week,
      start,
      end,
      index,
      avg: mean(days.map((d) => d.weight)),
      sets: days.flatMap((d) => d.sets).filter(isWork).length,
      photos: days.filter((d) => !!d.checkIn).map((d) => d.date),
      sleep: mean(days.map((d) => d.recovery?.sleep)),
    }
  })
}
