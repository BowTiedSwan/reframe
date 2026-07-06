import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  buildT1Script,
  classifyFromTerminal,
  detectTerminal,
  draftReplacementCandidates,
  lintBetterAction,
  lintSuggestion,
  nextProbe,
  priorityLabel,
} from './domain'
import {
  addBelief,
  addInputSource,
  addInterrogationNode,
  addJournalEntry,
  addRating,
  addSessionRun,
  addSuggestion,
  createProgram,
  db,
  exportDatabase,
  seedDatabase,
  updateBelief,
  updateSettings,
} from './db'
import { domainSweeps, originLabels, originsBank, protocolTemplates, toolTaxonomy } from './content'
import type {
  Belief,
  BeliefDomain,
  BeliefOrigin,
  BeliefVerdict,
  InputSourceKind,
  Program,
  ProtocolCode,
  Rating,
  SafetyFlag,
  Settings,
  Suggestion,
  TerminalType,
} from './types'
import './index.css'

type View = 'home' | 'audit' | 'why' | 'compiler' | 'programs' | 'progress' | 'settings'

const views: Array<{ id: View; label: string; eyebrow: string }> = [
  { id: 'home', label: 'Today', eyebrow: 'Run' },
  { id: 'audit', label: 'Audit', eyebrow: 'Module A' },
  { id: 'why', label: 'Why Game', eyebrow: 'Peel' },
  { id: 'compiler', label: 'Compiler', eyebrow: 'Bridge' },
  { id: 'programs', label: 'Rewrite', eyebrow: 'Module B' },
  { id: 'progress', label: 'Progress', eyebrow: 'Measure' },
  { id: 'settings', label: 'Settings', eyebrow: 'Private' },
]

const domainOptions: Array<{ value: BeliefDomain; label: string }> = [
  { value: 'money', label: 'Money' },
  { value: 'career', label: 'Career' },
  { value: 'relationships', label: 'Relationships' },
  { value: 'body', label: 'Body / health' },
  { value: 'capability', label: 'Capability' },
  { value: 'self_worth', label: 'Self-worth' },
  { value: 'world', label: 'Possibility' },
  { value: 'custom', label: 'Custom' },
]

const verdictOptions: Array<{ value: BeliefVerdict; label: string }> = [
  { value: 'keep', label: 'Keep consciously' },
  { value: 'replace', label: 'Replace' },
  { value: 'park', label: 'Park' },
  { value: 'needs_professional', label: 'Route to professional support' },
]

const nowDateInput = new Date().toISOString().slice(0, 10)

function App() {
  const [activeView, setActiveView] = useState<View>('home')
  const [selectedBeliefId, setSelectedBeliefId] = useState<string>('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    void seedDatabase()
  }, [])

  const beliefs = useLiveQuery(() => db.beliefs.orderBy('updatedAt').reverse().toArray(), [], [])
  const events = useLiveQuery(() => db.events.orderBy('at').reverse().toArray(), [], [])
  const nodes = useLiveQuery(() => db.nodes.orderBy('at').toArray(), [], [])
  const suggestions = useLiveQuery(() => db.suggestions.orderBy('createdAt').reverse().toArray(), [], [])
  const programs = useLiveQuery(() => db.programs.orderBy('createdAt').reverse().toArray(), [], [])
  const sessions = useLiveQuery(() => db.sessions.orderBy('scheduledAt').toArray(), [], [])
  const ratings = useLiveQuery(() => db.ratings.orderBy('at').toArray(), [], [])
  const journals = useLiveQuery(() => db.journals.orderBy('at').reverse().toArray(), [], [])
  const inputSources = useLiveQuery(() => db.inputSources.orderBy('reviewedAt').reverse().toArray(), [], [])
  const settings = useLiveQuery(() => db.settings.get('local'), [], undefined)

  const ready = beliefs && events && nodes && suggestions && programs && sessions && ratings && journals && inputSources

  const selectedBelief = useMemo(() => {
    return beliefs?.find((belief) => belief.id === selectedBeliefId) ?? beliefs?.[0]
  }, [beliefs, selectedBeliefId])

  const activeSuggestion = useMemo(() => {
    if (!suggestions?.length) return undefined
    const preferred = selectedBelief ? suggestions.find((suggestion) => suggestion.beliefId === selectedBelief.id) : undefined
    return preferred ?? suggestions[0]
  }, [selectedBelief, suggestions])

  const activeProgram = useMemo(() => {
    if (!programs?.length) return undefined
    const fromSuggestion = activeSuggestion
      ? programs.find((program) => program.suggestionIds.includes(activeSuggestion.id) && program.status === 'active')
      : undefined
    return fromSuggestion ?? programs.find((program) => program.status === 'active') ?? programs[0]
  }, [activeSuggestion, programs])

  const stats = useMemo(() => {
    const allBeliefs = beliefs ?? []
    const queued = allBeliefs.filter((belief) => belief.state === 'queued_for_replacement').length
    const inProgram = allBeliefs.filter((belief) => belief.state === 'in_program').length
    const integrated = allBeliefs.filter((belief) => belief.state === 'integrated').length
    const priority = allBeliefs.reduce((max, belief) => Math.max(max, belief.scores.priority), 0)
    return { all: allBeliefs.length, queued, inProgram, integrated, priority }
  }, [beliefs])

  function flash(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3200)
  }

  if (!ready) {
    return <LoadingShell />
  }

  return (
    <div className="app-shell">
      <div className="ambient-grid" aria-hidden="true" />
      <Header stats={stats} />

      <nav className="nav-rail" aria-label="Primary navigation">
        {views.map((view) => (
          <button
            type="button"
            key={view.id}
            className={activeView === view.id ? 'nav-card active' : 'nav-card'}
            onClick={() => setActiveView(view.id)}
          >
            <span>{view.eyebrow}</span>
            {view.label}
          </button>
        ))}
      </nav>

      <main className="workspace">
        {notice ? <div className="notice" role="status">{notice}</div> : null}
        {activeView === 'home' ? (
          <HomeView
            beliefs={beliefs}
            suggestions={suggestions}
            programs={programs}
            sessions={sessions}
            settings={settings}
            onNavigate={setActiveView}
            onSelectBelief={(id) => {
              setSelectedBeliefId(id)
              setActiveView('why')
            }}
            onFlash={flash}
          />
        ) : null}
        {activeView === 'audit' ? (
          <AuditView
            beliefs={beliefs}
            nodes={nodes}
            events={events}
            onSelectBelief={(id) => {
              setSelectedBeliefId(id)
              setActiveView('why')
            }}
            onFlash={flash}
          />
        ) : null}
        {activeView === 'why' ? (
          <WhyGameView
            belief={selectedBelief}
            nodes={nodes.filter((node) => node.beliefId === selectedBelief?.id)}
            onSelectBelief={setSelectedBeliefId}
            beliefs={beliefs}
            onFlash={flash}
          />
        ) : null}
        {activeView === 'compiler' ? (
          <CompilerView
            beliefs={beliefs}
            selectedBelief={selectedBelief}
            suggestions={suggestions}
            settings={settings}
            onSelectBelief={setSelectedBeliefId}
            onFlash={flash}
            onNavigate={setActiveView}
          />
        ) : null}
        {activeView === 'programs' ? (
          <ProgramsView
            beliefs={beliefs}
            suggestions={suggestions}
            programs={programs}
            sessions={sessions}
            settings={settings}
            activeProgram={activeProgram}
            activeSuggestion={activeSuggestion}
            onFlash={flash}
          />
        ) : null}
        {activeView === 'progress' ? (
          <ProgressView beliefs={beliefs} ratings={ratings} journals={journals} suggestions={suggestions} programs={programs} />
        ) : null}
        {activeView === 'settings' ? (
          <SettingsView settings={settings} inputSources={inputSources} onFlash={flash} />
        ) : null}
      </main>
    </div>
  )
}

