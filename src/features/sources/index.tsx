import { useMemo, useState } from 'react'
import {
  BookOpen,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  Search,
  BookMarked,
  ArrowUpRight,
  Link2,
} from 'lucide-react'
import { canonical, dictionary } from '@/data/dictionary'
import { healthLinks } from '@/data/health'
import { evidence } from '@/data/evidence'
import { references, lib, fdcIds } from '@/data'
import { citation, modulesCN, studies, foodSource } from '@/data/sources'
import descriptions from '@/data/food-names.json'
import { useApp, navigate } from '@/state'
import { normalizeQuery } from '@/lib/search'
import { Button, Card, Empty, Gloss, Science, Segments, Tag, Title } from '@/ui'
import s from './sources.module.css'

const tabs = [
  { label: '术语词典', value: 'words' },
  { label: '计算依据', value: 'methods' },
  { label: '原始资料', value: 'refs' },
] as const
type Mode = (typeof tabs)[number]['value']
const names: Record<string, string> = descriptions
const common = [
  'RIR',
  'RPE',
  'MEV',
  'MAV',
  'MRV',
  '碳循环',
  'e1RM',
  '战备指数',
  'LISS',
  '充碳',
  '真空腹',
  '伸展位半程',
]
const words = Object.keys(dictionary).sort((a, b) => a.localeCompare(b, 'zh-CN'))
type Resource = ReturnType<typeof citation> & { areas: string[]; primary: string }
function bibliography() {
  const list = new Map<string, Resource>()
  function add(area: string, href: string, primary = '') {
    if (!href) return
    const item = list.get(href) ?? { ...citation(href), areas: [], primary }
    if (!item.areas.includes(area)) item.areas.push(area)
    if (!item.primary && primary) item.primary = primary
    list.set(href, item)
  }
  for (const [k, refs] of Object.entries(references)) for (const url of refs) add(modulesCN[k], url)
  for (const item of evidence) for (const [title, url] of item.links) add(item.category, url, title)
  for (const [title, url] of healthLinks) add('体检指标', url, title)
  for (const item of lib.equipment) if (item.source) add('器械原厂资料', item.source, item.name)
  for (const item of lib.supplements) add('补剂证据', item.source, item.name)
  for (const item of lib.peri) add('围训练营养', item.source)
  return [...list.values()].map((r) => ({
    ...r,
    search: normalizeQuery([...r.areas, r.primary, r.label, r.name, r.doi ?? '', r.domain, r.href].join(' ')),
  }))
}
const resources = bibliography()
const groups = [...new Set(resources.flatMap((r) => r.areas))]
const categories = [...new Set(evidence.map((e) => e.category))]
function findText(text: string, query: string) {
  if (!query.trim()) return true
  const norm = normalizeQuery(text)
  return query
    .trim()
    .split(/\s+/)
    .every((q) => norm.includes(normalizeQuery(q)))
}
function GoTo({ url, title }: { url: string; title: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className={s.external}>
      {title}
      <ExternalLink size={13} />
    </a>
  )
}
function Words({ q, change }: { q: string; change: (s: string) => void }) {
  const found = useMemo(
    () =>
      words
        .filter((key) => findText(key + ' ' + dictionary[key], q))
        .sort(
          (a, b) =>
            Number(b === canonical(q)) - Number(a === canonical(q)) ||
            Number(normalizeQuery(b).includes(normalizeQuery(q))) -
              Number(normalizeQuery(a).includes(normalizeQuery(q))),
        ),
    [q],
  )
  const [limit, more] = useState(30)
  return (
    <div className="stack">
      <Card>
        <Title icon={<BookOpen size={19} />} sub="悬停或点按正文中的术语，随时查看解释。">
          常用术语
        </Title>
        <div className="row">
          {common.map((k) => (
            <Button
              key={k}
              className="small"
              variant={canonical(q) === k ? 'outline' : 'soft'}
              onClick={() => change(k === q ? '' : k)}
            >
              {k}
            </Button>
          ))}
        </div>
      </Card>
      <div className="between">
        <h2>{q.trim() ? '检索结果' : '全部词条'}</h2>
        <span className="meta">{found.length} 个</span>
      </div>
      {!found.length ? (
        <Empty action={<Button onClick={() => change('')}>清空搜索</Button>}>
          试试短一点的词或英文缩写。
        </Empty>
      ) : (
        <>
          <div className={s.wordGrid} data-no-terms="">
            {found.slice(0, limit).map((k) => (
              <article key={k} className={s.word} data-active={canonical(q) === k}>
                <h3>{k}</h3>
                <p>{dictionary[k]}</p>
                <button
                  type="button"
                  aria-label={'定位词条 ' + k}
                  title="打开词条链接"
                  onClick={() => {
                    change(k)
                    navigate('sources', k)
                  }}
                >
                  <Link2 size={16} />
                </button>
              </article>
            ))}
          </div>
          {limit < found.length && (
            <Button onClick={() => more((n) => n + 30)}>查看更多词条（剩余 {found.length - limit}）</Button>
          )}
        </>
      )}
    </div>
  )
}
function Methods({ q }: { q: string }) {
  const [filter, select] = useState('')
  const found = evidence.filter(
    (e) =>
      (!filter || e.category === filter) &&
      findText(e.title + e.category + e.summary + e.method + e.links.flat().join(' '), q),
  )
  return (
    <div className="stack">
      <div className="row">
        {['', ...categories].map((c) => (
          <Button
            key={c}
            className="small"
            variant={filter === c ? 'outline' : 'soft'}
            aria-pressed={filter === c}
            onClick={() => select(c)}
          >
            {c || '全部'}
          </Button>
        ))}
      </div>
      <div className="grid2">
        {found.map((item) => (
          <Card key={item.title}>
            <Title icon={<FlaskConical size={18} />} action={<Tag tone="muted">{item.category}</Tag>}>
              {item.title}
            </Title>
            <p>
              <Gloss>{item.summary}</Gloss>
            </p>
            <Science label="算法、适用范围与依据">
              <Gloss>{item.method}</Gloss>
            </Science>
            <div className={s.links}>
              {item.links.map(([label, href]) => (
                <GoTo key={href} title={label} url={href} />
              ))}
            </div>
          </Card>
        ))}
      </div>
      {!found.length && <Empty>换一个搜索词或分类。</Empty>}
    </div>
  )
}
function Library({ q }: { q: string }) {
  const [group, set] = useState('')
  const [limit, more] = useState(24)
  const fromUSDA = group === 'USDA'
  const foodResults = lib.foods.filter((f) => findText(f.name + ' ' + names[f.id] + ' ' + fdcIds[f.id], q))
  const found = resources.filter((item) => (!group || item.areas.includes(group)) && findText(item.search, q))
  const n = fromUSDA ? foodResults.length : found.length
  return (
    <div className="stack" data-no-terms="">
      <Card>
        <Title icon={<BookMarked size={19} />}>证据与资料来源</Title>
        <p>
          本站收录 {resources.length} 条外部资料，其中 {Object.keys(studies).length} 篇论文已收录 PubMed
          题录。另有 {lib.foods.length} 种食材可按美国农业部食物编号核对。
        </p>
        <div className={s.filter}>
          <select
            aria-label="资料分类"
            value={group}
            onChange={(e) => {
              set(e.target.value)
              more(24)
            }}
          >
            <option value="">全部资料</option>
            <option value="USDA">USDA 食物原始记录</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <Button
            variant={fromUSDA ? 'outline' : 'soft'}
            onClick={() => {
              set(fromUSDA ? '' : 'USDA')
              more(24)
            }}
          >
            {fromUSDA ? '返回文献' : '查食物编号'}
            <ChevronRight />
          </Button>
        </div>
        <small>
          外部网页需要联网，可能有地区或访问限制。器械调节以现场机型说明为准，训练区间和外观参考值属于可调整的经验设定。
        </small>
      </Card>
      <div className="between">
        <h2>{fromUSDA ? 'USDA · SR Legacy' : '资料目录'}</h2>
        <small>{n} 条结果</small>
      </div>
      {n ? (
        <div className={s.refList}>
          {fromUSDA
            ? foodResults.slice(0, limit).map((f) => (
                <article key={f.id}>
                  <button className={s.food} onClick={() => navigate('nutrition', f.id)}>
                    {f.name}
                    <ArrowUpRight size={17} />
                  </button>
                  <p className="meta">
                    {names[f.id]} · {f.basis}
                  </p>
                  <GoTo title={'FDC ' + fdcIds[f.id]} url={foodSource(fdcIds[f.id])} />
                </article>
              ))
            : found.slice(0, limit).map((item) => (
                <article key={item.href}>
                  <p className="meta">{item.areas.join(' · ')}</p>
                  <h3>
                    <GoTo title={item.pmid ? item.name : item.primary || item.name} url={item.href} />
                  </h3>
                  <div className="row">
                    <small>{item.label}</small>
                    {item.doi && (
                      <GoTo title={'DOI ' + item.doi.replace('https://doi.org/', '')} url={item.doi} />
                    )}
                  </div>
                </article>
              ))}
        </div>
      ) : (
        <Empty>这个分类里没有匹配的来源。</Empty>
      )}
      {n > limit && <Button onClick={() => more((v) => v + 24)}>查看更多资料（剩余 {n - limit}）</Button>}
    </div>
  )
}
function Content({ param }: { param: string }) {
  const [tab, select] = useState<Mode>(param === 'refs' ? 'refs' : param === 'methods' ? 'methods' : 'words')
  const [q, change] = useState(canonical(param) ?? '')
  const hint = {
    words: '搜术语或解释，例如 RIR、肩胛下沉',
    methods: '搜算法与方法，例如 减载、腰围',
    refs: '搜主题、论文、PMID 或 DOI',
  }
  return (
    <div className="stack">
      <div className={s.toolbar}>
        <Segments<Mode>
          value={tab}
          label="资料类型"
          onChange={(k) => {
            select(k)
            change('')
          }}
          items={tabs}
        />
        <label className={s.search}>
          <Search size={17} />
          <input
            type="search"
            value={q}
            onChange={(e) => change(e.target.value)}
            aria-label="检索资料"
            placeholder={hint[tab]}
            maxLength={128}
          />
        </label>
      </div>
      {tab === 'words' ? (
        <Words q={q} change={change} />
      ) : tab === 'methods' ? (
        <Methods q={q} />
      ) : (
        <Library q={q} />
      )}
    </div>
  )
}
export default function Sources() {
  const { param } = useApp()
  return <Content param={param} key={param} />
}
