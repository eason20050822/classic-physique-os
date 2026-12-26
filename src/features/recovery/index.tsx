import { useState } from 'react'
import { useApp } from '@/state'
import { Editor } from './Editor'
import { JointHistory, PainPlan } from './Joints'
import { historyDays } from './model'
import type { Section } from './model'
import { Status, StopNotice } from './Status'
import { Activity, Energy } from './Trends'
import s from './recovery.module.css'

export default function Recovery() {
  const { profile, mode, date } = useApp()
  const [section, open] = useState<Section>()
  const week = historyDays(profile, date, 7, mode)
  return (
    <div className="stack">
      <StopNotice />
      <div className={s.top}>
        <Status days={week} edit={() => open('state')} />
        <JointHistory edit={() => open('pain')} />
      </div>
      <PainPlan />
      <div className={s.bottom}>
        <Activity days={week} edit={() => open('activity')} />
        <Energy />
      </div>
      {section && <Editor section={section} close={() => open(undefined)} />}
    </div>
  )
}
