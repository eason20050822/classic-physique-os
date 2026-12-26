# 上线与复验

[访问 FORMA](https://eason20050822.github.io/classic-physique-os/) · [查看部署任务](https://github.com/eason20050822/classic-physique-os/actions/workflows/deploy-pages.yml)

## 这个仓库

推送已审核的提交到 `main` 即可触发 [Pages 工作流](.github/workflows/deploy-pages.yml)。首次使用时，在项目根目录运行下面两行 PowerShell。已有对应账号的 GitHub CLI 会话可跳过第一行。

```powershell
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
.\scripts\publish.ps1
```

脚本只接受 `eason20050822` 和项目指定的 HTTPS 远程地址。工作树应干净。它核对账号及[全部远程地址](https://git-scm.com/docs/git-push)，抓取与推送目标各限一个。按需创建公开仓库、推送当前提交并选择 Actions 作为 Pages 来源。若远程已是同一提交，则手动触发一次构建。不会强推，不会将已有私有仓库改为公开。可追加 `-PreflightOnly` 只读检查。

[GitHub 自定义 Pages 工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)和[站点 API](https://docs.github.com/en/rest/pages/pages)说明了构建与发布权限。若账号或组织策略禁用 Pages，先由项目管理员恢复权限。

如果 `git push` 报本机代理连接失败，先确认直连符合你的网络设置。可单次使用 `git -c http.proxy= -c http.https://github.com.proxy= push origin main`。这条命令只改变当前进程的连接设置。初次开站若在 `configure-pages` 步骤失败，检查 Pages 来源已为 GitHub Actions 后，在 Actions 页面重新运行失败的任务。

## 验收

- 在 Node.js 24 下执行 `npm ci`、`npx playwright install --only-shell chromium`、`npm run check`、`npm run e2e`、`npm run verify:upgrade`。本地测试使用独立端口和严格的仓库子路径，不存在的文件返回 404。
- 工作流的 Publish 步骤成功后，执行 `npm run probe -- https://eason20050822.github.io/classic-physique-os/`，检查 HTTPS、资源类型、清单、图标、作用域和整批文件的内容哈希。需要核对目标提交时，在命令末尾追加该次构建日志 `Offline cache` 后的 `forma-` 版本号。流水线的 `Verify the public release` 通过[任务输出](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs)自动比对本次构建，遇到[缓存传播延迟](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)会重试。若只有校验超时，可稍后重跑该任务。
- 离线安装及缺失资源补齐均使用[请求完整性校验](https://developer.mozilla.org/en-US/docs/Web/API/RequestInit#integrity)。即使 HTTP 为 200，内容与本次发布不符也会拒绝更新。待资源齐备，可在「个人设置 → 使用偏好」中重新检查更新。
- 打开[动作深链](https://eason20050822.github.io/classic-physique-os/#/exercises/lat-01)并刷新，在「个人设置 → 使用偏好」确认离线就绪。版本更新后关闭所有 FORMA 标签再重新打开。
- 在已安装 Chromium 的本地目录，可以用以下 PowerShell 命令检查已部署页面。测试在隔离的浏览器配置中写入虚构记录。退出后恢复环境变量，后续测试默认继续使用本地预览。

```powershell
$oldUrl = $env:FORMA_URL
try {
    $env:FORMA_URL = 'https://eason20050822.github.io/classic-physique-os/'
    npm run e2e -- e2e/pwa.spec.ts e2e/desktop.spec.ts:71 e2e/mobile.spec.ts:85 e2e/flows.spec.ts
} finally {
    $env:FORMA_URL = $oldUrl
}
```

## 换域名

静态产物为 `dist/`，入口使用 [Vite 相对基址](https://vite.dev/guide/build.html#relative-base)和哈希路由。另附 [Vercel](vercel.json) 与 [Cloudflare 静态资源](wrangler.toml) 配置。部署到其他域名、仓库名或浏览器前请先导出带照片的 JSON，再在新地址导入。生产站点无需后台密钥。可选的 [独立问答中转](relay/README.md) 需按新域名设置允许来源。
