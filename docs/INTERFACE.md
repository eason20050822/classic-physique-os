# FORMA 页面交互约定

所有页面先读 CONTRACT.md 的 W3 约定，自己的工作区为 src/features/下的对应文件夹。主控负责通用侧栏、移动导航、页头 H1、体验与个人档案切换、建档、专业开关、日期与速记工具、弹窗、词典浮层、来源、设置与自选对话接口。所有跨页操作用 @/state 导出的 navigate(route,param?)，页面默认导出无 props 的 React 函数。单页组件不再包一层全局大卡片、整屏背景或重复标签栏。应用外层带分组导航标签（workout/programs、physique/checkin、recovery/health），其余页面内部面板自行组织。标题简短达意，避免重复页面名与冗余说明。

## 尺寸和视觉

- 黑曜石底色，统一面板、线条、留白与金色主操作。大数字正文搭配清晰单位，Barlow Condensed 数字用 .figure 或 var(--display) 与 600/700 字重。正文可读，对齐单位与基线。图片有功能，用到再放。避免装饰性光斑、大量胶囊和渐变、巨幅空白、纯文本瀑布。使用 Lucide 图标或自绘 SVG，标签写中文。区分绿色积极、金色关注、珊瑚红警告，状态有文字和色彩双提示。
- 外层已经居中，1440 时约 1130 可用宽度，平板 780 最窄处约 730，小屏 375 约 343。最小兼容 320。优先采用 .stack、.panel、.grid2、.between、.row 和 CSS module。组件内断点 760 与 1140。布局用 minmax(0,1fr)，文字允许折行，短数值与单位成组。固定操作最多使用 bottom:var(--nav-offset,0px) 且在文末留对应空间。优先可滚动容器内 sticky，不要遮挡其他页面或键盘。前景点击区域够大，输入有可访问名称。表格和复杂图形为窄屏重新组织。
- 优先使用自绘清晰的 SVG 图表，若用 Recharts，请用容器确保正宽度、非负高度，关闭首次数据动画。图例放在图表外，坐标文字使用灰白色，避免 Warning。鼠标与触屏都能查看趋势细节，为 SVG 提供 aria-label 和文字摘要。不要隐藏缺失情况，不虚造样本。
- 统一使用 @/ui 标准组件。个人数据为空则给一个轻松的操作入口，数值无记录显示 —。可计算的计划和预测与真实记录有清晰区别。禁用空壳链接。所有列表有空态，删除数据先确认，提交失败保留输入、说明可修正值。复杂表单保存时集中写入，不要每个按键刷新全局。
- 全站默认小白视角，建议最先写一句能执行的行动，职业依据放 <Science>，复用 <Insight advice={...}/>。专业开关改变时联动显示。非交互文本用 <Gloss>{string}</Gloss> 或 <Term>RIR</Term>，避免给无术语的数字和短标签重复包裹。所有表单、对话框和按钮可键盘操作，按钮中不嵌按钮。

## 联动与数据

