# The cockpit: every session on this machine on one screen (handily-glke3p)

Status: proposed on 2026-12-10, not approved. The owner asked on 2026-12-10: "update handily to be
the real cockpit for multiple sessions on one machine and provides user the information and the
tasks so that user after leaving the agent to work alone can come and see all the important
information without scrolling endlessly in the temrinal."

Each fact in this document has a tag:

- **built**: the code does it today. The file is named.
- **designed**: decided but not built. The record is named.
- **new**: this design adds it.
- **assumed**: not measured. A probe or a live check must confirm it.

## 0. The person, the task, the first look

- **The person** is the owner. They start several sessions on one machine, leave them to work, and
  come back later.
- **Their task on return** is to learn three things in one look, with no scrolling:
  - what went wrong;
  - what waits for them;
  - where each session stands;
  - whether the usage limits hold.
- **What they see first.** They open the cockpit with `/board machine`, or with `m` on the board.
  The top row says how long they were away and how old the read is. The next block is Fix: failures
  and blocked sessions.

### 0.1 Conventions

- The conventions of `docs/mocks.md` 8.0, 19.0, 25.0 and the legend at the head of `docs/mocks.md`
  apply.
  - The blocks are plain text.
  - A note to the right of a frame explains a row and is not drawn.
  - The engine draws the frame, the close mark and the reverse-video focus.
- **Widths.**
  - Docked body 41: fullscreen from 110 columns.
  - Docked body 30: a narrow dock.
  - Inline body 76: an 80-column terminal.
  - Inline body 36: a 40-column terminal, as 8.17 does.
  - A script measured every framed line with `unicodedata.east_asian_width`, where W or F counts 2.
    Each line equals its frame: 45, 34, 80 and 40 columns. The check read 298 lines in 22 blocks,
    and none is off.
  - No wide character is used. The ambiguous marks (`▶ ■ ◆ ○ ★ └ · …`) count as one column, as in
    the rest of `docs/mocks.md`.
- **Time.** The short form of 8.0, at most 3 columns, right-aligned: `9s`, `4m`, `2h`, `3d`. It
  rounds down.
- **Name cut.** A name of more than 9 characters keeps its first 4 and last 4 characters around `…`
  (8.0). Two sessions with the same name get the first 4 characters of the session id after the
  name. That rule is built in `hooks/shared.ts` `named`.
- **Marks.** Each mark always has a word beside it:

  | Mark | Meaning | Theme key |
  | --- | --- | --- |
  | `■` | failed, dead | `error` |
  | `◆` | needs you, blocked, too fast | `warning` |
  | `▶` | working | `claude` |
  | `◷` | waiting on background work | `suggestion` |
  | `○` | idle, quiet, slow | `inactive` |
  | `?` | stale, unsure, may wait | `inactive` |
  | `✓` | passed, on track | `success` |

- **Terms.** One term for each thing:

  | Term | Meaning |
  | --- | --- |
  | cockpit | the reworked `this machine` tab of handily-board |
  | failure | a call of a listed kind that ended non-zero, a failed agent, or a store `last_ok` of `false` |
  | passed again | a later call of the same kind in the same session that ended with exit 0 |
  | blocked session | a session that needs you (a dialog, a question, a plan approval) or is dead |
  | task for the person | a row of For you: `task_assign` tasks of any board, and the asks of the store |
  | item | the tracker record a session works on, such as `api-ab12` |
  | state | the one state word of a session (table in 2.3) |
  | age | the time since the state began, or since the last write when the start is unknown |
  | reading | one value of a usage window and its time |
  | burn | the rise of a window in percent per hour |
  | verdict | the pace word of a window: `on track`, `too fast`, `slow`, `no pace yet` (bx84cu decision 11) |
  | shared board file | `<state>/handily/boards/<session id>.json`, written by `hooks/shared.ts` |
  | read age | the time since the cockpit's last read of its sources (`read 4s`) |
  | reading age | the time since the newest usage reading (`reading 1m old`) |

### 0.2 Where the cockpit lives: two designs

- **A (recommended).** The `this machine` tab becomes the cockpit. The `this session` tab keeps its
  own work and gets one summary row at the top, with `m` to open the cockpit.
- **B.** The cockpit sits as blocks on top of the `this session` tab (mock 3.21).

A wins for three reasons:

- **One pane at a time.** The board opens one pane at a time (handily-c6yihd). A hidden pane does
  not draw or read (design 4.9, measured on 2.1.296).
- **B leaves no room for own work.** It puts about 10 machine rows above the tasks of the session.
  On a 20-row pane, the own work starts at row 11 and folds first. That breaks the `this session`
  tab for its first job.
- **A keeps the store read where it is today.** The `this machine` pane alone reads the store, so
  this session's pane does no new reads.

The cost of A is one press (`m` or `/board machine`) on return. The summary row says whether that
press is needed.

## 1. What the person sees, in order

The cockpit draws four blocks under one head row, in this order. Each block takes the rows it needs,
and the fold rules of 3.0 apply.

1. **Head.** `Machine`, then `back after 2h 10m` and the read age.
2. **Fix.** Failures and corrections first, then blocked sessions:
   - a CI watch that failed;
   - a commit or a push that failed or was denied;
   - a test run that failed;
   - an agent that failed;
   - a store `last_ok` of `false`;
   - a session that needs you, oldest wait first, with a key that opens it;
   - a dead session;
   - a failure that later passed: `✓ push passed`, dim, for 1 hour.
3. **For you.** Open tasks and decisions of the person:
   - this session's tasks;
   - other boards' tasks;
   - open asks of the store, newest first.

   Recommended options get the digit keys.
4. **Usage.** Three rows:
   - The head holds the 5h verdict and the reading age. The 7d verdict joins it only when it is `too
     fast`.
   - One row for each window: used percent, burn, and the projection at reset, or `full ~45m` before
     the reset.
   - Usage comes before Sessions. The person reads the 5h verdict to pace the day, so the verdict
     has a fixed place near the top. The Sessions block grows with every session on the machine,
     and a live check of 0.70.1 at 120 by 48 pushed a last Usage block below the visible rows
     (handily-q9twxj).
5. **Sessions.** One row for each session: mark, name, state, item, age.
   - A second line says what the session waits for, when it waits.
   - Enter opens the row: project, vendor, now text, last result, and the sources that list it.

## 2. Where each fact comes from

Every source below was in the board before this design, except the rows tagged new. No source is
required. A missing source shows one dim line that names it (mock 3.18).

### 2.1 Failures and blocked sessions

