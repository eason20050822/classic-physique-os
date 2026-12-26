import { describe, expect, it } from 'vitest'
import { demo, fdcIds, lib, references, sourcesFor } from '@/data'
import { equipmentForExercise, exercisesForEquipment, supportingLinks } from '@/data/connections'
import { canonical, dictionary } from '@/data/dictionary'
import { evidence } from '@/data/evidence'
import foodNames from '@/data/food-names.json'
import { healthLinks, markers } from '@/data/health'
import { activityPicture, atlasPoints, plateSize, poseFrames } from '@/data/illustrations'
import { extraCandidates, loadGuide } from '@/data/load-guides'
import { mechanisms } from '@/data/mechanics'
import { menus, pantry } from '@/data/menu'
import { demoDate, equipmentNames, exerciseNames, programIds } from '@/data/registry'
import { alternateNames } from '@/data/search-words'
import { citation, foodSource, modulesCN, studies } from '@/data/sources'
import { catalog, emptyFilters, findEquipment } from '@/features/equipment/catalog'
import { differences } from '@/features/exercises/replacement'
import { matchesFood, nutrientText } from '@/features/nutrition/shared'
import { groupedMenu } from '@/lib/mealPlan'
import { searchCatalog } from '@/lib/search'
import { eligibleSwap, substituteItem } from '@/lib/substitution'
import { safeSwaps, sessionFor } from '@/lib/training'
import { joints, labKeys, muscles, views } from '@/types'
import type { Exercise, Route } from '@/types'
import values from '../docs/FOOD_VALUES.json'

const ids = (items: readonly { id: string }[]) => items.map((v) => v.id)
function unique(keys: string[], where: string) {
  const seen = new Set<string>()
  const invalid: string[] = []
  for (const key of keys) {
    if (!key.trim() || seen.has(key)) invalid.push(key)
    seen.add(key)
  }
  expect(invalid, where).toEqual([])
}
const byId = (id: string) => lib.exercise[id]
const words = Object.keys(dictionary)

describe('目录索引与同名条目', () => {
  it('目录、登记名与反查表一一对应，跨收藏、营养深链接及排练键无覆盖', () => {
    for (const [list, index] of [
      [lib.exercises, lib.exercise],
      [lib.equipment, lib.machine],
      [lib.foods, lib.food],
    ] as const) {
      expect(Object.keys(index).sort()).toEqual(ids(list).sort())
      for (const row of list) expect(index[row.id], row.id).toBe(row)
      for (const key of ['constructor', 'toString', '__proto__']) expect(index[key]).toBeUndefined()
    }
    expect(Object.fromEntries(lib.exercises.map((x) => [x.id, x.name]))).toEqual(exerciseNames)
    expect(Object.fromEntries(lib.equipment.map((x) => [x.id, x.name]))).toEqual(equipmentNames)
    expect(ids(lib.programs).sort()).toEqual([...programIds].sort())
    unique(
      ids([
        ...lib.exercises,
        ...lib.equipment,
        ...lib.foods,
        ...lib.supplements,
        ...lib.peri,
        ...lib.poses,
        ...lib.drills,
        ...lib.stageTasks,
        ...lib.programs,
      ]),
      '条目 ID',
    )
    unique(
      [...ids(lib.drills), ...ids(lib.stageTasks), ...ids(lib.poses).map((id) => 'pose-' + id)],
      '排练键',
    )
    for (const row of [...lib.exercises, ...lib.poses])
      unique(
        row.errors.map(([text]) => text),
        row.id,
      )
    for (const row of lib.equipment) unique(row.checks, row.id)
    expect(Object.keys(atlasPoints).sort()).toEqual([...muscles].sort())
    expect(Object.keys(activityPicture).sort()).toEqual([...muscles].sort())
    unique(
      Object.values(atlasPoints).map((v) => [v.x, v.y].join(',')),
      '肌群图坐标',
    )
    expect(poseFrames).toHaveLength(lib.poses.length)
    let right = 0
    for (const [left, width] of poseFrames) {
      expect(left).toBe(right)
      expect(width).toBeGreaterThan(0)
      right = left + width
    }
    expect(right).toBe(plateSize.width)
  })

  it('复制中文全名能找到每个准确路由，同名动作、器械与词条都保留', () => {
    const destinations = new Map<string, string[]>()
    function register(route: Route, rows: { name: string; id: string }[]) {
      unique(
        rows.map((row) => row.name.normalize('NFKC').trim().toLowerCase()),
        route,
      )
      for (const { name, id } of rows)
        destinations.set(name, [...(destinations.get(name) ?? []), route + '/' + id])
    }
    register('exercises', lib.exercises)
    register('equipment', lib.equipment)
    register('nutrition', [...lib.foods, ...lib.supplements])
    register('programs', lib.programs)
    register('peak', lib.poses)
    register(
      'sources',
      words.map((name) => ({ name, id: name })),
    )
    for (const [name, targets] of destinations) {
      const hits = searchCatalog(lib, name, targets.length)
      expect(hits.map((h) => h.route + '/' + h.param).sort(), name).toEqual([...targets].sort())
      unique(
        hits.map((h) => h.type),
        name,
      )
    }
    for (const word of words) expect(canonical(word.toUpperCase()), word).toBe(word)
  })

  it('英文、USDA 描述及每个搜索别名可反查，标点不会吞掉数字或拼接无关缩写', () => {
    const check = (text: string, id: string) =>
      expect(
        searchCatalog(lib, text).map((h) => h.param),
        text,
      ).toContain(id)
    for (const e of [...lib.exercises, ...lib.equipment, ...lib.poses]) check(e.en, e.id)
    for (const [id, name] of Object.entries(foodNames)) check(name, id)
    for (const [id, terms] of Object.entries(alternateNames))
      for (const word of terms.split(/\s+/)) check(word, id)
    check('Ｔ－Ｂａｒ', 'row-01')
    check('T-Bar', 't-row')
    check('３．２５％', 'whole-milk')
    check('45°倒蹬', 'quad-03')
    check('４５°倒蹬', 'leg-press')
    check('45°背伸', 'spine-01')
    expect(searchCatalog(lib, 'RDL').map((h) => h.param)).not.toContain('press-09')
  })
})

