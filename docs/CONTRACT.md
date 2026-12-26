# FORMA 应用契约（W1 冻结）

代码根 D:\健身\classic-form。用户需求原文在上层附件，核心是中文古典健美 PWA，适配手机 375 和桌面 1440，公网 GitHub Pages，满数据模拟季与独立私人记录模式。所有模块在本机零 Key 运转，通过已注册的 useApp 共享数据与 Coach Brain。所有子任务独占文件，禁止更改其他路径、git 操作、安装依赖、服务进程和再次分派。结束后简短报告数量、核验和局限。所有写入 UTF-8。详见 OWNERS.md。

## W2 数据生产约定

1. 阅读 src/types/catalog.ts、src/data/registry.ts 确认结构、ID、目标名称，严格使用枚举与 ID。用 TypeScript 具体类型校验，如 `import type {Exercise} from '@/types'` 和 `const items: Exercise[] = [ ... ]; export default items`。除特殊要求一律默认导出对应类型数组，可用纯函数或元组改善可读性。禁止 any、断言绕过类型、占位符、批量换名重复文案。要满足运行时 Zod 的 min 和 max。用 `npx tsx scripts/check-module.ts src/data/exercises/文件名.ts` 单独核验。只对自己的文件执行 prettier，禁止全项目格式化、git 提交。根目录 powershell 用 Set-Location -LiteralPath 'D:\健身\classic-form' 后执行命令，或指定 workdir。无需写总结文件。
2. 每种动作是独立完整的教学卡片，至少区分不同部位、角度、动作路径、器械曲线与限制。simple 至少 18 字且新手一听就会，写一个「怎么做」的关键动作。setup 写站/握距、凳/关节轴对齐或角度。motion 写可观察的起止标志和路径。breathing 给出核心控制和呼吸。tempo 离心、底停、向心、顶停或等长秒数。mechanics 讲力矩与负荷随动作变化，区分机械外力与肌肉张力。shape 说明对古典身材意义和限制。errors 至少两个具体错误-纠正对。advanced 说明具体适合与不适合的进阶技术与停止标准。caution 是这个动作容易给哪些关节带来额外负担，避免把所有动作标满，准确体现个体差异和支撑、握法、动作角度的影响。alternatives 2~6 个必须存在且尽量同主肌，有一个器械被占时可用的不同器材选择，考虑不适时降负荷/调整握法的选择。adaptation 明确为什么怎么换，严禁许诺治疗。若以一节10个为量级，不得压缩成少量泛化模板。内容需原创、中文自然专业、含必要英文。所有设备和动作 ID 按 registry.ts，不得新增。可以丰富名称但不可改变定义。
3. 器械需写准品牌类别而非虚构型号。注明配重片、凸轮、连杆个体差异。至少写面对长肢与短肢使用者的具体适配，改装必须安全（只用厂家允许的固定件；不建议改配重插销、破坏限位、堆叠松散垫块）。其他专业数据同样要求可执行和克制。
4. 使用 web 工具验证复杂、生僻或健康类断言，仅参考原始论文、学术团体或官方资料并原创归纳，勿抄网页文案。若 schema 有 source 字段须保存可靠 HTTPS 来源。其他工作包以 `export const references: string[] = [...]` 在同文件末列出实际用于该模块的 1-6 个来源原始链接，主控聚合引用。避免二手营销、绝对化、部位孤立神话、医疗诊断、药物或危险水盐策略。公共网站仅面向成年人。严禁全局写操作。

## W3 UI 与数据

每人仅写 src/features/自己负责的文件夹，默认导出无 props 页面 index.tsx，可附带 CSS Module 和子组件，禁止裸全局选择器。src/ui/base.css 统一颜色与尺寸，独立页面外已包 h1、日期全局选择、快录入、体验/个人模式、专业切换和移动底部导航，勿重复全站大标题或导航。阅读 src/ui/index.tsx 和 src/types/system.ts。桌面内容约 1120px，手机 375px 内容 343px，宽高自适应。无横向溢出或遮挡，文字避免小于 13px，正文 16px，交互区域尽可能 44px，使用 lucide-react 统一图标。采用简体中文。特别关注首次进入信息层级、卡片质感、图表排版和空状态，勿堆满文字。避免营销、冗余免责声明、假按钮、假数据和 emoji。每个按钮均能触发真实行为。操作总有反馈，危险操作确认。
- from '@/state' 的 useApp() 持有 profile、date、day、brain、lib、mode、pro、route、param、hasPrivate。不可直接改。editDay(draft=>{...},date?)、patchDay({字段},date?)、editProfile(p=>{...}) 同步校验并返回 boolean，副作用自动保存与重算，失败自动显示错误。不要把 NaN 或空字符串写进数值。navigate('route',param?) 通过 #/route/param，setDate(iso)，setPhase(phase)，notify('消息',tone?)，openOnboarding()。通用工具看 src/lib/time.ts。任何日期计算要用这些工具。日期切换时重置表单。所有页面必须支持从零开始的个人模式。不要自行缓存用户数据。默认对象示例代码见类型，不要重复公式。
- src/lib/brain.ts 单一派生数据源。训练用 src/lib/training.ts，饮食用 diet.ts，形体用 physique.ts，有氧 energy.ts。注意日期无未来泄漏。food 的 yieldFactor 是熟重/生重。Day.macros 仅无 meals 时使用。照片格式 demo-1-1 至 demo-4-4 对应 public/images/checkins.webp 四行四列，按 1 到 4 从上至下、从左至右裁切背景，整张为 1254x1254。照片上传本机压成 jpeg/webp，禁止外传。demo 日期 demoStart 到 demoShow，读 src/data/registry.ts。顶栏按日期查看 112 天。所有路径用 import.meta.env.BASE_URL + 'images/...' 或 import，不可根路径。
- 使用 '@/ui' 的 Card、Title、Button、Tag、Progress、Segments、Field、Modal、Insight、Science、Gloss、Term、Photo 等。全站用 .stack .row .between .grid2 .grid3 .grid4 .gold .muted .meta .positive .negative .figure .eyebrow 等样式。<Photo index={0}/> 是方形背景，0~8 分别是胸、背、腿、肩、手臂、核心、餐食、哑铃、休息。颜色 CSS 变量 --bg --panel --line --surface --text --gold --muted --blue --green --red，优雅克制。标题字体中文 18，数据 28~42 使用 var(--display)。图表自定 ResizeObserver 尺寸或 recharts ResponsiveContainer minWidth={0} minHeight={...} initialDimension，杜绝 width/height -1 警告。图表用带图例的主题色，空值用 —。
- 所有关键建议默认置顶一句可执行大白话，详细解释用 <Science>...</Science>，全局开关自动联动。包含术语的文本优先 <Gloss>{string}</Gloss>，个别 <Term>RIR</Term>，勿嵌套按钮。全局词典自动匹配其他普通文本。需要时给出实际来源链接 target="_blank" rel="noreferrer"。不能让用户误以为计算是医学建议、个人必然结果或药品处方。
- 避免使用可选 API 存储敏感凭据。使用严格的 TypeScript 和 ESLint。npx eslint src/features/目录 --max-warnings 0，npx tsc --noEmit 只检查本目录的报错。禁止变更公共文件，提议发给主控。
