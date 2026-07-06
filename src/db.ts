import Dexie, { type EntityTable } from 'dexie'
import { lintSuggestion } from './domain'
import type {
  Belief,
  BeliefDomain,
  BeliefEvent,
  GoalCategory,
  InputSource,
  InterrogationNode,
  JournalEntry,
  Program,
  ProtocolCode,
  Rating,
  SessionRun,
  Settings,
  Suggestion,
  SwapEvent,
  TerminalType,
} from './types'

export const db = new Dexie('ReframeLocal') as Dexie & {
  beliefs: EntityTable<Belief, 'id'>
  events: EntityTable<BeliefEvent, 'id'>
  nodes: EntityTable<InterrogationNode, 'id'>
  suggestions: EntityTable<Suggestion, 'id'>
  programs: EntityTable<Program, 'id'>
  sessions: EntityTable<SessionRun, 'id'>
  journals: EntityTable<JournalEntry, 'id'>
  ratings: EntityTable<Rating, 'id'>
  inputSources: EntityTable<InputSource, 'id'>
  settings: EntityTable<Settings, 'id'>
  swaps: EntityTable<SwapEvent, 'id'>
}

db.version(1).stores({
  beliefs: 'id, state, domain, updatedAt, createdAt',
  events: 'id, beliefId, event, at',
  nodes: 'id, beliefId, parentId, at',
  suggestions: 'id, beliefId, createdAt',
  programs: 'id, status, startDate, createdAt',
  sessions: 'id, programId, templateId, scheduledAt, completedAt',
  journals: 'id, kind, at',
  ratings: 'id, beliefId, statementKind, at',
  inputSources: 'id, verdict, reviewedAt',
  settings: 'id',
  swaps: 'id, beliefId, at',
})