| Fact | Source | Tag |
| --- | --- | --- |
| A call of this session ended with an error | `tool.call` with `isError`, kept as the Log event `error` with the tool and its target (`noteCallEvent` in `hooks/register.tsx`; target from `toolTarget` in `hooks/activity.ts`, credentials masked) | built |
| A non-zero exit of a Bash call reaches `isError` | the engine; a commit refused by a hook exits 1 | assumed, probe P1 |
| The kind of the failure | the first words of the `command` input of the Bash call, not the Log target (in Code Mode the Log target is the `description`, measured in 9): `git commit` → commit; `git push` → push; `gh run watch … --exit-status` and `gh pr checks` → CI watch; `npm test`, `npm run check`, `npm run lint`, `npm run typecheck`, `pytest`, `vitest`, `cargo test`, `go test` → tests. Other errors stay in the Log only | new |
| A commit or push denied by a permission check | `tool.check` `decision` `deny`, Log event `denied` (`noteCheck` in `hooks/register.tsx`). Only commit and push targets go to Fix | built source, new row |
| The first 3 lines of the output, this session only | the answer of `tool.call` | assumed, probe P2 |
| An agent of this session failed | `$.agent.list()` `status` `failed` (`hooks/agents.ts`) | built |
| Failures of other sessions | new key `failures` in the shared board file (2.6) | new |
| A failure that passed again | a later call of the same kind in the same session with no error | new |
| A failure that a session reported itself | the store session file `last` and `last_ok` (`orch state set --last`; `hooks/store.ts`). `last_ok: false` gives a row `last failed` with the text | built source, new row |
| Red CI that no session watched | no source today (open question 3) | none |
| A session needs you | `claude agents --json` `status` `waiting` or `state` `blocked`, but not `status` `idle` with no `waitingFor` (`hooks/running.ts`); `steer-it needs --json` `waiting` (`hooks/steerly.ts`); store `state` `needs-you` (`hooks/store.ts`); for this session, a `tool.check` `ask` with no `tool_decision` within 3 s (design 4.9) | built |
| What it waits for | `waitingFor` of `claude agents --json`; `text` of STEER-IT; `waiting_on` of the store | built |
| A session is dead | store `pid` and `pid_start` against `/proc/<pid>/stat` (`hooks/liveness.ts`); only on Linux and only with the setting `store` | built |
| Open a blocked session | `claude attach` (`hooks/attach.ts`), a Herdr tab or a copied command (`hooks/waiting.ts`) | built |

### 2.2 Tasks and decisions for the person

| Fact | Source | Tag |
| --- | --- | --- |
| Tasks of this session | the board list in memory (`task_assign`, `hooks/tasks.ts`) | built |
| Tasks of other sessions | `for_person` in each shared board file, read every 5 s while shown (`SHARED_READ_EVERY_MS`, `hooks/shared.ts`) | built |
| May this board answer it | `takes_answer` of the file; `hooks/remote.ts` refuses a push, tag, release, delete, permission, approval, goal, rule or setting | built |
| Recommended option and its digit | `recommended` of the file; keys 6 to 9 (handily-wluv57, handily-e83jxw) | built |
| Open asks of the store | `<store>/asks/<record>.json` with the setting `store` (`hooks/store.ts`); a press fills the prompt only in the `answerWindow` session | built |
| Questions of background sessions | `AskUserQuestion` turned into a decide task (`hooks/question.ts`) | built |

### 2.3 One row per session

The cockpit joins its sources by session id. The sources are:

- `claude agents --json` (`hooks/running.ts`);
- `steer-it needs --json` (`hooks/steerly.ts`);
- the store session files (`hooks/store.ts`);
- the shared board files (`hooks/shared.ts`).

A source that gives no id adds its own row, as STEER-IT does today for Codex and Copilot (`newRow`).

| Field | Precedence, first that has it | Tag |
| --- | --- | --- |
| name | store `name`, shared board `name` (session title or folder), `claude agents` `name`, STEER-IT `name`, the first 8 characters of the id | built sources, new join |
| item | store `item`; else the first record id in the store `now` (handily-1smtn2) | built |
| now text | store `now`; else the shared board `doing` (the task in progress) | built |
| state | the state map below | built sources, new map |
| age | store `state_at`; STEER-IT `since`; else the shared board `updated_at` | built |
| waits for | `claude agents` `waitingFor`, STEER-IT `text`, store `waiting_on`; for `waiting`, the new key `waits_on` | built, plus new key |
| last result | store `last`, `last_at` and `last_ok` | built |
| this session | own memory, with the badge `this` | built |

The state map. The cockpit word wins in this order: `dead`, `needs you`, `unsure`, `waiting`,
`working`, `may wait`, `quiet`, `idle`, `stale`.

| Cockpit word | Store (`hooks/store.ts`) | `claude agents --json` | STEER-IT | orch status (not read in v1) | Shared board file |
| --- | --- | --- | --- | --- | --- |
| `dead` ■ | pid gone | - | - | `dead` | - |
| `needs you` ◆ | `state` `needs-you` | `status` `waiting`, or `state` `blocked` and not idle without `waitingFor` | `waiting` | `needs-you` | - |
| `unsure` ? | `working` under 15 min, but `claude agents` read whole and lists no such id twice in a row (vendor `claude` only) | absent | - | - | - |
| `waiting` ◷ | - | - | - | - | new `state` `waiting` |
| `working` ▶ | `working`, under 15 min | `status` `busy` | `working` | `working` | `doing` set, or new `state` `working` |
| `may wait` ? | - | `unknown` | `unknown` | - | - |
| `quiet` ○ | `working` 15 min or more, or no state | - | - | `quiet` | - |
| `idle` ○ | - | `status` `idle` | `idle` | `idle` | new `state` `idle` |
| `stale` ? | `updated_at` 2 h or more old | - | - | - | file over 3 minutes old (`SHARED_FOR_MS`) |

The `needs you` row over the other states is the rule of `withNeeds` in `hooks/steerly.ts` (built).
The `unsure` rule is new.

### 2.4 Budget pace

