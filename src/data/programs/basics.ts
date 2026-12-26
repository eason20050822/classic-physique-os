import type { PlanItem, Program, Session } from '@/types'

function work(
  exerciseId: string,
  sets: number,
  [minReps, maxReps]: [number, number],
  rir: number,
  rest: number,
): PlanItem {
  return { exerciseId, sets, minReps, maxReps, rir, rest }
}

function train(name: string, type: Exclude<Session['type'], '休息'>, items: PlanItem[]): Session {
  return { name, type, items }
}

function rest(focus: string): Session {
  return { name: '休息 · ' + focus, type: '休息', items: [] }
}

const programs: Program[] = [
  {
    id: 'solo',
    name: '全身起步 · 1 天',
    description:
      '每周只能到馆一次时，先把这节课练熟。新动作先用轻重量试做，热身组另记。正式组做到感觉还能稳稳再做 3 次就停。腿推从每组 10 次起步，两组都能做满 12 次且仍留 3 次余力，再小幅加重。最后在垫上练臀桥和死虫式，死虫式左右各做 5～8 次算一组。周组数显示「偏少」时不用在当天补齐，时间允许后可换成每周两练。',
    days: [
      train('全身 · 腿推、推胸与拉背', '全身', [
        work('quad-12', 2, [10, 12], 3, 120),
        work('press-07', 2, [8, 12], 3, 120),
        work('lat-02', 2, [8, 12], 3, 120),
        work('ham-01', 2, [10, 15], 3, 90),
        work('row-01', 2, [8, 12], 3, 120),
        work('glute-03', 2, [8, 12], 3, 90),
        work('core-06', 2, [5, 8], 3, 75),
      ]),
      rest('全身恢复'),
      rest('留意肌肉酸痛'),
      rest('可轻松散步'),
      rest('保持日常活动'),
      rest('确认下次训练时间'),
      rest('回看上次重量'),
    ],
  },
  {
    id: 'compact',
    name: '精简全身 · 2 天',
    description:
      '每次 6 个动作，各做 2 组。时间紧时只做前 4 项，组间仍按计划休息。记好座椅位置，下次按同一幅度练。A 课的平板支撑从 10 秒起，腰往下塌或需要憋气就落膝。B 课练罗马尼亚硬拉，先徒手试着把臀部往后送，再拿轻哑铃。负重动作先加次数，两组都到上限、还能再做 3 次时再小幅加重。',
    days: [
      train('全身 A · 腿推与划船', '全身', [
        work('quad-12', 2, [10, 12], 3, 120),
        work('row-01', 2, [8, 12], 3, 120),
        work('press-07', 2, [8, 12], 3, 120),
        work('ham-01', 2, [10, 15], 3, 90),
        work('lat-02', 2, [8, 12], 3, 120),
        work('core-07', 2, [10, 20], 3, 60),
      ]),
      rest('腿部与上背恢复'),
      rest('轻松活动'),
      train('全身 B · 哑铃硬拉与下拉', '全身', [
        work('ham-06', 2, [8, 10], 3, 150),
        work('lat-02', 2, [8, 12], 3, 120),
        work('press-07', 2, [8, 12], 3, 120),
        work('quad-12', 2, [10, 12], 3, 120),
        work('row-01', 2, [8, 12], 3, 120),
        work('draise-03', 2, [12, 15], 3, 90),
      ]),
      rest('臀腿后侧恢复'),
      rest('保持日常活动'),
      rest('对照两次推胸记录'),
    ],
  },
  {
    id: 'full-body',
    name: '隔日全身 · 3 天',
    description:
      '适合刚开始规律训练的人。三次分别先练深蹲、罗马尼亚硬拉和推胸，每练一次至少休一天。深蹲时把哑铃抱在胸前，脚掌踩稳。硬拉时让哑铃贴腿，臀部往后移。死虫式每侧做 5～8 次。负重动作先保持重量，试着在其中一组多做 1 次。每组都到上限、幅度一致且还有 3 次余力，再试小幅加重。疲劳时先把每项减到一组。',
    days: [
      train('全身 A · 高脚杯深蹲', '全身', [
        work('quad-09', 2, [8, 10], 3, 150),
        work('row-08', 2, [8, 12], 3, 120),
        work('press-07', 2, [8, 12], 3, 120),
        work('ham-01', 2, [10, 15], 3, 90),
        work('draise-01', 2, [12, 15], 3, 90),
        work('core-06', 2, [5, 8], 3, 75),
      ]),
      rest('观察深蹲后双腿的感受'),
      train('全身 B · 伸髋与推肩', '全身', [
        work('ham-06', 2, [8, 10], 3, 150),
        work('dpress-02', 2, [8, 12], 3, 120),
        work('lat-02', 2, [8, 12], 3, 120),
        work('quad-12', 2, [10, 12], 3, 120),
        work('glute-03', 2, [8, 12], 3, 90),
        work('core-06', 2, [5, 8], 3, 75),
      ]),
      rest('臀腿与肩部恢复'),
      train('全身 C · 推胸与拉背', '全身', [
        work('press-07', 2, [8, 12], 3, 120),
        work('quad-09', 2, [8, 10], 3, 150),
        work('row-08', 2, [8, 12], 3, 120),
        work('ham-01', 2, [10, 15], 3, 90),
        work('lat-02', 2, [8, 12], 3, 120),
        work('calf-01', 2, [10, 15], 3, 90),
      ]),
      rest('全身恢复'),
      rest('回看两次深蹲的次数与余力'),
    ],
  },
  {
    id: 'ppl',
    name: '推拉腿 · 3 天',
    description:
      '适合有两年以上规律训练经验、每周能到馆三次的人。推、拉、腿各练一次。拉背日用胸托划船，之后休两天再练腿。农夫行走从每趟 10 米起，记录单只哑铃的重量。握不牢或脚步不稳就停下，把哑铃放稳。其他动作先加次数，每组都到上限、余力达标且恢复良好，再小幅加重。若腿日热身时握力仍明显下降，先减轻硬拉重量。',
    days: [
      train('推 · 上胸、肩与三头', '推', [
        work('press-01', 3, [6, 10], 2, 180),
        work('dpress-02', 2, [8, 12], 3, 150),
        work('fly-01', 3, [10, 15], 2, 90),
        work('draise-01', 3, [12, 18], 2, 90),
        work('triceps-01', 3, [10, 15], 2, 90),
        work('core-02', 2, [10, 15], 2, 90),
      ]),
      rest('胸肩与三头恢复'),
      train('拉 · 背部、二头与握力', '拉', [
        work('lat-01', 3, [8, 12], 2, 150),
        work('row-01', 3, [8, 12], 2, 150),
        work('lat-07', 3, [10, 15], 2, 90),
        work('draise-07', 3, [12, 18], 2, 90),
        work('curl-10', 3, [10, 14], 2, 90),
        work('grip-06', 2, [10, 20], 3, 120),
      ]),
      rest('背部与前臂恢复'),
      rest('腿日前休整'),
      train('腿 · 深蹲、硬拉与臀推', '腿', [
        work('quad-01', 3, [8, 12], 2, 180),
        work('ham-05', 3, [6, 10], 3, 180),
        work('glute-02', 3, [8, 12], 2, 150),
        work('quad-04', 3, [10, 15], 2, 90),
        work('ham-01', 3, [10, 15], 2, 120),
        work('calf-01', 3, [10, 15], 2, 90),
      ]),
      rest('臀腿恢复'),
    ],
  },
  {
    id: 'upper-lower',
    name: '上下肢交替 · 4 天',
    description:
      '适合已熟悉基本动作的人。每轮先练上肢，次日练下肢，两轮之间休一天。第一轮的两节课分别从推胸和腿推开始，第二轮从下拉和罗马尼亚硬拉开始。绳索抗旋推两侧都做完算一组，按较弱侧记次数。同一重量下逐组增加次数，每组都到上限且余力达标，再给该动作小幅加重。第二轮若仍很疲劳，可把原定 3 组的动作减为 2 组。',
    days: [
      train('上肢 A · 推胸与划船', '上肢', [
        work('press-07', 3, [8, 12], 2, 150),
        work('row-01', 3, [8, 12], 2, 150),
        work('lat-02', 3, [8, 12], 2, 120),
        work('draise-03', 2, [12, 16], 2, 90),
        work('curl-10', 2, [10, 15], 2, 90),
        work('triceps-01', 2, [10, 15], 2, 90),
      ]),
      train('下肢 A · 腿推与臀推', '腿', [
        work('quad-12', 3, [10, 12], 3, 150),
        work('glute-02', 3, [8, 12], 2, 150),
        work('ham-01', 3, [10, 15], 2, 120),
        work('calf-01', 2, [10, 15], 2, 90),
        work('core-08', 2, [6, 10], 3, 90),
      ]),
      rest('两轮之间恢复'),
      train('上肢 B · 下拉与上斜推胸', '上肢', [
        work('lat-02', 3, [8, 12], 2, 120),
        work('press-04', 3, [8, 12], 2, 150),
        work('row-01', 3, [8, 12], 2, 150),
        work('dpress-02', 2, [8, 12], 3, 120),
        work('draise-07', 2, [12, 16], 2, 90),
        work('draise-03', 2, [12, 16], 2, 90),
      ]),
      train('下肢 B · 髋伸展与深蹲', '腿', [
        work('ham-06', 3, [8, 10], 3, 180),
        work('quad-01', 3, [8, 12], 3, 150),
        work('hip-01', 3, [12, 16], 2, 90),
        work('calf-02', 2, [12, 18], 2, 90),
        work('core-08', 2, [6, 10], 3, 90),
      ]),
      rest('臀腿与小腿恢复'),
      rest('回看两轮下拉与划船记录'),
    ],
  },
]

export default programs

export const references: string[] = [
  'https://pubmed.ncbi.nlm.nih.gov/41843416/',
  'https://pubmed.ncbi.nlm.nih.gov/19204579/',
  'https://pubmed.ncbi.nlm.nih.gov/35568897/',
  'https://pubmed.ncbi.nlm.nih.gov/36199287/',
  'https://pubmed.ncbi.nlm.nih.gov/26605807/',
  'https://pubmed.ncbi.nlm.nih.gov/37036795/',
]