// 按动作教学中的保持、行走和重复三类任务独立核对，不用生产代码的编号集合。
function taskUnit(ex: Exercise) {
  if (['农夫行走', '单侧提箱行走'].includes(ex.name)) return '米'
  if (
    [
      '杠铃片捏握',
      '单杠悬垂',
      '哥本哈根侧桥',
      '平板支撑',
      '侧桥',
      '仰卧真空腹',
      '四点跪姿真空腹',
      '站姿真空腹',
    ].includes(ex.name)
  )
    return '秒'
  return '次'
}

describe('平替与课程组合', () => {
  it('逐动作核对记录单位及负重口径，手动换项明确提示单位变化并重设目标', () => {
    for (const ex of lib.exercises) {
      const guide = loadGuide(ex)
      expect(guide.unit, ex.name).toBe(taskUnit(ex))
      if (guide.unit !== '次' || ['自重', '弹力带'].includes(ex.kind) || ex.equipment === 'assisted')
        expect(guide.estimate, ex.name).toBe(false)
      if (ex.equipment === 'dumbbell') expect(guide.loadLabel, ex.name).toBe('单只重量')
      if (ex.equipment === 'landmine') expect(guide.loadLabel, ex.name).toBe('自由端片重')
      if (ex.equipment === 'assisted') expect(guide.loadLabel, ex.name).toBe('辅助重量')
      const choices = [...ex.alternatives, ...(extraCandidates[ex.id] ?? [])]
      unique([ex.id, ...choices], ex.name)
      const item = { exerciseId: ex.id, sets: 4, minReps: 41, maxReps: 47, rir: 2, rest: 100 }
      for (const to of choices.map(byId)) {
        const key = ex.id + ' → ' + to.id
        const next = substituteItem(item, to.id, lib)
        expect(next.exerciseId, key).toBe(to.id)
        if (ex.muscle !== to.muscle || taskUnit(ex) !== taskUnit(to))
          expect(eligibleSwap(ex, to, []), key).toBe(false)
        if (taskUnit(ex) === taskUnit(to)) {
          expect([next.minReps, next.maxReps], key).toEqual([41, 47])
        } else {
          expect(differences(ex, to), key).toContain(taskUnit(ex) + ' → ' + taskUnit(to))
          expect(next.minReps, key).toBeGreaterThan(0)
          expect(next.minReps, key).toBeLessThanOrEqual(next.maxReps)
          expect(next.maxReps, key).toBeLessThan(item.minReps)
        }
      }
    }
  })

  it('九套周计划与赛季核对表一致，同日已有动作不会占用所有同主肌异器械选项', () => {
    // docs/SEASON.md 按周列出训练天数和工作组总数。
    const schedule = {
      classic: [5, 85],
      'classic-six': [6, 86],
      arnold: [6, 83],
      bro: [5, 53],
      solo: [1, 14],
      compact: [2, 24],
      'full-body': [3, 36],
      ppl: [3, 51],
      'upper-lower': [4, 56],
    }
    const totals: Record<string, number[]> = {}
    for (const p of lib.programs) {
      expect(p.days, p.name).toHaveLength(7)
      const sessions = p.days.filter((d) => d.items.length > 0)
      totals[p.id] = [sessions.length, sessions.flatMap((d) => d.items).reduce((n, i) => n + i.sets, 0)]
      for (const { items, name } of sessions) {
        const used = new Set(items.map((i) => i.exerciseId))
        for (const id of used) {
          const ex = byId(id)
          const available = ex.alternatives
            .map(byId)
            .filter((to) => !used.has(to.id) && to.muscle === ex.muscle && to.equipment !== ex.equipment)
          expect(available.length, p.id + ' ' + name + ' ' + id).toBeGreaterThan(0)
        }
      }
    }
    expect(totals).toEqual(schedule)
  })

  it('逐节课枚举每种关节组合，整批建议不能重用已有动作或争用同一目标', () => {
    for (const session of lib.programs.flatMap((p) => p.days).filter((d) => d.items.length)) {
      const original = session.items.map((item) => item.exerciseId)
      for (let mask = 1; mask < 2 ** joints.length; mask++) {
        const sore = joints.filter((_, index) => mask & (1 << index))
        const changes = safeSwaps(original, sore, lib)
        const where = session.name + ' ' + sore.join('、')
        unique([...original, ...changes.map((c) => c.to.id)], where)
        unique(
          changes.map((c) => c.from.id),
          where,
        )
        for (const { from, to, joints: affected } of changes) {
          expect(original, where).toContain(from.id)
          expect([...from.alternatives, ...(extraCandidates[from.id] ?? [])], where).toContain(to.id)
          expect(affected.length, where).toBeGreaterThan(0)
          expect(affected, where).toEqual(from.caution.filter((j) => sore.includes(j)))
          expect(
            to.caution.filter((j) => sore.includes(j)),
            where,
          ).toEqual([])
          expect([to.muscle, taskUnit(to)], where).toEqual([from.muscle, taskUnit(from)])
        }
      }
    }
  })
})