| Fact | Source | Tag |
| --- | --- | --- |
| 5h and 7d used percent, reset time | `rateLimits` of `session.measure` and `$.session.usage()` (`hooks/pace.ts`, vitals) | built |
| The same, from every session | the usage snapshot file `handily-board.json` in the usage snapshot folder (`BASICLY_USAGE_SNAPSHOT_DIR`, else `XDG_STATE_HOME/basicly/usage-snapshots`, else `HOME/.local/state/basicly/usage-snapshots`). Every board merges its readings into this one file (`SNAPSHOT_FILE` in `hooks/usage-snapshot.ts`), so it holds the newest reading of any session | built file; the read for drawing is new |
| Reading age | `read_at` of each window in the file | built |
| Burn (`+12%/h`) | `rateOf` in `hooks/usage-snapshot.ts`: the 5h rise over the last 60 min when the readings span 15 min, else the window average | built, not drawn today |
| Projection at reset (`~97% at reset`) | `windowPlan` `projected` (`hooks/usage-snapshot.ts`), drawn today in the Session details | built |
| `full ~45m` | the same rate, `(100 - used) / burn`, when it comes before the reset; the rule of `paceOf` in `hooks/pace.ts` | built rule, new on the file |
| Verdict | bx84cu decision 11 and the table "The verdict of the 5-hour window" (cut C7a) | designed, not built |
| 80 and 95 percent toast | `hooks/limit-warn.ts`, `5h limit at 80%` | built; unchanged |
| `orch pace` (used, reset, burn, projection, advice word) | not read in v1 (open question 2) | none |

Why the file and not only own readings: an idle cockpit session gets no `session.measure`. Its own
readings then go stale after 30 minutes (`PACE_STALE_MS`), which is exactly the time of a return.
The shared file carries the readings of the sessions that still work.

### 2.5 Read rhythm and cost

- **While the cockpit is shown:**
  - the store, STEER-IT and `claude agents --json` every 15 s (`POLL_INTERVAL_MS`, built). One read
    starts STEER-IT and `claude agents` together, so the board never joins two reads;
  - the shared board files every 5 s (built);
  - the usage snapshot file every 15 s (new, one `$.fs.read`).
- **On open,** a read starts at once (`isDue` in `hooks/sessions.ts`, built).
- **While hidden,** nothing reads (built, measured on 2.1.296).
- **Child processes:**
  - `steer-it` and `claude agents` each run with a 10 s timeout from the home folder (built).
  - No new child process and no network call are added.

### 2.6 New keys in the shared board file

- **Format.** `hooks/shared.ts` writes `handily.board` with `v` 1. `parseShared` reads only the keys
  it names, so the new keys keep `v` 1. A board of an older version ignores them.
- **`failures`.** At most 10 entries of the last 24 hours, each `{ kind, exit, at, passed_at }`:
  - `exit` is a number or null;
  - no command and no output enter the file (open question 4, decided).
- **`state` and `waits_on`.**
  - `working` comes from `vitals.isTurnRunning`.
  - `waiting` and `waits_on` come from `background.ts`, the first background item.
  - `idle` covers the rest.
- **Heartbeat.**
  - Today `writeShared` writes only while a task is open or in progress. A session with neither
    writes no file, and readers drop a file after 3 minutes.
  - The cockpit needs every live session, so the board writes every 60 s while the session lives
    (`SHARE_EVERY_MS`).
  - The end of a session writes once more, as today.
- **When C1 lands.** The designed board file (handily-bx84cu C1) is not built. When it lands, these
  keys move into it: one fact, one file.

## 3. Mocks

### 3.0 Row budget and fold order

- **Budget.** The cockpit fits the body rows that the engine gives (`bodyRows`, `fitTree` in
  `hooks/fit.ts`).
  - The mocks assume 20 body rows. The real height of a docked pane at 24 lines is not measured
    (assumed, live check L1).
  - All fine takes 15 rows. Every other docked state takes at most 20, plus the 2 frame rows.
- **Fold order** until the board fits:
  1. Session rows that are working, waiting, idle, quiet, may wait or stale fold into one button, `[
     +N · counts ]`. This reuses the fold of 8.17 (key `machine:more`, built).
  2. Usage rows 2 and 3 fold into one expander.
  3. The second line of each Fix row folds into its first line, which stays an expander. The `open`
     button of a blocked session stays.
  4. The footer folds.
  5. When the board is still too tall, the built row `N rows do not fit` shows, and Tab reaches the
     rows.
- **Never folded:**
  - the head row;
  - the first line of each Fix row and the open button of a blocked session;
  - each task for the person with its buttons, at most 3 before `[ +N more for you ]`, as in 8.12f;
  - the Sessions head and the rows of `needs you`, `dead`, `unsure` and this session;
  - the Usage head.
- **Fix cap.** Fix shows at most 6 failures. `[ +N more failed ]` holds the rest and never hides a
  blocked session.

### 3.1 Docked, body 41: all fine (15 rows)

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 2h 10m        read 4s │  since your last prompt here
│ Fix  ✓ nothing failed or blocked          │  never folds
│ For you  nothing open                     │  never folds
│ ───────────────────────────────────────── │
│ Usage  ✓ 5h on track · reading 1m old     │  the verdict (bx84cu decision 11)
│ 5h 62% · +12%/h · ~97% at reset 2h        │  used · burn · at reset
│ 7d 31% · +2%/h · ~58% at reset 3d         │
│ ───────────────────────────────────────── │
│ Sessions  4 · 2 working · 1 waiting       │  one row for each session
│ ▶ api       working    api-ab12        3m │
│ ▶ docs      working    docs-cd34       1m │
│ ◷ lane-a    waiting    web-ef56       12m │  waits on background work
│     on: gh run watch 18842 --exit-status  │
│ ○ ops this  idle       ops-gh78        8m │  this session
│ t: this session · h: keys · Esc: leave    │  footer, dim; keys bold
╰───────────────────────────────────────────╯
```

Looks:

- The block heads and the names are bold.
- `✓` and `on track` use `success`, and `◷ waiting` uses `suggestion`.
- The ages, the item ids, the `on:` line and the footer are dim.
- Focus: none until ctrl+x tab or `m`. Then Tab reaches the first button or row.

### 3.2 Docked, body 41: one session blocked (17 rows)

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 2h 10m        read 4s │
│ Fix  ◆ 1 blocked                          │  blocked: needs you, or dead
│ ◆ lane-b    needs you                 40m │  the oldest wait comes first
│     permission: Bash git push origin lan… │
│     [ 6: open lane-b ]                    │  opens it over the board
│ For you  nothing open                     │
│ ───────────────────────────────────────── │
│ Usage  ✓ 5h on track · reading 1m old     │
│ 5h 62% · +12%/h · ~97% at reset 2h        │
│ 7d 31% · +2%/h · ~58% at reset 3d         │
│ ───────────────────────────────────────── │
│ Sessions  4 · 1 needs you · 2 working     │
│ ◆ lane-b    needs you  web-ef56       40m │
│ ▶ api       working    api-ab12        3m │
│ ▶ docs      working    docs-cd34       1m │
│ ○ ops this  idle       ops-gh78        8m │
│ 6: open · t: this session · h: keys       │
╰───────────────────────────────────────────╯
```