function id(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`
}

function now() {
  return new Date().toISOString()
}

function priority(charge: number, limitingness: number, centrality: number, evidence: number) {
  return charge * 0.3 + limitingness * 0.4 + centrality * 0.2 + (10 - evidence) * 0.1
}

export async function appendEvent(beliefId: string, event: string, payload: Record<string, unknown> = {}) {
  await db.events.add({ id: id('evt'), beliefId, event, payload, at: now() })
}

export async function addBelief(input: { statement: string; domain: BeliefDomain; charge: number; triggerContext?: string }) {
  const createdAt = now()
  const belief: Belief = {
    id: id('belief'),
    statement: input.statement.trim(),
    domain: input.domain,
    state: 'captured',
    scores: {
      charge: input.charge,
      limitingness: 5,
      centrality: 5,
      evidence: 5,
      priority: priority(input.charge, 5, 5, 5),
    },
    origins: [],
    triggerContext: input.triggerContext,
    createdAt,
    updatedAt: createdAt,
  }
  await db.beliefs.add(belief)
  await appendEvent(belief.id, 'captured', { statement: belief.statement, triggerContext: input.triggerContext })
  return belief
}

export async function updateBelief(idValue: string, changes: Partial<Belief>, event: string, payload: Record<string, unknown>) {
  await db.beliefs.update(idValue, { ...changes, updatedAt: now() })
  await appendEvent(idValue, event, payload)
}

export async function addInterrogationNode(input: { beliefId: string; question: string; answer: string; terminal?: TerminalType }) {
  const siblings = await db.nodes.where('beliefId').equals(input.beliefId).toArray()
  const parentId = siblings.at(-1)?.id
  const node: InterrogationNode = {
    id: id('node'),
    beliefId: input.beliefId,
    parentId,
    probeType: input.question.includes('protect') ? 'function' : 'source',
    question: input.question,
    answer: input.answer.trim(),
    terminal: input.terminal,
    at: now(),
  }
  await db.nodes.add(node)
  return node
}

export async function addSuggestion(input: Omit<Suggestion, 'id' | 'version' | 'createdAt'>) {
  const existing = input.beliefId ? await db.suggestions.where('beliefId').equals(input.beliefId).toArray() : []
  const suggestion: Suggestion = {
    ...input,
    id: id('suggestion'),
    version: existing.length + 1,
    createdAt: now(),
  }
  await db.suggestions.add(suggestion)
  return suggestion
}

export async function createProgram(input: { suggestionIds: string[]; goalCategory: GoalCategory; deepLocked: boolean }) {
  const createdAt = now()
  const templatePlan: Program['templatePlan'] = input.deepLocked
    ? [
        { templateId: 'T5', cadence: '20× AM + 20× PM', window: 'morning' },
        { templateId: 'T6', cadence: 'pull-only', window: 'on_demand' },
        { templateId: 'T7', cadence: 'as needed', window: 'afternoon' },
      ]
    : [
        { templateId: 'T1', cadence: 'daily', window: 'evening' },
        { templateId: 'T3', cadence: 'nightly 7-night blocks', window: 'bedtime' },
        { templateId: 'T4', cadence: 'morning', window: 'morning' },
        { templateId: 'T6', cadence: 'pull-only', window: 'on_demand' },
      ]
  const program: Program = {
    id: id('program'),
    suggestionIds: input.suggestionIds,
    goalCategory: input.goalCategory,
    templatePlan,
    cycleDays: 21,
    startDate: createdAt.slice(0, 10),
    metaDay: 1,
    status: 'active',
    createdAt,
  }
  await db.programs.add(program)
  await materializeSessions(program)
  return program
}

async function materializeSessions(program: Program) {
  const settings = await db.settings.get('local')
  const wakeTime = settings?.wakeTime ?? '06:30'
  const sleepTime = settings?.sleepTime ?? '22:30'
  const sessionRows: SessionRun[] = []
  for (let day = 0; day < 7; day += 1) {
    const date = new Date()
    date.setDate(date.getDate() + day)
    const datePart = date.toISOString().slice(0, 10)
    for (const template of program.templatePlan) {
      if (template.window === 'on_demand') continue
      const time = template.window === 'morning' ? wakeTime : template.window === 'bedtime' ? sleepTime : '19:30'
      sessionRows.push({
        id: id('session'),
        programId: program.id,
        templateId: template.templateId,
        scheduledAt: `${datePart}T${time}:00`,
      })
    }
  }
  await db.sessions.bulkAdd(sessionRows)
}

export async function addSessionRun(input: { programId: string; templateId: ProtocolCode; depthRating?: number; emotionRating?: number; completedAt?: string }) {
  await db.sessions.add({
    id: id('session'),
    programId: input.programId,
    templateId: input.templateId,
    scheduledAt: now(),
    startedAt: now(),
    completedAt: input.completedAt,
    depthRating: input.depthRating,
    emotionRating: input.emotionRating,
  })
}

export async function addRating(input: { beliefId: string; statementKind: 'old' | 'new'; value0to100: number }) {
  await db.ratings.add({ id: id('rating'), beliefId: input.beliefId, statementKind: input.statementKind, value0to100: input.value0to100, at: now() })
}

export async function addJournalEntry(input: { kind: JournalEntry['kind']; text: string; beliefIds?: string[]; tags?: string[] }) {
  await db.journals.add({ id: id('journal'), kind: input.kind, text: input.text, beliefIds: input.beliefIds ?? [], tags: input.tags ?? [], at: now() })
}

export async function addInputSource(input: Omit<InputSource, 'id' | 'reviewedAt'>) {
  await db.inputSources.add({ ...input, id: id('source'), reviewedAt: now() })
}

export async function addSwapEvent(input: { beliefId: string; replacement: string; context?: string }) {
  await db.swaps.add({ id: id('swap'), beliefId: input.beliefId, replacement: input.replacement, context: input.context, at: now() })
}

export async function updateSettings(changes: Partial<Omit<Settings, 'id'>>) {
  const current = await db.settings.get('local')
  await db.settings.put({
    id: 'local',
    wakeTime: changes.wakeTime ?? current?.wakeTime ?? '06:30',
    sleepTime: changes.sleepTime ?? current?.sleepTime ?? '22:30',
    safetyFlags: changes.safetyFlags ?? current?.safetyFlags ?? { deepLocked: true, reasonAcknowledged: false, flag: 'light_only' },
    voicePref: changes.voicePref ?? current?.voicePref ?? 'device',
    encryption: changes.encryption ?? current?.encryption ?? { enabled: false },
    aiProvider: changes.aiProvider ?? current?.aiProvider,
  })
}

export async function exportDatabase() {
  const [beliefs, events, nodes, suggestions, programs, sessions, journals, ratings, inputSources, settings, swaps] = await Promise.all([
    db.beliefs.toArray(),
    db.events.toArray(),
    db.nodes.toArray(),
    db.suggestions.toArray(),
    db.programs.toArray(),
    db.sessions.toArray(),
    db.journals.toArray(),
    db.ratings.toArray(),
    db.inputSources.toArray(),
    db.settings.toArray(),
    db.swaps.toArray(),
  ])
  return { exportedAt: now(), beliefs, events, nodes, suggestions, programs, sessions, journals, ratings, inputSources, settings, swaps }
}

export async function seedDatabase() {
  const settings = await db.settings.get('local')
  if (!settings) {
    await updateSettings({})
  }
  const count = await db.beliefs.count()
  if (count > 0) return

  const belief = await addBelief({
    statement: 'I freeze up when I have to sell my own work.',
    domain: 'career',
    charge: 8,
    triggerContext: 'Seed belief for first-run exploration.',
  })
  await db.nodes.bulkAdd([
    { id: id('node'), beliefId: belief.id, probeType: 'source', question: 'Why do you believe this?', answer: 'Because teachers made presenting feel like a public trial.', terminal: 'dogma', at: now() },
    { id: id('node'), beliefId: belief.id, probeType: 'function', question: 'What does believing this protect you from?', answer: 'It protects me from being judged while asking for money.', terminal: 'fear', at: now() },
  ])
  await updateBelief(
    belief.id,
    {
      type: 'protective',
      verdict: 'replace',
      state: 'queued_for_replacement',
      origins: [{ origin: 'school_teachers', weight: 0.7, note: 'Presentation memories carry the charge.' }],
      replacementDraft: 'I speak about my work with calm certainty.',
      scores: { charge: 8, limitingness: 9, centrality: 7, evidence: 3, priority: priority(8, 9, 7, 3) },
    },
    'seed_classified',
    { source: 'first_run_seed' },
  )
  await addSuggestion({
    beliefId: belief.id,
    statement: 'I speak about my work with calm certainty.',
    lintReport: lintSuggestion('I speak about my work with calm certainty.'),
    scene: {
      visual: 'the client across the table leaning in as I lay out the plan',
      somatic: 'shoulders low, voice steady in my chest, feet planted',
      auditory: 'my own voice even and the client saying that makes sense',
      pov: 'first_person',
    },
    emotion: 'calm confidence',
    feelingKey: 'stepping off the mat after winning a hard round',
  })
}
