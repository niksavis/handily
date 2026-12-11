import type { TurnStepResult } from 'claude-code'
import { describe, expect, test, type Engine } from 'claude-code/testing'
import {
  MINUTE,
  PANE,
  SURFACES,
  type Surface,
  measure,
  mountTab,
  screen,
  startOn,
  step,
  stepWorld,
  withWorkitems,
  world,
} from './fixtures/board-kit'

type Lifetimes = { m5?: number; h1?: number }

function mainStep(written: number, read: number, lifetimes: Lifetimes): TurnStepResult {
  const split =
    lifetimes.m5 === undefined && lifetimes.h1 === undefined
      ? {}
      : {
          ephemeral_5m_input_tokens: lifetimes.m5 ?? 0,
          ephemeral_1h_input_tokens: lifetimes.h1 ?? 0,
        }
  return {
    turnId: 'turn-main',
    index: 0,
    answer: '',
    toolUses: [],
    stopReason: 'end_turn',
    usage: {
      model: 'opus',
      input_tokens: 10,
      cache_creation_input_tokens: written,
      cache_read_input_tokens: read,
      output_tokens: 20,
      ...split,
    },
  }
}

async function cacheLines($: Engine, surface: Surface): Promise<string[]> {
  const ui = await mountTab($, surface, PANE, 'dock', 60)
  const lines = await screen(ui, 60)
  await ui.unmount()
  const at = lines.findIndex((line) => line.includes('cache'))
  if (at > 0) expect(lines[at - 1]).toContain(' req')
  return lines.filter((line) => line.includes('cache')).map((line) => line.trim())
}

describe('When the cache of this session is cold, the Session section shows the cold time and the tokens that the next send sends again, with no price', () => {
  for (const surface of SURFACES) {
    test(
      `a 1-hour write turns cold after an hour and names the tokens of the next send, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        const steps = stepWorld(on)
        await startOn($, surface)
        await measure($, { percent: 50 })
        await step($, steps, undefined, mainStep(301_000, 0, { h1: 301_000 }))
        await seen.clock.advance(59 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([])
        await seen.clock.advance(13 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([
          'cache likely cold 12m · next send writes ~100k',
        ])
      },
    )

    test(
      `a write of 5 minutes only turns cold after 5 minutes, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        const steps = stepWorld(on)
        await startOn($, surface)
        await measure($, { percent: 50 })
        await step($, steps, undefined, mainStep(8_000, 0, { m5: 8_000 }))
        await seen.clock.advance(4 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([])
        await seen.clock.advance(3 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([
          'cache likely cold 2m · next send writes ~100k',
        ])
      },
    )

    test(
      `a read renews the lifetime of the last write, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        const steps = stepWorld(on)
        await startOn($, surface)
        await measure($, { percent: 50 })
        await step($, steps, undefined, mainStep(8_000, 0, { m5: 8_000 }))
        await seen.clock.advance(4 * MINUTE)
        await step($, steps, undefined, mainStep(0, 8_000, {}))
        await seen.clock.advance(4 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([])
        await seen.clock.advance(2 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([
          'cache likely cold 1m · next send writes ~100k',
        ])
      },
    )

    test(
      `a session with no cache write shows nothing, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        const steps = stepWorld(on)
        await startOn($, surface)
        await measure($, { percent: 50 })
        await step($, steps, undefined, mainStep(0, 0, {}))
        await seen.clock.advance(2 * 60 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([])
      },
    )

    test(
      `a write that names no lifetime shows nothing, on ${surface}`,
      withWorkitems,
      async ($, on) => {
        const seen = world(on)
        const steps = stepWorld(on)
        await startOn($, surface)
        await measure($, { percent: 50 })
        await step($, steps, undefined, mainStep(8_000, 0, {}))
        await seen.clock.advance(2 * 60 * MINUTE)
        expect(await cacheLines($, surface)).toEqual([])
      },
    )

    test(`a clear forgets the last write, on ${surface}`, withWorkitems, async ($, on) => {
      const seen = world(on)
      const steps = stepWorld(on)
      await startOn($, surface)
      await measure($, { percent: 50 })
      await step($, steps, undefined, mainStep(8_000, 0, { m5: 8_000 }))
      await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })
      await seen.clock.advance(2 * 60 * MINUTE)
      expect(await cacheLines($, surface)).toEqual([])
    })
  }
})