- A press, or the key `6`, runs the built path of handily-6pancn: `claude attach` over the board, a
  Herdr tab, or a copied command.
- The board never answers the dialog.
- The cut wait text is an expander.

The other blocked form, a dead session, replaces the Fix rows:

```text
╭─────────────────────────────────────────✕─╮
│ Fix  ■ 1 dead                             │  the other blocked form
│ ■ lane-c    dead                      25m │  store: pid check of /proc
│     process gone · was: Write the         │  board file doing
│     parser tests                          │
╰───────────────────────────────────────────╯
```

### 3.3 Docked, body 41: a red CI, a failed commit, a push that passed again (19 rows)

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 2h 10m        read 4s │
│ Fix  ■ 2 failed · ✓ 1 passed again        │
│ ■ api       CI watch failed           12m │  gh run watch ended non-zero
│   ▸ gh run watch 18842 --exit-status      │  expander: exit code and [ seen ]
│ ■ lane-a    commit failed              4m │  git commit ended non-zero
│   ▸ git commit -m "feat(web): add the lo… │
│ ✓ docs      push passed               20m │  dim: a later git push ended 0
│ For you  nothing open                     │
│ ───────────────────────────────────────── │
│ Usage  ✓ 5h on track · reading 1m old     │
│ 5h 62% · +12%/h · ~97% at reset 2h        │
│ 7d 31% · +2%/h · ~58% at reset 3d         │
│ ───────────────────────────────────────── │
│ Sessions  4 · 3 working · 1 idle          │
│ ▶ api       working    api-ab12        1m │
│ ▶ lane-a    working    web-ef56        2m │
│ ▶ docs      working    docs-cd34       1m │
│ ○ ops this  idle       ops-gh78        8m │
│ t: this session · h: keys · Esc: leave    │
╰───────────────────────────────────────────╯
```

- The row says what was seen, `commit failed`, not why. A commit with nothing staged also exits
  non-zero.
- `■` and `2 failed` use `error`.
- A CI failure that a session reported itself reads `■ lane-a  last failed`, with the store `last`
  text on the second line.

A failure of another session, pressed open (the output stays in its session):

```text
╭─────────────────────────────────────────✕─╮
│ ■ lane-a    commit failed              4m │
│   ▾ git commit -m "feat(web): add the     │  pressed: the focus stays on it
│       login form"                         │
│     exit 1 · the output stays in lane-a   │  the file holds no output
│     [ seen ] [ open lane-a ]              │  open: a background session only
╰───────────────────────────────────────────╯
```

A failure of this session, pressed open (its output is in memory):

```text
╭─────────────────────────────────────────✕─╮
│ ■ ops this  tests failed               2m │  this session: output in memory
│   ▾ npm test                              │  pressed
│     exit 1 · FAIL src/login.test.ts >     │  first 3 lines of the output
│     rejects an empty password             │
│     Tests  1 failed | 41 passed (42)      │
│     [ seen ]                              │
╰───────────────────────────────────────────╯
```

### 3.4 Docked, body 41: decisions waiting (20 rows, the sessions fold)

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 2h 10m        read 4s │
│ Fix  ✓ nothing failed or blocked          │
│ For you  ◆ 3 open                         │  own tasks, other boards, asks
│ ◆ docs      decide                     6m │  another board (shared.ts)
│     Which port does staging use?          │
│     [ 6: ★ 8443 ] [ 8080 ]                │  6: the recommended option
│ ◆ ops this  do                         1h │  a task of this session
│     Reload the board plugin               │
│     [ done ] · /board done 7              │  no digit: no recommendation
│ ◆ api-mn12  decide                     2h │  an ask of the store: the record id
│     Release api 1.4.0?                    │
│     answer in the lead window             │  no button: it names a release
│ ───────────────────────────────────────── │
│ Usage  ✓ 5h on track · reading 1m old     │
│ ───────────────────────────────────────── │
│ Sessions  4 · 3 working · 1 idle          │
│ ○ ops this  idle       ops-gh78        8m │  this session never folds
│ [ +3 · 3 working ]                        │  folded to fit the pane
│ ▸ 5h 62% +12%/h · 7d 31% +2%/h            │  folded to one expander row
│ 6: ★ 8443 · t: this session · h: keys     │
╰───────────────────────────────────────────╯
```

- `lead` stands for the value of the setting `answerWindow`.
- A task that names a push, a tag or a release gets no button and no digit (`hooks/remote.ts`,
  built).

