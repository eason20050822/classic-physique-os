# FORMA 第五波上线审查

**本机子路径验收通过，公网发布待独立确认。** 北京时间 2026-12-27，检查起点 `6be277c`，复核至 `ee4327e` 及审查期间更新的发布脚本、离线缓存、探测脚本和工作流。以下版本号仅标识本机已有产物。本轮未安装、重建、推送、开站或访问已登录会话，未执行发布脚本。

## 需要关注的结果

1. **已修正安装时混入旧首页的问题。** 在内存中运行原版 `forma-4d7a5fff83069270`，模拟 73 个请求均返回 200，仅将首页入口替换成未列入本版清单的旧 JS。导航取得旧首页，`forma:status` 仍报告 `total=73, missing=0`。修订后的 [worker.mjs](../../scripts/worker.mjs) 为安装和补齐请求设置逐文件摘要，[升级测试](../../scripts/verify-upgrade.mjs) 也同步处理了测试首页。用本机严格子路径服务器模拟两种错误响应，分别替换入口文件名、仅改首页内容，探测脚本均拒绝。将新 worker 创建的首页请求交由 Node 原生 fetch 验证，两种错误响应均因完整性不符失败，并触发空缓存清理。这里模拟了 Cache 接口，浏览器端仍应执行升级测试。参见 [W3C Cache.addAll](https://w3c.github.io/ServiceWorker/#cache-addAll) 与 [Fetch 完整性校验](https://fetch.spec.whatwg.org/#concept-request-integrity-metadata)。
2. **首次开站有先后顺序要求。** [发布脚本](../../scripts/publish.ps1) 先推送，再创建或切换到 `build_type=workflow`。若开站晚于构建中的 `configure-pages`，确认来源已经生效后重跑目标提交即可。脚本输出站点 URL 只说明已发出请求。`-PreflightOnly` 也没有验证实际写入权限。参见 [GitHub Pages API](https://docs.github.com/en/rest/pages/pages) 与 [configure-pages 默认配置](https://github.com/actions/configure-pages/blob/45bfe0192ca1faeb007ade9deae92b16b8254a0d/action.yml)。
3. **已复核两处修正。** 脚本现在通过 `--all` 要求抓取与推送地址分别唯一，PowerShell 静态解析零错误。原先只核对首条地址，多地址配置下可能向额外目标推送。[Git remote](https://git-scm.com/docs/git-remote) 和 [Git push](https://git-scm.com/docs/git-push) 说明了二者行为。新的 [公网校验任务](../../.github/workflows/deploy-pages.yml) 将构建版本传给 [probe](../../scripts/probe-pages.mjs)。本机传入正确版本返回 0，换成 `forma-0000000000000000` 返回 1，能识别完整但过期的站点。

## 发布内容和隐私

- 本机 `npm run probe` 在严格的 `/classic-physique-os/` 下返回 HTTP 200。修订后的离线版本 `forma-2951013c280c6d53`，73 项共 4,535,893 字节。独立枚举确认清单覆盖除 `sw.js` 自身外的全部产物，3 个 PNG 图标像素尺寸均与清单一致。预览服务使用 `no-store`，不能据此判断公网缓存。
- [Vite 相对基址](https://vite.dev/guide/build.html#relative-base)、哈希路由、清单起始地址和注册作用域均指向项目目录。缓存键含完整作用域。更新等待旧页面关闭，激活时只清理本作用域旧缓存。已有测试覆盖首装刷新、两标签升级、离线重开和缺图修复，本轮只读核对了这些测试。
- 构建与发布权限分开，只有主分支部署任务获 Pages 写入和 OIDC 权限，发布包限定为 `dist/`。符合 [GitHub 自定义 Pages 工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。五个固定提交与官方发布页一致，分别为 [checkout](https://github.com/actions/checkout/releases/tag/v7.0.1)、[setup-node](https://github.com/actions/setup-node/releases/tag/v7.2.0)、[configure-pages](https://github.com/actions/configure-pages/releases/tag/v6.0.0)、[upload-pages-artifact](https://github.com/actions/upload-pages-artifact/releases/tag/v5.0.1) 和 [deploy-pages](https://github.com/actions/deploy-pages/releases/tag/v5.0.1)。
- `ee4327e` 的跟踪清单有 357 项，含文档截图、二维码、交接与审查记录。公开仓库会公开这些文件及提交历史。按路径未见环境文件、私钥文件、数据库、测试结果或本机产物被跟踪。本轮未查历史内容或凭证，不能据此排除所有敏感信息。
- [存储代码](../../src/state/persistence.ts) 按目录区分键名。同源其他网页仍可能读取档案，[备份页](../../src/features/settings/Backups.tsx) 和 README 已提醒。[建档页面](../../src/shell/Onboarding.tsx) 也已补充未加密和同源访问提示，本轮核对了源码。敏感资料宜用独立可信域名和私人浏览器配置。可选同步剔除照片，问答默认不附摘要。GitHub Pages 会记录访客 IP。参见 [HTML 同源存储说明](https://html.spec.whatwg.org/multipage/webstorage.html#security-storage) 与 [GitHub Pages 数据收集](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)。

## 公网放行核对

确认目标提交的构建、部署和公网校验都成功。手动复测按 [部署说明](../../DEPLOY_NOW.md) 将目标构建日志中 `Offline cache` 后的版本号追加到探测命令末尾。若仅校验超时，先核对版本与网络，站点更新可能有[传播延迟](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)。用新浏览器配置打开 [动作深链](https://eason20050822.github.io/classic-physique-os/#/exercises/lat-01)，刷新并确认离线就绪，再断网重开、切到未访问页面，核对体验记录可保存和恢复。验收应保留目标提交、工作流链接与实际公网版本。
