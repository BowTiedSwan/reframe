import { whyProbes } from './content'
import type { Belief, BeliefType, InterrogationNode, LintReport, Suggestion, TerminalType } from './types'

const negations = ['not', 'never', "don't", "won't", 'stop', 'quit', 'no longer', 'cannot', "can't", 'without']
const selfHarmThemes = ['starve', 'punish', 'restrict food', 'dose', 'self harm', 'hurt myself', 'purge']

export function lintSuggestion(statement: string): LintReport {
  const normalized = statement.trim().replace(/\s+/g, ' ')
  const lower = normalized.toLowerCase()
  const issues: string[] = []
  const passes: string[] = []

  if (!normalized) issues.push('Write one installed line.')
  if (!/^i\s|^i'm\s|^i am\s|^my\s/i.test(normalized)) issues.push('Use first person: start with I, I am, or My.')
  if (/\bi will\b|\bi am going to\b|\bi'll\b/i.test(normalized)) issues.push('Use present tense, not future tense.')
  const banned = negations.find((word) => lower.includes(word))
  if (banned) issues.push(`Remove negation or problem-framing: “${banned}”.`)
  const blockedTheme = selfHarmThemes.find((word) => lower.includes(word))
  if (blockedTheme) issues.push(`This theme is blocked for app-generated sessions: “${blockedTheme}”.`) 
  const wordCount = normalized ? normalized.split(' ').length : 0
  if (wordCount > 12) issues.push(`Keep it speakable: ${wordCount} words, target 12 or fewer.`)
  if (!/[a-z]/i.test(normalized)) issues.push('Use concrete words, not symbols only.')
  if (!/\b(am|choose|act|speak|build|finish|show|create|trust|carry|practice|lead|move|earn|ask|learn)\b/i.test(normalized)) {
    issues.push('Include a concrete quality or verb.')
  }

  if (!issues.length) {
    passes.push('Present tense')
    passes.push('Positive framing')
    passes.push('First person')
    passes.push('Speakable length')
  }

  return {
    passed: issues.length === 0,
    issues,
    passes,
    fix: issues.length ? suggestFix(normalized) : undefined,
  }
}

export function lintBetterAction(action: string): LintReport {
  const normalized = action.trim().replace(/\s+/g, ' ')
  const issues: string[] = []
  if (!normalized) issues.push('Name the concrete replacement action.')
  if (!/\b(open|put|walk|drink|write|call|send|start|stand|breathe|read|close|plug|leave|move)\b/i.test(normalized)) {
    issues.push('Better action must start with a physical verb that can begin in two minutes.')
  }
  if (normalized.split(' ').length > 18) issues.push('Keep the action short enough to execute while agitated.')
  return {
    passed: issues.length === 0,
    issues,
    passes: issues.length ? [] : ['Concrete verb', 'Two-minute start', 'Short enough for the urge moment'],
  }
}

function suggestFix(statement: string) {
  if (!statement) return 'I act with calm certainty.'
  return statement
    .replace(/\bI will be\b/gi, 'I am')
    .replace(/\bI will\b/gi, 'I')
    .replace(/\bI am not broke\b/gi, 'I am financially secure')
    .replace(/\bcan't\b/gi, 'can')
    .replace(/\bcannot\b/gi, 'can')
    .replace(/\bdon't\b/gi, '')
    .replace(/\bnever\b/gi, '')
    .replace(/\bnot\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function detectTerminal(answer: string): TerminalType | undefined {
  const lower = answer.toLowerCase()
  if (/\b(mom|dad|parent|teacher|church|religion|everyone|society|culture|school)\b.*\b(said|taught|believed|expected)\b/.test(lower)) {
    return 'dogma'
  }
  if (/\b(afraid|fear|terrified|rejected|abandoned|judged|fail publicly|humiliated|unsafe)\b/.test(lower)) {
    return 'fear'
  }
  if (/\b(i tried|evidence|because when|i tested|i still stand by)\b/.test(lower)) {
    return 'first_principles'
  }
  return undefined
}

export function classifyFromTerminal(terminal?: string): BeliefType {
  if (terminal === 'dogma') return 'inherited'
  if (terminal === 'fear') return 'protective'
  if (terminal === 'first_principles') return 'authentic'
  return 'mixed'
}

export function nextProbe(belief: Belief, nodes: Array<Pick<InterrogationNode, 'answer' | 'terminal'>>) {
  if (nodes.length >= 7) return 'Depth cap reached. What verdict are you ready to assign?'
  if (nodes.some((node) => node.terminal === 'fear')) return 'What does believing this protect you from having to do or feel?'
  if (/can't|could never|not the type|people like me/i.test(belief.statement)) return 'Is that actually true? What evidence points the other way?'
  return whyProbes[nodes.length % whyProbes.length].text
}

export function draftReplacementCandidates(belief: Belief) {
  const lower = belief.statement.toLowerCase()
  if (lower.includes('sell') || lower.includes('work')) {
    return ['I speak about my work with calm certainty.', 'I ask clearly and let the answer arrive.', 'I stand behind the value I create.']
  }
  if (lower.includes('money') || lower.includes('rich') || lower.includes('charge')) {
    return ['I handle money with calm agency.', 'I ask for the value I create.', 'My work creates clean financial strength.']
  }
  if (lower.includes('body') || lower.includes('health')) {
    return ['I care for my body with steady respect.', 'My body is a capable ally.', 'I move with patient strength.']
  }
  if (lower.includes('late') || lower.includes('old')) {
    return ['I begin where I am today.', 'My next chapter starts now.', 'I move while the path forms.']
  }
  if (lower.includes('deserve') || lower.includes('enough')) {
    return ['I carry myself with full self-respect.', 'I receive good things with steadiness.', 'I am enough as I build.']
  }
  return ['I act with calm certainty.', 'I choose the next true step.', 'I show up as the person I am becoming.']
}

export function priorityLabel(priority: number) {
  if (priority >= 7.5) return 'high priority'
  if (priority >= 5) return 'medium priority'
  return 'low priority'
}

export function buildT1Script(suggestion: Suggestion) {
  return [
    { phase: 'Settle', rate: 0.85, text: 'Find your position. Let your hands rest. Breathe in through your nose for four, and out slowly for six.' },
    { phase: 'Release', rate: 0.8, text: 'Bring attention from feet to face. On each exhale, release the muscles and feel the difference.' },
    { phase: 'Deepen', rate: 0.72, text: 'Count down from ten to one. With each number, drift twice as deep as the number before.' },
    { phase: 'Statement', rate: 0.74, text: `${suggestion.statement} ${suggestion.statement} ${suggestion.statement}` },
    { phase: 'Scene', rate: 0.78, text: `Now see it: ${suggestion.scene.visual}. Feel it: ${suggestion.scene.somatic}. Hear it: ${suggestion.scene.auditory}.` },
    { phase: 'Emotion', rate: 0.76, text: `Remember ${suggestion.feelingKey}. Let that ${suggestion.emotion} fill the scene and mark it as real.` },
    { phase: 'Emerge', rate: 1.04, text: 'One to five. Energy returning, sounds of the room coming back, eyes open, fully awake and alert.' },
  ]
}
