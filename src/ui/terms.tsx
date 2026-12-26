import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { clamp } from '@/lib/time'
import './terms.css'
import { extraTerms } from '@/data/terms'

export const dictionary: Record<string, string> = {
  ...extraTerms,
  RIR: '一组结束后还能规范做几次。RIR 2 就是还能做两次时收手。',
  RPE: '这一组有多吃力，满分 10。力量训练中 RPE 8 大致等于还剩两次。',
  MEV: '可能开始产生增肌效果的最低周训练量。先在附近练几周，再看进步。',
  MAV: '预计兼顾增肌和恢复的训练量范围。能持续进步就先不用加组。',
  MRV: '预计还能恢复的训练量上沿。靠近它又越来越累时，优先减组。',
  LISS: '长一些、强度平稳的轻有氧。可从能边走边说完整句子的速度开始。',
  NEAT: '正式锻炼之外的日常活动消耗。通勤多走几分钟也算。',
  TDEE: '一天总共消耗的热量。先用估算值，再结合几周体重变化校准。',
  RMR: '安静休息时一天需要的能量。计算全天需要时还要算活动。',
  BMR: '基础代谢指在严格静息条件下维持生命的消耗，不能直接当全天餐量。',
  e1RM: '用一次训练估算只能举一次的重量。用于比较同一动作趋势，不必真的试极限。',
  '1RM': '只能规范举起一次的最大重量。训练一般无需专门测试。',
  PR: '在相同动作和动作标准下的个人最好成绩，多做一次也可能是进步。',
  PPL: '把推、拉、腿分开练。可按顺序训练三天并安排休息。',
  Deload: '安排几天到一周减量，让疲劳降下来，先减少正式组数。',
  减载: '暂时少练几组或减轻重量。恢复好以后再逐步加回来。',
  渐进超负荷: '在动作质量稳定的前提下逐步增加刺激，比如先多做一次再加重量。',
  有效组: '有一定难度的正式训练组。这里统计还剩不超过 4 次余力的非热身组。',
  离心: '肌肉受力时变长的过程，例如卧推把重量慢慢放下。',
  向心: '肌肉发力缩短的过程，例如卧推将重量推起。',
  等长: '肌肉用力但关节角度基本不变。保持姿势，仍要呼吸。',
  伸展位半程: '只在肌肉被拉长的一段做小幅重复。先练稳全程，再考虑使用。',
  伸展位: '目标肌肉被拉长的位置。下放到可控、无痛的范围。',
  缩短位: '肌肉收得较短的位置。停住一瞬，别靠甩动完成。',
  阻力曲线: '动作各阶段的难度如何变化。看最费力的位置，再选择互补动作。',
  力臂: '关节轴到阻力方向直线的垂直距离。重量相同时，力臂越长通常越费力。',
  力矩: '让关节转动的作用，约等于力乘垂直力臂。改变站位能改变难度。',
  力线: '外力拉或推你的方向。看绳索指向哪里，哑铃则向地面拉。',
  肩胛下沉: '让肩膀稍微远离耳朵。下拉时别使劲耸肩，也不用一直锁死肩胛。',
  肩胛后缩: '让左右肩胛骨向脊柱靠拢。划船末段轻轻夹背。',
  肩胛上回旋: '手臂上举时肩胛骨自然转动，允许肩胛随手臂向上走。',
  髋铰链: '屁股往后送、髋部折叠。用臀腿把身体带回直立。',
  髋屈: '大腿与躯干靠近。深蹲时让髋膝一起弯曲。',
  外展: '肢体向身体中线外侧打开。侧平举时把上臂向两边抬。',
  内收: '肢体往身体中线靠近。夹胸时想象两只上臂拥抱。',
  旋前: '前臂转动使手心朝下。先用轻重量找到舒适角度。',
  旋后: '前臂转动使手心朝上。弯举时转动前臂，手腕保持直。',
  代偿: '别的部位替目标部位出力。动作走样时先减重。',
  顶组: '本次比较有挑战的一组。用同样动作范围比较上次成绩。',
  力竭: '无法再按原动作标准做下一次。多数训练组提前留点余力。',
  'Rest-Pause': '一组快做不动时短休再补几次。先只在稳定器械上尝试。',
  'Drop Set': '接近做不动时降低重量继续做。偶尔用于最后一组即可。',
  'Myo-Reps': '一组较难的正式组后接几组短休小组，动作变形立即结束。',
  'Lengthened Partials': '在肌肉拉长的那段做半程。先掌握全程，出现刺痛立即停止。',
  Tempo: '动作节奏。四个数字通常依次是下放、底停、发力、顶停的秒数。',
  碳循环: '把部分主食挪到训练需求较大的一天。练腿稍多，休息稍少。',
  充碳: '赛前补充肌糖原。只用演练过的食物与份量，避免突然猛吃。',
  溢水: '对线条变模糊的主观描述，也可能受光线或消化影响。不要据此断水。',
  真空腹: '呼气后温和地把腹壁向内收，练腰腹控制。不要长时间憋气。',
  糖原: '身体储存的碳水。多吃主食后体重短暂上升可能伴随水分变化。',
  出成率: '熟重除以生重。100 克生米煮成 250 克饭，出成率就是 2.5。',
  宏量营养素: '蛋白质、碳水和脂肪。先保证每天总量，再调整每餐份量。',
  EAA: '身体无法自己充分合成的必需氨基酸。日常吃够优质蛋白通常不必另补。',
  肌酸: '支持短时高强度发力的补给，优先看总摄入和长期规律性。',
  电解质: '钠、钾等帮助神经和肌肉工作的矿物质。正常吃饭饮水，不自行大剂量补钾。',
  肌肥大: '肌纤维变粗，肌肉体积增大。结合围度、力量和照片看长期变化。',
  战备指数: '综合睡眠、疲劳、疼痛和训练表现的提示分。先看异常提醒，再决定练多少。',
  移动平均: '每一天都回看最近几天的平均值。看趋势时能减轻水分波动的干扰。',
  巅峰周: '比赛前最后一周。以稳定状态、减少疲劳和熟悉舞台流程为主。',
  斜率: '数据随时间变化的平均速度。负数表示整体在下降。',
  体脂率: '脂肪重量占体重的比例。目测只能粗估，尽量用同一种方式比较。',
  背阔肌: '从躯干两侧延伸到上臂的大块背肌。下拉时想把肘带向髋部。',
  三角肌: '覆盖肩关节的肌肉。向前、侧方和后方抬臂分别强调不同部分。',
  腘绳肌: '大腿后侧的肌群。用屈膝和向后伸髋两类动作搭配训练。',
  Sweep: '大腿外侧的弧线。用可控的蹲、推、伸膝训练整体股四头肌。',
  腹横肌: '围绕腹部深层的肌肉。轻轻呼气收腹，再保持均匀呼吸。',
  凸轮: '改变绳索力臂的偏心轮。器械各段难度可能因此不同。',
  Flat: '看起来不够饱满。先在相同光线复查，别仅凭观感突然加餐。',
  'Full & Dry': '饱满且线条清楚的主观观感。继续原先演练好的节奏。',
  'Spilled Over': '线条变模糊的一种描述。先排除光线和腹胀，不要断水、断盐。',
}
const keys = Object.keys(dictionary).sort((a, b) => b.length - a.length)
const regex = new RegExp(
  '(' + keys.map((k) => (/^[a-z0-9]/i.test(k) ? '(?<![A-Za-z])' + k + '(?![A-Za-z])' : k)).join('|') + ')',
  'gi',
)
const lookup = new Map(keys.map((k) => [k.toLowerCase(), k]))
function canonical(k: string) {
  return lookup.get(k.toLowerCase())
}
export function Term({ children }: { children: string }) {
  const word = canonical(children)
  return word ? (
    <span tabIndex={0} className="term-mark" data-word={word} aria-description={dictionary[word]}>
      {children}
    </span>
  ) : (
    <>{children}</>
  )
}
export function Gloss({ children }: { children: string }) {
  return <>{children.split(regex).map((v, i) => (canonical(v) ? <Term key={i}>{v}</Term> : v))}</>
}
function wordAt(e: MouseEvent) {
  const target = e.target
  if (
    !(target instanceof Element) ||
    target.closest('a,button,select,textarea,input,svg,[data-no-terms]') ||
    !target.closest('[data-terms]')
  )
    return
  const mark = target.closest<HTMLElement>('[data-word]')
  if (mark) return { word: mark.dataset.word!, rect: mark.getBoundingClientRect() }
  const doc = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }
  const pos = document.caretPositionFromPoint?.(e.clientX, e.clientY)
  const old = pos ? null : doc.caretRangeFromPoint?.(e.clientX, e.clientY)
  const node = pos?.offsetNode ?? old?.startContainer,
    idx = pos?.offset ?? old?.startOffset
  if (!node || idx === undefined || node.nodeType !== 3 || !target.contains(node)) return
  for (const match of (node.textContent ?? '').matchAll(regex)) {
    const from = match.index,
      to = from + match[0].length
    if (idx < from || idx > to) continue
    const range = new Range()
    range.setStart(node, from)
    range.setEnd(node, to)
    for (const rect of range.getClientRects())
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      )
        return { word: canonical(match[0])!, rect }
  }
}
type Hint = { word: string; rect: DOMRect }
export function GlossLayer() {
  const [hint, setHint] = useState<Hint>()
  useEffect(() => {
    let timer = 0
    const clear = () => {
      clearTimeout(timer)
      setHint(undefined)
    }
    const show = (e: MouseEvent) => {
      if ((e.target as Element)?.closest?.('.hint-bubble')) return
      const next = wordAt(e)
      clearTimeout(timer)
      if (e.type === 'click') setHint(next)
      else
        timer = window.setTimeout(
          () =>
            setHint((prev) =>
              prev && next && prev.word === next.word && prev.rect.top === next.rect.top ? prev : next,
            ),
          next ? 155 : 180,
        )
    }
    const focus = (e: FocusEvent) => {
      const mark = e.target as HTMLElement
      if (mark?.dataset?.word) setHint({ word: mark.dataset.word, rect: mark.getBoundingClientRect() })
      else clear()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clear()
    }
    document.addEventListener('mousemove', show)
    document.addEventListener('click', show, true)
    document.addEventListener('focusin', focus)
    document.addEventListener('scroll', clear, true)
    document.addEventListener('keydown', esc)
    return () => {
      clear()
      document.removeEventListener('mousemove', show)
      document.removeEventListener('click', show, true)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('scroll', clear, true)
      document.removeEventListener('keydown', esc)
    }
  }, [])
  if (!hint) return null
  const { word, rect } = hint
  const width = Math.min(innerWidth - 24, 300)
  const top =
    rect.bottom + 156 < innerHeight ? { top: rect.bottom + 8 } : { bottom: innerHeight - rect.top + 8 }
  const root = document.querySelector('dialog[open]:last-of-type') ?? document.body
  return createPortal(
    <aside
      className="hint-bubble"
      role="tooltip"
      style={{ ...top, width, left: clamp(rect.x + rect.width / 2 - width / 2, 12, innerWidth - width - 12) }}
      onClick={() => setHint(undefined)}
    >
      <strong>{word}</strong>
      <p>{dictionary[word]}</p>
    </aside>,
    root,
  )
}