describe('器械与动作的双向索引', () => {
  it('主器械和辅助适配分开，保留每条边的原始调节提示', () => {
    unique(
      supportingLinks.map(([id]) => id),
      '辅助适配表',
    )
    for (const eq of lib.equipment) {
      const { direct, related, tip } = exercisesForEquipment(eq.id, lib)
      const entry = supportingLinks.find(([id]) => id === eq.id)
      const primary = ids(lib.exercises.filter((e) => e.equipment === eq.id))
      expect(ids(direct).sort(), eq.id).toEqual([...primary].sort())
      expect(ids(related).sort(), eq.id).toEqual(
        (entry?.[1] ?? []).filter((id) => !primary.includes(id)).sort(),
      )
      unique(ids([...direct, ...related]), eq.id)
      expect(tip).toBe(entry?.[2])
      for (const e of related) {
        expect(equipmentForExercise(e.id, lib).find((v) => v.machine.id === eq.id)).toEqual({
          machine: eq,
          tip,
        })
      }
    }
    for (const e of lib.exercises) {
      const attachments = equipmentForExercise(e.id, lib)
      const expected = supportingLinks.filter(([key, list]) => key !== e.equipment && list.includes(e.id))
      expect(
        attachments.map((a) => [a.machine.id, a.tip]),
        e.id,
      ).toEqual(expected.map(([id, , tip]) => [id, tip]))
    }
  })

  it('绳索附件只连绳索动作，明确要求单把和训练凳的动作可以从对应配件反查', () => {
    for (const id of ['handle', 'rope', 'straight', 'cuff', 'mag']) {
      const { direct, related } = exercisesForEquipment(id, lib)
      expect(ids([...direct, ...related].filter((e) => e.kind !== '绳索')), id).toEqual([])
    }
    const related = (id: string) => ids(exercisesForEquipment(id, lib).related)
    expect(related('handle')).not.toContain('draise-05')
    expect(related('handle')).toEqual(
      expect.arrayContaining(['dpress-07', 'grip-05', 'draise-09', 'triceps-09', 'core-08']),
    )
    expect(related('straight')).not.toContain('dpress-07')
    expect(related('straight')).not.toContain('grip-05')
    expect(related('rope')).not.toContain('triceps-09')
    expect(related('bench')).toEqual(expect.arrayContaining(['grip-05', 'triceps-09']))
  })

  it('每节课实际筛出的主器械和辅助器械等于动作清单的并集，休息日为空', () => {
    const index = catalog(lib)
    for (const plan of lib.programs)
      for (const session of plan.days) {
        const today = new Set(session.items.map((i) => i.exerciseId))
        const rows = findEquipment(index, { ...emptyFilters, planned: true }, demo, today)
        const direct = new Set([...today].map((id) => byId(id).equipment))
        const support = supportingLinks
          .filter(([machine, list]) => list.some((id) => today.has(id) && byId(id).equipment !== machine))
          .map(([id]) => id)
        const actual = (key: 'planned' | 'support') =>
          rows
            .filter((r) => r[key])
            .map((r) => r.machine.id)
            .sort()
        expect(actual('planned'), session.name).toEqual([...direct].sort())
        expect(actual('support'), session.name).toEqual(support.sort())
        expect(rows).toHaveLength(new Set([...direct, ...support]).size)
      }
  })
})

