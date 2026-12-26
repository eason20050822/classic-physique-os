import type { Library } from '@/types'

// Accessory guidance never overrides the equipment manual. These are related
// pages, not a shopping list or a requirement to wear gear during exercise.
export const supportingLinks: [string, string[], string][] = [
  [
    'mag',
    ['lat-01', 'lat-02', 'row-03', 'row-07'],
    '带掌托的握把能改变手腕角度与握距。先用轻配重对比哪一款不挤手腕。',
  ],
  [
    'strap',
    [
      'ham-05',
      'ham-06',
      'ham-07',
      'row-01',
      'row-02',
      'row-03',
      'row-04',
      'row-05',
      'row-06',
      'row-07',
      'row-08',
      'row-09',
      'lat-01',
      'lat-02',
      'lat-10',
      'dpress-10',
      'dpress-12',
    ],
    '握力早于目标肌群疲劳时可考虑助力带。先学会松手解带，保留独立的握力练习。',
  ],
  [
    'eight',
    ['spine-03', 'spine-05', 'spine-06'],
    '8 字带不便迅速脱手。先了解局限，器械可能失控时不要把手固定在杆上。',
  ],
  [
    'wrap',
    ['press-02', 'press-03', 'press-05', 'press-08', 'dpress-03', 'dpress-04', 'triceps-06'],
    '护腕能限制过度后伸。先调好掌根与前臂的受力线，有疼痛先停。',
  ],
  [
    'belt',
    ['quad-05', 'quad-06', 'ham-05', 'spine-03', 'spine-04', 'spine-05', 'spine-06', 'spine-07'],
    '腰带为腹壁提供反馈。先在轻重量下练好躯干控制，不因戴腰带就提高目标重量。',
  ],
  [
    'sleeves',
    [
      'quad-01',
      'quad-02',
      'quad-03',
      'quad-05',
      'quad-06',
      'quad-07',
      'quad-08',
      'quad-11',
      'quad-12',
      'quad-13',
    ],
    '护膝主要提供包裹感。选择不卷边、不麻木的尺码，出现新痛感时不要靠护具继续练。',
  ],
  [
    'shoes',
    ['quad-05', 'quad-06', 'quad-07', 'quad-09'],
    '稳定带跟的深蹲鞋会改变膝髋走向。换鞋后先用轻重量检查深度与重心。',
  ],
  ['pad', ['glute-01'], '臀推使用适配杠径、能够固定的专用杠铃垫。检查垫子不会滑动后再开始。'],
  [
    'collar',
    [
      'press-02',
      'press-05',
      'press-08',
      'dpress-04',
      'dpress-09',
      'dpress-12',
      'quad-05',
      'quad-06',
      'spine-03',
      'spine-04',
      'spine-05',
      'spine-06',
      'spine-07',
      'ham-05',
      'glute-01',
      'row-02',
      'curl-02',
      'curl-03',
      'triceps-05',
      'triceps-06',
    ],
    '确认杠套和卡扣尺寸相符，两侧配重对称且固定。卧推和深蹲另需合适的安全架或保护人员。',
  ],
  [
    'bench',
    [
      'press-01',
      'press-02',
      'press-03',
      'press-05',
      'press-06',
      'fly-02',
      'fly-03',
      'fly-07',
      'fly-09',
      'fly-10',
      'dpress-01',
      'dpress-03',
      'dpress-06',
      'dpress-11',
      'row-04',
      'row-08',
      'curl-01',
      'curl-09',
      'triceps-05',
      'triceps-06',
      'triceps-07',
      'triceps-09',
      'grip-05',
      'glute-01',
      'glute-04',
    ],
    '改变靠背会改变上臂与躯干的相对角度。记录座位档位，下次才便于比较。',
  ],
  [
    'rack',
    ['press-02', 'press-05', 'quad-05', 'quad-06', 'dpress-04', 'spine-06', 'spine-07'],
    '空杆试出能安全放回的挂钩高度和保护杆位置。',
  ],
  [
    'cuff',
    ['draise-06', 'ham-09', 'hip-03', 'hip-04', 'glute-05'],
    '检查腕带或脚踝带不压骨突，锁扣闭合，拉线不会擦到另一侧肢体。',
  ],
  [
    'handle',
    [
      'lat-03',
      'lat-11',
      'draise-02',
      'draise-09',
      'dpress-07',
      'grip-05',
      'triceps-09',
      'core-08',
      'fly-04',
      'fly-05',
      'fly-06',
      'fly-07',
      'fly-08',
      'fly-09',
      'triceps-08',
      'curl-04',
      'curl-08',
      'press-11',
    ],
    '独立 D 把允许前臂自然转动。先调整滑轮高度，再确认左右握把长度一致。',
  ],
  [
    'rope',
    ['lat-07', 'triceps-01', 'triceps-02', 'curl-07', 'core-01', 'draise-10', 'glute-06'],
    '先确认绳头挡块完整，站位允许全程移动，末端不要把绳头甩向面部。',
  ],
  ['straight', ['lat-07', 'triceps-03'], '直杆限制两手相对转动。手腕不能保持舒适位置时改用独立握把。'],
  ['step', ['glute-08', 'calf-05'], '只使用稳固、防滑且承重足够的踏板，不用松散杠铃片拼高度。'],
  [
    'mat',
    [
      'core-04',
      'core-05',
      'core-06',
      'core-07',
      'core-09',
      'core-10',
      'glute-03',
      'spine-09',
      'spine-11',
      'hip-05',
      'hip-06',
      'hip-08',
    ],
    '垫面放平，检查支点没有滑动，保持正常呼吸。',
  ],
]

export function exercisesForEquipment(id: string, lib: Library) {
  const direct = lib.exercises.filter((e) => e.equipment === id)
  const entry = supportingLinks.find(([machine]) => machine === id)
  const related = entry ? entry[1].map((k) => lib.exercise[k]).filter((e) => e && e.equipment !== id) : []
  return { direct, related, tip: entry?.[2] }
}
export function equipmentForExercise(id: string, lib: Library) {
  const ex = lib.exercise[id]
  if (!ex) return []
  return supportingLinks
    .filter(([machine, ids]) => machine !== ex.equipment && ids.includes(id))
    .map(([machine, , tip]) => ({ machine: lib.machine[machine], tip }))
}