### 3.5 Docked, body 41: many sessions, 11 (20 rows)

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 5h 2m         read 6s │
│ Fix  ■ 1 failed · ◆ 2 blocked             │
│ ■ lane-c    tests failed               9m │  second lines fold: row 1 opens
│ ◆ lane-d    needs you                 22m │  the wait text is behind Enter
│     [ 6: open lane-d ]                    │  the button never folds
│ ■ lane-e    dead                      25m │  dead: blocked
│ For you  ◆ 1 open                         │
│ ◆ docs      decide                     6m │
│     Which port does staging use?          │
│     [ 7: ★ 8443 ] [ 8080 ]                │
│ ───────────────────────────────────────── │
│ Usage  ◆ 5h too fast · full ~45m          │  warning: the window fills early
│ ───────────────────────────────────────── │
│ Sessions  11 · 1 needs you · 1 dead       │
│ ◆ lane-d    needs you  web-rs34       22m │
│ ■ lane-e    dead       web-tu56       25m │
│ ▶ ops this  working    ops-gh78        1m │
│ [ +8 · 5 working · 2 idle · 1 stale ]     │  never hides blocked or this
│ ▸ 5h 82% +24%/h · 7d 44% +3%/h            │  rows 2 and 3 fold into one
│ 6: open · 7: ★ 8443 · h: keys             │
╰───────────────────────────────────────────╯
```

- The rule that gives way here is fold step 3: the second line of each Fix row folds. The blocked
  session's open button stays.
- A blocked session appears in Fix and in Sessions, because the roster stays complete.

The fold pressed open:

```text
╭─────────────────────────────────────────✕─╮
│ Sessions  11 · 1 needs you · 1 dead       │
│ ◆ lane-d    needs you  web-rs34       22m │
│ ■ lane-e    dead       web-tu56       25m │
│ ▶ ops this  working    ops-gh78        1m │
│ ▶ api       working    api-ab12        1m │
│ ▶ docs      working    docs-cd34       2m │
│ ▶ lane-a    working    web-ef56        3m │
│ ▶ lane-b    working    web-vw78        4m │
│ ▶ lane-c    working    web-xy90        9m │
│ ○ web       idle                      30m │
│ ○ scout     idle                      41m │
│ ? lane-f    stale                      3h │  board file over 3 minutes old
│ [ hide 8 ]                                │  the focus stays on the fold
╰───────────────────────────────────────────╯
```

The view does not scroll on the press. Tab or down reaches the new rows.

### 3.6 Docked, body 41: a session row pressed open

```text
╭─────────────────────────────────────────✕─╮
│ ▾ lane-a    waiting    web-ef56       12m │  pressed: the row opens below
│     on: gh run watch 18842 --exit-status  │
│     handily · claude · since 13:53        │  store project, vendor; state age
│     now: watch CI, then merge the lane    │  store now, else board file doing
│     ✓ pushed harness/web-ef56 · 14m       │  store last and last_ok
│     from: board file, store, STEER-IT     │  the sources that list the session
│     [ open lane-a ]                       │  only a background session
╰───────────────────────────────────────────╯
```

One row is open at a time, and a press on another row closes it.

### 3.7 Docked, body 30: the narrowest dock (19 rows)

```text
╭──────────────────────────────✕─╮
│ Machine  back 2h 10m        4s │
│ Fix  ■ 2 failed · ✓ 1          │
│ ■ api       CI watch fail… 12m │
│   ▸ gh run watch 18842 --exit… │
│ ■ lane-a    commit failed   4m │
│   ▸ git commit -m "feat(web):… │
│ ✓ docs      push passed    20m │
│ For you  nothing open          │
│ ────────────────────────────── │
│ Usage  ✓ 5h on track · 1m      │  the reading age stays, its words drop
│ 5h 62% · ~97% at reset 2h      │  the burn moves into the details
│ 7d 31% · ~58% at reset 3d      │
│ ────────────────────────────── │
│ Sessions  4 · 3 working        │
│ ▶ api       working         1m │  the item moves into the opened row
│ ▶ lane-a    working         2m │
│ ▶ docs      working         1m │
│ ○ ops this  idle            8m │
│ t · h: keys · Esc              │  labels drop, keys stay
╰────────────────────────────────╯
```

- Cut first below body 41:
  1. the item column, which moves into the opened row;
  2. the burn, which moves into the details;
  3. the words `after`, `read` and `reading … old`;
  4. the footer labels.
- Never cut: a mark, a state word, an age, a key, a button. A Fix kind word cut with `…` is an
  expander.
- Below body 30 the cockpit draws only the head, Fix, For you and the Sessions head (assumed; not
  mocked).

### 3.8 Inline, 80 columns, body 76: one row per session with the now text

```text
╭────────────────────────────────────────────────────────────────────────────✕─╮
│ Machine  back after 2h 10m · 4 sessions · ■ 2 failed · ◆ 1 for you   read 4s │
│ Fix  ■ 2 failed · ✓ 1 passed again                                           │
│ ■ api       CI watch failed  ▸ gh run watch 18842 --exit-status          12m │
│ ■ lane-a    commit failed    ▸ git commit -m "feat(web): add the login f… 4m │  cut: an expander
│ ✓ docs      push passed      a later git push ended 0                    20m │
│ For you  ◆ 1 open                                                            │
│ ◆ docs      decide           Which port does staging use?                 6m │
│     [ 6: ★ 8443 ] [ 8080 ]                                                   │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Usage  ✓ 5h on track · 5h 62% +12%/h ~97% at reset · 7d 31% +2%/h ~58%    1m │
│ ──────────────────────────────────────────────────────────────────────────── │
│ Sessions  4 · 3 working · 1 idle                                             │
│ ▶ api       working    api-ab12   now: fix the failing unit test          1m │
│ ▶ lane-a    working    web-ef56   now: reword the commit with the recor…  2m │
│ ▶ docs      working    docs-cd34  now: write the install page             1m │
│ ○ ops this  idle       ops-gh78   last: ✓ released board 0.41.0           8m │  store last
│ 6: ★ 8443 · t: this session · h: keys · Esc: leave                           │
╰──────────────────────────────────────────────────────────────────────────────╯
```

Inline, Usage takes one row, and its age is the reading age.

### 3.9 Inline, 40 columns, body 36: one session blocked

```text
╭────────────────────────────────────✕─╮
│ Machine  back 2h 10m         read 4s │
│ Fix  ◆ 1 blocked                     │
│ ◆ lane-b    needs you            40m │
│     permission: Bash git push origi… │
│     [ 6: open lane-b ]               │
│ For you  nothing open                │
│ ──────────────────────────────────── │
│ Usage  ✓ 5h on track · 1m            │
│ 5h 62% · +12%/h · ~97% at reset      │
│ 7d 31% · +2%/h · ~58% at reset       │
│ ──────────────────────────────────── │
│ Sessions  4 · 1 needs you            │
│ ◆ lane-b    needs you  web-ef56  40m │
│ ▶ api       working    api-ab12   3m │
│ ▶ docs      working    docs-cd34  1m │
│ ○ ops this  idle       ops-gh78   8m │
│ 6: open · t · h: keys · Esc          │
╰──────────────────────────────────────╯
```

### 3.10 Desktop app, body 41

The board reads no store, runs no child process and reads no other board file on the desktop app.
`$.fs` there is not measured (8.17, built rule). So the desktop cockpit shows this session only.

```text
╭─────────────────────────────────────────✕─╮
│ Machine                                   │
│ The machine view reads other sessions     │  dim; $.fs and child processes
│ only in a terminal session.               │
│ For you  ◆ 1 open                         │  this session only
│ ◆ 7 do  Reload the board plugin           │
│     [ done ]                              │
│ ───────────────────────────────────────── │
│ Usage  ✓ 5h on track · reading 1m old     │  own readings: pace.ts
│ 5h 62% · ~97% at reset 2h                 │
│ 7d 31% · ~58% at reset 3d                 │
╰───────────────────────────────────────────╯
```

The buttons are native buttons and have no digit labels. The desktop app was not checked live.

### 3.11 Loading: the first read after the tab opens

```text
╭─────────────────────────────────────────✕─╮
│ Machine  reading…                         │  first read after the tab opens
│ Fix  reading…                             │  own failures draw at once
│ For you  ◆ 1 open                         │  own tasks draw from memory
│ ◆ ops this  do                         1h │
│     Reload the board plugin               │
│     [ done ] · /board done 7              │
│ ───────────────────────────────────────── │
│ Usage  ✓ 5h on track · reading 1m old     │
│ 5h 62% · +12%/h · ~97% at reset 2h        │
│ 7d 31% · +2%/h · ~58% at reset 3d         │
│ ───────────────────────────────────────── │
│ Sessions  reading…                        │
╰───────────────────────────────────────────╯
```

### 3.12 Empty: no other session, no reading

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 10m           read 4s │
│ Fix  ✓ nothing failed or blocked          │
│ For you  nothing open                     │
│ ───────────────────────────────────────── │
│ Usage  ○ no reading yet                   │  no snapshot file and no reply
│ ───────────────────────────────────────── │
│ Sessions  1 · no other session            │  dim
│ ○ ops this  idle       ops-gh78        8m │
│ limits show after the first reply         │
╰───────────────────────────────────────────╯
```