describe('食材与餐单', () => {
  it('每条 FDC 记录都能回到同一食材，量纲、熟重和相似条目各自独立', () => {
    expect(Object.keys(foodNames).sort()).toEqual(ids(lib.foods).sort())
    expect(Object.keys(fdcIds).sort()).toEqual(ids(lib.foods).sort())
    expect(Object.values(fdcIds).map(String).sort()).toEqual(Object.keys(values).sort())
    for (const f of lib.foods) {
      const id = String(fdcIds[f.id])
      const url = new URL(foodSource(fdcIds[f.id]))
      expect(url.origin).toBe('https://fdc.nal.usda.gov')
      expect(url.searchParams.get('query')).toBe(id)
      expect(url.searchParams.get('type')).toBe('SR Legacy')
      expect(matchesFood(f, id), id).toBe(true)
      if (f.name.includes('熟重')) expect([f.basis, f.yieldFactor], f.name).toEqual(['即食', 1])
    }
    const distinctions: Record<string, [number, string]> = {
      rice: [169756, '干重'],
      'steamed-rice': [169712, '即食'],
      'brown-rice': [169703, '干重'],
      'cooked-brown-rice': [169704, '即食'],
      'rice-flour': [169714, '干重'],
      'rice-cream': [173900, '干重'],
      'rice-noodles': [169742, '干重'],
      'cooked-rice-noodles': [168914, '即食'],
      milk: [171269, '即食'],
      'whole-milk': [171265, '即食'],
      egg: [171287, '生重'],
      'egg-white': [172183, '生重'],
    }
    for (const [id, pair] of Object.entries(distinctions))
      expect([fdcIds[id], lib.food[id].basis], id).toEqual(pair)
    expect(Object.fromEntries(Object.entries(nutrientText).map(([key, n]) => [key, n.unit]))).toEqual({
      protein: 'g',
      carbs: 'g',
      fat: 'g',
      fiber: 'g',
      sodium: 'mg',
      potassium: 'mg',
    })
  })

  it('三份餐单覆盖全部备餐原料，合并后每一份食材和克数均保留，包括同餐两份油', () => {
    unique(ids(menus), '餐单主题')
    const used = new Set<string>()
    for (const theme of menus) {
      const [from, to] = theme.combine
      expect(from).not.toBe(to)
      expect(theme.meals[from]).toBeDefined()
      expect(theme.meals[to]).toBeDefined()
      const original = theme.meals.flatMap((r) => r.items)
      for (const [id] of original) {
        used.add(id)
        expect(fdcIds[id], id).toBe(pantry[id])
        if (theme.id === 'ovo' && !['egg', 'egg-white'].includes(id))
          expect(['肉禽蛋', '水产']).not.toContain(lib.food[id].category)
      }
      const portions = (items: [string, number][]) => items.map(([key, grams]) => key + ' ' + grams).sort()
      for (const n of [5, 6] as const) {
        const grouped = groupedMenu(theme, n)
        expect(grouped).toHaveLength(n)
        expect(portions(grouped.flatMap((r) => r.items)), theme.name).toEqual(portions(original))
        unique(
          grouped.map((r) => r.title),
          theme.name,
        )
      }
    }
    expect([...used].sort()).toEqual(Object.keys(pantry).sort())
  })
})

