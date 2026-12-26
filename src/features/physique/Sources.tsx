import { ExternalLink } from 'lucide-react'
import { evidence } from '@/data/evidence'
import { Gloss, Science } from '@/ui'
import s from './physique.module.css'

const topics = {
  rules: '男子古典健美限重',
  ratios: '黄金比例与测量方法',
  weight: '晨重曲线和平台判断',
} as const
type Topic = keyof typeof topics
const entry = (topic: Topic) => evidence.find((item) => item.title === topics[topic])

export function Sources({ topic }: { topic: Topic }) {
  return (
    <div className={s.sources}>
      {entry(topic)?.links.map(([label, url], i) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {topic === 'rules' ? (i === 0 ? 'IFBB Pro 官方规则' : 'NPC 官方规则') : label}
          <ExternalLink size={13} />
        </a>
      ))}
    </div>
  )
}

export function Basis({ topic, label }: { topic: Topic; label: string }) {
  const detail = entry(topic)
  if (!detail) return null
  return (
    <Science label={label}>
      <Gloss>{detail.method}</Gloss>
      {topic !== 'rules' && <Sources topic={topic} />}
    </Science>
  )
}
