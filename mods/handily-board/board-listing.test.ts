import type { FsEntry } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'
import {
  OWN_SESSION_ID,
  PANE,
  TEST_BOARDS_DIR,
  mountTab,
  start,
  withWorkitems,
  world,
} from './fixtures/board-kit'
import { AGENTS_KEPT, PRESSES_KEPT, keepNewest } from './hooks/bounded'
import {
  IDLE_BEAT,
  SHARED_READ_EVERY_MS,
  SHARE_EVERY_MS,
  type ListingKeep,
  type ShareHost,
  type SharedReadHost,
  type SharedState,
  readShared,
  shareKeep,
  shareTasks,
} from './hooks/shared'

const START = 1_800_000_000_000
const MINUTE = 60_000
const OLD = START - 7 * 24 * 60 * MINUTE

type Folder = ReturnType<typeof newFolder>

function newFolder(oldFiles = 0) {
  const files = new Map<string, { text: string; mtimeMs: number }>()
  for (let at = 0; at < oldFiles; at += 1) {
    files.set(`old-${String(at)}.json`, { text: '{}', mtimeMs: OLD })
  }
  return {
    files,
    now: START,
    changedAt: OLD,
    lists: 0,
    canStat: true,
    canRename: true,
    keep: { last: undefined } as ListingKeep,
  }
}

const nameOf = (path: string) => path.slice(TEST_BOARDS_DIR.length + 1)

const place = {
  variable: (name: string) =>
    Promise.resolve(name === 'HANDILY_BOARDS_DIR' ? TEST_BOARDS_DIR : undefined),
  isWindows: () => Promise.resolve(false),
  debug: () => undefined,
}

function readHost(folder: Folder): SharedReadHost {
  return {
    ...place,
    list: () => {
      folder.lists += 1
      const entries = [...folder.files].map(([name, { text, mtimeMs }]): FsEntry => ({
        name,
        kind: 'file',
        size: text.length,
        mtimeMs,
        isLink: false,
      }))
      return Promise.resolve(entries)
    },
    stat: () =>
      folder.canStat
        ? Promise.resolve({ kind: 'dir', mtimeMs: folder.changedAt })
        : Promise.reject(new Error('EACCES: permission denied')),
    read: (path) => {
      const found = folder.files.get(nameOf(path))
      return found === undefined
        ? Promise.reject(new Error('ENOENT: no such file or directory'))
        : Promise.resolve(found.text)
    },
  }
}

function put(folder: Folder, name: string, text: string): void {
  if (!folder.files.has(name)) folder.changedAt = folder.now
  folder.files.set(name, { text, mtimeMs: folder.now })
}

function writeHost(folder: Folder, id: () => string): ShareHost {
  return {
    ...place,
    now: () => Promise.resolve(folder.now),
    session: () => Promise.resolve({ id: id(), name: id() }),
    write: (path, text) => {
      put(folder, nameOf(path), text)
      return Promise.resolve()
    },
    rename: (from, to) => {
      const moved = folder.files.get(nameOf(from))
      if (!folder.canRename || moved === undefined) return Promise.reject(new Error('EPERM'))
      folder.files.delete(nameOf(from))
      folder.files.set(nameOf(to), moved)
      folder.changedAt = folder.now
      return Promise.resolve()
    },
    isPrivate: () => Promise.resolve(true),
  }
}

function newWriter(folder: Folder, first: string) {
  const session = { id: first }
  const host = writeHost(folder, () => session.id)
  const keep = shareKeep()
  return {
    session,
    share: (state: SharedState) => shareTasks(host, keep, undefined, { ...IDLE_BEAT, state }),
  }
}

async function look(folder: Folder): Promise<string[]> {
  const { boards } = await readShared(readHost(folder), 'own', folder.now, folder.keep)
  return boards.map(({ id, state }) => `${id} ${String(state)}`)
}

async function lookFor(folder: Folder, ms: number): Promise<string[]> {
  let seen = await look(folder)
  for (let gone = 0; gone < ms; gone += SHARED_READ_EVERY_MS) {
    folder.now += SHARED_READ_EVERY_MS
    seen = await look(folder)
  }
  return seen
}

describe('When the folder of the board files does not change, the board does not list it at each look', () => {
  test('ten minutes of looks list 10 old files and 1000 old files equally often, once a minute', async () => {
    const listsOf = async (oldFiles: number) => {
      const folder = newFolder(oldFiles)
      await lookFor(folder, 10 * MINUTE)
      return folder.lists
    }
    const short = await listsOf(10)
    expect(await listsOf(1000)).toBe(short)
    expect(short).toBeLessThanOrEqual(12)
    expect(short).toBeGreaterThanOrEqual(10)
  })

  test(
    'the open board of a session lists 1000 old files once in the next minute',
    withWorkitems,
    async ($, on) => {
      const count = { lists: 0 }
      on('session.id', () => ({ value: OWN_SESSION_ID }))
      on('fs.stat', { path: TEST_BOARDS_DIR }, () => ({
        value: { kind: 'dir', size: 0, mtimeMs: -MINUTE, isLink: false, version: 1 },
      }))
      on('fs.list', { path: TEST_BOARDS_DIR }, () => {
        count.lists += 1
        return {
          value: Array.from({ length: 1000 }, (_, at) => ({
            name: `old-${String(at)}.json`,
            kind: 'file' as const,
            size: 2,
            mtimeMs: -24 * 60 * MINUTE,
            isLink: false,
          })),
        }
      })
      const seen = world(on)
      await start($)
      const look = async () => {
        const ui = await mountTab($, 'terminal', PANE, 'dock', 60)
        await seen.clock.settle()
        await ui.unmount()
      }
      await look()
      const first = count.lists
      expect(first).toBeGreaterThanOrEqual(1)
      for (let gone = 0; gone < MINUTE; gone += SHARED_READ_EVERY_MS) {
        await seen.clock.advance(SHARED_READ_EVERY_MS)
        await look()
      }
      expect(count.lists - first).toBe(1)
    },
  )

  test('a folder whose time cannot be read is listed at each look', async () => {
    const folder = newFolder(10)
    folder.canStat = false
    await lookFor(folder, MINUTE)
    expect(folder.lists).toBe(MINUTE / SHARED_READ_EVERY_MS + 1)
  })
})

