# Wave 4 验收约定

目标是用独立测试找出偏差。各审查者只写分配的测试和记录。主控负责修正产品、合并与发布。验收不接触任何真实健康数据、外部账号或密钥。

| 文件名 | 核查内容 |
| --- | --- |
| math | 日期窗口、晨重斜率、分档和比例界值 |
| training | 力量估算、有效工作量、处方与避痛替换 |
| nutrition | 能量、宏量、熟重、餐量与周报 |
| health | 停训优先级、体检、恢复与巅峰周边界 |
| references | 目录引用、反向索引、组合合法性和同名冲突 |
| desktop | 1440 宽度全路由、可访问性、键盘与图表 |
| mobile | 375 宽度全路由、触屏、底部导航与遮挡 |
| storage | 用户备份、迁移、异常文件、档案隔离和重载 |
| flows | 新手建档、训练和饮食、器械调节、个人档案回看 |

## 交付

每人只在 `audits/04/<文件名>.md` 写简明中文审查结果，再写对应的一份测试。前五项使用 `tests/<文件名>.test.ts`，后四项使用 `e2e/<文件名>.spec.ts`。不要修改其他人的文件或运行全局格式化。禁止 git 修改、安装依赖、发布、修改产品、重建共用 dist、另派人员。若发现问题请尽早报给主控，提供具体输入、重现步骤、实际值、期望值与对应源文件。确有缺陷时保留能证实它的断言，不能通过删除断言、宽松边界、延时、跳过或捕获异常来掩盖失败。主控修复与复跑后会补注最终结论。

- 逻辑审查从独立口算、边界真值、可复算的不变量出发。不要照抄生产公式验证自己。真实内容库可从 `@/data` 导入 `demo, lib`，构造少量测试记录可参考 `tests/support/fixture.ts`。修改前先 structuredClone。固定日期，不使用实际当天作为断言常量。涉及专业结论须核对原始资料，注明依据。
- 界面审查直接使用 `e2e/fixture.ts` 的 test、expect、visit(page,slug)、ready、noOverflow 和 onPhone。临时端口由主控指定，仅使用工作流自动启动的本机 preview。使用隔离浏览器上下文，不依赖其他测试留下的状态。不得上传用户数据。使用可见语义定位，不绑定 CSS 哈希、精确像素和特定系统字体。避免硬等。验证点击、数据结果与错误反馈。检查截图可写入各自的 `artifacts/w4-<文件名>`，不得将非常用截图、追踪或备份放入仓库。
- 测试仅涉及分配的文件。PowerShell 中 `$name` 设为表内英文名。界面审查仅在对应进程中按分配设置 `$env:FORMA_PORT`。本项目工具均已安装。时钟使用 `Get-Date -Format 'yyyy-MM-dd HH:mm:ss K'`。

```powershell
# 逻辑审查
$file = "tests/$name.test.ts"
& .\node_modules\.bin\vitest.cmd run $file
# 界面审查
$file = "e2e/$name.spec.ts"
& .\node_modules\.bin\playwright.cmd test $file --output="artifacts/w4-$name" --workers=1
# 在对应文件上执行
& .\node_modules\.bin\prettier.cmd --write $file
& .\node_modules\.bin\eslint.cmd --max-warnings 0 $file
& .\node_modules\.bin\tsc.cmd --noEmit --pretty false
```

TypeScript 检查时若仅其他任务的未完成文件有输出，说明情况即可，禁止越界修改。每份报告需区分实测范围、发现项、未实测范围。主控将独立执行全量构建、路由巡检、子路径和离线验收。