With no person prompt in this session yet, the head reads `Machine` and the read age, with no `back
after`.

### 3.13 Stale: a read failed after a good read

```text
╭─────────────────────────────────────────✕─╮
│ Machine  back after 2h 10m        read 2m │  "read 2m" in warning: reads fail
│ Fix  ✓ nothing failed or blocked          │
│ For you  nothing open                     │
│ ───────────────────────────────────────── │
│ Usage  ○ reading 31m old · no verdict     │  no reading for 30 minutes
│ 5h 62% · 7d 31% at 13:34                  │
│ ───────────────────────────────────────── │
│ Sessions  4 · from the read of 2m ago     │  rows dim
│ ▶ api       working    api-ab12        5m │
│ ▶ docs      working    docs-cd34       3m │
│ ▶ lane-a    working    web-ef56       14m │
│ ○ ops this  idle       ops-gh78       10m │
│ claude agents gave no list of sessions.   │  the reason, dim
╰───────────────────────────────────────────╯
```

### 3.14 A missing source

```text
╭─────────────────────────────────────────✕─╮
│ Sessions  3 · 2 working · 1 idle          │
│ ▶ api       working                    3m │
│ ▶ docs      working                    1m │
│ ○ ops this  idle                       8m │
│ No steer-it command. Install STEER-IT.    │  one line for each missing source
│ No store folder is set, so no item and    │  the store gives item, now, dead
│ no dead session. Set the option store.    │
╰───────────────────────────────────────────╯
```

The STEER-IT lines are the built texts of `needsNote` in `hooks/steerly.ts`.

### 3.15 A source that lies: two sources disagree

```text
╭─────────────────────────────────────────✕─╮
│ Sessions  4 · 1 unsure · 2 working        │
│ ? lane-a    unsure     web-ef56        2m │  two sources disagree
│     store: working · claude agents: not   │  both words, never a guess
│     listed                                │
│ ▶ api       working    api-ab12        3m │
╰───────────────────────────────────────────╯
```

### 3.16 The summary row on the this session tab (design A)

The `this session` pane already reads STEER-IT, `claude agents --json` and the shared board files
while it is shown (`drawShared` and `drawRunning` in `hooks/pane.tsx`, built). The summary row uses
those reads only. It does not read the store, so it never claims that nothing is dead.

```text
╭─────────────────────────────────────────✕─╮
│ Machine  ■ 2 failed · ◆ 1 for you   [ m ] │  this session tab, top row
│ …                                         │
╰───────────────────────────────────────────╯
```

```text
╭─────────────────────────────────────────✕─╮
│ Machine  4 · 0 failed · 0 for you   [ m ] │  counts only: no store read here
│ …                                         │
╰───────────────────────────────────────────╯
```

### 3.17 Design B for comparison: the cockpit on top of the this session tab

```text
╭─────────────────────────────────────────✕─╮
│ Fix  ■ 2 failed · ✓ 1 passed again        │  B: the cockpit on top of this
│ ■ api       CI watch failed           12m │
│ ■ lane-a    commit failed              4m │
│ For you  ◆ 1 open                         │
│ ◆ docs      decide                     6m │
│     Which port does staging use?          │
│     [ 6: ★ 8443 ] [ 8080 ]                │
│ Sessions  4 · 3 working · 1 idle          │
│ Usage  ✓ 5h on track · ~97% at reset 2h   │
│ ───────────────────────────────────────── │
│ Session  ctx 66% · $9.02 · 5h 62%         │  the own blocks start at row 11
│ Tasks  ▰▰▱▱ 1/4 · ▶1 ○2 · 14m             │
│ ▶ 2 Write the tab mocks         4m [ rm ] │
│ ○ 3 Review the mocks            [ rm ]    │
│ [ 9 more rows: tasks, agents, log ]       │  the own work folds first
╰───────────────────────────────────────────╯
```

The cockpit redraws at the new width on a resize, as every board pane does.

## 4. Commands and keyboard access

Every action has a key on the focused pane. Every button but the open button of a session has a
typed twin. The mouse is optional.

| Action | Key | Command | Tag |
| --- | --- | --- | --- |
| Open the cockpit | `m` on the this session pane; ctrl+x tab when it is shown | `/board machine` | `m` new; command built |
| Back to this session | `t` | `/board` | `t` new; command built |
| Give the keyboard to the pane | ctrl+x tab (engine) | - | built |
| Leave the pane | Esc; Ctrl-C does the same (README, measured on 2.1.333 with no turn running) | - | built |
| Close the pane | ctrl+x x (engine, 8.7) | - | built |
| Move between rows and buttons | Tab, Shift+Tab, up, down | - | built |
| Open or close a row (session, failure, a cut text) | Enter | `/board machine text` prints all | new |
| Open a blocked session | 6 to 9, top to bottom; Enter | the row names the command when no press can open it | built |
| Recommended option of a task for the person | 6 to 9, after the blocked sessions; never on an approval | `/board pick N option` for own tasks | built |
| Other options, `[ done ]`, an answer field | Enter | `/board done N`, `/board answer N text`, `/board pick N option` | built |
| Fill the prompt with an ask's option (answer window only) | Enter | - | built |
| `[ seen ]` on a failure | Enter | `/board seen lane-a` | new |
| `[ +N · … ]` and `[ hide N ]` | Enter | `/board machine text` | built |
| `[ +N more failed ]`, `[ +N more for you ]` | Enter | `/board machine text` | new and built |
| The key list | `h` | `/board keys` | built |
| Text for a pipe or a screen reader | - | `/board machine text` | new |

- **Digits.**
  - On the cockpit, `1` to `5` do nothing. They stay with the agents of the this session pane
    (handily-e83jxw).
  - `6` to `9` go to the blocked sessions first, then to the recommended options, top to bottom.
  - A key stays on its row while the row stays (`keepHotkeys` in `hooks/shared-view.ts`, built), so
    a new row never moves a digit onto another action.
  - A digit typed in an answer field or the prompt presses nothing.
