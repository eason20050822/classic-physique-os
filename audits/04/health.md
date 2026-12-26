# 第四波健康、恢复与巅峰周审查

2026-12-27，Codex 独立审查。主控修复后，`tests/health.test.ts` 的 **80 项全部通过**。单文件 Prettier、ESLint 零警告和全项目 TypeScript 检查均通过。

## 实测范围

- 固定 2026-10-21 与赛前第 5 天 2026-11-17，用合成档案和项目动作库核对 15 项指标的单位、录入极值、零值、上下限、自填范围、清除与异常输入。验证 7 天待复核窗口、14 天周报和 30 / 90 天趋势均排除未来记录。
- 核对 6 处关节各 0–10 分、睡眠 4 小时两侧、疲劳和睡眠质量组合、战备分封顶、连续两周缺测与零值。交叉检查首页主按钮、处方、周报、导出文本与本地问答摘要。
- 穷举 125 种外观评分组合与 5 档晨重变化，共 625 次分类，另查 ±0.25%、±1%、±2% 两侧、隔日缺重与强制暂停。各档百分比和战备扣分均为产品规则。

## 发现与回归

04:19 首批 6 条断言均复现偏差，涉及下表前三行。其余问题由代码审查补充，主控修复后均有回归断言。

| 原问题与输入 | 修复后实测 |
| --- | --- |
| `health.ts` 和 `brain.ts` 对空腹血糖 20 mmol/L 仅一般复核，自填上限 30 后无提示 | ≥13.9 触发保守暂停，高值复测、持续 ≥16.7 或危险症状的急救提示均保留 |
| `stage.ts` 和 `brain.ts` 晨重 80 → 78.4 或 81.6 kg，未填完外观评分会漏查 | 巅峰周只要相邻晨重达到 ±2% 即暂停。清空评分后仍有效 |
| `brain.ts`、`report.ts`、`coach/review.ts` 收缩压 135 叠加睡眠 3.5 小时或肩痛 7 分，普通复核抢占停练原因或去向 | 首要任务明确停练，进入恢复页，普通复核仍保留 |
| `health.ts` 血压 40/20 缺少复核，心率极端偏离缺少伴随症状提示 | 无自填范围时，低血压与静息心率偏离提示复核并暂缓进阶，附危险表现说明 |
| `coach/review.ts` 仅有连续两次晨重的停练日，次日回看丢失战备分 | 当日 1 分在次日周报保留 |
| `stage.ts` 肩痛 2 分或收缩压 135 时，外观绿档仍要求排练 | 外观解读遵守休息安排 |
| `training.ts` 高血压、血糖异常引发停练时处方仍解释为疼痛 | 处方明确暂停训练，沿用首要提醒与实际去向 |
| `brain.ts` 睡眠 3.5 小时叠加背阔 20 组时，红色减组提示遮住停练原因 | 保留 20 组统计，红色首条明确睡眠时长与停练 |

## 依据与局限

自填区间需对应同次报告和单位。[MedlinePlus 化验结果解释](https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/)

应用按收缩压 ≥180 或舒张压 ≥120 mmHg 保守拦截，AHA 表格采用严格大于。低血压及心率的解释需结合症状和个人基线，静息心率低于 40 次/分触发复核属于产品规则。[AHA 血压分级](https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings)、[AHA 低血压](https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/low-blood-pressure-when-blood-pressure-is-too-low)、[NHLBI 低血压警示症状](https://www.nhlbi.nih.gov/health/low-blood-pressure)、[AHA 心率](https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/all-about-heart-rate-pulse)

ADA 表 1 针对 1 型糖尿病患者运动前血糖。应用将 13.9 mmol/L 用作空腹记录的保守停练线，单次空腹报告无法确认运动时血糖或诊断急症。持续极高值与危险症状另按 CDC 核对。[ADA 运动声明表 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414/)、[CDC 高血糖紧急信号](https://www.cdc.gov/diabetes/about/diabetic-ketoacidosis.html)、[NIDDK 低血糖](https://www.niddk.nih.gov/health-information/diabetes/overview/preventing-problems/low-blood-glucose-hypoglycemia)、[NHS 意识异常与吞咽安全](https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/)

一般筛查参考亦核对了空腹血糖、血脂和 eGFR 的解释条件。[NIDDK 空腹血糖](https://www.niddk.nih.gov/health-information/professionals/clinical-tools-patient-management/diabetes/diabetes-prediabetes)、[NHS 血脂](https://www.nhs.uk/conditions/high-cholesterol/cholesterol-levels/)、[NKF 肾功能估算](https://www.kidney.org/kidney-failure-risk-factor-estimated-glomerular-filtration-rate-egfr)

本次仅验证本地逻辑与文案输出，未操作浏览器、真实设备或外部账户，未接触真实健康记录。未验证个体训练安全、疾病诊断或外观分类的临床有效性。缺省区间下部分化验项仅供记录，未提示不能证明结果正常。