describe('When another session changes, the next look shows it', () => {
  test('a new status that is written in place shows without a new listing', async () => {
    const folder = newFolder(10)
    const other = newWriter(folder, 'other')
    await other.share('idle')
    expect(await lookFor(folder, 2 * SHARED_READ_EVERY_MS)).toEqual(['other idle'])
    const { lists, changedAt } = folder
    await other.share('waiting')
    expect(folder.changedAt).toBe(changedAt)
    folder.now += SHARED_READ_EVERY_MS
    expect(await look(folder)).toEqual(['other waiting'])
    expect(folder.lists).toBe(lists)
  })

  test('a session that was silent for ten minutes shows again', async () => {
    const folder = newFolder(10)
    const other = newWriter(folder, 'other')
    await other.share('idle')
    expect(await lookFor(folder, 10 * MINUTE)).toEqual([])
    folder.now += 2_500
    await other.share('working')
    folder.now += 2_500
    expect(await look(folder)).toEqual(['other working'])
    expect([...folder.files.keys()].filter((name) => name.endsWith('.tmp'))).toEqual([])
  })

  test('a session that takes up an old session shows under that id', async () => {
    const folder = newFolder(10)
    folder.files.set('before.json', { text: '{}', mtimeMs: OLD })
    const other = newWriter(folder, 'other')
    await other.share('idle')
    await lookFor(folder, MINUTE / 2)
    other.session.id = 'before'
    folder.now += 2_500
    await other.share('working')
    folder.now += 2_500
    expect(await look(folder)).toContain('before working')
  })

  test('a new session shows', async () => {
    const folder = newFolder(10)
    expect(await lookFor(folder, MINUTE / 2)).toEqual([])
    folder.now += 2_500
    await newWriter(folder, 'other').share('working')
    folder.now += 2_500
    expect(await look(folder)).toEqual(['other working'])
  })

  test('a session whose file is removed goes away', async () => {
    const folder = newFolder(10)
    const other = newWriter(folder, 'other')
    await other.share('working')
    expect(await lookFor(folder, MINUTE / 2)).toEqual(['other working'])
    const { lists } = folder
    folder.files.delete('other.json')
    folder.changedAt = folder.now
    folder.now += SHARED_READ_EVERY_MS
    expect(await look(folder)).toEqual([])
    expect(folder.lists).toBe(lists + 1)
  })

  test('a session whose file was too large shows when the file is small again', async () => {
    const folder = newFolder(10)
    const other = newWriter(folder, 'other')
    await other.share('idle')
    const small = folder.files.get('other.json')?.text ?? ''
    put(folder, 'other.json', small.padEnd(65 * 1024))
    expect(await lookFor(folder, 2 * SHARED_READ_EVERY_MS)).toEqual([])
    put(folder, 'other.json', small)
    folder.now += SHARED_READ_EVERY_MS
    expect(await look(folder)).toEqual(['other idle'])
  })

  test('a file that comes in the same moment as a listing shows', async () => {
    const folder = newFolder(10)
    await newWriter(folder, 'first').share('working')
    expect(await look(folder)).toEqual(['first working'])
    await newWriter(folder, 'second').share('working')
    folder.now += SHARED_READ_EVERY_MS
    expect(await look(folder)).toEqual(['first working', 'second working'])
  })

  test('a silent session that cannot replace its file in one step shows within a minute', async () => {
    const folder = newFolder(10)
    const other = newWriter(folder, 'other')
    folder.canRename = false
    await other.share('idle')
    expect(await lookFor(folder, 10 * MINUTE)).toEqual([])
    await other.share('working')
    expect(await lookFor(folder, SHARE_EVERY_MS)).toEqual(['other working'])
  })
})

describe('When a session goes on for long, the kept rows have a bound', () => {
  test('the newest entries stay, and an entry that is set again counts as new', () => {
    const kept = new Map<string, number>()
    for (const key of ['a', 'b', 'c', 'a', 'd']) keepNewest(kept, key, kept.size, 3)
    expect([...kept.keys()]).toEqual(['c', 'a', 'd'])
  })

  test('ten thousand entries keep no more than the bound', () => {
    for (const atMost of [PRESSES_KEPT, AGENTS_KEPT]) {
      const kept = new Map<string, number>()
      for (let at = 0; at < 10_000; at += 1) keepNewest(kept, String(at), at, atMost)
      expect(kept.size).toBe(atMost)
    }
  })
})
