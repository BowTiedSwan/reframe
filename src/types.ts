export type BeliefDomain =
  | 'money'
  | 'career'
  | 'relationships'
  | 'body'
  | 'capability'
  | 'self_worth'
  | 'world'
  | 'custom'

export type BeliefType = 'authentic' | 'inherited' | 'imposed' | 'protective' | 'mixed'
export type BeliefVerdict = 'keep' | 'replace' | 'park' | 'needs_professional'
export type BeliefState =
  | 'captured'
  | 'interrogating'
  | 'classified'
  | 'endorsed'
  | 'parked'
  | 'needs_professional'
  | 'queued_for_replacement'
  | 'suggestion_drafted'
  | 'in_program'
  | 'consolidating'
  | 'integrated'

export type BeliefOrigin =
  | 'parent_mother'
  | 'parent_father'
  | 'family_other'
  | 'school_teachers'
  | 'religion'
  | 'culture_society'
  | 'peers_friends'
  | 'media_feed'
  | 'past_experience'
  | 'authority_figure'
  | 'self_chosen'
  | 'unknown'

export type TerminalType = 'dogma' | 'first_principles' | 'fear'
export type ProtocolCode = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7'
export type GoalCategory = 'identity/self-image' | 'habit/urge' | 'fear/stress' | 'sleep' | 'focus' | 'custom'
export type SafetyFlag = 'clear' | 'light_only' | 'trauma_history' | 'serious_mental_illness' | 'dissociation_history'
export type InputSourceKind = 'feed' | 'show' | 'group_chat' | 'news' | 'person' | 'other'

export interface BeliefScores {
  charge: number
  limitingness: number
  centrality: number
  evidence: number
  priority: number
}

export interface Belief {
  id: string
  statement: string
  domain: BeliefDomain
  type?: BeliefType
  verdict?: BeliefVerdict
  state: BeliefState
  scores: BeliefScores
  origins: Array<{ origin: BeliefOrigin; weight: number; note: string }>
  replacementDraft?: string
  triggerContext?: string
  createdAt: string
  updatedAt: string
}

export interface BeliefEvent {
  id: string
  beliefId: string
  event: string
  payload: Record<string, unknown>
  at: string
}

export interface InterrogationNode {
  id: string
  beliefId: string
  parentId?: string
  probeType: string
  question: string
  answer: string
  terminal?: TerminalType
  at: string
}

export interface LintReport {
  passed: boolean
  issues: string[]
  passes: string[]
  fix?: string
}

export interface Suggestion {
  id: string
  beliefId?: string
  statement: string
  lintReport: LintReport
  scene: {
    visual: string
    somatic: string
    auditory: string
    pov: 'first_person'
  }
  emotion: string
  feelingKey: string
  version: number
  createdAt: string
}

export interface Program {
  id: string
  suggestionIds: string[]
  goalCategory: GoalCategory
  templatePlan: Array<{ templateId: ProtocolCode; cadence: string; window: 'morning' | 'afternoon' | 'evening' | 'bedtime' | 'on_demand' }>
  cycleDays: number
  startDate: string
  metaDay: number
  status: 'active' | 'paused' | 'complete'
  createdAt: string
}

export interface SessionRun {
  id: string
  programId: string
  templateId: ProtocolCode
  scheduledAt: string
  startedAt?: string
  completedAt?: string
  depthRating?: number
  emotionRating?: number
  urgeBefore?: number
  urgeAfter?: number
  aborted?: boolean
}

export interface JournalEntry {
  id: string
  kind: 'morning' | 'free' | 'evidence'
  text: string
  beliefIds: string[]
  tags: string[]
  at: string
}

export interface Rating {
  id: string
  beliefId: string
  statementKind: 'old' | 'new'
  value0to100: number
  at: string
}

export interface InputSource {
  id: string
  name: string
  kind: InputSourceKind
  feeling: string
  verdict: 'keep' | 'cut' | 'review'
  reviewedAt: string
}

export interface Settings {
  id: 'local'
  wakeTime: string
  sleepTime: string
  safetyFlags: {
    deepLocked: boolean
    reasonAcknowledged: boolean
    flag: SafetyFlag
  }
  voicePref: 'own' | 'device' | 'cloud'
  encryption: { enabled: boolean; kdfParams?: string }
  aiProvider?: string
}

export interface SwapEvent {
  id: string
  beliefId: string
  replacement: string
  context?: string
  at: string
}