- **`m` and `t`** are free on both panes. The built keys are `f s o h 1-9`, and 25.16 designs `a l
  c`. The history pane's `m` (add 20 rows) is a different pane.
- **The footer** shows the keys of the focused part, with `h` for the full list. At body 30 it keeps
  the keys and drops the labels. The board uses `h`, not `?` (handily-dr5989).
- **Focus.** The engine draws it in reverse video. After `/board machine` the pane holds the
  keyboard. Tab first reaches the first button or row of Fix, then For you, Usage, Sessions and the
  footer. After a press, the focus stays on the pressed row, and the view does not scroll
  (handily-7vcozj).
- **Mouse.**
  - A click presses a button; the hit target is the whole label with its brackets.
  - The host drops a press whose release lands one cell away (handily-kkzm06), so every press has a
    key.
  - Text selection: Shift in most terminals, Option in iTerm2, Fn in Terminal.app.
    `CLAUDE_CODE_DISABLE_MOUSE=1` turns the capture off (README "Select text").

## 5. What moves out of the terminal transcript

| What the person learns by scrolling today | Where it shows instead |
| --- | --- |
| A commit or a push that failed: a red tool row in that session's transcript, in that terminal only | Fix: `commit failed`, `push failed`, `push denied`, with the command behind Enter |
| A test run that failed: the Bash output, or the `tests` tab of handily-tests in that session | Fix: `tests failed`; the first 3 output lines for this session |
| The end of a CI watch: `gh run watch` output, or Claude's prose about it | Sessions: `◷ waiting · on: gh run watch …` while it runs; Fix: `CI watch failed` when it ends non-zero |
| A permission prompt or a question in another session, visible only in its terminal | Fix: `◆ needs you` with the wait text and `6: open` |
| A task for the person in another session, today in the this session pane's `For you in other sessions` | For you on the cockpit |
| What each session is doing: the last replies of each transcript | Sessions: item, state and age; Enter shows now, next and the last result |
| A session that ended or crashed, which no transcript says | Fix: `■ dead` with the task it was doing |
| A subagent that failed, as an agent row in that session | Fix: `agent failed` |
| The limit toast at 80 and 95 percent, gone after a few seconds | The Usage head stays at `◆ 5h too fast · full ~45m` |
| The pace: `/usage`, or the Session line of one session | Usage: both windows, burn and projection, from every session's readings |
| A question that Claude wrote as prose, with no `task_assign` | Stays in the transcript. The cockpit cannot see it (failure mode 8.11) |

## 6. Migration

For a person who knows today's board:

- **The this machine tab** becomes the cockpit.
  - The `Sessions  6 · 2 need you · 1 dead · 12s` head becomes `Machine` with `back after` and the
    read age.
  - Each session card becomes one row. Enter opens what the card showed: project, vendor, `now`,
    `next`, the last result.
  - The asks of the store move from the top of the list into For you.
  - The fold button `[ +58 · … ]` keeps its place and its key.
  - The setting `store`, the setting `answerWindow` and the STEER-IT lines are unchanged.
- **The this session tab.**
  - The blocks `For you in other sessions` and `Other sessions` move to the cockpit.
  - One summary row at the top takes their place: `Machine  ■ 2 failed · ◆ 1 for you  [ m ]`.
  - Its own For you, Session line, Tasks, Agents and Log are unchanged.
  - The keys `6` to `9` of other sessions' tasks move with them to the cockpit.
- **Usage.**
  - The Session line keeps its gauges.
  - The cockpit adds the Usage block: the verdict words of bx84cu decision 11, burn and projection.
  - The words `plan start`, `plan hold` and `plan close idle` stay in the Session details until cut
    C7a lands. Then they leave the pane, as 25.17 says.
- **Commands.** `/board machine` and `/board` are unchanged. `/board machine text` and `/board seen`
  are new.
- **The tab label** stays `this machine` (8.8). The first line of the pane now reads `Machine`.
- **Desktop:** unchanged. The cockpit shows this session only.

## 7. Open questions

Each question has the recommended answer.

1. **Design A or B?** A: the this machine tab is the cockpit. B pushes this session's own work below
   row 10 (3.17). A keeps one pane and one read path.
2. **orch status and orch pace.** Decided by the Orchestrator on 2026-12-10:
   - Version 1 reads neither `orch status` nor `orch pace`. Usage comes from the usage snapshot
     file (2.4).
   - Nobody asks orch for a JSON form. The session status of orch moves into STEER-IT as
     `steer-it status` (steerly-51ij3).
   - When `steer-it status --json` exists, the board reads it as it reads `steer-it needs --json`
     today: optional, from `PATH`, from the home folder, 10 s timeout, another version refused by
     name.
3. **A reader for CI that no session watches** (`gh run list --json …`)? Not in version 1. It adds a
   child process and a network call for each repository, and it needs the repository of each
   session.
   - CI shows when a session watches it (`gh run watch --exit-status`, `gh pr checks`) or reports it
     in the store `last`.
   - Revisit as an optional setting `ci`, off by default.
4. **May `failures` hold the masked command?** No. Decided by the Orchestrator on 2026-12-10:
   - The rule of the designed board file (C1) stays: no tool input enters a file that every program
     of the user can read. No exception is recorded.
   - Each `failures` entry holds the kind and the times only: `{ kind, exit, at, passed_at }`.
   - A failure of another session shows its kind, its age and `[ open lane-a ]`. The command shows
     only in that session. The command lines under failures of other sessions in mocks 3.3, 3.5,
     3.7 and 3.8 are replaced by that button. A failure of this session keeps its command and output,
     because they stay in memory.
   - Revisit only with a measured need.
5. **Which failures go to Fix?** The fixed list of 2.1: commit, push, CI watch, tests, a denied
   commit or push, an agent that failed, and a store `last_ok` of `false`. Every other error stays
   in the Log, so Fix does not fill with noise.
6. **How long does a failure stay?**
   - Until a later call of the same kind in the same session passes; then it shows `✓ … passed` dim
     for 1 hour.
   - Or until `[ seen ]`, or for 24 hours.
   - A pass proves only that a later call passed, so the row says `passed`, never `fixed`.
7. **Blocked sessions in Fix or in For you?** In Fix, as the owner ordered: blocked sessions come
   with the failures, before the tasks and decisions.
8. **The anchor of `back after`.** The last prompt of the person in this session: the Log event
   `prompt` with `isPersonPrompt` in `hooks/register.tsx`, built. It is the only sourced time of the
   person's last act. With no prompt yet, the head leaves `back after` out.
