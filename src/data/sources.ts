import raw from './studies.json'
import { evidence } from './evidence'
import { healthLinks } from './health'
export type Paper = { title: string; journal: string; year: string; doi?: string }
export const studies: Record<string, Paper> = raw
const known = new Map(
  [...evidence.flatMap((e) => e.links), ...healthLinks].map(([name, href]) => [href, name]),
)
export function citation(href: string) {
  const src = new URL(href)
  const domain = src.hostname.replace(/^www\./, '')
  const pmid = domain === 'pubmed.ncbi.nlm.nih.gov' ? src.pathname.split('/')[1] : ''
  const paper = studies[pmid]
  const doi = paper?.doi && /^10\.\d{4,9}\//.test(paper.doi) ? 'https://doi.org/' + paper.doi : undefined
  const slug = src.pathname.split('/').filter(Boolean).at(-1)
  const name =
    known.get(href) ?? paper?.title ?? (slug && slug.length > 3 ? slug.replace(/[-_]/g, ' ') : domain)
  const label = paper ? paper.journal + ' · ' + paper.year + ' · PMID ' + pmid : domain
  return { name, label, doi, pmid, domain, href }
}
export function foodSource(id: number) {
  const url = new URL('https://fdc.nal.usda.gov/food-search/')
  url.searchParams.set('query', String(id))
  url.searchParams.set('type', 'SR Legacy')
  return url.href
}
export const modulesCN: Record<string, string> = {
  'demo-prep-16w': '模拟赛季与检测参考',
  'exercises/press': '胸部推举',
  'exercises/fly': '胸部内收',
  'exercises/lat': '背阔肌与下拉',
  'exercises/row': '上背与划船',
  'exercises/dpress': '推肩与斜方肌',
  'exercises/draise': '肩中束与后束',
  'exercises/curl': '肘屈肌群',
  'exercises/triceps': '肱三头肌',
  'exercises/grip': '前臂与握力',
  'exercises/quad': '股四头肌',
  'exercises/ham': '腘绳肌',
  'exercises/glute': '臀肌',
  'exercises/hip': '髋内收与外展',
  'exercises/calf': '小腿与踝',
  'exercises/core': '腹部与真空腹',
  'exercises/spine': '竖脊与后链',
  'equipment/chest': '胸肩器械',
  'equipment/back': '拉背器械',
  'equipment/squat': '深蹲与腿推',
  'equipment/legs': '腿屈伸与臀部',
  'equipment/weights': '自由重量与支撑',
  'equipment/cable': '滑轮与握把',
  'equipment/gear': '护具与配件',
  'nutrition/protein': '肉禽蛋与水产',
  'nutrition/starch': '谷物与薯类',
  'nutrition/produce': '水果与蔬菜',
  'nutrition/extras': '乳品、豆类与油脂',
  'nutrition/peri': '围训练营养',
  'nutrition/supplements': '补剂证据',
  'programs/classic': '古典特化分化',
  'programs/basics': '全身与基础分化',
  'posing/front': '正面与侧面造型',
  'posing/back': '背面与自选造型',
  'posing/practice': '腹部控制与上台',
  'peak-week/plan': '巅峰周日历',
}