- 读取 useApp() 的 profile、day、date、brain、lib、mode、pro、route、param 等，写入只用 editProfile、editDay、patchDay 等原生方法，勿另建一份全局状态。日期和档案变更时外壳将以 mode+date 重新挂载页面，表单需要在同日记录被修改时保持同步。公开模拟的时间可回放 112 天，不得预读未来数据用于诊断。个人数据总是独立。任何硬编码提醒和录入都要对应当前日期。
- @/state/overlays 的 openCalendar() 打开含日期与 16 周进度的总时间轴。openQuickLog() 快记晨重、体脂、腰围、睡眠、步数，openChat() 调出可选 AI 对话设置与问答。@/state 的 setDate(iso)、setPhase(phase)、setMode(mode)、notify(text,tone?)、openOnboarding()。来源由 @/data 的 references、sourcesFor(动作或器械 ID)、fdcIds 供用。参考文献可用 @/data/sources 的 citation(url) 取得 name、label、doi，食物链接 foodSource(fdcIds[id])。动作详情 navigate('exercises', id)，器械 navigate('equipment', id)，全站搜索还会传入 nutrition 的食物 ID 或补剂 ID、programs 的计划 ID、peak 的造型 ID，请进入对应详情或选中项目。未知 param 平稳忽略。筛选页切换详情时尽量保留搜索和页位置。
- 动作占用手动替换调用 @/state/session 的 swapToday([{from:已显示的动作ID,to:目标ID}])。仅限当天已有计划内的动作。用 @/lib/substitution 中 swapInfo(a,b).label 展示主肌、路径、计量单位变化，若有不适，使用 eligibleSwap(a,b,brain.soreJoints) 过滤。允许从替代项恢复到原动作。避痛一键全部替换用 applyCoachSwaps()，brain.swaps 列出前后与关节。两个接口都返回 boolean，自带通知，不会改写历史组，brain.pause 禁止自动继续训练。有不适而无匹配就提示暂停该动作。标注轻载试做、仍痛就停，不承诺康复。动作负荷说明和单位见 @/data/load-guides，肌群解剖图与照片索引见 @/data/illustrations。动作库选配件用 @/data/connections.equipmentForExercise(id,lib)，器械库反向查找用 exercisesForEquipment(id,lib) 的 direct、related、tip。区分主器械与辅助、可选配件。
- 日期处理 @/lib/time，id 用 uid()。使用 dev dependencies 自带 npx prettier --write src/features/你的目录 与 npx eslint src/features/你的目录 --max-warnings 0、npx tsc --noEmit --pretty false 后只核对自己目录的报错。主控统一构建、验收及浏览器测试。严禁启动服务、安装依赖、修改别人的文件或写 git。按规定时间提前返还便于总装。

## 页面责任

### dashboard

首页总览。首屏要有明显视觉焦点、克制的卡片层级、紧凑而舒展的读数。已提供高清原创 public/images/hero.webp。做横幅主卡片（桌面高约 232~251px，允许内容自适应），右侧图片绝对定位覆盖约 68% 宽，object-fit:cover，人物为居中背展双肱二头肌，左右手肘在照片的 22~78%。向左用深色柔和蒙版融入大标题背景，人物清晰够大。左上精炼 ROAD TO CLASSIC PRO 小行金色跟踪字距和当前阶段，主标题可用「距比赛还有 32 天」强调大号金色数字，旁边或下方第 12/16 周和赛季进度条可点开日历，下方金色带图标 CTA「开始训练 / 继续训练 / 查看恢复」按实时状态跳转。个人非备赛档显示目标和阶段适配。手机注意主体不压文字。
下面一排 4 张并列核心读数卡（手机 2×2），含战备指数、晨重或七日均重、体脂率或腰围、睡眠等，选最有信息量的组合。Lucide 图标、小标题、醒目紧凑数字、单位、真实变化或状态文字和细腻迷你曲线，不用假数据。其下 1.6:1 两栏对齐展示体重趋势（日均线与 7 日移动平均线，精细刻度、图例、可点按悬停提示、周期切换、减重警戒）与今日摄入（多彩三色环形图配蛋白碳水脂肪实际目标、热量数据、通往饮食）。首屏 900px 高尽量包含这两栏。下层有今日训练摘要（含照片缩略图、动作组数、历史进度和跳转）和教练诊断（可执行建议与专业依据、周报指引）。危险暂停提示要突出。用户可以从卡片进对应模块，无重复口号。空档案引导晨重记录与个人计划。

### workout