9. **Write the shared board file with nothing open?** Yes, a heartbeat every 60 s while the session
   lives. Otherwise an idle session vanishes from the cockpit after 3 minutes.
10. **A status line summary while the cockpit is hidden?** No in version 1. A hidden pane reads
    nothing, so the summary would go stale. The summary row of 3.16 covers the this session tab.
11. **The tracker status of each session's item?** No. `handily-workitems` reads only the tracker at
    its own session root (design 4.1). The cockpit shows the item id from the store, and the status
    only for this session's root.

## 8. Failure modes

1. **A stale source.** A read that fails after a good read keeps the last good rows, draws them dim,
   colours the read age `warning` and names the reason (3.13).
   - Usage with no reading for 30 minutes shows `reading 31m old · no verdict` and the last numbers
     with their time.
2. **A missing tool.** No STEER-IT, a STEER-IT too old, no `claude` on `PATH`, or no store setting:
   one dim line each, with the built texts (3.14).
   - The rows of the other sources stay.
   - Nothing is required.
3. **Many sessions.** The fold of 3.0 keeps the cockpit on one screen. It never hides a failure, a
   blocked session, an `unsure` session or this session.
   - Over 200 store files or 50 board files, the built count line `N files over the limit not read`
     shows.
4. **A source that lies.**
   - A store row that says working while `claude agents --json`, read whole, does not list the id
     twice in a row shows `? unsure` with both words (3.15). It applies to vendor `claude` only.
   - A process that is gone makes a row `dead` whatever its file says.
   - STEER-IT `waiting` beats a store `working`, as built.
   - The cockpit never guesses a third word.
5. **A forged file.** Every program of this user can write a store or board file. So:
   - every text is escaped (`escaped`);
   - a task that names an approval gets no button;
   - the cockpit answers no dialog and sends no key to another session.
6. **A clock jump or a sleep.**
   - A file more than 5 minutes in the future shows `clock ahead` (built).
   - After a sleep, every session is stale until its next heartbeat. The cockpit shows `stale`, not
     `dead`.
7. **The hidden pane.** Nothing reads while the cockpit is hidden. On open, the head reads
   `reading…` until the first read lands, within about 10 s at most (the child process timeout).
8. **Desktop.** The cockpit reads no other session there and says so in its second row (3.10).
9. **Long names and equal names.** A name over 9 characters is cut to 4…4. Two equal names get 4
   characters of the session id. Long commands and wait texts are expanders.
10. **Colour blindness and light themes.**
    - Every mark has a word beside it.
    - `claude` and `warning` look alike in light themes (12.1), and the words tell them apart.
    - The 16 ANSI colours are remapped by themes, so no meaning rests on a colour.
11. **What the cockpit cannot see.**
    - A question that Claude wrote in prose.
    - A CI run that no session watched.
    - A session of a vendor that STEER-IT hides: such a row shows the tool name only.
    - A failure in a session whose board is older than this design.
12. **Secrets.** Commands pass `maskedCredentials` before they reach the board file. A secret in an
    unknown shape can still land there; the file gets the mode of the umask.
13. **A screen reader or a pipe.** `/board machine text` prints the cockpit as text, one line for
    each row, marks and words included. NO_COLOR, a non-TTY output and `TERM=dumb` are not measured
    (handily-wch3o5 F4).
14. **A dropped mouse press.** The host drops a press whose release lands one cell away. Every press
    has a key.
15. **The snapshot file loses a reading.** All boards merge into one file in place, with no lock.
    Two writes at the same moment can lose one reading (design "The usage snapshot and the plan").
    The next reading repairs it. The per-session file names of cut C7b remove the risk.

## 9. Probes and live checks before the build

Measured on Claude Code 2.1.341 on 2026-12-10 (handily-mhfjk2), in a private tmux session with the
installed board, terminal 200 columns wide.

- **P1: passed.** The test session ran a `git commit` with an unknown option. Git exited 129. The
  board Log showed `failed Bash`, and the Session line counted `1 error`. The session ran in Code
  Mode, so the Bash call came from a script and not from the Bash tool directly. A session with
  Code Mode off was not measured.
- **P1, kind finding.** The Log target of that call was its `description`, not its command:
  `toolTarget` in `hooks/activity.ts` reads `description` before `command`. So the kind of a
  failure (2.1) must come from the `command` input, not from the Log target.
- **P2: sourced, not measured.** The engine types of 2.1.341 (`ToolCallResult`) say that a result
  with `isError` carries `text`, "the error as the model reads it". No live check read that text
  from the board.
- **L1: measured.** The docked pane has no frame. It has one close row at the top and a divider
  on the left, and it is 89 columns wide in a 200-column terminal. Its body has 18 rows at 24
  terminal lines and 34 rows at 40 lines, the footer included. So the body is the terminal height
  minus 6 rows, with a one-line prompt. At 24 lines the board showed `15 rows do not fit` on its
  first body row.
- **L1, consequence.** The mocks of 3 assume 20 body rows and a frame. At 24 lines only 18 rows
  exist. The fold of 3.0 must fit the states of 3.3 (19 rows), 3.4 and 3.5 (20 rows) into 18 rows.
- **L2:** `m`, `t` and `6` to `9` fire on the cockpit after ctrl+x tab. Not measured yet.
- **L3:** Ctrl-C during a turn while the cockpit holds the keyboard. Not measured yet.

| Check | Result | State that shows it |
| --- | --- | --- |
| Keyboard | pass | 4: every action has a key; every button but `open` has a typed twin |
| Keyboard, digits | pass | 3.4, 3.5: no digit on an approval; a key stays on its row; a digit in an input presses nothing |
| Ctrl-C | pass with no turn; not measured during a turn | 4, L3 |
| Focus | pass | 3.6, 3.5 pressed: reverse video; Esc leaves; the pressed row keeps the focus |
| Scrolling | pass, 1 deviation | 3.5: a press never scrolls; the fold adds rows and keeps the view; no `12/40` position (as 25.18) |
| Mouse | pass | 4: optional; the whole label is the target; selection keys named; dropped press covered |
| Colour | pass | 0.1: every mark has a word; theme keys only |
| NO_COLOR, pipe, TERM=dumb | not measured | `/board machine text`; handily-wch3o5 F4 |
| Shortcuts | pass, 1 deviation | footer in every mock; at body 30 the keys stay; `h` in place of `?` (handily-dr5989) |
| Width | pass | 3.1 to 3.9: body 41, 30, 76 and 36 measured line by line; cut order in 3.7 |
| Height | assumed | 3.0: 15 rows all fine, at most 20 with folds; L1 measures the real height |
| Resize | pass | 3.0: the pane redraws at the new width |
