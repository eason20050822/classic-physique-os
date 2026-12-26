export interface Evidence {
  category: '形体与赛事' | '训练与负荷' | '膳食与能量' | '恢复与安全'
  title: string
  summary: string
  method: string
  links: [string, string][]
}
export const evidence: Evidence[] = [
  {
    category: '训练与负荷',
    title: '肌群图与动作选择',
    summary: '先选想练的部位，再确认自己能否控制动作。图中圆点指向大致区域，仅用于导航。',
    method:
      '按解剖位置和动作功能标注主练区域。一个动作往往涉及多个协同肌，同一片肌肉也可能完成不同任务。短时肌电不能直接预测长期增肌，不宜按峰值排名处方。训练图是辅助识别的原创示意，具体发力以动作分析和个人舒适度为准。',
    links: [
      [
        '上肢肌肉与肩带',
        'https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs',
      ],
      [
        '下肢肌肉与骨盆',
        'https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs',
      ],
      ['表面肌电与增肌研究的局限', 'https://pubmed.ncbi.nlm.nih.gov/35006527/'],
    ],
  },
  {
    category: '膳食与能量',
    title: '补剂分级与运动员责任',
    summary: '先核对训练、饮食和睡眠是否到位。参赛者再确认赛事要求、产品批次和独立检测记录。',
    method:
      'Tier 1 到 Tier 3 是站内对证据强度和使用场景的归类，不代表某款产品合规，也不代表每个人需要服用。研究剂量用于理解证据。产品可能存在污染或标签偏差，独立批次认证可以降低风险，无法消除全部风险。避免叠加来源不清的复合氮泵或含刺激成分的减脂产品。有疾病、用药或不适时先咨询医生或运动营养师。',
    links: [
      ['AIS 运动补剂框架', 'https://www.ausport.gov.au/ais/nutrition/supplements'],
      [
        'NIH 运动表现与补剂',
        'https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/',
      ],
      [
        'USADA 补剂风险核查',
        'https://www.usada.org/substances/supplement-connect/reduce-risk-testing-positive-experiencing-adverse-health-effects/',
      ],
    ],
  },

  {
    category: '形体与赛事',
    title: '男子古典健美限重',
    summary: '先核对赛事和组别，再比对身高所在一档的体重上限。上限不代表必须练到这个重量。',
    method:
      '读取 IFBB Professional League 和 NPC Worldwide 各自的男子 Classic Physique 表。按公分一栏取首个大于等于实测身高的界值，超过 200.7 cm 取末档，直接用官方 kg 列。两套表均不插值，不适用于其他协会、女子项目或未成年人。最终以当场测量及赛事通知为准。',
    links: [
      ['职业组规则与五个规定动作', 'https://www.ifbbpro.com/rules/'],
      ['NPC Worldwide 规则', 'https://www.ifbbpro.com/npc-worldwide/rules/'],
    ],
  },
  {
    category: '形体与赛事',
    title: '黄金比例与测量方法',
    summary: '把比例当作构图工具。每次在相同条件下量，先关注能改变的部位。',
    method:
      '默认腰围参考值为身高 × 0.45，肩围、胸围、臂围、大腿围、小腿围再分别乘 1.618、1.42、0.52、0.78、0.50。肩宽单列参考身高 × 0.235，是骨架直线距离，不能与肩围互换。所有倍数均是可编辑的美学设定，官方没有这些裁判阈值。体脂示意图用于选择宽泛的外观区间，无法代替专业测量。',
    links: [
      ['体脂目测存在个体差异', 'https://pubmed.ncbi.nlm.nih.gov/27182376/'],
      ['偏瘦男性目测体脂的局限', 'https://pubmed.ncbi.nlm.nih.gov/1569858/'],
      [
        'WHO 身体测量指引',
        'https://cdn.who.int/media/docs/default-source/ncds/ncd-surveillance/steps/part3.pdf',
      ],
    ],
  },
  {
    category: '形体与赛事',
    title: '晨重曲线和平台判断',
    summary: '前一晚的盐、碳水和训练都会影响体重。每天起床排空后、吃喝前在同一台秤测量。',
    method:
      '移动平均只取当日及前 6 个自然日的已有记录，两周各至少 4 次才比较均值。7 日斜率对实际日期做最小二乘拟合，至少 3 个点。仅在备赛减脂期，连续 10 日有数据、10 日斜率折周变化小于 0.15%、近 7 天斜率折周变化小于 0.5%、周均变化低于 0.3% 且腰围未明显变小时才提示平台候选。周降幅超过 1% 为复核线，不能据此判定肌肉流失。',
    links: [
      ['Helms 等 · 自然健美备赛综述', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492/'],
      ['Garthe 等 · 两种减重速度比较', 'https://pubmed.ncbi.nlm.nih.gov/21558571/'],
    ],
  },
  {
    category: '训练与负荷',
    title: '有效工作组与恢复上限',
    summary: '先把每一组做稳。组数少又没进步时再加一组，表现倒退、关节不适时先减量。',
    method:
      '仅计非热身、RIR ≤ 4 的主练肌群直接工作组，不给辅助肌群重复计数。近 7 日与此前 7 日比较。大肌群起始 MEV / MAV 上沿 / MRV 为 6 / 14 / 20 组，小肌群 4 / 11 / 16，前束、前臂、内收和竖脊 2 / 7 / 11。新手按 70% 取整。这些是 FORMA 的启发式起点，研究支持剂量与效应有关，不能从文献推出某个人的精确上限。',
    links: [
      ['Pelland 等 · 直接与间接训练量', 'https://pubmed.ncbi.nlm.nih.gov/41343037/'],
      ['Robinson 等 · 接近力竭与增肌', 'https://pubmed.ncbi.nlm.nih.gov/38970765/'],
    ],
  },
  {
    category: '训练与负荷',
    title: 'e1RM 与双进阶',
    summary: '同一个动作、同样的幅度和器械才有可比性。目标组都达到次数上限，再增加最小一档。',
    method:
      '将次数与自报 RIR 相加作为预计力竭次数，1 次取原重量，2～12 次套用 Epley 近似式「重量 × (1 + 预计次数 / 30)」。这是校正后的推算，RIR 误差与器械结构都会影响结果。0 kg 与高次数不估算。力量趋势取相邻两周两边都有记录的同动作最佳值，逐动作求百分比后平均。单手哑铃始终按每只记录，器械仅在同机比较。',
    links: [
      ['Reynolds 等 · 次最大重复测试的边界', 'https://pubmed.ncbi.nlm.nih.gov/16937972/'],
      ['RIR 准确度研究', 'https://pubmed.ncbi.nlm.nih.gov/37036795/'],
      ['ACSM 渐进训练建议', 'https://pubmed.ncbi.nlm.nih.gov/19204579/'],
    ],
  },
  {
    category: '训练与负荷',
    title: '如何读力线和动作卡',
    summary: '先看器械把你往哪拉，再找动作最吃力的位置。换一台机器要从轻重量重新试。',
    method:
      '自由重量的重力方向固定朝下，绳索沿最后一段钢索牵引。外力乘其到关节转轴的垂直距离决定外力矩。凸轮、回转臂、导轨、配重、身体与器械接触位置都会改变曲线。卡片给出典型设定下的定性估计，不等同于肌肉实际张力或长期增肌效果。器械图仅作受力原理示意。',
    links: [
      [
        'OpenStax · 力矩与平衡',
        'https://openstax.org/books/college-physics/pages/9-2-the-second-condition-for-equilibrium',
      ],
      ['OpenStax · 斜面与摩擦', 'https://openstax.org/books/physics/pages/5-key-equations'],
      ['OpenStax · 简单机械与滑轮', 'https://openstax.org/books/college-physics/pages/9-5-simple-machines'],
      [
        'OpenStax · 关节杠杆与力矩',
        'https://openstax.org/books/college-physics-2e/pages/9-6-forces-and-torques-in-muscles-and-joints',
      ],
    ],
  },
  {
    category: '膳食与能量',
    title: '日消耗与碳循环',
    summary: '热量先算一个起点，连续记录至少两周再判断是否适合。高碳日主要把主食放到用量更大的训练日。',
    method:
      '静息消耗按 Mifflin–St Jeor 估算，10 × kg + 6.25 × cm − 5 × 年龄，再加男性 5 或女性 −161。乘活动系数得到 TDEE，可用自己的维持热量替换。备赛默认小幅减 12%，增肌默认加 6%，塑形取维持值。腿和全身日另加 5.5% 维持热量，休息日少 4.5%，巅峰周与恢复期不叠加。算法给出可试行的估算，不能用于疾病膳食或孕哺期。体重、体脂或年龄越出适用范围会关闭自动减脂。',
    links: [
      ['Mifflin 等 · 静息消耗方程', 'https://pubmed.ncbi.nlm.nih.gov/2305711/'],
      ['IOC · 运动中相对能量缺乏', 'https://bjsm.bmj.com/content/57/17/1073'],
    ],
  },
  {
    category: '膳食与能量',
    title: '食材、生熟换算与能量核对',
    summary: '米、燕麦看干重，鲜肉看生重。整锅熟重除以原始重量就是这一批的出成率。调味用油另记。',
    method:
      '食材基础值为 USDA SR Legacy 2018 的每 100 g 可食部分。称熟重时，原始重量 = 熟重 ÷ 出成率。水分、滴汁、去皮和吸油都会改变实际营养，默认系数只做近似。按蛋白质和碳水各 4 kcal/g、脂肪 9 kcal/g 计算，可与含纤维和舍入处理的包装标示不同。等宏量替换只匹配选中的一项，要另看全天变化。',
    links: [
      ['USDA FoodData Central · 原始数据集', 'https://fdc.nal.usda.gov/download-datasets/'],
      [
        'USDA · 肉禽出成率',
        'https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/methods-and-application-of-food-composition-laboratory/mafcl-site-pages/cooking-yields',
      ],
      ['ISSN · 蛋白质与训练', 'https://pubmed.ncbi.nlm.nih.gov/28642676/'],
    ],
  },
  {
    category: '膳食与能量',
    title: '饮水、钠钾与巅峰周',
    summary: '保持平常饮水和调味，出汗量变化时按个体需要调整。不要为了线条突然限制喝水、断盐或补钾。',
    method:
      '液体参考以一般成年男性约 3.0 L、女性约 2.2 L 的饮用液体为背景，不含食物水分，不是强制灌水量。钠 2300 mg 是一般人群减少慢性病风险的参考界值，不要求吃满，也不是运动补盐处方。成人膳食钾参考男性 3400、女性 2600 mg。大量出汗、肾病、心血管疾病或影响钾代谢的用药需要另做评估。赛前不计算脱水、利尿或极端耗竭方案。',
    links: [
      ['美国国家科学院 · 水摄入', 'https://www.nationalacademies.org/read/10925/chapter/2'],
      [
        '美国国家科学院 · 膳食钠钾',
        'https://nap.nationalacademies.org/resource/25353/030519DRISodiumPotassium.pdf',
      ],
      ['NIH · 钾', 'https://ods.od.nih.gov/factsheets/Potassium-HealthProfessional/'],
      ['Escalante 等 · 巅峰周证据与风险', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8201693/'],
    ],
  },
  {
    category: '恢复与安全',
    title: '战备指数与减载提醒',
    summary: '分数帮助决定今天练多少。疼痛和异常读数优先，即使分数高也不要硬练。',
    method:
      '从 100 分出发，睡眠不足 7.5 小时每少 1 小时约扣 9 分。睡眠质量低于 4 分、压力或酸痛超过 2 分每档扣 4 分，疲劳每档扣 6 分，最高关节不适每级扣 5 分。叠加力量、体重、容量和饮食偏差。缺失项目降低置信度。缺记录、信息有限、减载和暂停对应封顶 65、80、59、25。所有分值仅用于本地分流，未经临床验证，不能判断伤病或过度训练综合征。',
    links: [
      ['NHS · 关节疼痛与就医提示', 'https://www.nhs.uk/symptoms/joint-pain/'],
      ['CDC · 睡眠时长', 'https://www.cdc.gov/sleep/about/'],
      ['IOC · 能量不足与恢复', 'https://bjsm.bmj.com/content/57/17/1073'],
    ],
  },
  {
    category: '恢复与安全',
    title: '每日净缺口估算',
    summary: '正值表示估计消耗高于记录的摄入。饮食漏记会夸大缺口，手表数字也可能有偏差。',
    method:
      '维持热量已经包含平常活动，因此只加减偏离典型训练量的净消耗。力量按 3.5 MET，典型每次 50 分钟按周频次摊到每天。有氧按所选项目约 3.5～7 MET，与每日 15 分钟轻有氧基准比较。净运动能量约为 (MET − 1) × kg × 小时。未记时长不额外修正，步数只用来判断活动趋势，避免把走路重复相加。',
    links: [
      ['成人身体活动汇编 · 训练项目', 'https://pacompendium.com/conditioning-exercise/'],
      ['MET 的局限', 'https://pacompendium.com/corrected-mets/'],
    ],
  },
  {
    category: '恢复与安全',
    title: '读数异常先做什么',
    summary:
      '极高血压同时出现胸痛、气促、单侧无力或说话困难时立即呼叫当地急救。意识不清或不能吞咽时不要喂食。',
    method:
      '收缩压 ≥180 或舒张压 ≥120 mmHg，或空腹血糖低于 3.9 或达到 13.9 mmol/L 时，本工具保守暂停训练建议。13.9 mmol/L 参考 ADA 糖尿病人群运动前避免高强度的阈值，用于提示复核，空腹记录不等同于当前血糖。血糖持续 ≥16.7 mmol/L，或伴呼吸困难、呼气有水果味、呕吐无法进食饮水，应立即到急诊就医。无症状的极高血压可安静至少 1 分钟再测，仍高请立即联系医护。若怀疑低血糖，按医护事先制定的方案处理。实验室单位与参考区间因方法、年龄和生理状态而异，单次测量不能确诊。',
    links: [
      [
        'AHA · 高血压紧急处理',
        'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure',
      ],
      [
        'CDC · 低血糖处理',
        'https://www.cdc.gov/diabetes/treatment/treatment-low-blood-sugar-hypoglycemia.html',
      ],
      ['ADA · 糖尿病与运动，表 1', 'https://doi.org/10.2337/dc16-1728'],
      ['CDC · 高血糖紧急信号', 'https://www.cdc.gov/diabetes/about/diabetic-ketoacidosis.html'],
    ],
  },
]
