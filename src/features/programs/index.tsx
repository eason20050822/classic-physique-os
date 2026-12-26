import { useState } from 'react'
import {
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Copy,
  LibraryBig,
  LockKeyhole,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react'
import { isProgramUsed } from '@/lib/schedule'
import { normalizeQuery } from '@/lib/search'
import { programFor } from '@/lib/training'
import { editProfile, navigate, notify, useApp } from '@/state'
import type { Program } from '@/types'
import { Button, Card, Empty, Gloss, Modal, Science, Segments, Tag, Title } from '@/ui'
import { createPlan, duplicatePlan, editableIndex, maxPrograms, splitFor } from './model'
import { Confirm } from './Shared'
import { ProgramEditor } from './ProgramEditor'
import type { EditorMode } from './ProgramEditor'
import { Activate, Schedule, Volume } from './Schedule'
import styles from './programs.module.css'

type DirectoryProps = {
  selected: Program
  personal: boolean
  onCreate: () => void
  onPick: (plan: Program) => void
}

function Directory({ selected, personal, onCreate, onPick }: DirectoryProps) {
  const { profile, brain, lib } = useApp()
  const [filter, setFilter] = useState<{ id: string; tab: 'library' | 'personal' }>()
  const [query, setQuery] = useState('')
  const tab = filter?.id === selected.id ? filter.tab : personal ? 'personal' : 'library'
  const match = programFor(profile.person)
  const mine = profile.programs
  const list =
    tab === 'library'
      ? lib.programs
      : [...mine].reverse().filter((p) => normalizeQuery(p.name).includes(normalizeQuery(query)))

  return (
    <div className={styles.directory}>
      <Segments
        value={tab}
        items={[
          { value: 'library', label: '模板 ' + lib.programs.length },
          { value: 'personal', label: '我的计划 ' + mine.length },
        ]}
        label="计划分类"
        onChange={(next) => setFilter({ id: selected.id, tab: next })}
      />
      {tab === 'personal' && (mine.length > 6 || query) && (
        <div className={styles.search}>
          <Search size={17} />
          <input
            aria-label="搜索我的计划"
            type="search"
            value={query}
            placeholder="搜索计划名称"
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
        </div>
      )}
      {list.length ? (
        <div
          className={styles.planList}
          role="group"
          aria-label={tab === 'library' ? '训练模板' : '个人计划'}
        >
          {list.map((p) => {
            const { training, weekly } = splitFor(p)
            const active = p.id === brain.plan.id
            return (
              <button key={p.id} type="button" onClick={() => onPick(p)} aria-pressed={selected.id === p.id}>
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {training} 练 / {p.days.length} 天 · {weekly} 组/周
                    {active && (
                      <span className="positive">
                        <CircleCheck size={14} />
                        当前
                      </span>
                    )}
                    {!active && p.id === match && (
                      <span className="gold">
                        <Star size={14} />
                        推荐
                      </span>
                    )}
                  </small>
                </span>
                <ChevronRight size={17} />
              </button>
            )
          })}
        </div>
      ) : query ? (
        <Empty action={<Button onClick={() => setQuery('')}>清空搜索</Button>}>没有匹配的计划。</Empty>
      ) : (
        <Empty
          action={
            <Button variant="outline" onClick={onCreate}>
              <Plus />
              从空白开始
            </Button>
          }
        >
          还没有个人计划。也可以选择一套模板，复制后再调整。
        </Empty>
      )}
    </div>
  )
}

function Introduction({ plan, personal }: { plan: Program; personal: boolean }) {
  const { profile, brain } = useApp()
  const split = plan.description.indexOf('。') + 1
  const intro =
    split && (!personal || plan.description.length > 90) ? plan.description.slice(0, split) : plan.description
  const more = plan.description.slice(intro.length)
  const recommended = plan.id === programFor(profile.person)
  return (
    <div className={styles.intro}>
      <p>
        <Gloss>{intro}</Gloss>
      </p>
      {(more || recommended) && (
        <Science label={personal ? '完整计划说明' : '适用条件与进阶方法'}>
          {recommended && (
            <p>
              根据档案中的训练年限、每周可练 {profile.person.frequency} 天和{profile.person.goal}目标推荐。
              {brain.plan.id !== plan.id && '启用后才会调整日程。'}
            </p>
          )}
          {more && (
            <p>
              <Gloss>{more}</Gloss>
            </p>
          )}
        </Science>
      )}
    </div>
  )
}

function Detail({
  plan,
  personal,
  onEdit,
}: {
  plan: Program
  personal: boolean
  onEdit: (mode: 'copy' | 'edit') => void
}) {
  const { profile, brain } = useApp()
  const active = brain.plan.id === plan.id
  const protectedPlan = isProgramUsed(profile, plan.id)
  const editable = personal && !protectedPlan
  const [dialog, setDialog] = useState<'remove' | 'activate' | 'volume'>()
  const close = () => setDialog(undefined)
  const [index, setIndex] = useState(active ? brain.sessionIndex : 0)
  const selected = index < plan.days.length ? index : 0
  const { training, rest, weekly } = splitFor(plan)

  function remove() {
    if (
      editProfile((draft) => {
        const pos = editableIndex(draft, plan)
        if (pos < 0) throw new Error('这份计划已更新或已有排课，无法删除。')
        draft.programs.splice(pos, 1)
      })
    ) {
      notify('已删除个人计划。')
      navigate('programs')
    }
  }

  return (
    <div className={'stack ' + styles.detail}>
      <Card>
        <div className={styles.heading}>
          <div>
            <div className={styles.status}>
              {active ? (
                <Tag tone="green">
                  <CircleCheck size={15} />
                  当前计划
                </Tag>
              ) : (
                <Tag tone="muted">{personal ? '个人计划' : '训练模板'}</Tag>
              )}
              {programFor(profile.person) === plan.id && (
                <span>
                  <Star size={14} />
                  档案推荐
                </span>
              )}
              {personal && protectedPlan && (
                <span>
                  <LockKeyhole size={14} />
                  已有排课
                </span>
              )}
            </div>
            <h2>{plan.name}</h2>
          </div>
          <div className={styles.planActions}>
            <Button variant="gold" onClick={() => setDialog('activate')}>
              <CalendarCheck />
              {active ? '调整起始日' : '启用计划'}
            </Button>
            {editable && (
              <Button onClick={() => onEdit('edit')}>
                <Pencil />
                编辑计划
              </Button>
            )}
            <Button
              onClick={() => onEdit('copy')}
              title="完整复制到我的计划"
              aria-label={editable ? '复制计划' : '复制并编辑'}
            >
              <Copy />
              {editable ? '复制' : '复制并编辑'}
            </Button>
            {editable && (
              <Button
                variant="ghost"
                aria-label="删除计划"
                title="删除计划"
                onClick={() => setDialog('remove')}
                className={styles.remove}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        </div>
        <div className={styles.metrics}>
          <div>
            <span>每轮训练</span>
            <div>
              <b>{training}</b> 天
            </div>
          </div>
          <div>
            <span>每轮休息</span>
            <div>
              <b>{rest}</b> 天
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDialog('volume')}
            aria-label={'周容量 ' + weekly + ' 组，查看各肌群组数'}
          >
            <span>
              {plan.days.length === 7 ? '周容量' : '折算周容量'}
              <ChevronRight size={14} />
            </span>
            <div>
              <b>{weekly}</b> 组
            </div>
          </button>
        </div>
        <Introduction plan={plan} personal={personal} />
        {personal && protectedPlan && <p className="meta">为保留历史安排，修改前请先复制这份计划。</p>}
        {!active && (
          <button type="button" className={styles.back} onClick={() => navigate('programs', brain.plan.id)}>
            <RotateCcw size={16} />
            <span>返回当前计划 · {brain.plan.name}</span>
          </button>
        )}
      </Card>
      <Schedule plan={plan} selected={selected} onPick={setIndex} />
      {dialog === 'volume' && <Volume plan={plan} onClose={close} />}
      {dialog === 'activate' && (
        <Activate plan={plan} initial={selected} onClose={close} onActivated={setIndex} />
      )}
      {dialog === 'remove' && (
        <Confirm
          onClose={close}
          request={{
            title: '删除计划？',
            message: '将永久删除“' + plan.name + '”和其中的全部日程。其他计划和训练记录会保留。',
            action: '确认删除',
            accept: remove,
          }}
        />
      )}
    </div>
  )
}

export default function Programs() {
  const { profile, param, brain, lib } = useApp()
  const [browse, setBrowse] = useState(false)
  const [editor, setEditor] = useState<EditorMode>()
  const plans = [...profile.programs, ...lib.programs]
  const plan = plans.find((p) => p.id === param) ?? brain.plan
  const personal = profile.programs.some((p) => p.id === plan.id)

  function start(mode: 'new' | 'edit' | 'copy') {
    setBrowse(false)
    if (mode !== 'edit' && profile.programs.length >= maxPrograms) {
      notify('最多保存 ' + maxPrograms + ' 套个人计划，请先删除一份未启用的计划。', 'gold')
      return
    }
    if (mode === 'edit' && editableIndex(profile, plan) >= 0) {
      setEditor({ type: 'edit', seed: plan })
    } else if (mode === 'new') {
      setEditor({ type: 'new', seed: createPlan() })
    } else {
      setEditor({ type: 'copy', seed: duplicatePlan(plan, plans) })
    }
  }
  function pick(p: Program) {
    setBrowse(false)
    navigate('programs', p.id)
  }

  const directory = (
    <Directory selected={plan} personal={personal} onCreate={() => start('new')} onPick={pick} />
  )
  const create = (
    <Button variant="outline" onClick={() => start('new')}>
      <Plus />
      新建计划
    </Button>
  )

  return (
    <div className={styles.layout}>
      <Card className={styles.shelf}>
        <Title icon={<LibraryBig size={19} />} action={create}>
          计划库
        </Title>
        {directory}
      </Card>
      <div className={styles.mobileBar}>
        <Button onClick={() => setBrowse(true)} aria-haspopup="dialog">
          <BookOpen />
          计划库 · {plans.length} 套<ChevronDown />
        </Button>
        {create}
      </div>
      <Detail key={plan.id} plan={plan} personal={personal} onEdit={start} />
      {browse && (
        <Modal open title="选择计划" onClose={() => setBrowse(false)}>
          {directory}
        </Modal>
      )}
      {editor && <ProgramEditor editor={editor} onClose={() => setEditor(undefined)} onSaved={pick} />}
    </div>
  )
}