describe('模拟档案中的历史关联', () => {
  it('所有训练记录归属当日实际课程，已避开的动作未混入组，热身不顶替工作组', () => {
    const classic = lib.programs.find((p) => p.id === 'classic')!
    expect(demo.person.programId).toBe(classic.id)
    unique(
      demo.days.flatMap((day) => ids(day.sets)),
      '跨日训练组',
    )
    for (const [index, day] of demo.days.entries()) {
      const { session, sessionIndex, plan } = sessionFor(demo, day.date, lib)
      expect([plan.id, sessionIndex], day.date).toEqual(['classic', index % 7])
      const allowed = session.items.filter(
        (item) => !byId(item.exerciseId).caution.some((j) => day.recovery?.pain?.[j]),
      )
      const work = day.sets.filter((s) => !s.warmup)
      const expected = day.date === demoDate ? [] : allowed.map((i) => i.exerciseId)
      expect([...new Set(day.sets.map((s) => s.exerciseId))], day.date).toEqual(expected)
      expect([...new Set(work.map((s) => s.exerciseId))], day.date).toEqual(expected)
      expect(Boolean(day.recovery?.trainingMinutes), day.date).toBe(work.length > 0)
      for (const item of allowed) {
        const rows = work.filter((s) => s.exerciseId === item.exerciseId)
        expect(rows.length, day.date).toBeLessThanOrEqual(item.sets)
        expect(
          rows.every((r) => r.reps >= item.minReps && r.reps <= item.maxReps),
          day.date,
        ).toBe(true)
      }
    }
  })

  it('餐单和实吃用同一编号指向相同食材、餐次与称量口径，默认日只吃完前四餐', () => {
    unique(
      demo.days.flatMap((day) => ids(day.menu ?? [])),
      '跨日备餐',
    )
    unique(
      demo.days.flatMap((day) => ids(day.meals)),
      '跨日实吃',
    )
    for (const day of demo.days) {
      if (day.macros) {
        expect(day.meals, day.date).toEqual([])
        expect(day.menu, day.date).toBeUndefined()
        continue
      }
      const menu = day.menu!
      expect([...new Set(menu.map((m) => m.meal))], day.date).toEqual(
        day.mealCount === 6 ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5],
      )
      const consumed = menu.filter((m) => day.date !== demoDate || m.meal <= 4)
      expect(ids(day.meals), day.date).toEqual(ids(consumed))
      for (const m of menu.filter((m) => m.cooked)) {
        expect(lib.food[m.foodId].basis).not.toBe('即食')
        expect(m.yieldFactor).toBe(lib.food[m.foodId].yieldFactor)
      }
      for (const [i, m] of day.meals.entries()) {
        const original = consumed[i]
        expect(m).not.toBe(original)
        expect(m, day.date).toEqual({ ...original, grams: m.grams })
      }
    }
  })

  it('四次形体照片逐行逐列对应，五次体检字段能找到唯一的指标和单位', () => {
    const photos = demo.days.filter((day) => day.checkIn)
    expect(photos.map((day) => day.date)).toEqual(['2026-08-03', '2026-09-21', '2026-10-21', '2026-11-22'])
    for (const [i, day] of photos.entries())
      expect(views.map((view) => day.checkIn!.photos[view])).toEqual(
        [1, 2, 3, 4].map((col) => 'demo-' + (i + 1) + '-' + col),
      )
    const visits = demo.days.filter((day) => day.health)
    expect(visits).toHaveLength(5)
    expect(Object.keys(markers).sort()).toEqual([...labKeys].sort())
    unique(
      Object.values(markers).map((item) => item.name),
      '体检指标名',
    )
    for (const item of Object.values(markers)) expect(item.unit.trim()).not.toBe('')
    for (const day of visits)
      expect(Object.keys(day.health!).sort(), day.date).toEqual([...labKeys, 'notes'].sort())
  })
})

