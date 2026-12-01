import type { RenderPropsOf } from 'claude-code'
import { describe, expect, type Engine } from 'claude-code/testing'
import { displayWidth } from './hooks/width'
import { RULE_SAMPLES } from './fixtures/plain-text'
import { expectEngineRow } from './fixtures/engine-row'
import {
  SURFACES,
  type Surface,
  type RailWorld,
  railTest,
  railCommand,
  paneProps,
} from './fixtures/reply-view-world'

const PEER_LONG =
  'coordinator: the push window ended at 14:00 UTC. Nothing was landed: the lane carries a tracker change.\nThe next window opens at 16:00 UTC.\nAsk before you push.'

function peer(text: string, name: string, extra: Partial<RenderPropsOf['UserMessage']> = {}) {
  return { text, origin: { kind: 'peer' as const }, from: { name }, isExpanded: false, ...extra }
}

async function mountPeer(
  $: Engine,
  props: RenderPropsOf['UserMessage'],
  surface: Surface,
  viewport: { columns: number; rows: number; isFullscreen?: boolean },
) {
  return $.ui.mount({
    plugin: 'handily-reply-view',
    surface,
    component: 'UserMessage',
    props,
    requestId: 'peer-1',
    viewport,
  })
}

async function mountMessagePane($: Engine, surface: Surface, bodyColumns = 60) {
  return $.ui.mount({
    plugin: 'handily-reply-view',
    surface,
    component: 'Pane',
    requestId: 'message',
    props: { ...paneProps('dock', bodyColumns), title: 'message' },
    viewport: { columns: 150, rows: 40, isFullscreen: true },
  })
}

async function peerLines(ui: {
  findAll: (query: { type: string }) => Promise<{ key?: string; text: string }[]>
}) {
  const boxes = await ui.findAll({ type: 'Box' })
  return boxes.filter((box) => box.key?.startsWith('message-') === true).map((box) => box.text)
}

const PEER_DOCKED = { columns: 83, rows: 40, isFullscreen: true } as const

const PEER_WIDEST = { columns: 150, rows: 40, isFullscreen: true } as const

async function isBoldText(
  ui: {
    findAll: (query: {
      type: string
      text: string
    }) => Promise<{ props: Record<string, unknown> }[]>
  },
  text: string,
): Promise<boolean> {
  return (await ui.findAll({ type: 'Text', text })).some((found) => found.props.bold === true)
}

async function openedMessage($: Engine, world: RailWorld, text: string, surface: Surface) {
  const ui = await mountPeer($, peer(text, 'coordinator'), surface, PEER_WIDEST)
  await ui.press({ key: 'message-fold' })
  await ui.unmount()
  expect(world.opens.at(-1)?.id).toBe('message')
}

async function repliesCommand($: Engine, args: string): Promise<string> {
  const result = await $.command.run({
    command: 'replies',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  })
  return result.text ?? ''
}

describe('the message tab from the keyboard', () => {
  for (const surface of SURFACES) {
    railTest(
      '/replies message opens the last drawn message and message 2 the one before',
      surface,
      async (world, $) => {
        for (const [id, text] of [
          ['peer-1', 'first message\nline two'],
          ['peer-2', 'second message\nline two'],
        ] as const) {
          const ui = await $.ui.mount({
            plugin: 'handily-reply-view',
            surface,
            component: 'UserMessage',
            props: peer(text, 'coordinator'),
            requestId: id,
            viewport: PEER_WIDEST,
          })
          await ui.unmount()
        }
        expect(await repliesCommand($, 'message')).toBe(
          'Message 1 of the last 2, from coordinator, is in the message tab.',
        )
        expect(world.opens.at(-1)?.id).toBe('message')
        const last = await mountMessagePane($, surface)
        await last.press({ key: 'message-copy' })
        await last.unmount()
        expect(world.copies.at(-1)).toBe('second message\nline two')
        expect(await repliesCommand($, 'message 2')).toBe(
          'Message 2 of the last 2, from coordinator, is in the message tab.',
        )
        const earlier = await mountMessagePane($, surface)
        await earlier.press({ key: 'message-copy' })
        await earlier.unmount()
        expect(world.copies.at(-1)).toBe('first message\nline two')
      },
    )

    railTest(
      '/replies message counts a message drawn under two ids once',
      surface,
      async (_world, $) => {
        for (const id of ['peer-1', 'peer-1b']) {
          const ui = await $.ui.mount({
            plugin: 'handily-reply-view',
            surface,
            component: 'UserMessage',
            props: peer('same message\nline two', 'coordinator'),
            requestId: id,
            viewport: PEER_WIDEST,
          })
          await ui.unmount()
        }
        expect(await repliesCommand($, 'message')).toBe(
          'Message 1 of the last 1, from coordinator, is in the message tab.',
        )
      },
    )
    railTest(
      '/replies message names the range or that no message is kept, by the correct command',
      surface,
      async (_world, $) => {
        expect(await repliesCommand($, 'message')).toBe(
          'No message from another session is kept yet in this session. /replies message shows the last one once it is drawn.',
        )
        const ui = await $.ui.mount({
          plugin: 'handily-reply-view',
          surface,
          component: 'UserMessage',
          props: peer('only message\nline two', 'coordinator'),
          requestId: 'peer-1',
          viewport: PEER_WIDEST,
        })
        await ui.unmount()
        expect(await repliesCommand($, 'message 3')).toBe(
          'No message 3 is kept. /replies message takes a number from 1 to 1, where 1 is the last message.',
        )
        expect(await repliesCommand($, 'message two')).toBe(
          '/replies message takes a number from 1 to 1, where 1 is the last message, not two.',
        )
      },
    )
  }
})

