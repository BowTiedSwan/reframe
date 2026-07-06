import type { BeliefDomain, BeliefOrigin, ProtocolCode } from './types'

export const originLabels: Record<BeliefOrigin, string> = {
  parent_mother: 'Mother',
  parent_father: 'Father',
  family_other: 'Family',
  school_teachers: 'School / teachers',
  religion: 'Religion',
  culture_society: 'Culture / society',
  peers_friends: 'Peers / friends',
  media_feed: 'Media / feed',
  past_experience: 'Past experience',
  authority_figure: 'Authority figure',
  self_chosen: 'Self-chosen',
  unknown: 'Unknown',
}

export const originsBank = [
  { id: 'origins.1', text: 'Did you choose the beliefs you live by, or did you inherit them? Pick three daily-decision beliefs and mark chosen or inherited.' },
  { id: 'origins.2', text: 'What do you believe about money, and who taught you that? Write the belief first, the teacher second.' },
  { id: 'origins.3', text: 'What do you secretly think you deserve from life? Not what you say out loud. The quiet ceiling.' },
  { id: 'origins.4', text: 'What are you telling yourself is impossible that might just be hard? Name the hard part.' },
  { id: 'origins.5', text: 'What makes you angriest, and what does that anger say you believe?' },
  { id: 'origins.6', text: 'Who decided how big your life is allowed to get, and when did you agree to it?' },
]

export const whyProbes = [
  { id: 'probe.why', text: 'Why do you believe this?' },
  { id: 'probe.first', text: 'When did you first believe this? What is the earliest memory where it was already true?' },
  { id: 'probe.voice', text: 'Whose voice does this sound like when you say it out loud?' },
  { id: 'probe.evidence', text: 'What actual evidence do you have? Not feelings: events.' },
  { id: 'probe.counter', text: 'What evidence points the other way that you have been filing under exceptions?' },
  { id: 'probe.protect', text: 'What does believing this protect you from having to do or feel?' },
  { id: 'probe.cost', text: 'What has this belief cost you in the last five years?' },
]

export const domainSweeps: Array<{ domain: BeliefDomain; title: string; prompts: Array<{ id: string; text: string }> }> = [
  {
    domain: 'money',
    title: 'Money',
    prompts: [
      { id: 'money.1', text: 'Complete: “People who get rich are ___.”' },
      { id: 'money.5', text: 'What did money conversations sound like in your childhood home? Quote one line.' },
      { id: 'money.8', text: 'What have you not charged, asked for, or launched because of how it might look?' },
      { id: 'money.10', text: 'Describe someone with your skills who earns 5× what you do. What do they believe?' },
    ],
  },
  {
    domain: 'career',
    title: 'Career / work',
    prompts: [
      { id: 'career.1', text: 'Complete: “I am the kind of professional who ___ but could never ___.”' },
      { id: 'career.4', text: 'What did a good job mean in your family? Is that definition yours?' },
      { id: 'career.7', text: 'What opportunity did you talk yourself out of, and what exact sentence did you use?' },
      { id: 'career.10', text: 'What does ten-years-older you wish you stopped believing this year?' },
    ],
  },
  {
    domain: 'relationships',
    title: 'Relationships',
    prompts: [
      { id: 'rel.1', text: 'Complete: “In relationships, I am always the one who ___.”' },
      { id: 'rel.4', text: 'What did love look like between the adults who raised you?' },
      { id: 'rel.7', text: 'What conflict have you been avoiding, and what belief says it will go badly?' },
      { id: 'rel.10', text: 'Complete: “If I stopped being ___ for everyone, I am afraid they would ___.”' },
    ],
  },
  {
    domain: 'body',
    title: 'Body / health',
    prompts: [
      { id: 'body.1', text: 'Complete: “My body is ___.” Three fast completions.' },
      { id: 'body.4', text: 'How was your body talked about when you were growing up?' },
      { id: 'body.6', text: 'What have you skipped this year because of a body belief?' },
      { id: 'body.9', text: 'What physical thing can you already do that old you called impossible?' },
    ],
  },
  {
    domain: 'capability',
    title: 'Capability / intelligence',
    prompts: [
      { id: 'cap.1', text: 'Complete: “I am smart about ___ but I am just not a ___ person.”' },
      { id: 'cap.4', text: 'What grade, teacher comment, or classroom moment are you still living inside?' },
      { id: 'cap.7', text: 'What have you not learned because you decided you could not?' },
      { id: 'cap.9', text: 'If you let yourself be a public beginner, what is the worst realistic outcome?' },
    ],
  },
  {
    domain: 'self_worth',
    title: 'Self-worth',
    prompts: [
      { id: 'worth.1', text: 'Complete: “I will deserve rest when ___.”' },
      { id: 'worth.4', text: 'In your family, what did someone have to do to earn approval?' },
      { id: 'worth.7', text: 'What have you accepted that you would tell a best friend to walk away from?' },
      { id: 'worth.9', text: 'If you fully believed you were enough as-is, what would you stop and start?' },
    ],
  },
  {
    domain: 'world',
    title: 'Possibility / world',
    prompts: [
      { id: 'world.1', text: 'Complete: “The world is ___ and people are mostly ___.”' },
      { id: 'world.5', text: 'What does your feed tell you the world is like?' },
      { id: 'world.7', text: 'What have you not attempted because the system pre-decided the outcome?' },
      { id: 'world.9', text: 'If the world rewards people who ___, how would tomorrow change?' },
    ],
  },
]

export const protocolTemplates: Record<ProtocolCode, { name: string; safetyClass: 'deep' | 'light'; summary: string }> = {
  T1: { name: 'Classic Deep Session', safetyClass: 'deep', summary: 'Breath, progressive release, 10-to-1 deepening, suggestion scene, emergence.' },
  T2: { name: 'Urge Interceptor', safetyClass: 'light', summary: 'Micro-trance, feel the urge, two paths, choose, act within two minutes.' },
  T3: { name: 'Hypnagogic Installer', safetyClass: 'deep', summary: 'One signal at bedtime, optional own-voice loop, morning notebook-first journal.' },
  T4: { name: 'Theta Alarm', safetyClass: 'light', summary: 'Pre-alarm or on-wake first-person statements before the feed.' },
  T5: { name: 'Repetition Engine', safetyClass: 'light', summary: '20× spoken AM/PM, handwritten repetitions, and carried paper goal.' },
  T6: { name: 'Catch-and-Swap', safetyClass: 'light', summary: 'Replacement-only fast screen for old-thought interrupts.' },
  T7: { name: 'Adjunct Stack', safetyClass: 'light', summary: 'Cyclic sighing, body scan, NSDR, and EFT as state tools.' },
}

export const toolTaxonomy = [
  { tool: 'Meditation', use: 'focus' },
  { tool: 'Breathwork', use: 'acute stress' },
  { tool: 'NSDR', use: 'energy restoration' },
  { tool: 'Self-hypnosis', use: 'specific problems' },
]