沉浸式训练记录器。显示当天训练卡、动作索引与进度，选择或改练计划中其他日、休息日支持选其他日、临时记录任意库外于计划内的动作（从完整动作库搜索），训练完成后仍可改记录。表单重点为每组公斤、次数或秒米、RIR/RPE 切换、热身或正式、休息秒数、备注，操作适合单手。支持逐组新增、修改、删除和复用上一组。上次同动作对照 @/lib/training.previousSets，e1RM 与 loadGuide 的可估算范围，当前逐项 prescription 建议、替换菜单（含撤回）、无匹配时暂停、自动计时可跳过加时暂停、离开页面与后台计时准确，基于绝对截止时间，临时计时可 sessionStorage 按模式日期隔离。避免音频权限警告。额外工作组与替换后原有组必须可找回。@/lib/training、@/data/load-guides、@/state/session。滚动 7 天的全部肌群 brain.volume，MEV/MAV/MRV 彩色进度与前周比较、清楚的下一次行动和科学依据。通过跳转参数 workout/动作ID 支持快速记录。

### nutrition

动态碳循环饮食与餐单实验室。优先展示实时总热量、蛋白、碳水、脂肪进度条与目标，纤维、饮水、钠钾和饮水记录。@/lib/diet、mealPlan、@/data/menu，联动当天训练日类型与阶段、手动切换 day.dayType，说明调整。自定义五六餐，三类真实方案一键生成计划、修改每项生重或熟重/即食、出成率校准、按蛋白或碳水等量替换联动差额、增删食物、改餐次、确认每餐已吃/撤回、全天汇总直录与实际摄入口径清楚。day.menu 是计划，day.meals 是吃过的，确认后才计入。重建不能抹去实际记录，切换汇总需明确确认。食材完整检索（@/data/food-names.json 为按 food.id 的英文原名）、分类、查每100g详情与 FDC 来源、直接记入或加入计划。围训练营养与分级补剂完整信息（含注意事项、时间、用量和来源）分面板。public/images/meals.webp 为 3×3 图集，首行 3 张匹配三套菜单，另有鱼、燕麦、三文鱼、鸡蛋、乳清、蔬菜。避免营养学精度夸张。

### programs

训练模板与自定义方案。可浏览和启用所有 9 套模板及个人计划、看分化天数和周容量、逐日逐动作目标与技术卡。支持完整复制、新建、改名、增删训练日或休息、按库搜索添加替换删除动作、重排顺序、设置组数次数范围/等长秒数负重行走米数、RIR、休息。保存要符合全部 Zod 规则，计划内同一天不重复动作。更换当前计划应能选择当天从哪节课开始，注意跨天轮转和保留过去日志。启用计划时 editProfile(p=>scheduleProgram(p,lib,date,plan.id,选中零基索引))，使用 @/lib/schedule，已有计划检查 isProgramUsed(p,id) 为真时不可删除或直接覆盖，请另存副本。@/lib/training.sessionFor、programFor 和 @/data/load-guides。

### physique

体型遥测和古典比例。用 @/lib/physique 所有计算。身高/赛制选择、IFBB Pro 与 NPC 男子古典体重上限（注明净高分档、资格用途、女性使用说明、体重差距与官方链接），七项围度含肩峰直线宽和肩围分开测，录入、改值、删除、估算体脂、测量方式，自定义目标与恢复默认比例，不误称官方科学比例。雷达图和差距 cm 比较条，肩腰比和大腿腰比，弱项排序、说明与针对性动作入口，优先复用 @/lib/priorities.physiquePriorities(profile,date,brain,lib)，仅有目标时使用 focus 的待核实建议。阶段切换、比赛日修改、倒计时、晨重与 7 日均重和速度预警，历史趋势与上一期变化。@/data/seasons、@/lib/physique、@/data/evidence。可调用 openCalendar。

### checkin

形体 Check-in 墙。完整正面、侧面、背面、真空腹四个视角，本地图片选择拍摄压缩 JPEG/WebP 验证大小与尺寸、支持删除替换，保存日、查看历史、修改四项评分和笔记。不同日期双图并排与触控滑块对比，标出时间和差异，可切换视角，适合手机操作。public/images/checkins.webp 为 1254 正方形四行四列模拟照片，demo-1-1 至 demo-4-4 按时间为行、四视角为列，用 CSS 等宽等高裁切，避免拉伸或切掉人体。预设图与上传支持混用。照片保存在本机、JSON 导出可含图片，云端同步评分与笔记，上传时必须确保照片不会送出。

