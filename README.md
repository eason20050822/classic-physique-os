# FORMA · 古典健美

[打开训练总览](https://eason20050822.github.io/classic-physique-os/)　·　[体验训练记录](https://eason20050822.github.io/classic-physique-os/#/workout)　·　[查动作](https://eason20050822.github.io/classic-physique-os/#/exercises)　·　[教练周报](https://eason20050822.github.io/classic-physique-os/#/coach)

FORMA 是一个中文训练和备赛记录工具。手机上记一组、扫一眼上次成绩，回电脑后复盘一周的训练、饮食和恢复。首次访问直接打开一位虚构成年选手的 16 周赛季。建档、训练、分析、完整知识库与离线查看都不需要账号或模型密钥。

![FORMA 体验档案的第 12 周训练总览](docs/dashboard.png)

## 用一分钟看懂一季

1. 打开总览，回放停在 **10 月 21 日**。进入训练记录，选一个动作，比较上次的重量与剩余次数，完成一组并启动休息计时。当天饮食尚未记完，周报会把这一天留空。
2. 点击页顶日期，在 [16 周赛历](docs/SEASON.md) 中试试 **9 月 16 日**。在恢复监测查看关节热力图，检查哪些动作能替换。回到训练页看变化，已完成的组保留在原动作下。
3. 回到 **10 月 10 日**，对照体重、腰围、步数和饮食完成情况，查看周报给出的调整顺序。选择 **11 月 22 日**，打开巅峰与造型，查看从赛前第七天到上台日的实测。
4. 选择右上角「体验 → 新建个人档案」。填写身体数据、年限、可训练天数和目标，体脂可选图解或留空。在起步计划里确认分化、餐量和优先观察部位。只有确认保存后才会建立个人记录。

在电脑上可以打开[手机扫码入口](docs/phone-qr.png)，用手机相机直接进入总览。手机底部的「记录」可直接补记数据。「更多」展开全部模块。桌面端用 Ctrl 或 ⌘ 加 K 搜索。点带点线的术语查看解释，也可在页顶切换「专业版」展开依据。随时可在「个人设置 → 备份与迁移」重置体验档案，个人记录不受影响。

## 主要功能

| 模块 | 可以完成的事 |
| --- | --- |
| 形体追踪 | 选择男子 IFBB Professional League 或 NPC Worldwide 组别表，比较目标比例、实测围度与趋势，用四视角照片并排或拖动比对 |
| 动作库 | 在 185 个动作中按解剖区域、阻力曲线、器械、难度和关节筛选，查动作节奏、常见错误和 535 条替换关系 |
| 器械库 | 对照 65 种器械与配件的力线、身材适配和安全检查，保存自己的座椅和挡位记录 |
| 训练记录 | 使用 9 套计划或自定顺序和组数，比较历史、RIR、RPE 和 e1RM，按肌群看滚动一周的有效组 |
| 饮食管理 | 按训练日计算碳循环，在 182 种食材中换算熟重、替换食材、生成 5 或 6 餐，区分计划与实际摄入，查看围训练营养与 21 项补剂依据 |
| 巅峰与造型 | 对照八天计划与实测、评估外观，排练 5 个造型、5 阶段真空腹，核对舞台用品与热身步骤 |
| 恢复与教练 | 记录睡眠、疲劳、六处关节、步数、有氧与体检读数。查看今日战备、近 7 天和前 7 天变化、下周行动清单 |

## 分析怎样工作

[Coach Brain](src/lib/brain.ts) 在浏览器内用所选日及此前的数据重算。饮食计划与实际摄入分别记录，跨过午夜也不会把未完成的餐单当成全天低摄入。缺失数据会影响建议和置信提示。若出现需要暂停的读数，先显示安全提醒。周报的[规则与任务](src/lib/report.ts)和训练页共用同一份档案。

[术语与依据](https://eason20050822.github.io/classic-physique-os/#/sources/methods) 收录方法、适用范围与原始资料。食材条目可追溯至 [USDA SR Legacy 编号](docs/FOOD.md)。战备分、体脂图解、比例目标、能量消耗和训练量区间属于估算。体重上限只用于核对相应男子赛事分档，实际参赛以主办方称量及最新通知为准。本项目与赛事组织和运动员无隶属关系。

仅供成年人记录与学习。健康读数提示需要复测或咨询专业人员，无法作出诊断。备赛页不提供药物、脱水或极端水盐操作。图片均为[生成的示意图](docs/ASSETS.md)，人物与模拟成绩均为虚构。

## 本机存储和备份

- 浏览器分别保存体验与个人档案。常规记录使用 localStorage，较大的档案可转入 IndexedDB。第一次联网打开后，在「个人设置 → 使用偏好」确认离线就绪，再断网使用。浏览器可自行回收存储空间。
- 在[备份与迁移](https://eason20050822.github.io/classic-physique-os/#/settings/backup)导出 JSON。换手机、换域名、清理浏览器或覆盖档案前，请勾选照片并保存一份。导入支持 FORMA v1 及同结构档案，会检查字段、日期和引用关系。
- 照片选项会保存在此浏览器，并作用于个人设置内的各处导出按钮。取消勾选后，JSON 仍包含体检、训练与笔记等私人信息。紧急恢复入口会尽量导出完整原始档案。
- 如已下载新版，先保存当前输入，再关闭所有 FORMA 标签页和独立应用窗口。重新打开即可使用新版。首次下载后可在「使用偏好」检查更新或补齐缺失的离线内容。
- 本地数据与导出文件没有单独加密。GitHub Pages 同一域名下的其他页面可能读取同源存储。敏感数据请使用独立可信域名和私人浏览器配置。不要把照片、备份或凭据提交到公开仓库。

## 选配跨设备同步

1. 在自己的 Supabase 项目 SQL Editor 中执行 [schema.sql](supabase/schema.sql)。脚本开启行级权限，登录账号只能读自己的档案。更新通过检查版本的函数执行，[Realtime](https://supabase.com/docs/guides/realtime/postgres-changes) 只发布版本变化。
2. 启用邮件登录，在 Confirm sign up 和 Magic link or OTP 两个模板正文中分别加入 `{{ .Token }}`，确保首次确认和再次登录都能收到验证码。参阅 [Supabase 邮箱验证码](https://supabase.com/docs/guides/auth/auth-email-passwordless)。复制项目 URL 和 [publishable key 或旧版 anon key](https://supabase.com/docs/guides/getting-started/api-keys)。严禁在客户端填写 secret 或 service_role。默认发信服务只支持项目团队成员的邮箱，使用其他地址前需配置[自己的邮件服务](https://supabase.com/docs/guides/auth/auth-smtp)。
3. 用手机在[个人设置 → 云同步](https://eason20050822.github.io/classic-physique-os/#/settings/cloud)验证邮箱。先备份，再选择「上传本机档案」。电脑用同一项目及邮箱登录，选择「下载云端档案」。若已有云端数据，请先确定哪份是希望保留的版本。
4. 后续修改会同步个人训练、饮食、评分、体检数值和笔记。体验档案和照片仅留本机。发生并发冲突时自动暂停，由你决定保留哪端。断开连接或清除本机档案不会删除云端副本。

可选的 [OpenAI / Gemini 问答](relay/README.md) 通过自己部署的中转调用。默认关闭，发送前可预览训练与恢复摘要。供应商密钥仅配置在中转服务端。

## 开发与发布

使用 Node.js 24，在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

React、TypeScript、Vite 和 Zod 构成静态应用。生产包使用相对路径、哈希路由和按部署路径隔离的 Service Worker。发布目录为 `dist/`。推送到 `main` 会触发 [GitHub Pages 工作流](.github/workflows/deploy-pages.yml)。

```sh
npx playwright install --only-shell chromium
npm run check
npm run e2e
npm run verify:upgrade
```

`check` 依次执行数据校验、餐单校准、ESLint、单元测试、TypeScript、生产构建和子目录资源探测。`e2e` 在生产包上执行浏览器交互测试。`verify:upgrade` 验证首次安装与页面刷新重叠时仍能离线打开，校验 HTTP 200 下的旧首页与损坏图片不会替换可用版本，并用两个标签模拟版本更新，检查未提交输入、缓存隔离与断网重开。另见[部署与公网复验](DEPLOY_NOW.md)、[验收记录](docs/CHECKPOINTS.md)与[数据模型](src/types)。
