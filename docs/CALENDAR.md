# 计划与模拟赛季制作说明

## 模板编号

每项为 ProgramSchema。每份计划含完整连续 7 个自然日（周一到周日），不训练的日子 type='休息'、items=[]。同一天不能重复动作。每条正式动作填正好 6 个键 exerciseId / sets / minReps / maxReps / rir / rest（秒）。不是本人处方，按经验、可用时间与恢复可调。避免对初学者给极限强度。使用简单程序构造消除重复，内容有独立设计。编写 modules 后运行 npx tsx scripts/check-module.ts 文件名。项目主控负责整体验收。每个文件默认导出 Program[]，另导出 references 原始文献 HTTPS 来源（见 CONTRACT.md）。

- **programs/classic.ts** 包含 classic 古典肩背特化 5 天、classic-six 古典 6 天、arnold 胸背/肩臂/腿 6 天、bro 经典单部位五分化。classic 作为模拟档案主线，周一练上胸带三头、周二练股四头、周三练背阔和中后束、周四休息、周五练肩臂、周六练臀腿后侧带背部、周日休息。周三 name 建议「背阔与中后束」type='拉'，首项 lat-01，第二项 row-01，包含 draise-02 和 draise-07，5 到 7 项、15~21 工作组，确保训练卡能展示不同器械，肩部反馈时有同目标替换。其他天按循序渐进与均衡恢复安排，周总量避免超过 src/lib/training.ts 的默认 MRV。不要暗示任何名人实用或背书。
- **programs/basics.ts** 包含 solo 每周1练全身、compact 每周2练、full-body 每周3练、ppl 推拉腿每周3练、upper-lower 上下肢每周4练。针对新手和时间有限的成年人。确保选择后首日总是训练日。动作项的 minReps 和 maxReps 对等长动作是秒数，对负重行走是米数，具体映射见 src/data/load-guides.ts。

## 16 周数据生成

src/data/demo-prep-16w.ts 默认导出 (lib:Library)=>Profile。必须是确定性的纯函数，重复调用、构建和刷新完全相同。程序、动作、食材见真实汇合数据。严禁导入 src/data/index.ts 造成循环，内部接收 lib。模拟人物为虚构的男性成年人，可使用中文名「陆衡」及头部归属 FORMA，180~184 cm，有 6~10 年经验，非在世名人，不含真实隐私。日期常量从 registry 引入。导出的档案使用 version:1，person.goal='备赛'，person.phase='备赛'，person.programId='classic'，person.league='pro'，programs=[]，favorites 至少几项有效动作。可采用 16 周下降约 7-10 kg，体重在 92~96 kg 开始、83~88 kg 比赛，考虑日波动、几日平台、训练日水分与恢复等因素。体脂估值可按阶段保守设置。非实际训练指导。

- 从 demoStart=2026-08-03 到 demoShow=2026-11-22 共 112 个连续自然日，第一天周一。默认定位 demoDate=2026-10-21（周三，第 12 周，还有 32 天），当天安排练背。页面应处于可继续的准备中或部分完成状态，训练日志有上次成绩可比，餐单有具体明细、成分合理、约 65%~82% 已吃，保留 1~2 餐未吃便于操作，战备较好但不过度完美（建议 82~92），早上体重相比一周前有下降，周均减重约 0.4~0.7%，有平稳小波动，避免满屏警报。状态不能依赖未来日志。
- 每日都有体重、完整 7 项测量（含肩峰直线宽 shoulderWidth、肩围 shoulders、胸腰臂腿小腿）、有一定变化的饮食、睡眠与训练安排。可采用每周一正式测量，之间平滑插值，在说明中注明模拟值。recovery 包含 sleep, quality, stress, soreness, fatigue, pain（六个关节均填0~10分）,steps,cardio,minutes,trainingMinutes，正向睡眠质量，反向压力酸痛疲劳。休息日保持组数为空。在第 4、8 或 12 周及巅峰期适当减量，至少 60 训练日、500 个工作组。非峰周阶段不强制每日 phase，以便总控切换。
- 训练正式组按 lib.programs 真实动作和目标，kg、reps、rir、rest 时长及热身区别正确，有进步、持平、疲劳和恢复；自重 0kg，哑铃按每只，等长和行走单位由 loadGuide 给出。id 稳定唯一，首字符为小写字母。营养 targetsFor(person,weight,type,phase) 见 src/lib/diet.ts，宏量保持真实差异。可留大多数日期为 macros 汇总、meals=[]，选至少每周一天和默认当天使用 src/lib/mealPlan.ts 的 buildMenu('classic'|'potato'|'ovo',5|6,target,lib) 真实食材。buildMenu 原始 id 用 uid()，在最终存储前必须 map 重写稳定 id。menu 是完整计划、meals 是已确认摄入。二者的 id 可以对应，同一数组内不可重复。一天内有 meals 时不得以 macros 替代，另有 water L 记录。
- 4 期 checkIn 比较（首周、中段、默认前后含默认日、比赛日）图片使用 public/images/checkins.webp 对应的 demo-1-1 到 demo-4-4。顺序按时间期数、正/侧/背/真空腹四个视角，单次四张都填，附真实的主观评分与独立笔记。健康指标至少 4 个日期，含全部项目，采样单位严格按 src/data/health.ts。反映训练者趋势，无夸张数值和医学推论。
- D−7 至 D0 共八天 phase='巅峰周'，填全部 peak 字段，摄入、负荷及有氧与当天数据一致。生活化、保守，不设断水、极端脱水或电解质操纵。模拟记录与模板能合理对比，不虚构真人真实经历。
- 联动补充。进入 D−7 后请用 @/lib/stage.peakTarget(profile,lib,date) 对齐巅峰周当日碳水与保护条件。此处 profile 的 days 包含当时已创建的记录即可。若目标受低体脂保护，实际按规律饮食记录，不硬加额外缺口。尽量避免给所有普通日设置 programId 和 sessionIndex，否则体验者切新分化时会被逐日覆盖。DEMO 当天建议未开始训练，含全部动作的上一次历史。餐单已吃一部分时实时显示，周报达标率暂不使用当天。
- 该文件主控会先准备聚合模块，默认入口传入 lib。请直接用 npm run validate 针对汇合数据测试，也可从 src/data 导入 lib 在 tsx 计算模拟日 brain 检查。勿动其他文件。