### exercises

动作生物力学实验室。public/images/atlas.webp 为手绘前后肌群图，配合 @/data/illustrations.atlasPoints 提供可点选肌群的图解与文字替代。多维联动即时检索全部动作，支持名称、中英文、解剖亚区、肌群、器械类型、阻力曲线、需要避开的关节、难度、个人收藏，重置与空态。动作卡详情含全部字段、口语和职业依据、实际错误纠正、进阶、器械和替代关系、来源。param 为 ID 时进入详情，可复制分享链接。替换说明与应用到当日训练、跳转记录用约定接口。动作图可以用 Photo 对应肌群，避免错配具体动作或同一照片在同屏无意义重复。

### equipment

器械库与力线实验室。分组筛选、检索中英文与调法、收藏、联动动作，param ID 可直开详情。展示每一项设备全部内容与参考链接，可勾选个人调校前检查、给器械保存调档笔记（profile.equipmentNotes 可选字典，键为器械 ID，每条不超过 500 字。检查勾选为本次使用的临时状态）。使用 @/data/mechanics 的 mechanisms 和 forceValue 做交互力线 SVG 图和参数调节，解释结构示意与数值局限，不对护具编造力矩。public/images/equipment.webp 是 3×3 图集，前两行依次推胸、拉背、倒蹬、伸膝、哑铃凳、绳把，底行腰带、插销、深蹲架，可作目录分类视觉。

### peak

巅峰周与造型工作室。分区显示 @/lib/stage.peakCalendar 联动的 D−7 至 D0 八日规划、曲线与每日实测编辑（碳水、饮水、钠钾、训练负荷与有氧），明确规划与实际区别，任何日期编辑不污染另一日。饮水和有氧分钟由 editDay 双向同步；碳水、钠、钾从实际摄入 intakeFor 供一键抄入当天实测，原食物日志独立保留，明确数据来自哪一边。晨重和昨日对比、血管/饱满/持水评分交互、assessLook 的平实解读与专业依据，保守原则与异常中止提示，不做断水、利尿、操纵钠钾。5 项规定造型完整分解，使用 public/images/poses.webp 和 @/data/illustrations 里的 poseFrames/plateSize 精准裁切单项原画。每日真空腹进阶，计时或勾选，舞台油彩与赛前充血热身清单逐项保存 day.completed，避免与周报 id 冲突。

### recovery

恢复监测、有氧与关节预警。当天睡眠时长/质量、疲劳、压力、酸痛、六处关节 0~10、步数、LISS/爬坡/椭圆等有氧类型与时长、力量分钟完整编辑，允许没有数据。近期关节热力图点选历史日，休息或减载提醒、避痛建议与一键替换。@/lib/energy.energyBalance 展示每日饮食-训练-有氧-步数与净缺口趋势及算法边界。图表触屏可用，状态联动战备。

### health

健康监测与化验趋势。使用 @/data/health 的 markers、labFlags、healthLinks。覆盖所有 15 项指标和单位，直观分组、记录/更新/清除、自定义实验室参考范围、按指标切换的趋势图与日期、异常提示和严重读数就医提示。区分空记录与 0，禁止诊断、处方或违禁药物建议。日期范围和实际读取一致，联动战备。

### coach

教练周报。完整使用 @/lib/report.weeklyReport 和 brain。展示战备分及其证据、7 至 14 天变化对比图、体重斜率和围度、饮食达标、力量和 RIR、睡眠关节、各肌群训练量、阶段，简洁呈现触发规则、可执行处方与职业依据。下周行动清单逐条勾选保存在 day.completed，其他入口的勾选不丢，避痛一键替换，遇到暂停不鼓励继续。报告可复制或下载文本，包含日期与数据覆盖范围。@/state/overlays 的 openChat() 调出可选 AI，自带规则不需密钥。