describe('structured text in the message tab', () => {
  for (const surface of SURFACES) {
    railTest(
      'copy in the message tab copies the message byte for byte for every plain text rule',
      surface,
      async (world, $) => {
        for (const { text } of RULE_SAMPLES) {
          const source = `${text}\nThe second line of the message.`
          await openedMessage($, world, source, surface)
          const pane = await mountMessagePane($, surface, 120)
          await pane.press({ key: 'message-copy' })
          await pane.unmount()
          expect(world.copies.at(-1)).toBe(source)
        }
      },
    )

    for (const columns of [120, 40]) {
      railTest(
        `the message tab draws a lead, numbered items and a bold label as distinct parts at ${String(columns)} columns`,
        surface,
        async (world, $) => {
          const source =
            'Ask the owner: (1) a screenshot of the rows, (2) which session it was.\nCause: seven test files had no stored time.'
          await openedMessage($, world, source, surface)
          const pane = await mountMessagePane($, surface, columns)
          if (surface === 'terminal') {
            expect(await isBoldText(pane, 'Ask the owner:')).toBe(true)
            expect(await isBoldText(pane, 'Cause:')).toBe(true)
            expect(
              await pane.find({ type: 'Text', text: /a screenshot of the rows/ }),
            ).toBeDefined()
            expect(await pane.find({ key: 'message-body' })).toBeDefined()
          } else {
            expect(await pane.find({ key: 'message-body' })).toBeUndefined()
            expect((await peerLines(pane)).slice(3, 5)).toEqual(source.split('\n'))
          }
          await pane.unmount()
        },
      )
    }

    railTest(
      'the message tab draws a long message whole, with no fold row',
      surface,
      async (world, $) => {
        const source = Array.from(
          { length: 40 },
          (_, at) => `Line ${String(at + 1)} of a long message.`,
        ).join('\n')
        await openedMessage($, world, source, surface)
        const pane = await mountMessagePane($, surface, 60)
        expect(await pane.find({ type: 'Text', text: /more lines?$/ })).toBeUndefined()
        expect(await pane.find({ type: 'Text', text: /Line 40 of a long message/ })).toBeDefined()
        await pane.unmount()
      },
    )

    railTest(
      'a message whose lines look like a log draws its lines as sent',
      surface,
      async (world, $) => {
        const log = RULE_SAMPLES.find((one) => one.rule === 'log')?.text ?? ''
        await openedMessage($, world, log, surface)
        const pane = await mountMessagePane($, surface, 120)
        expect(await pane.find({ key: 'message-body' })).toBeUndefined()
        expect((await peerLines(pane)).slice(3, 6)).toEqual(log.split('\n'))
        await pane.unmount()
      },
    )
  }
})

