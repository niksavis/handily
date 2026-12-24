import type { AgentInfo } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  agentView,
  labelledAgents,
  noteAgentList,
  noteEndsSeen,
  noteSpawn,
  noteTurnEnd,
  trackAgentCall,
  withAgentPlan,
  type AgentHost,
  type Agents,
} from './hooks/agents'
import { agentInfo } from './fixtures/agent-info'
import { AGENTS_KEPT, ENDED_AGENTS_KEPT } from './hooks/bounded'
import type { BoardAgentPlans } from './types'

const FACTS = { description: 'Read the code', type: 'scout', name: undefined, parentId: undefined }

type World = { host: AgentHost; agents: () => Agents; listed: AgentInfo[]; tick: () => number }

function newWorld(): World {
  let agents: Agents = []
  let now = 0
  const listed: AgentInfo[] = []
  const host: AgentHost = {
    now: () => Promise.resolve(now),
    listed: () => Promise.resolve([...listed]),
    stored: () => Promise.resolve(agents),
    change: (step) => {
      agents = labelledAgents(step(agents))
      return Promise.resolve()
    },
    plans: () => Promise.resolve({}),
    plan: (agentId) => Promise.resolve({ agentId, tasks: [], version: 1 }),
    keepPlans: () => undefined,
  }
  return { host, agents: () => agents, listed, tick: () => (now += 1) }
}

function info(id: string, status: AgentInfo['status']): AgentInfo {
  return agentInfo({ id, description: 'Read the code', type: 'scout', status })
}

async function spawned(world: World, id: string): Promise<void> {
  await noteSpawn(world.host, id, FACTS, world.tick())
}

async function endedAgents(world: World, count: number): Promise<void> {
  for (let number = 1; number <= count; number += 1) {
    const id = `ended-${String(number)}`
    await spawned(world, id)
    await noteTurnEnd(world.host, id, 'done')
  }
}

function idsOf(world: World): string[] {
  return world.agents().map((agent) => agent.id)
}

describe('When a session starts many agents, the board keeps a bounded number of ended agents', () => {
  test('a tool call after 1000 ended agents works on no more agents than after 100', async () => {
    const worked: number[] = []
    for (const count of [100, 1000]) {
      const world = newWorld()
      await endedAgents(world, count)
      await spawned(world, 'worker')
      const call = { id: 'call', tool: 'Read', target: null }
      await trackAgentCall(world.host, 'worker', call, () => Promise.resolve({}))
      worked.push(world.agents().length)
      expect(await agentView(world.host, world.tick())).toHaveLength(world.agents().length)
    }
    expect(worked).toEqual([ENDED_AGENTS_KEPT, ENDED_AGENTS_KEPT])
  })

  test('an agent that runs a call and an agent that the engine lists stay', async () => {
    const world = newWorld()
    let finish: () => void = () => undefined
    const running = new Promise<object>((resolve) => {
      finish = () => {
        resolve({})
      }
    })
    await spawned(world, 'runs')
    const call = { id: 'call', tool: 'Bash', target: null }
    const tracked = trackAgentCall(world.host, 'runs', call, () => running)
    await spawned(world, 'listed')
    world.listed.push(info('listed', 'idle'))
    await noteAgentList(world.host, true)
    await endedAgents(world, ENDED_AGENTS_KEPT + 50)
    expect(idsOf(world)).toContain('runs')
    expect(idsOf(world)).toContain('listed')
    expect(idsOf(world)).not.toContain('ended-1')
    expect(idsOf(world)).toContain(`ended-${String(ENDED_AGENTS_KEPT + 50)}`)
    finish()
    await tracked
  })

  test('120 agents that each run a call stay, and 120 agents that the engine lists stay', async () => {
    const running = newWorld()
    const calls: Promise<unknown>[] = []
    const finished: (() => void)[] = []
    for (let number = 1; number <= 120; number += 1) {
      const id = `runs-${String(number)}`
      await spawned(running, id)
      const held = new Promise<object>((resolve) => {
        finished.push(() => {
          resolve({})
        })
      })
      const call = { id: 'call', tool: 'Bash', target: null }
      calls.push(trackAgentCall(running.host, id, call, () => held))
      await Promise.resolve()
    }
    await spawned(running, 'last')
    expect(idsOf(running).filter((id) => id.startsWith('runs-'))).toHaveLength(120)
    for (const finish of finished) finish()
    await Promise.all(calls)

    const listed = newWorld()
    listed.listed.push(
      ...Array.from({ length: 120 }, (_, index) => info(`listed-${String(index)}`, 'completed')),
    )
    await noteAgentList(listed.host, true)
    await spawned(listed, 'last')
    expect(idsOf(listed).filter((id) => id.startsWith('listed-'))).toHaveLength(120)
  })

  test('an ended agent whose end you saw leaves first, then an unread end, then an open agent', async () => {
    const world = newWorld()
    await spawned(world, 'open')
    await spawned(world, 'unread')
    await noteTurnEnd(world.host, 'unread', 'done')
    await spawned(world, 'seen')
    await noteTurnEnd(world.host, 'seen', 'done')
    await noteEndsSeen(world.host, 'isAnswerSeen', new Set(['seen']))
    for (let number = 1; number <= ENDED_AGENTS_KEPT - 3; number += 1) {
      await spawned(world, `later-${String(number)}`)
    }
    const first = ['open', 'unread', 'seen']
    const left = () => first.filter((id) => idsOf(world).includes(id))
    expect(left()).toEqual(first)
    await spawned(world, 'over-1')
    expect(left()).toEqual(['open', 'unread'])
    await spawned(world, 'over-2')
    expect(left()).toEqual(['open'])
  })

  test('an ended agent that the engine still lists does not leave and come back', async () => {
    const world = newWorld()
    await spawned(world, 'first')
    await noteTurnEnd(world.host, 'first', 'done')
    world.listed.push(info('first', 'completed'))
    await noteAgentList(world.host, true)
    const startedAt = world.agents()[0]?.startedAt
    await endedAgents(world, ENDED_AGENTS_KEPT + 50)
    await noteAgentList(world.host, true)
    expect(world.agents().find((agent) => agent.id === 'first')?.startedAt).toBe(startedAt)
  })

  test('the name of an agent keeps its number after older agents leave', async () => {
    const world = newWorld()
    await endedAgents(world, ENDED_AGENTS_KEPT)
    const last = `ended-${String(ENDED_AGENTS_KEPT)}`
    const labelOf = (id: string) => world.agents().find((agent) => agent.id === id)?.label
    const before = labelOf(last)
    expect(before).toContain(String(ENDED_AGENTS_KEPT))
    await spawned(world, 'later-1')
    await spawned(world, 'later-2')
    expect(idsOf(world)).not.toContain('ended-1')
    expect(labelOf(last)).toBe(before)
    expect(labelOf('later-2')).toContain(String(ENDED_AGENTS_KEPT + 2))
  })

  test('the board keeps the newest agent plans only', () => {
    let plans: BoardAgentPlans = {}
    for (let number = 1; number <= AGENTS_KEPT + 100; number += 1) {
      plans = withAgentPlan(plans, `agent-${String(number)}`, [], 1)
      if (number === AGENTS_KEPT) plans = withAgentPlan(plans, 'agent-1', [], 2)
    }
    expect(Object.keys(plans)).toHaveLength(AGENTS_KEPT)
    expect(plans['agent-1']?.version).toBe(2)
    expect(plans['agent-2']).toBeUndefined()
  })
})