function LoadingShell() {
  return (
    <main className="loading-shell">
      <div className="glyph-mark">R</div>
      <p>Opening the local ledger...</p>
    </main>
  )
}

function Header({ stats }: { stats: { all: number; queued: number; inProgram: number; integrated: number; priority: number } }) {
  return (
    <header className="hero-panel">
      <div>
        <p className="kicker">Local-first PWA · private by design</p>
        <h1>Reframe</h1>
        <p className="hero-copy">
          Belief audit, mask-peeling, suggestion linting, and self-hypnosis programs in one offline-capable loop.
        </p>
      </div>
      <div className="hero-stats" aria-label="Ledger summary">
        <Metric label="Beliefs" value={stats.all.toString()} />
        <Metric label="Queued" value={stats.queued.toString()} />
        <Metric label="In program" value={stats.inProgram.toString()} />
        <Metric label="Priority peak" value={stats.priority.toFixed(1)} />
      </div>
    </header>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-card">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}

function HomeView({
  beliefs,
  suggestions,
  programs,
  sessions,
  settings,
  onNavigate,
  onSelectBelief,
  onFlash,
}: {
  beliefs: Belief[]
  suggestions: Suggestion[]
  programs: Program[]
  sessions: Array<{ id: string; scheduledAt: string; templateId: ProtocolCode; completedAt?: string }>
  settings?: Settings
  onNavigate: (view: View) => void
  onSelectBelief: (id: string) => void
  onFlash: (message: string) => void
}) {
  const activeBelief = beliefs.find((belief) => belief.state === 'in_program') ?? beliefs[0]
  const activeSuggestion = activeBelief ? suggestions.find((suggestion) => suggestion.beliefId === activeBelief.id) : undefined
  const todaySessions = sessions.filter((session) => session.scheduledAt.slice(0, 10) === nowDateInput)
  const needsSafety = !settings?.safetyFlags.reasonAcknowledged

  async function persistStorage() {
    if (!navigator.storage?.persist) {
      onFlash('This browser does not expose persistent storage controls.')
      return
    }
    const granted = await navigator.storage.persist()
    onFlash(granted ? 'Persistent local storage granted.' : 'Persistent storage was not granted by the browser.')
  }

  async function requestNotifications() {
    if (!('Notification' in window)) {
      onFlash('Notifications are unavailable in this browser.')
      return
    }
    const result = await Notification.requestPermission()
    onFlash(`Notification permission: ${result}.`)
  }

  return (
    <section className="view-stack">
      <div className="today-grid">
        <article className="statement-card">
          <p className="kicker">Active replacement</p>
          <h2>{activeSuggestion?.statement ?? 'Capture a belief, then draft the line that replaces it.'}</h2>
          <p>
            {activeSuggestion
              ? `Emotion target: ${activeSuggestion.emotion}. Scene: ${activeSuggestion.scene.visual}`
              : 'The app enforces present tense, positive framing, first person, and one identity theme at a time.'}
          </p>
          <div className="button-row">
            <button type="button" className="primary-button" onClick={() => onNavigate('programs')}>
              Run a session
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => activeBelief && onSelectBelief(activeBelief.id)}
              disabled={!activeBelief}
            >
              Re-audit belief
            </button>
          </div>
        </article>
        <article className="panel-card danger-soft">
          <p className="kicker">Safety gate</p>
          <h3>{needsSafety ? 'Deep protocols locked until intake is acknowledged.' : 'Deep protocols are available.'}</h3>
          <p>
            Reframe keeps trauma-adjacent material out of solo deep sessions and keeps light tools available.
          </p>
          <button type="button" className="ghost-button" onClick={() => onNavigate('settings')}>
            Review safety settings
          </button>
        </article>
      </div>

      <div className="card-grid three">
        <ActionCard
          title="I caught one"
          detail="Log a trigger and run the replacement line over the top."
          action="Catch and swap"
          onClick={() => onNavigate('audit')}
        />
        <ActionCard
          title="Urge right now"
          detail="Use the light-class two-path interceptor."
          action="Open rewrite tools"
          onClick={() => onNavigate('programs')}
        />
        <ActionCard
          title="Before the feed"
          detail="Morning statement, storage persistence, and notifications."
          action="Harden this device"
          onClick={() => void persistStorage()}
        />
      </div>

      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <p className="kicker">Today</p>
              <h3>Scheduled local sessions</h3>
            </div>
            <button type="button" className="text-button" onClick={() => void requestNotifications()}>
              Enable reminders
            </button>
          </div>
          {todaySessions.length ? (
            <div className="timeline-list">
              {todaySessions.map((session) => (
                <div key={session.id} className="timeline-item">
                  <span>{new Date(session.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <strong>{protocolTemplates[session.templateId].name}</strong>
                  <em>{session.completedAt ? 'complete' : 'ready'}</em>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No sessions materialized today" detail="Create a program from the Compiler to pin sessions to your wake and sleep windows." />
          )}
        </article>
        <article className="panel-card">
          <p className="kicker">180-day arc</p>
          <h3>{programs.find((program) => program.status === 'active')?.metaDay ?? 1}/180</h3>
          <div className="progress-rail" aria-hidden="true">
            <span style={{ width: `${Math.min(programs.find((program) => program.status === 'active')?.metaDay ?? 1, 180) / 1.8}%` }} />
          </div>
          <p>Default cycles are 21 days; the meta-program keeps the longer consolidation frame visible.</p>
        </article>
      </div>
    </section>
  )
}

function ActionCard({ title, detail, action, onClick }: { title: string; detail: string; action: string; onClick: () => void }) {
  return (
    <article className="panel-card action-card">
      <h3>{title}</h3>
      <p>{detail}</p>
      <button type="button" className="ghost-button" onClick={onClick}>{action}</button>
    </article>
  )
}

function AuditView({
  beliefs,
  nodes,
  events,
  onSelectBelief,
  onFlash,
}: {
  beliefs: Belief[]
  nodes: Array<{ beliefId: string }>
  events: Array<{ beliefId: string; event: string; at: string }>
  onSelectBelief: (id: string) => void
  onFlash: (message: string) => void
}) {
  const [statement, setStatement] = useState('')
  const [domain, setDomain] = useState<BeliefDomain>('career')
  const [charge, setCharge] = useState(6)
  const [triggerContext, setTriggerContext] = useState('')
  const priorityBeliefs = [...beliefs].sort((a, b) => b.scores.priority - a.scores.priority)

  async function captureBelief() {
    if (!statement.trim()) {
      onFlash('Write the belief first.')
      return
    }
    const belief = await addBelief({ statement, domain, charge, triggerContext })
    setStatement('')
    setTriggerContext('')
    onFlash('Belief captured in the local ledger.')
    onSelectBelief(belief.id)
  }

  return (
    <section className="view-stack">
      <div className="section-heading">
        <div>
          <p className="kicker">Module A</p>
          <h2>The Audit</h2>
          <p>Capture self-talk, interrogate with the Why Game, peel origins, classify, and queue replacements.</p>
        </div>
      </div>

      <div className="split-grid">
        <article className="panel-card capture-card">
          <p className="kicker">Quick capture</p>
          <label>
            Belief statement
            <textarea
              value={statement}
              onChange={(event) => setStatement(event.target.value)}
              placeholder="I freeze up when I have to sell my work."
            />
          </label>
          <div className="form-row">
            <label>
              Domain
              <select value={domain} onChange={(event) => setDomain(event.target.value as BeliefDomain)}>
                {domainOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label>
              Charge: {charge}/10
              <input type="range" min="0" max="10" value={charge} onChange={(event) => setCharge(Number(event.target.value))} />
            </label>
          </div>
          <label>
            Trigger context
            <input
              value={triggerContext}
              onChange={(event) => setTriggerContext(event.target.value)}
              placeholder="Client call, 09:10, chest tight."
            />
          </label>
          <button type="button" className="primary-button" onClick={() => void captureBelief()}>
            Capture and interrogate
          </button>
        </article>

        <article className="panel-card">
          <p className="kicker">Origins opener</p>
          <div className="prompt-list">
            {originsBank.map((prompt) => (
              <details key={prompt.id}>
                <summary>{prompt.id}</summary>
                <p>{prompt.text}</p>
              </details>
            ))}
          </div>
        </article>
      </div>

      <article className="panel-card">
        <div className="section-heading compact">
          <div>
            <p className="kicker">Inbox and ledger</p>
            <h3>Priority queue</h3>
          </div>
          <span className="pill">{nodes.length} why nodes · {events.length} ledger events</span>
        </div>
        <div className="belief-list">
          {priorityBeliefs.map((belief) => (
            <BeliefRow key={belief.id} belief={belief} onSelect={() => onSelectBelief(belief.id)} onFlash={onFlash} />
          ))}
        </div>
      </article>

      <article className="panel-card">
        <p className="kicker">Domain sweeps</p>
        <div className="sweep-grid">
          {domainSweeps.map((sweep) => (
            <details key={sweep.domain} className="sweep-card">
              <summary>{sweep.title}</summary>
              {sweep.prompts.map((prompt) => <p key={prompt.id}><strong>{prompt.id}</strong> {prompt.text}</p>)}
            </details>
          ))}
        </div>
      </article>
    </section>
  )
}

function BeliefRow({ belief, onSelect, onFlash }: { belief: Belief; onSelect: () => void; onFlash: (message: string) => void }) {
  async function quickQueue() {
    await updateBelief(
      belief.id,
      { state: 'queued_for_replacement', verdict: 'replace', updatedAt: new Date().toISOString() },
      'queued_for_replacement',
      { source: 'quick_queue' },
    )
    onFlash('Belief queued for the Suggestion Compiler.')
  }

  return (
    <div className="belief-row">
      <div>
        <div className="row-meta">
          <span className="pill">{belief.domain}</span>
          <span className="pill muted">{belief.state}</span>
          <span className="pill priority">{priorityLabel(belief.scores.priority)}</span>
        </div>
        <h4>{belief.statement}</h4>
        <p>{belief.origins.length ? belief.origins.map((origin) => originLabels[origin.origin]).join(' · ') : 'No origin masks assigned yet.'}</p>
      </div>
      <div className="row-actions">
        <button type="button" className="ghost-button" onClick={onSelect}>Open interrogation</button>
        <button type="button" className="text-button" onClick={() => void quickQueue()}>Queue</button>
      </div>
    </div>
  )
}

function WhyGameView({
  belief,
  beliefs,
  nodes,
  onSelectBelief,
  onFlash,
}: {
  belief?: Belief
  beliefs: Belief[]
  nodes: Array<{ id: string; question: string; answer: string; terminal?: TerminalType; at: string }>
  onSelectBelief: (id: string) => void
  onFlash: (message: string) => void
}) {
  const [answer, setAnswer] = useState('')
  const [origin, setOrigin] = useState<BeliefOrigin>('unknown')
  const [verdict, setVerdict] = useState<BeliefVerdict>('replace')
  const [replacementDraft, setReplacementDraft] = useState('')
  const [scores, setScores] = useState({ charge: 7, limitingness: 8, centrality: 6, evidence: 3 })
  const currentQuestion = belief ? nextProbe(belief, nodes) : ''
  const latestTerminal = nodes.findLast((node) => node.terminal)?.terminal

  useEffect(() => {
    if (belief) {
      setReplacementDraft(belief.replacementDraft ?? draftReplacementCandidates(belief)[0])
      setScores({
        charge: belief.scores.charge,
        limitingness: belief.scores.limitingness,
        centrality: belief.scores.centrality,
        evidence: belief.scores.evidence,
      })
    }
  }, [belief])

  async function submitNode() {
    if (!belief || !answer.trim()) {
      onFlash('Answer the current probe first.')
      return
    }
    const terminal = detectTerminal(answer)
    await addInterrogationNode({ beliefId: belief.id, question: currentQuestion, answer, terminal })
    await updateBelief(belief.id, { state: 'interrogating', updatedAt: new Date().toISOString() }, 'why_node_added', { terminal })
    setAnswer('')
    onFlash(terminal ? `Terminal detected: ${terminal}.` : 'Layer saved. Keep going.')
  }

  async function classifyBelief() {
    if (!belief) return
    const inferredType = classifyFromTerminal(latestTerminal)
    const nextState = verdict === 'replace' ? 'queued_for_replacement' : verdict === 'needs_professional' ? 'needs_professional' : verdict === 'park' ? 'parked' : 'endorsed'
    await updateBelief(
      belief.id,
      {
        type: inferredType,
        verdict,
        state: nextState,
        replacementDraft,
        origins: [{ origin, weight: origin === 'unknown' ? 0.3 : 0.8, note: 'Assigned during mask-peeling.' }],
        scores: {
          ...scores,
          priority: scores.charge * 0.3 + scores.limitingness * 0.4 + scores.centrality * 0.2 + (10 - scores.evidence) * 0.1,
        },
        updatedAt: new Date().toISOString(),
      },
      'classified',
      { verdict, inferredType, origin },
    )
    onFlash(`Classified as ${inferredType}; state moved to ${nextState}.`)
  }

  if (!belief) {
    return <EmptyState title="No belief selected" detail="Capture a belief in the Audit view first." />
  }

  return (
    <section className="view-stack">
      <div className="section-heading">
        <div>
          <p className="kicker">Why Game</p>
          <h2>{belief.statement}</h2>
          <p>Repeat why until the chain ends at dogma, fear, or endorsed first principles.</p>
        </div>
        <label className="select-belief">
          Active belief
          <select value={belief.id} onChange={(event) => onSelectBelief(event.target.value)}>
            {beliefs.map((item) => <option key={item.id} value={item.id}>{item.statement.slice(0, 70)}</option>)}
          </select>
        </label>
      </div>

      <div className="split-grid why-layout">
        <article className="panel-card question-card">
          <span className="depth-chip">Depth {nodes.length + 1}/7</span>
          <h3>{currentQuestion}</h3>
          <label>
            Answer
            <textarea value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Write until the real source appears." />
          </label>
          <div className="button-row">
            <button type="button" className="primary-button" onClick={() => void submitNode()}>
              Save layer
            </button>
            <button type="button" className="ghost-button" onClick={() => window.print()}>
              Paper mode
            </button>
          </div>
        </article>
        <article className="panel-card">
          <p className="kicker">Chain replay</p>
          {nodes.length ? (
            <ol className="why-chain">
              {nodes.map((node, index) => (
                <li key={node.id}>
                  <span>{index + 1}</span>
                  <strong>{node.question}</strong>
                  <p>{node.answer}</p>
                  {node.terminal ? <em>{node.terminal} terminal</em> : null}
                </li>
              ))}
            </ol>
          ) : <EmptyState title="No layers yet" detail="Start with the current probe. The tree persists after every answer." />}
        </article>
      </div>

      <article className="panel-card">
        <div className="section-heading compact">
          <div>
            <p className="kicker">Mask-peeling and decision</p>
            <h3>Classify the belief</h3>
          </div>
          {latestTerminal ? <span className="pill priority">{latestTerminal}</span> : <span className="pill muted">terminal pending</span>}
        </div>
        <div className="form-grid four">
          <label>
            Origin mask
            <select value={origin} onChange={(event) => setOrigin(event.target.value as BeliefOrigin)}>
              {Object.entries(originLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            Verdict
            <select value={verdict} onChange={(event) => setVerdict(event.target.value as BeliefVerdict)}>
              {verdictOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <ScoreInput label="Charge" value={scores.charge} onChange={(value) => setScores({ ...scores, charge: value })} />
          <ScoreInput label="Limiting" value={scores.limitingness} onChange={(value) => setScores({ ...scores, limitingness: value })} />
          <ScoreInput label="Central" value={scores.centrality} onChange={(value) => setScores({ ...scores, centrality: value })} />
          <ScoreInput label="Evidence" value={scores.evidence} onChange={(value) => setScores({ ...scores, evidence: value })} />
        </div>
        <label>
          Replacement draft
          <input value={replacementDraft} onChange={(event) => setReplacementDraft(event.target.value)} />
        </label>
        <button type="button" className="primary-button" onClick={() => void classifyBelief()}>
          Commit classification to ledger
        </button>
      </article>
    </section>
  )
}

function ScoreInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label>
      {label}: {value}/10
      <input type="range" min="0" max="10" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

function CompilerView({
  beliefs,
  selectedBelief,
  suggestions,
  settings,
  onSelectBelief,
  onFlash,
  onNavigate,
}: {
  beliefs: Belief[]
  selectedBelief?: Belief
  suggestions: Suggestion[]
  settings?: Settings
  onSelectBelief: (id: string) => void
  onFlash: (message: string) => void
  onNavigate: (view: View) => void
}) {
  const eligibleBeliefs = beliefs.filter((belief) => ['queued_for_replacement', 'suggestion_drafted', 'in_program'].includes(belief.state))
  const belief = selectedBelief && eligibleBeliefs.some((item) => item.id === selectedBelief.id) ? selectedBelief : eligibleBeliefs[0]
  const [statement, setStatement] = useState('')
  const [visual, setVisual] = useState('')
  const [somatic, setSomatic] = useState('')
  const [auditory, setAuditory] = useState('')
  const [emotion, setEmotion] = useState('calm confidence')
  const [feelingKey, setFeelingKey] = useState('a real moment when my body knew I had already done it')
  const lint = lintSuggestion(statement)
  const existing = belief ? suggestions.find((suggestion) => suggestion.beliefId === belief.id) : undefined
  const deepLocked = settings?.safetyFlags.deepLocked ?? true

  useEffect(() => {
    if (!belief) return
    const candidates = draftReplacementCandidates(belief)
    setStatement(existing?.statement ?? belief.replacementDraft ?? candidates[0])
    setVisual(existing?.scene.visual ?? 'the person across from me leaning in as the moment lands')
    setSomatic(existing?.scene.somatic ?? 'shoulders low, chest open, feet planted')
    setAuditory(existing?.scene.auditory ?? 'my own voice steady and unhurried')
    setEmotion(existing?.emotion ?? 'calm confidence')
    setFeelingKey(existing?.feelingKey ?? 'a real win I can still feel in my body')
  }, [belief, existing])

  async function saveSuggestion() {
    if (!belief) return
    const currentLint = lintSuggestion(statement)
    if (!currentLint.passed) {
      onFlash(currentLint.issues[0] ?? 'Suggestion does not pass the grammar rules.')
      return
    }
    if (!visual.trim() || !somatic.trim() || !auditory.trim() || !feelingKey.trim()) {
      onFlash('Fill visual, somatic, auditory, and feeling-key anchors.')
      return
    }
    const suggestion = await addSuggestion({
      beliefId: belief.id,
      statement,
      lintReport: currentLint,
      scene: { visual, somatic, auditory, pov: 'first_person' },
      emotion,
      feelingKey,
    })
    await updateBelief(
      belief.id,
      { state: 'suggestion_drafted', replacementDraft: statement, updatedAt: new Date().toISOString() },
      'suggestion_drafted',
      { suggestionId: suggestion.id },
    )
    onFlash('Suggestion saved with a complete sensory scene.')
  }

  async function buildProgram() {
    if (!belief) return
    const suggestion = existing ?? suggestions.find((item) => item.beliefId === belief.id)
    if (!suggestion) {
      onFlash('Save the suggestion first.')
      return
    }
    const program = await createProgram({ suggestionIds: [suggestion.id], goalCategory: 'identity/self-image', deepLocked })
    await updateBelief(belief.id, { state: 'in_program', updatedAt: new Date().toISOString() }, 'program_started', { programId: program.id })
    onFlash('21-day program created and sessions materialized for the next week.')
    onNavigate('programs')
  }

  return (
    <section className="view-stack">
      <div className="section-heading">
        <div>
          <p className="kicker">Bridge</p>
          <h2>Suggestion Compiler</h2>
          <p>Old belief to present-tense identity statement, complete with scene, emotion, and safety constraints.</p>
        </div>
        {belief ? (
          <label className="select-belief">
            Belief
            <select value={belief.id} onChange={(event) => onSelectBelief(event.target.value)}>
              {eligibleBeliefs.map((item) => <option key={item.id} value={item.id}>{item.statement.slice(0, 70)}</option>)}
            </select>
          </label>
        ) : null}
      </div>

      {belief ? (
        <div className="split-grid compiler-layout">
          <article className="panel-card">
            <p className="kicker">Old belief</p>
            <h3>{belief.statement}</h3>
            <p>Origin masks: {belief.origins.length ? belief.origins.map((item) => originLabels[item.origin]).join(' · ') : 'unassigned'}</p>
            <div className="candidate-list">
              {draftReplacementCandidates(belief).map((candidate) => (
                <button type="button" className="candidate-chip" key={candidate} onClick={() => setStatement(candidate)}>
                  {candidate}
                </button>
              ))}
            </div>
          </article>
          <article className="panel-card compiler-card">
            <label>
              Installed line
              <input value={statement} onChange={(event) => setStatement(event.target.value)} />
            </label>
            <LintPanel lint={lint} />
            <div className="form-grid three">
              <label>
                Visual scene
                <textarea value={visual} onChange={(event) => setVisual(event.target.value)} />
              </label>
              <label>
                Body sensation
                <textarea value={somatic} onChange={(event) => setSomatic(event.target.value)} />
              </label>
              <label>
                Auditory detail
                <textarea value={auditory} onChange={(event) => setAuditory(event.target.value)} />
              </label>
            </div>
            <div className="form-row">
              <label>
                Target emotion
                <input value={emotion} onChange={(event) => setEmotion(event.target.value)} />
              </label>
              <label>
                Feeling key
                <input value={feelingKey} onChange={(event) => setFeelingKey(event.target.value)} />
              </label>
            </div>
            <div className="button-row">
              <button type="button" className="primary-button" onClick={() => void saveSuggestion()}>
                Save suggestion
              </button>
              <button type="button" className="ghost-button" onClick={() => void buildProgram()}>
                Build 21-day program
              </button>
            </div>
          </article>
        </div>
      ) : (
        <EmptyState title="No queued beliefs" detail="Classify a belief as replace in the Why Game to unlock the compiler." />
      )}
    </section>
  )
}

function LintPanel({ lint }: { lint: ReturnType<typeof lintSuggestion> }) {
  return (
    <div className={lint.passed ? 'lint-panel pass' : 'lint-panel fail'}>
      <strong>{lint.passed ? 'Grammar pass' : 'Grammar needs work'}</strong>
      <ul>
        {(lint.passed ? lint.passes : lint.issues).map((item) => <li key={item}>{item}</li>)}
      </ul>
      {!lint.passed && lint.fix ? <p>Try: <button type="button" className="inline-suggestion">{lint.fix}</button></p> : null}
    </div>
  )
}

function ProgramsView({
  beliefs,
  suggestions,
  programs,
  sessions,
  settings,
  activeProgram,
  activeSuggestion,
  onFlash,
}: {
  beliefs: Belief[]
  suggestions: Suggestion[]
  programs: Program[]
  sessions: Array<{ id: string; programId: string; templateId: ProtocolCode; scheduledAt: string; completedAt?: string }>
  settings?: Settings
  activeProgram?: Program
  activeSuggestion?: Suggestion
  onFlash: (message: string) => void
}) {
  return (
    <section className="view-stack">
      <div className="section-heading">
        <div>
          <p className="kicker">Module B</p>
          <h2>The Rewrite</h2>
          <p>Run safe, local sessions from compiled suggestions. Audio rendering is device-first and cloud-optional.</p>
        </div>
      </div>
      <div className="split-grid">
        <SessionPlayer
          program={activeProgram}
          suggestion={activeSuggestion}
          settings={settings}
          onFlash={onFlash}
        />
        <UrgeInterceptor onFlash={onFlash} />
      </div>
      <article className="panel-card">
        <p className="kicker">Protocol plan</p>
        <div className="protocol-grid">
          {(Object.keys(protocolTemplates) as ProtocolCode[]).map((code) => {
            const template = protocolTemplates[code]
            return (
              <div key={code} className="protocol-card">
                <span className={template.safetyClass === 'deep' ? 'pill priority' : 'pill'}>{template.safetyClass}</span>
                <h3>{code} · {template.name}</h3>
                <p>{template.summary}</p>
              </div>
            )
          })}
        </div>
      </article>
      <article className="panel-card">
        <p className="kicker">Programs</p>
        {programs.length ? (
          <div className="program-list">
            {programs.map((program) => {
              const programSuggestions = suggestions.filter((suggestion) => program.suggestionIds.includes(suggestion.id))
              const beliefNames = beliefs.filter((belief) => programSuggestions.some((suggestion) => suggestion.beliefId === belief.id)).map((belief) => belief.statement)
              const programSessions = sessions.filter((session) => session.programId === program.id)
              return (
                <div key={program.id} className="program-row">
                  <div>
                    <span className="pill">{program.status}</span>
                    <h4>{program.goalCategory}</h4>
                    <p>{beliefNames.join(' · ')}</p>
                  </div>
                  <strong>{programSessions.filter((session) => session.completedAt).length}/{programSessions.length} runs</strong>
                </div>
              )
            })}
          </div>
        ) : <EmptyState title="No active programs" detail="Build one from the Suggestion Compiler." />}
      </article>
    </section>
  )
}

function SessionPlayer({
  program,
  suggestion,
  settings,
  onFlash,
}: {
  program?: Program
  suggestion?: Suggestion
  settings?: Settings
  onFlash: (message: string) => void
}) {
  const [safe, setSafe] = useState(false)
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [depthRating, setDepthRating] = useState(4)
  const [emotionRating, setEmotionRating] = useState(4)
  const [oldRating, setOldRating] = useState(48)
  const [newRating, setNewRating] = useState(62)
  const script = suggestion ? buildT1Script(suggestion) : []
  const phase = script[phaseIndex]
  const deepLocked = settings?.safetyFlags.deepLocked ?? true

  function speakLine() {
    if (!phase || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(phase.text)
    utterance.rate = phase.rate
    window.speechSynthesis.speak(utterance)
  }

  async function completeSession() {
    if (!program || !suggestion) return
    await addSessionRun({
      programId: program.id,
      templateId: 'T1',
      depthRating,
      emotionRating,
      completedAt: new Date().toISOString(),
    })
    if (suggestion.beliefId) {
      await addRating({ beliefId: suggestion.beliefId, statementKind: 'old', value0to100: oldRating })
      await addRating({ beliefId: suggestion.beliefId, statementKind: 'new', value0to100: newRating })
    }
    setPhaseIndex(0)
    setSafe(false)
    onFlash('Session logged with depth, emotion, and belief-strength ratings.')
  }

  if (!program || !suggestion) {
    return <EmptyState title="No session ready" detail="Create a program from a compiled suggestion first." />
  }

  if (deepLocked) {
    return (
      <article className="panel-card danger-soft">
        <p className="kicker">Deep protocol locked</p>
        <h3>T1 and T3 are disabled by the safety gate.</h3>
        <p>Light tools remain available: T2 urge interceptor, T5 repetition, T6 catch-and-swap, and T7 adjuncts.</p>
      </article>
    )
  }

  return (
    <article className="panel-card player-card">
      <p className="kicker">T1 Classic Deep Session</p>
      {!safe ? (
        <div className="safety-interstitial">
          <h3>Somewhere you can safely zone out completely?</h3>
          <p>Never during driving, machinery, child-watching, or anywhere you cannot fully release attention.</p>
          <button type="button" className="primary-button" onClick={() => setSafe(true)}>
            I am somewhere safe
          </button>
        </div>
      ) : (
        <div>
          <div className="phase-ring" aria-label={`Phase ${phaseIndex + 1} of ${script.length}`}>
            <span>{phaseIndex + 1}</span>
            <em>{phase?.phase}</em>
          </div>
          <blockquote>{phase?.text}</blockquote>
          <div className="button-row">
            <button type="button" className="ghost-button" onClick={speakLine}>Speak line</button>
            <button type="button" className="primary-button" onClick={() => setPhaseIndex(Math.min(phaseIndex + 1, script.length - 1))}>
              Next phase
            </button>
            <button type="button" className="danger-button" onClick={() => {
              window.speechSynthesis?.cancel()
              setSafe(false)
              setPhaseIndex(0)
              onFlash('Emergency exit: eyes open, feet on floor, name three things in the room.')
            }}>
              Instant exit
            </button>
          </div>
          <div className="form-grid four rating-grid">
            <ScoreInput label="Depth" value={depthRating} onChange={setDepthRating} />
            <ScoreInput label="Emotion" value={emotionRating} onChange={setEmotionRating} />
            <label>
              Old feels true: {oldRating}
              <input type="range" min="0" max="100" value={oldRating} onChange={(event) => setOldRating(Number(event.target.value))} />
            </label>
            <label>
              New feels true: {newRating}
              <input type="range" min="0" max="100" value={newRating} onChange={(event) => setNewRating(Number(event.target.value))} />
            </label>
          </div>
          <button type="button" className="primary-button" onClick={() => void completeSession()}>
            Complete and store ratings
          </button>
        </div>
      )}
    </article>
  )
}

function UrgeInterceptor({ onFlash }: { onFlash: (message: string) => void }) {
  const [urgeName, setUrgeName] = useState('doomscrolling in bed')
  const [betterAction, setBetterAction] = useState('plug the phone in across the room and open the paperback')
  const [urgeBefore, setUrgeBefore] = useState(8)
  const [active, setActive] = useState(false)
  const actionLint = lintBetterAction(betterAction)

  async function logInterceptor(result: string) {
    await addJournalEntry({ kind: 'evidence', text: `T2 ${urgeName}: ${result}. Better action: ${betterAction}. Urge before ${urgeBefore}/10.` })
    setActive(false)
    onFlash('Urge interceptor logged without shame mechanics.')
  }

  return (
    <article className="panel-card urge-card">
      <p className="kicker">T2 Urge Interceptor · light</p>
      {!active ? (
        <div className="form-stack">
          <label>
            Urge profile
            <input value={urgeName} onChange={(event) => setUrgeName(event.target.value)} />
          </label>
          <label>
            Better action
            <input value={betterAction} onChange={(event) => setBetterAction(event.target.value)} />
          </label>
          <ScoreInput label="Urge" value={urgeBefore} onChange={setUrgeBefore} />
          <LintPanel lint={actionLint} />
          <button type="button" className="primary-button" onClick={() => setActive(actionLint.passed)}>
            Launch two-path session
          </button>
        </div>
      ) : (
        <div className="urge-flow">
          <h3>Good. You caught it.</h3>
          <p>Feel the urge fully. Feeling it and feeding it are two different things.</p>
          <div className="two-paths">
            <div><strong>Path A</strong><span>{urgeName}: same movie, same ending.</span></div>
            <div><strong>Path B</strong><span>{betterAction}. Start within two minutes.</span></div>
          </div>
          <button type="button" className="primary-button" onClick={() => void logInterceptor('Did it')}>Did it</button>
          <button type="button" className="ghost-button" onClick={() => void logInterceptor('Started it')}>Started it</button>
          <button type="button" className="text-button" onClick={() => void logInterceptor('Not this time')}>Not this time</button>
        </div>
      )}
    </article>
  )
}

function ProgressView({
  beliefs,
  ratings,
  journals,
  suggestions,
  programs,
}: {
  beliefs: Belief[]
  ratings: Rating[]
  journals: Array<{ id: string; kind: string; text: string; at: string }>
  suggestions: Suggestion[]
  programs: Program[]
}) {
  const activeBeliefs = beliefs.filter((belief) => ['in_program', 'consolidating', 'integrated'].includes(belief.state))

  return (
    <section className="view-stack">
      <div className="section-heading">
        <div>
          <p className="kicker">Measurement loop</p>
          <h2>Old-vs-new truth curves</h2>
          <p>Integration requires the old line to fall, the new line to rise, and concrete evidence to accumulate.</p>
        </div>
      </div>
      <div className="card-grid three">
        <Metric label="Active beliefs" value={activeBeliefs.length.toString()} />
        <Metric label="Ratings" value={ratings.length.toString()} />
        <Metric label="Journal entries" value={journals.length.toString()} />
      </div>
      <article className="panel-card">
        <p className="kicker">Belief curves</p>
        {beliefs.map((belief) => {
          const old = [...ratings].reverse().find((rating) => rating.beliefId === belief.id && rating.statementKind === 'old')?.value0to100 ?? 70
          const replacement = [...ratings].reverse().find((rating) => rating.beliefId === belief.id && rating.statementKind === 'new')?.value0to100 ?? 20
          const suggestion = suggestions.find((item) => item.beliefId === belief.id)
          return (
            <div key={belief.id} className="curve-row">
              <div>
                <h4>{belief.statement}</h4>
                <p>{suggestion?.statement ?? 'No replacement statement yet.'}</p>
              </div>
              <div className="curve-bars">
                <Bar label="Old" value={old} tone="old" />
                <Bar label="New" value={replacement} tone="new" />
              </div>
            </div>
          )
        })}
      </article>
      <div className="split-grid">
        <article className="panel-card">
          <p className="kicker">Evidence log</p>
          {journals.slice(0, 6).map((entry) => (
            <div key={entry.id} className="journal-card">
              <span>{entry.kind}</span>
              <p>{entry.text}</p>
              <time>{new Date(entry.at).toLocaleString()}</time>
            </div>
          ))}
        </article>
        <article className="panel-card">
          <p className="kicker">Meta programs</p>
          {programs.map((program) => (
            <div key={program.id} className="meta-program">
              <strong>Day {program.metaDay}/180</strong>
              <span>{program.goalCategory}</span>
              <div className="progress-rail"><span style={{ width: `${Math.min(program.metaDay / 1.8, 100)}%` }} /></div>
            </div>
          ))}
        </article>
      </div>
    </section>
  )
}

function Bar({ label, value, tone }: { label: string; value: number; tone: 'old' | 'new' }) {
  return (
    <div className="bar-row">
      <span>{label}</span>
      <div className={`bar-track ${tone}`}><b style={{ width: `${value}%` }} /></div>
      <em>{value}</em>
    </div>
  )
}

function SettingsView({
  settings,
  inputSources,
  onFlash,
}: {
  settings?: Settings
  inputSources: Array<{ id: string; name: string; kind: InputSourceKind; feeling: string; verdict: string }>
  onFlash: (message: string) => void
}) {
  const [wakeTime, setWakeTime] = useState(settings?.wakeTime ?? '06:30')
  const [sleepTime, setSleepTime] = useState(settings?.sleepTime ?? '22:30')
  const [safetyFlag, setSafetyFlag] = useState<SafetyFlag>(settings?.safetyFlags.deepLocked ? 'light_only' : 'clear')
  const [sourceName, setSourceName] = useState('')
  const [sourceFeeling, setSourceFeeling] = useState('smaller after scrolling')

  useEffect(() => {
    if (!settings) return
    setWakeTime(settings.wakeTime)
    setSleepTime(settings.sleepTime)
    setSafetyFlag(settings.safetyFlags.deepLocked ? 'light_only' : 'clear')
  }, [settings])

  async function saveSettings() {
    await updateSettings({
      wakeTime,
      sleepTime,
      safetyFlags: {
        deepLocked: safetyFlag !== 'clear',
        reasonAcknowledged: true,
        flag: safetyFlag,
      },
    })
    onFlash(safetyFlag === 'clear' ? 'Safety intake saved; deep sessions unlocked.' : 'Safety intake saved; deep sessions remain locked.')
  }

  async function exportBundle() {
    const bundle = await exportDatabase()
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `reframe-backup-${nowDateInput}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    onFlash('Encrypted-bundle placeholder exported as local JSON. Add passphrase encryption before real sensitive use.')
  }

  async function saveInputSource() {
    if (!sourceName.trim()) {
      onFlash('Name the input source first.')
      return
    }
    await addInputSource({ name: sourceName, kind: 'feed', feeling: sourceFeeling, verdict: sourceFeeling.includes('small') ? 'cut' : 'keep' })
    setSourceName('')
    onFlash('Input source added to the feed-hygiene audit.')
  }

  return (
    <section className="view-stack">
      <div className="section-heading">
        <div>
          <p className="kicker">Privacy absolute</p>
          <h2>Settings and local substrate</h2>
          <p>No account and no server dependency for core functionality. IndexedDB is the source of truth.</p>
        </div>
      </div>
      <div className="split-grid">
        <article className="panel-card">
          <p className="kicker">Onboarding and safety</p>
          <div className="form-row">
            <label>
              Wake time
              <input type="time" value={wakeTime} onChange={(event) => setWakeTime(event.target.value)} />
            </label>
            <label>
              Sleep time
              <input type="time" value={sleepTime} onChange={(event) => setSleepTime(event.target.value)} />
            </label>
          </div>
          <label>
            Deep protocol access
            <select value={safetyFlag} onChange={(event) => setSafetyFlag(event.target.value as SafetyFlag)}>
              <option value="clear">Clear for deep self-hypnosis</option>
              <option value="light_only">Use light tools only</option>
              <option value="trauma_history">Unprocessed trauma history</option>
              <option value="serious_mental_illness">Serious untreated mental illness</option>
              <option value="dissociation_history">Dissociation history</option>
            </select>
          </label>
          <p className="safety-copy">If deep material is present, Reframe recommends a clinical hypnotherapist and keeps T1/T3 locked.</p>
          <button type="button" className="primary-button" onClick={() => void saveSettings()}>Save intake</button>
        </article>
        <article className="panel-card">
          <p className="kicker">Backup and installability</p>
          <h3>Local data controls</h3>
          <p>Export the ledger, questions, suggestions, sessions, ratings, journals, and input-audit sources.</p>
          <div className="button-row">
            <button type="button" className="ghost-button" onClick={() => void exportBundle()}>Export JSON bundle</button>
            <button type="button" className="ghost-button" onClick={() => onFlash('Use browser install controls to add the PWA to the home screen.')}>Install hint</button>
          </div>
        </article>
      </div>
      <article className="panel-card">
        <div className="section-heading compact">
          <div>
            <p className="kicker">Input audit</p>
            <h3>The feed is passive belief installation</h3>
          </div>
        </div>
        <div className="form-row">
          <label>
            Source
            <input value={sourceName} onChange={(event) => setSourceName(event.target.value)} placeholder="Account, show, group chat, news source" />
          </label>
          <label>
            Feeling after exposure
            <input value={sourceFeeling} onChange={(event) => setSourceFeeling(event.target.value)} />
          </label>
          <button type="button" className="primary-button inline-form-button" onClick={() => void saveInputSource()}>Add source</button>
        </div>
        <div className="input-source-grid">
          {inputSources.map((source) => (
            <div key={source.id} className="source-card">
              <span className={source.verdict === 'cut' ? 'pill priority' : 'pill'}>{source.verdict}</span>
              <h4>{source.name}</h4>
              <p>{source.feeling}</p>
            </div>
          ))}
        </div>
      </article>
      <article className="panel-card taxonomy-card">
        <p className="kicker">Tool taxonomy</p>
        <div className="taxonomy-grid">
          {toolTaxonomy.map((item) => (
            <div key={item.tool}>
              <strong>{item.tool}</strong>
              <span>{item.use}</span>
            </div>
          ))}
        </div>
      </article>
    </section>
  )
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  )
}

export default App
