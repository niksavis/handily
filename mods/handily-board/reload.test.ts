import { describe, expect, test } from 'claude-code/testing'
import { PLUGIN, TOOL_ASSIGN, TOOL_CLOSE, start, withWorkitems, world } from './fixtures/board-kit'
import type { BoardPersonWords } from './types'

const RAN_AT = 1_900_000_000_000
const WORDS = { plugin: PLUGIN, key: 'personWords' } as const
const STORED: BoardPersonWords = {
  kept: [],
  commands: [{ text: '! date +%Y', after: 1, at: RAN_AT, seq: 1 }],
  seq: 1,
  prompts: 0,
  asks: [],
  keptOpen: [],
  ranOpen: [],
}

type Engine = Parameters<typeof start>[0]

async function askDo($: Engine): Promise<void> {
  await $.tool.call({
    tool: TOOL_ASSIGN,
    kind: 'do',
    title: 'Run the date check',
    commands: ['date +%Y'],
  })
}

async function closeWith($: Engine, ran: string): Promise<string> {
  return JSON.stringify(await $.tool.call({ tool: TOOL_CLOSE, id: 1, how: 'person_did', ran }))
}

describe('When the plugin is reloaded, the board still knows which commands the person ran (handily-yer5hf)', () => {
  test(
    'a command that the person runs is stored outside the module',
    withWorkitems,
    async ($, on) => {
      const seen = world(on)
      const stored: unknown[] = []
      on('state.set', WORDS, (_$, e, next) => {
        stored.push(e.value)
        return next(e)
      })
      await seen.clock.set(RAN_AT)
      await start($)
      await askDo($)
      await $.session.append({
        message: {
          type: 'user',
          role: 'user',
          content: [{ type: 'text', text: '<bash-input>date +%Y</bash-input>' }],
        },
        door: 'command',
        origin: { kind: 'unclassified' },
        uuid: 'bash-row-1',
      })
      expect(stored.at(-1)).toEqual(STORED)
    },
  )

  test(
    'a fresh load of the plugin closes the task with that command and refuses one that the person did not run',
    withWorkitems,
    async ($, on) => {
      const seen = world(on)
      on('state.get', WORDS, () => ({ value: { value: STORED, version: 1 } }))
      await seen.clock.set(RAN_AT)
      await start($)
      await askDo($)
      expect(await closeWith($, 'date +%m')).toContain('the person ran no command')
      expect(await closeWith($, 'date +%Y')).toContain('the person did it, running')
    },
  )
})
