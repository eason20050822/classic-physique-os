import { useId, useState } from 'react'
import { ArrowDown, ChevronDown, MousePointerClick, ScanLine } from 'lucide-react'
import { atlasPoints } from '@/data/illustrations'
import { muscles } from '@/types'
import type { Muscle } from '@/types'
import { Button, Card, Gloss } from '@/ui'
import s from './Atlas.module.css'

const image = import.meta.env.BASE_URL + 'images/atlas.webp'

// Contours on the LEFT half of each figure, in the native 1254px plate.
// Reflection axes are the sternum (349) and spine (911), not image quarters.
const contours: Record<Muscle, { front?: string; back?: string }> = {
  胸: {
    front: 'M277 216 Q309 210 342 226 Q351 250 346 292 C338 335 253 331 241 289 C250 261 268 242 277 216Z',
  },
  背阔: { back: 'M801 310 Q844 323 875 307 L899 359 Q871 380 862 419 Q810 387 801 310Z' },
  上背: {
    back: 'M911 135 L875 147 Q859 182 806 212 C845 213 865 227 868 263 Q876 319 911 376Z M798 279 L849 233 Q864 244 875 306 Q804 331 798 279Z',
  },
  前束: { front: 'M249 213 Q266 208 278 216 Q268 244 241 289 L215 301 Q218 249 249 213Z' },
  中束: { front: 'M249 213 Q216 250 215 301 L190 318 Q172 235 249 213Z' },
  后束: { back: 'M751 310 Q736 222 809 210 Q832 211 849 231 C813 280 772 272 751 310Z' },
  二头: { front: 'M241 286 C255 312 231 380 200 404 L177 397 Q170 364 190 316 L218 300Z' },
  三头: { back: 'M791 277 Q827 339 772 415 L735 384 Q742 303 791 277Z' },
  前臂: {
    front: 'M177 383 Q123 438 124 496 L108 537 L141 554 Q212 470 218 385 Q192 416 177 383Z',
    back: 'M736 382 Q698 435 692 495 L676 542 L706 557 C735 508 777 478 778 405Z',
  },
  股四头: {
    front:
      'M230 627 Q263 614 303 626 Q316 688 325 717 C331 750 315 784 299 782 Q282 764 263 770 C231 764 223 676 230 627Z',
  },
  腘绳: {
    back: 'M786 640 Q852 640 906 651 C881 714 887 795 860 836 L846 794 Q830 784 802 836 L805 767 Q780 704 786 640Z',
  },
  臀: { back: 'M816 486 Q855 469 911 482 L911 603 Q856 626 792 597Z' },
  内收: { front: 'M303 626 L345 639 Q340 680 325 724 Q306 674 303 626Z' },
  小腿: {
    front: 'M240 827 Q266 856 300 833 Q317 928 280 1048 L250 1053 Q199 901 240 827Z',
    back: 'M801 839 Q818 792 856 826 Q882 937 844 999 L836 1061 L809 1061 Q758 915 801 839Z',
  },
  核心: { front: 'M250 311 Q313 344 349 301 L349 501 Q292 497 257 481 Q276 438 265 401 Q249 364 250 311Z' },
  竖脊: { back: 'M910 377 L898 358 Q862 382 862 425 L881 470 L911 476Z' },
}

function Outline({ muscle }: { muscle: Muscle }) {
  const { front, back } = contours[muscle]
  return (
    <>
      {front && (
        <>
          <path d={front} />
          <path d={front} transform="translate(698 0) scale(-1 1)" />
        </>
      )}
      {back && (
        <>
          <path d={back} />
          <path d={back} transform="translate(1822 0) scale(-1 1)" />
        </>
      )}
    </>
  )
}

// A detail view reuses the marked plate instead of implying a generic workout
// photo demonstrates a specific grip, machine, joint angle or range of motion.
export function MuscleDetail({ muscle }: { muscle: Muscle }) {
  const point = atlasPoints[muscle]
  const left = point.x < 50 ? 49 : 611
  const top = Math.min(654, Math.max(0, Math.round(point.y * 12.54 - 300)))
  return (
    <svg
      viewBox={[left, top, 600, 600].join(' ')}
      className={s.closeup}
      role="img"
      aria-label={'主练部位示意，' + point.label}
    >
      <image href={image} width={1254} height={1254} />
      <g className={s.highlight}>
        <Outline muscle={muscle} />
      </g>
    </svg>
  )
}

type AtlasProps = {
  muscle: Muscle | ''
  setMuscle: (value: Muscle | '') => void
  count: number
  jump: () => void
  expanded: boolean
  toggle: () => void
}

export function Atlas({ muscle, setMuscle, count, jump, expanded, toggle }: AtlasProps) {
  const [preview, setPreview] = useState<Muscle | ''>('')
  const active = preview || muscle
  const point = active && atlasPoints[active]
  const id = useId()
  function choose(m: Muscle) {
    setPreview('')
    setMuscle(m === muscle ? '' : m)
  }
  return (
    <Card className={s.card}>
      <div className={s.head}>
        <h2>
          <span className={s.desktop}>
            <ScanLine size={20} />
            肌群图谱
          </span>
          <button
            type="button"
            className={s.toggle}
            aria-expanded={expanded}
            aria-controls={id}
            onClick={toggle}
          >
            肌群图谱 <ChevronDown size={18} />
          </button>
        </h2>
        <select
          aria-label="按主练肌群筛选"
          value={muscle}
          onChange={(e) => {
            setPreview('')
            setMuscle(muscles.find((m) => m === e.currentTarget.value) ?? '')
          }}
        >
          <option value="">全部肌群</option>
          {muscles.map((m) => (
            <option key={m} value={m}>
              {m} · {atlasPoints[m].label}
            </option>
          ))}
        </select>
      </div>
      <div id={id} className={s.content} data-open={expanded}>
        <div className={s.map}>
          <img
            src={image}
            width={1254}
            height={1254}
            alt="左侧为正面，右侧为背面。点选金色标记或使用上方菜单筛选主练肌群。"
            draggable={false}
          />
          <svg className={s.overlay} aria-hidden="true" viewBox="0 0 1254 1254">
            {muscles.map((m) => (
              <g
                key={m}
                className={active === m ? s.highlight : s.hit}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setPreview(m)
                }}
                onPointerLeave={() => setPreview('')}
                onClick={() => choose(m)}
              >
                <Outline muscle={m} />
              </g>
            ))}
          </svg>
          {muscles.map((m) => {
            const p = atlasPoints[m]
            return (
              <button
                key={m}
                type="button"
                style={{ left: p.x + '%', top: p.y + '%' }}
                className={s.pin}
                aria-label={'筛选' + p.label}
                aria-pressed={m === muscle}
                data-active={active === m}
                title={p.label}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setPreview(m)
                }}
                onPointerLeave={() => setPreview('')}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) setPreview(m)
                }}
                onBlur={() => setPreview('')}
                onClick={() => choose(m)}
              >
                <span />
              </button>
            )
          })}
          <span className={s.front}>正面</span>
          <span className={s.back}>背面</span>
        </div>
        <div className={s.caption}>
          {point ? (
            <>
              <div className="between">
                <h3 className="gold">{point.label}</h3>
                {active === muscle && (
                  <Button variant="ghost" className={'small ' + s.jump} onClick={jump}>
                    {count} 个结果 <ArrowDown />
                  </Button>
                )}
              </div>
              <p>
                <Gloss>{point.guide}</Gloss>
              </p>
            </>
          ) : (
            <p className={s.tip}>
              <MousePointerClick size={19} className="gold" />
              点选肌群查动作，再点一次取消。
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}