describe('peer messages', () => {
  for (const surface of SURFACES) {
    railTest(
      'a short peer message draws one row with the sender and the text',
      surface,
      async (_world, $) => {
        const ui = await mountPeer($, peer('release: lane-a1 is merged.', 'release'), surface, {
          columns: 120,
          rows: 40,
        })
        expect(await peerLines(ui)).toEqual(['> from release  lane-a1 is merged.'])
        expect(await ui.findAll({ type: 'Button' })).toEqual([])
        await ui.unmount()
      },
    )

    railTest(
      'a long peer message draws one row with the sender, the first words, the line count and more, and drops the leading name',
      surface,
      async (_world, $) => {
        const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, {
          columns: 80,
          rows: 40,
        })
        const [row] = await peerLines(ui)
        expect(row?.startsWith('> from coordinator  the push window ended at 14:00 UTC.')).toBe(
          true,
        )
        expect(row).not.toContain('coordinator: ')
        expect(row?.endsWith('…  3 linesmore')).toBe(true)
        expect(displayWidth(row?.replace(/more$/, '') ?? '')).toBeLessThanOrEqual(
          80 - '[ shown ]'.length,
        )
        expect((await ui.find({ key: 'message-fold' }))?.props.label).toBe('more')
        await ui.unmount()
      },
    )

    railTest(
      'a long peer message at 40 columns draws the count on the row and the first words under it',
      surface,
      async (_world, $) => {
        const name = 'a-very-long-session-name'
        const text = PEER_LONG.replace('coordinator: ', `${name}: `)
        const ui = await mountPeer($, peer(text, name), surface, { columns: 40, rows: 40 })
        expect(await peerLines(ui)).toEqual([
          '> from a-very-long… · 3 linesmore',
          'the push window ended at 14:00 UTC. N…',
        ])
        await ui.unmount()
      },
    )

    railTest(
      'the ctrl+o view draws a peer message as the engine draws it',
      surface,
      async (_world, $) => {
        const ui = await mountPeer(
          $,
          peer(PEER_LONG, 'coordinator', { isExpanded: true }),
          surface,
          {
            columns: 120,
            rows: 40,
          },
        )
        expectEngineRow(await ui.drawn())
        await ui.unmount()
      },
    )

    railTest(
      'more at 150 columns in fullscreen opens the message tab once and the row keeps its height and reads shown',
      surface,
      async (world, $) => {
        const wide = { columns: 150, rows: 40, isFullscreen: true }
        const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, wide)
        const before = await peerLines(ui)
        await ui.press({ key: 'message-fold' })
        expect(await peerLines(ui)).toHaveLength(before.length)
        expect((await ui.find({ key: 'message-fold' }))?.props.label).toBe('shown')
        await ui.press({ key: 'message-fold' })
        expect(world.opens).toEqual([{ id: 'message', focus: false }])
        await ui.unmount()
        const pane = await mountMessagePane($, surface)
        expect(await peerLines(pane)).toEqual([
          'from coordinator · notec: copy',
          'peer session · 3 lines',
          '─'.repeat(60),
          ...(surface === 'terminal'
            ? [
                'the push window ended at 14:00 UTC.Nothing was landed: the lane carries a tracker change.The next window opens at 16:00 UTC.Ask before you push.',
              ]
            : [
                'the push window ended at 14:00 UTC. Nothing was landed: the lane carries a tracker change.',
                'The next window opens at 16:00 UTC.',
                'Ask before you push.',
              ]),
        ])
        await pane.press({ key: 'message-copy' })
        expect(world.copies).toEqual([PEER_LONG.slice('coordinator: '.length)])
        await pane.unmount()
      },
    )

    railTest(
      'more below 110 columns opens no pane and names ctrl+o under the row until it is pressed again',
      surface,
      async (world, $) => {
        const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, {
          columns: 100,
          rows: 40,
          isFullscreen: true,
        })
        await ui.press({ key: 'message-fold' })
        expect(world.opens).toEqual([])
        expect((await peerLines(ui)).at(-1)).toBe('ctrl+o shows the whole message.')
        expect((await ui.find({ key: 'message-fold' }))?.props.label).toBe('shown')
        await ui.press({ key: 'message-fold' })
        expect(await peerLines(ui)).toHaveLength(1)
        await ui.unmount()
      },
    )
  }

  for (const surface of SURFACES) {
    railTest(
      'a transcript seen at 150 columns, then at 83 with the same rows, opens the message tab and the row keeps its height',
      surface,
      async (world, $) => {
        const wide = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, PEER_WIDEST)
        await wide.unmount()
        const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, PEER_DOCKED)
        const before = await peerLines(ui)
        await ui.press({ key: 'message-fold' })
        expect(world.opens).toEqual([{ id: 'message', focus: false }])
        expect(await peerLines(ui)).toHaveLength(before.length)
        await ui.unmount()
      },
    )

    railTest(
      'a transcript seen at 150 columns, then at 83 with other rows, names ctrl+o under a message row',
      surface,
      async (world, $) => {
        const wide = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, PEER_WIDEST)
        await wide.unmount()
        const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, {
          ...PEER_DOCKED,
          rows: 30,
        })
        await ui.press({ key: 'message-fold' })
        expect(world.opens).toEqual([])
        expect((await peerLines(ui)).at(-1)).toBe('ctrl+o shows the whole message.')
        await ui.unmount()
      },
    )

    railTest(
      'a transcript never wider than 100 columns names ctrl+o under a message row',
      surface,
      async (world, $) => {
        const narrow = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, {
          ...PEER_WIDEST,
          columns: 100,
        })
        await narrow.unmount()
        const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), surface, PEER_DOCKED)
        await ui.press({ key: 'message-fold' })
        expect(world.opens).toEqual([])
        await ui.unmount()
      },
    )
  }

  railTest('the sender name is cut at 20 cells', 'terminal', async (_world, $) => {
    const ui = await mountPeer(
      $,
      peer('done', 'a-very-long-session-name-for-the-lane'),
      'terminal',
      {
        columns: 120,
        rows: 40,
      },
    )
    expect(await peerLines(ui)).toEqual(['> from a-very-long-session…  done'])
    await ui.unmount()
  })

  railTest(
    'a peer message draws as the engine draws it while /replies is off',
    'terminal',
    async (_world, $) => {
      await railCommand($, '')
      const ui = await mountPeer($, peer(PEER_LONG, 'coordinator'), 'terminal', {
        columns: 120,
        rows: 40,
      })
      expectEngineRow(await ui.drawn())
      await ui.unmount()
    },
  )
})