describe('来源与证据注释', () => {
  it('从独立模块反查聚合目录，动作和器械详情不能误取相邻模块的来源', () => {
    const modules = import.meta.glob<string[]>(['../src/data/*/*.ts', '../src/data/demo-prep-16w.ts'], {
      eager: true,
      import: 'references',
    })
    const moduleKey = (file: string) => file.replace('../src/data/', '').replace(/\.ts$/, '')
    const keys = Object.keys(modules).map(moduleKey).sort()
    expect(Object.keys(references).sort()).toEqual(keys)
    expect(Object.keys(modulesCN).sort()).toEqual(keys)
    unique(Object.values(modulesCN), '来源目录标题')
    for (const [file, links] of Object.entries(modules)) {
      expect(links.length, file).toBeGreaterThan(0)
      unique(links, file)
      expect(references[moduleKey(file)], file).toEqual(links)
    }
    const cards = import.meta.glob<{ id: string; source?: string }[]>(
      '../src/data/{equipment,exercises}/*.ts',
      {
        eager: true,
        import: 'default',
      },
    )
    expect(ids(Object.values(cards).flat()).sort()).toEqual(ids([...lib.equipment, ...lib.exercises]).sort())
    for (const [file, entries] of Object.entries(cards))
      for (const entry of entries) {
        const links = entry.source ? [entry.source, ...modules[file]] : modules[file]
        expect(sourcesFor(entry.id), entry.id).toEqual([...new Set(links)])
      }
  })

  it('页面按标题查询的注释可用，健康页拼接两组来源后不存在重复 URL 键', () => {
    const topics = evidence.map((e) => e.title)
    unique(topics, '计算依据')
    expect(topics).toEqual(
      expect.arrayContaining([
        '男子古典健美限重',
        '黄金比例与测量方法',
        '晨重曲线和平台判断',
        '日消耗与碳循环',
        '食材、生熟换算与能量核对',
        '饮水、钠钾与巅峰周',
        '战备指数与减载提醒',
        '每日净缺口估算',
        '读数异常先做什么',
      ]),
    )
    for (const item of evidence) {
      expect(item.links.length, item.title).toBeGreaterThan(0)
      unique(
        item.links.map(([title]) => title),
        item.title,
      )
      unique(
        item.links.map(([, url]) => url),
        item.title,
      )
    }
    const safety = evidence.find((e) => e.title === '读数异常先做什么')!
    unique(
      [...healthLinks, ...safety.links].map(([, url]) => url),
      '体检页来源',
    )
    const rules = evidence.find((e) => e.title === '男子古典健美限重')!
    expect(rules.links.map(([, href]) => href)).toEqual([
      'https://www.ifbbpro.com/rules/',
      'https://www.ifbbpro.com/npc-worldwide/rules/',
    ])
  })

  it('模块、详情与注释的本地题录双向完整，PMID 和 DOI 与实际输出一致', () => {
    const urls = new Set([
      ...Object.values(references).flat(),
      ...lib.equipment.map((e) => e.source!),
      ...[...lib.supplements, ...lib.peri].map((e) => e.source),
      ...[...healthLinks, ...evidence.flatMap((e) => e.links)].map(([, url]) => url),
    ])
    for (const m of Object.values(mechanisms)) expect(urls, m.label).toContain(m.reference)
    expect(urls).toContain('https://www.nhs.uk/symptoms/joint-pain/')
    const used = new Set<string>()
    const doi: string[] = []
    for (const href of urls) {
      const url = new URL(href)
      expect([url.protocol, url.username, url.password, url.href], href).toEqual(['https:', '', '', href])
      const item = citation(href)
      expect(item.href).toBe(href)
      expect(item.name.trim(), href).not.toBe('')
      if (url.hostname !== 'pubmed.ncbi.nlm.nih.gov') continue
      expect(url.pathname).toMatch(/^\/\d+\/$/)
      const pmid = url.pathname.slice(1, -1)
      const paper = studies[pmid]
      expect(paper, pmid).toBeDefined()
      expect(paper.title.trim()).not.toBe('')
      expect(paper.year).toMatch(/^\d{4}$/)
      expect(item.pmid).toBe(pmid)
      expect(item.label).toContain(paper.journal + ' · ' + paper.year + ' · PMID ' + pmid)
      expect(item.doi).toBe(paper.doi ? 'https://doi.org/' + paper.doi : undefined)
      if (paper.doi) {
        expect(paper.doi).toMatch(/^10\.\d{4,9}\/\S+$/)
        doi.push(paper.doi.toLowerCase())
      }
      used.add(pmid)
    }
    unique(doi, '题录 DOI')
    expect([...used].sort()).toEqual(Object.keys(studies).sort())
  })
})
