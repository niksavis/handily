export type BoardStatus = 'pending' | 'in_progress' | 'completed'

export type BoardGlyphs = 'plain' | 'nerd'

export type BoardPalette = 'theme' | 'catppuccin-mocha'

export type BoardAuthor = 'model' | 'person' | 'tracker'

export type BoardSource =
  { by: Exclude<BoardAuthor, 'tracker'>; item: null } | { by: 'tracker'; item: string }

export type BoardTaskKind = 'do' | 'answer' | 'decide'

export type BoardResultVerb = 'done' | 'answered' | 'chose' | 'rejected' | 'dropped'

export type BoardCloser = 'person' | 'claude'

export type BoardCloseHow = 'claude_did' | 'person_did' | 'person_rejected' | 'not_needed'

export type BoardRan = { text: string; at: number }

export type BoardApprove = { command: string; target: string; condition: string }

export type BoardResult = {
  verb: BoardResultVerb
  text: string | null
  at: number
  isSent: boolean
  prompt?: string
  isFresh?: true
  by?: BoardCloser
  how?: BoardCloseHow
  note?: string
  said?: string
  ran?: BoardRan
  isRemote?: true
  isTyped?: true
  isHeld?: true
}

export type BoardTask = {
  id: number
  title: string
  fullTitle?: string
  status: BoardStatus
  for?: 'person'
  kind?: BoardTaskKind
  options?: readonly string[]
  recommended?: number | string
  why?: string
  commands?: readonly string[]
  script?: string
  approves?: string
  approve?: BoardApprove
  copied?: readonly number[]
  isScriptCopied?: true
  openedAt?: number
  askedAt?: number
  result?: BoardResult
  isWithdrawn?: boolean
  reopened?: BoardCloseHow
  closedAt?: number
} & BoardSource

export type BoardList = {
  tasks: readonly BoardTask[]
  nextId: number
}

export type BoardPersonLine = {
  text: string
  after: number
  at: number
  seq: number
  decisions?: readonly number[]
}

export type BoardPersonWords = {
  kept: readonly BoardPersonLine[]
  commands: readonly BoardPersonLine[]
  seq: number
  prompts: number
  asks: readonly (readonly [number, number])[]
  keptOpen: readonly (readonly [number, number])[]
  ranOpen: readonly (readonly [number, number])[]
}

export type BoardFinding = { id: number; text: string; at: number }

export type BoardFindings = {
  findings: readonly BoardFinding[]
  nextId: number
  draws?: number
}

export type BoardPersonChange = { text: string; tasks: readonly BoardTask[] }

export type BoardPlan = {
  id: string
  steps: readonly string[]
  cut: readonly number[]
  nextId: number
  added: readonly number[] | null
  isDismissed: boolean
  refusal: readonly string[] | null
  lockedAt?: number
}

export type BoardToolSight = { tool: string; target: string | null }

export type BoardAgentPlan = { version: number; tasks: readonly BoardTask[] }

export type BoardAgentPlans = Readonly<Partial<Record<string, BoardAgentPlan>>>

export type BoardToolCount = { tool: string; calls: number }

export type BoardTaskClock = {
  startedAt: number
  startCalls: number
  endedAt: number | null
  endCalls: number | null
  runAt?: number
}

export type BoardActivity = {
  calls: number
  firstAt: number | null
  last: BoardToolSight | null
  perTool: readonly BoardToolCount[]
  sincePlan: number
  noteAt: number | null
  clocks: Readonly<Partial<Record<string, BoardTaskClock>>>
  doneAt?: number | null
  spend?: Readonly<Partial<Record<string, BoardTaskSpend>>>
  spendUsd?: number | null
}

export type BoardTaskSpend = {
  usd: number
  isUsdSplit: boolean
  hasUnknownPrice: boolean
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  isTokensSplit: boolean
}

export type BoardAgentStatus =
  'pending' | 'running' | 'waiting' | 'idle' | 'completed' | 'failed' | 'killed'

export type BoardCallAsk = { at: number; target: string | null }

export type BoardCommand = { digest: string; shown: string }

export type BoardAgentCall = {
  id: string
  tool: string
  target: string | null
  asked?: BoardCallAsk
  startedAt?: number
  command?: BoardCommand
}

export type BoardCallOutcome = 'ok' | 'failed' | 'denied'

export type BoardRetry = BoardCommand & { fails: number; isEditSince: boolean }

export type BoardAgentCallDone = BoardToolSight & { outcome: BoardCallOutcome; at: number }

export type BoardCheckDecision = 'allow' | 'ask' | 'deny'

export type BoardCheck = {
  decision: BoardCheckDecision
  tool: string
  target: string | null
  agentId: string | null
}

export type BoardCheckFamily = 'file' | 'shell' | 'other'

export type BoardChecks = {
  allowed: number
  asked: number
  denied: number
  families: Readonly<Record<BoardCheckFamily, number>>
  last: readonly BoardCheck[]
  lastByFamily: Readonly<Record<BoardCheckFamily, readonly BoardCheck[]>>
}

export type BoardAgent = {
  id: string
  startedAt: number
  isSpawnSeen: boolean
  seenAt: number
  endedAt: number | null
  runStartedAt?: number
  tools: number
  running: readonly BoardAgentCall[]
  last: BoardToolSight | null
  calls?: readonly BoardAgentCallDone[]
  retries?: readonly BoardRetry[]
  answer?: string | null
  description: string | null
  type: string | null
  name: string | null
  parentId: string | null
  listedStatus: BoardAgentStatus | null
  isListed: boolean
  hasLoopEvents: boolean
  isAnswerSeen?: boolean
  isFailureSeen?: boolean
  label?: string
  numbered?: { name: string; base: string; number: number }
}

export type BoardTrend = {
  tokens: readonly number[]
  freshTokens: number | null
  isAwaitingReading: boolean
  isLastOpen: boolean
}

export type BoardCallRow =
  | { kind: 'added'; id: number; title: string }
  | { kind: 'addedMany'; ids: readonly number[]; before: number | null; titles: readonly string[] }
  | { kind: 'status'; id: number; status: BoardStatus; title: string }
  | { kind: 'removed'; id: number; title: string }
  | { kind: 'renamed'; id: number; title: string }
  | { kind: 'moved'; id: number; before: number; title: string }
  | { kind: 'list'; done: number; total: number }
  | { kind: 'assigned'; id: number; taskKind: BoardTaskKind; title: string }
  | { kind: 'closed'; id: number; title: string; detail: string; isRejected?: true }
  | { kind: 'keptOpen'; id: number; title: string; detail: string }

export type BoardTestsOutcome = {
  kind: string
  runner?: string | null
  passed?: number
  failed?: number
  total?: number
}

export type BoardTestsRun = { endedAt: number; agent: string | null; outcome: BoardTestsOutcome }

declare module 'claude-code' {
  interface PluginState {
    'handily-board': {
      list: BoardList
      personChanges: readonly BoardPersonChange[]
      personWords: BoardPersonWords
      findings: BoardFindings
      agentList: StateFamily<BoardList>
      agentIds: readonly string[]
      agentPlans: BoardAgentPlans
      expanded: readonly string[]
      activity: BoardActivity
      agents: readonly BoardAgent[]
      rows: StateFamily<BoardCallRow>
      plans: StateFamily<BoardPlan>
      planId: string | null
      paneChanges: number
      trend: BoardTrend
      isTurnRunning: boolean
      ready: { root: string }
      glyphs: BoardGlyphs
      palette: BoardPalette
    }
  }
}
