import type { LabKey, Person, Day } from '@/types'
import { labKeys } from '@/types'

export const markers: Record<LabKey, { name: string; unit: string; group: string; note: string }> = {
  sbp: {
    name: '收缩压',
    unit: 'mmHg',
    group: '心血管',
    note: '用尺寸合适的上臂袖带。静坐 5 分钟后测量，手臂有支撑，袖带与心脏同高。',
  },
  dbp: {
    name: '舒张压',
    unit: 'mmHg',
    group: '心血管',
    note: '记录同次测量的低压值。测前避免运动或咖啡因，间隔至少一分钟再测并保留平均值。',
  },
  rhr: {
    name: '静息心率',
    unit: '次/分',
    group: '心血管',
    note: '起床后、喝咖啡前，在相同体位测量。耐力训练人群可能偏低，需结合个人基线与症状。',
  },
  glucose: {
    name: '空腹血糖',
    unit: 'mmol/L',
    group: '代谢',
    note: '核对确为空腹结果。若报告使用 mg/dL，血糖数值除以约 18 可转换为 mmol/L。',
  },
  totalC: {
    name: '总胆固醇',
    unit: 'mmol/L',
    group: '代谢',
    note: '与 LDL、HDL 及个人心血管风险一起看。仅凭总值不能判断是否需要干预。',
  },
  ldl: {
    name: '低密度脂蛋白 LDL-C',
    unit: 'mmol/L',
    group: '代谢',
    note: '干预目标取决于疾病史和总体风险。若医生给出个体目标，可录入报告参考上限。',
  },
  hdl: {
    name: '高密度脂蛋白 HDL-C',
    unit: 'mmol/L',
    group: '代谢',
    note: '与总胆固醇和甘油三酯一起复盘。不要为提高单项数字自行用药。',
  },
  tg: {
    name: '甘油三酯 TG',
    unit: 'mmol/L',
    group: '代谢',
    note: '注明是否空腹。尽量比较相近采血条件下的结果。',
  },
  alt: {
    name: '丙氨酸氨基转移酶 ALT',
    unit: 'U/L',
    group: '肝肾',
    note: '记录近期大重量训练、饮酒和用药。异常请结合其他项目由医生复核。',
  },
  ast: {
    name: '天门冬氨酸氨基转移酶 AST',
    unit: 'U/L',
    group: '肝肾',
    note: '高强度训练后可出现波动，不能直接归因于训练。保留采血前一周运动情况。',
  },
  creatinine: {
    name: '肌酐 Cr',
    unit: 'μmol/L',
    group: '肝肾',
    note: '肌肉量、饮食和补剂会影响解读。请和 eGFR、尿检以及医生评估一起看。',
  },
  egfr: {
    name: '估算肾小球滤过率 eGFR',
    unit: 'mL/min/1.73m²',
    group: '肝肾',
    note: '只录入报告提供的具体数值。若只写大于某值，请写进备注。高肌肉量时基于肌酐的估算可能偏离。',
  },
  testosterone: {
    name: '总睾酮',
    unit: 'nmol/L',
    group: '激素',
    note: '记录采血时间，尽可能比较同一实验室的晨间结果。不同性别、年龄和方法区间不同。',
  },
  estradiol: {
    name: '雌二醇 E2',
    unit: 'pmol/L',
    group: '激素',
    note: '注意不要把 pg/mL 原值填入这里。参考区间随检测方法、生理周期而变化。',
  },
  tsh: {
    name: '促甲状腺激素 TSH',
    unit: 'mIU/L',
    group: '激素',
    note: '补充剂和化验方法可能影响解读，请把报告连同用药、补充剂情况交给医生。',
  },
}
export type LabFlag = { key: LabKey; urgent: boolean; message: string }
export function labFlags(day: Day, sex: Person['sex']) {
  const flags: LabFlag[] = []
  const h = day.health
  if (!h) return flags
  for (const key of labKeys) {
    const value = h[key]
    if (value === undefined) continue
    const bounds = day.labRanges?.[key]
    const add = (message: string, urgent = false) => flags.push({ key, urgent, message })
    if ((key === 'sbp' && value >= 180) || (key === 'dbp' && value >= 120)) {
      add(
        '暂停训练。伴胸痛、气促、视力或说话异常等症状立即呼叫当地急救。无症状也应静坐至少 1 分钟再测，仍高请立即联系医护。',
        true,
      )
      continue
    }
    if (key === 'glucose' && value < 3.9) {
      add(
        '暂停训练，核对单位并及时复测，按医生制定的低血糖方案处理。意识异常或不能吞咽时立即呼叫急救，不要喂食。',
        true,
      )
      continue
    }
    if (key === 'glucose' && value >= 13.9) {
      add(
        '暂停训练，核对 mmol/L 单位并及时复测，立即联系医护。若血糖持续达到或超过 16.7 mmol/L，或呼吸困难、呼气有水果味、呕吐无法进食饮水，立即去急诊或呼叫当地急救。',
        true,
      )
      continue
    }
    if (bounds?.low !== undefined && value < bounds.low) {
      add('低于本次录入的参考下限 ' + bounds.low + '，请核对报告并咨询医护。')
      continue
    }
    if (bounds?.high !== undefined && value > bounds.high) {
      add('高于本次录入的参考上限 ' + bounds.high + '，请核对报告并咨询医护。')
      continue
    }
    if (bounds?.low !== undefined || bounds?.high !== undefined) continue
    if ((key === 'sbp' && value < 90) || (key === 'dbp' && value < 60))
      add(
        '读数偏低，安静后复测，对照平时水平。若有头晕或晕厥请停止活动并及时求医。若意识不清、皮肤湿冷或呼吸急促，立即呼叫当地急救。',
      )
    if ((key === 'sbp' && value >= 130) || (key === 'dbp' && value >= 80))
      add('高于一般成人血压筛查参考，请规范复测。反复偏高时咨询医生。')
    if (key === 'glucose' && value >= 5.6) add('空腹血糖值得复核，请确认空腹条件并与医生讨论复查。')
    if (key === 'rhr' && (value > 100 || value < 40))
      add(
        '先确认在静息状态、排除设备误读。持续偏离个人基线请咨询医护。若突然明显过快或过慢，尤其伴胸痛、气促、头晕或晕厥，请立即呼叫当地急救。',
      )
    if ((key === 'totalC' && value >= 5) || (key === 'hdl' && value <= (sex === '男' ? 1 : 1.2)))
      add('超出一般成人血脂筛查参考，请结合完整血脂报告与个人风险复核。')
    if (key === 'egfr' && value < 60) add('请尽快请医生结合既往结果、尿检和肌肉量复核，单次估算不能确诊。')
  }
  return flags
}
export const healthLinks: [string, string][] = [
  ['按报告解读化验区间', 'https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/'],
  [
    '家庭血压测量',
    'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/monitoring-your-blood-pressure-at-home',
  ],
  [
    'AHA 血压分级',
    'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings',
  ],
  [
    '静息心率',
    'https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/all-about-heart-rate-pulse',
  ],
  [
    '空腹血糖筛查',
    'https://www.niddk.nih.gov/health-information/professionals/clinical-tools-patient-management/diabetes/diabetes-prediabetes',
  ],
  ['低血压及警示症状', 'https://www.nhlbi.nih.gov/health/low-blood-pressure'],
  ['血脂参考', 'https://www.nhs.uk/conditions/high-cholesterol/cholesterol-levels/'],
  [
    '肾功能估算局限',
    'https://www.kidney.org/kidney-failure-risk-factor-estimated-glomerular-filtration-rate-egfr',
  ],
  ['力量训练与转氨酶', 'https://pubmed.ncbi.nlm.nih.gov/17764474/'],
  ['睾酮检测', 'https://medlineplus.gov/lab-tests/testosterone-levels-test/'],
]
