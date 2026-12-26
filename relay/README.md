# 可选教练问答中转

完整的战备评分、趋势、训练建议、饮食计划和周报均由浏览器生成，无需模型、账户或后端。只有手动点「发送」才会调用本服务。每人自行部署，费用和数据保留政策由选择的服务决定。

## 部署

1. 在项目根目录执行 `npm ci`，用自己的 Cloudflare 账户运行 `npx wrangler login`。检查本目录 wrangler.toml 的 ALLOWED_ORIGIN。它只包含协议、域名和端口，GitHub Pages 不带仓库路径。另一域名需单独配置。它限制浏览器跨站调用，访问控制还依赖独立的访问码。
2. 从供应商控制台确认可用的文本模型。在 wrangler.toml 的 [vars] 中填写 `OPENAI_MODEL` 或 `GEMINI_MODEL` 的模型 ID（不带 models/）。在本地密码管理器生成 32 个以上随机字母数字作为 RELAY_ACCESS，不要复用任何服务的密钥。按照 [Cloudflare Worker 密钥文档](https://developers.cloudflare.com/workers/configuration/secrets/) 交互输入。只需选一个模型服务。

```sh
cd relay
npx wrangler secret put RELAY_ACCESS
npx wrangler secret put OPENAI_API_KEY
npx wrangler deploy
```

选 Gemini 时用 `npx wrangler secret put GEMINI_API_KEY` 替代 OpenAI 那一行。不要将凭据写入 TOML、前端代码、网址或 Git。Worker 是独立的付费接口入口，建议按个人需求限制供应商权限，设置用量告警与服务端调用限额，访问码泄露时立即轮换。

3. 在 FORMA 的个人设置或教练周报点「进阶教练对话」，填入自己的 Worker HTTPS 地址（路径 /coach）与 RELAY_ACCESS。固定供应商接口为 [OpenAI Responses](https://developers.openai.com/api/docs/guides/text) 和 [Gemini generateContent](https://ai.google.dev/api/generate-content)。网站只保存地址和服务名，访问码仅用于当前弹窗。请遵循 [API 密钥安全建议](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)。

## 数据范围

- 每次提交当前问题和最多 3 轮上下文。选择「附上训练与恢复摘要」才另附白名单中的统计量，发送前可展开预览。再次关闭附带摘要时，既有上下文仍可能提及这些数字，可以先清空对话。不要把身份、病历或其他敏感内容写进自由文本。
- 客户端与中转均按 src/types/dialogue.ts 的严格结构校验。中转禁止自定义供应商 URL、不记录消息、不回显上游错误，OpenAI 请求设置 store 为 false。供应商与托管方仍可能按自身政策记录调用。只用自己信任的服务。
- 自动测试以本地模拟响应验证两个接口、摘要限制、跨域、错误和鉴权，不消耗调用额度。生产站点默认没有共享密钥或共享中转。
