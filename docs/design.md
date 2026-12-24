# handily — research and design

Status: revision 3 (record `handily-0m93`), with later decisions added in place. The mods are
built and released. `CHANGELOG.md` lists each release. Sections 4.3, 4.4 and 4.7 are historical.
Claude Code build used for the research: 2.1.293.

Revision 3 corrects errors in revision 2 and adds the decisions from the plan review and the
results of the P0 probes (handily-0m93). The approved mocks are in `docs/mocks.md`.

## 1. Purpose and boundary

handily is a general-purpose repository of Claude Code **mods** (plugins of function hooks)
and a Claude plugin marketplace. Any Claude Code user can install a mod. No mod needs basicly.
basicly, beads, br, beans and other trackers are supported through one provider mod.

**The boundary: mods show and ask. Mods never enforce.**

- A mod draws in Claude's screen and reacts in the session. No agent-agnostic layer can do that.
- Enforcement (commit rules, claim rules, tracker writes as process) belongs in git hooks or
  in a harness. A git hook holds for every agent and for a person at the shell.
- A mod writes to a tracker only on an explicit action of the person, and only through the
  tracker's own CLI, so the tracker's gates still apply.

basicly adapts to handily, not the reverse. basicly-side work is filed in the basicly tracker.

## 2. Decisions

### Decisions from the interview (2026-10-07)

| # | Decision | Choice |
| --- | --- | --- |
| 1 | Where the mods live | This separate repo, a Claude plugin marketplace |
| 2 | Name | `handily` (repo and marketplace) |
| 3 | Tracker extension | Provider mod `workitems` with built-in readers and a CLI adapter contract |
| 4 | quiet-items scope | The screen only. The model still reads the full tool result |
| 5 | task-pane source | Claude's session tasks plus a saved queue per project. Changed by review decision 2 |
| 6 | session-board scope | All local sessions |
| 7 | Extra mods | Keep `work-status` and `item-toasts` (low priority). Drop `commit-link` and `handover`. Review decision 7 drops `work-status` |
| 8 | Mod names | `workitems`, `quiet-items`, `task-pane`, `session-board`, `item-toasts` (`work-status` dropped) |
| 9 | Toolchain | npm plus `typescript` as a dev dependency, for `tsc` checks |
| 10 | Setup scope | Repo, basicly install, this doc, the first epics, all gates and CI, public GitHub repo |
| 11 | Linter | typescript-eslint (strict type-checked) with Prettier |

Why `commit-link` and `handover` were dropped:

| Mod | Existing mechanism in basicly | Verdict |
| --- | --- | --- |
| commit-link | `tracker-commit-msg` and `tracker-claim` git hooks (commit-msg stage) | The git hook is the right layer and covers every agent |
| handover | basicly writes and reads `[session handover` notes and shows the last one at session start | Process logic belongs to the harness |

### Decisions from the plan review (2026-10-07)

| # | Decision | Choice |
| --- | --- | --- |
| 1 | Mocks | The person approves an ASCII mock per mod, for terminal and desktop, before the lanes start |
| 2 | Tasks before a session | They come from the tracker's open items through `workitems`. `/task add` adds a task in any session. The out-of-session queue is dropped |
| 3 | Tracker source per repo | One source per repo. The first detected source is used, or the source named in `.handily.json`. The provider reports the other sources as ignored |
| 4 | Raw tracker edit | A direct `Write` or `Edit` of a tracker file draws a distinct "raw tracker edit" row |
| 5 | quiet-items toggle | The toggle is per session, in `$.state`. `userConfig` holds only the default |
| 6 | Mod versions | Each mod has one version. Bump only a mod that changed. Users update when the `plugin.json` version changes. `claude plugin tag mods/<name>` makes the release tag `<name>--v<version>`. The marketplace pins each mod with a `git-subdir` entry at its latest release tag and the commit of that tag, so a fresh install gets each mod at that tag (handily-lh63p0.4). A merge into `main` reaches no user until the mod is released and pinned |
| 7 | work-status | Dropped |
| 8 | bd data | Items that come from `.beads/issues.jsonl` for `bd` carry the label "possibly stale" |
| 9 | basicly read path | `basicly tracker items --json --status open --status in_progress --status blocked` from `PATH` only, in one call, after the person approves it (handily-8mjdz; it was one `basicly tracker list --status <s>` per open status). Without `basicly` on `PATH` the read fails by name. The repo's `cli.py` fallback was dropped by decision E |
| 10 | Approval key | For basicly: the repo root, the argv, the resolved `argv[0]` and the sha256 of every file under `.basicly/core/kit/tracker/`. A second key holds the same without the kit files. When the kit changed, the approved program's `--version` decides: 0.21.1 or later runs only the installed package, so the second key is enough. Below 0.21.1, or a version that does not parse, the kit files must match. No basicly command runs before approval (decision F). A program that resolves inside the repo root is refused. A CLI adapter needs no approval (decision E) |
| 11 | Repo config | `.handily.json` at the repo root holds data only: `source`, `globs`, `format` and `fields`. Its globs are confined to the root by `realPath`. It cannot name a command (decision E) |
| E | CLI adapter command (2026-10-08) | A repo never names a command to run. The person lists the adapter argv in `~/.config/handily/adapters.json`, keyed on the exact real path of the repo root. Typing that line is the consent, so the adapter runs with no approval ask. A repo `.handily.json` that names a command fails, names the user file and the root, and never repeats the command. The consent covers the command, not one version of the code |
| F | Ask once for basicly (2026-10-08, handily-szdh) | Ask once and keep the answer. No basicly command, `--version` included, runs before the person approves the repo. After approval, a kit change runs the approved program's `--version`. The verdict is kept in memory only, keyed on the approval key and the size and modification time of the program file, so a kit change or a reinstall at the same path runs `--version` again. The guarantee that holds on every path is older: `tracker items` first shipped in basicly 0.21.1, the release that stopped running the repo kit, so a basicly that runs repo kit code fails this read by name before any kit code runs (handily-8mjdz). An approval of `basicly tracker list` does not cover `basicly tracker items`, so the person approves once again. A read without approval through an isolated interpreter was dropped: two reviews each found a way for repo code to run before any check |

### Plugin names (2026-10-09, handily-wltuw)

The person decided on 2026-10-09 to start the plugin name of each mod with `handily-`. The
marketplace lists many plugins, and a short name such as `workitems` did not show that it
belongs to handily.

| Part | Choice |
| --- | --- |
| Plugin name, folder and marketplace entry | `handily-<mod>`, such as `handily-workitems` |
| Bundle | Keeps the name `handily` |
| Slash commands | Keep their short names: `/task`, `/simple`, `/replies`, `/agent-board`, `/session-board`, `/quiet-items`, `/handily` |
| Command description | Starts with `handily ·`, so the menu shows where a command comes from |
| `$.state` keys, `dependencies` and contract folders | Use the new name, because `$.state.set` writes only the value of the calling plugin |
| Model tools of task-pane | `mcp__handily-task-pane__<name>`, because the engine names a tool after its plugin |
| Release | One release of every mod. A new tag is `handily-<mod>--v<version>`. The old tags stay |
| Old ids | `/handily` names each old id that the user, project or local settings still hold, and prints `claude plugin uninstall <old id> --scope <scope>` |

On Claude Code 2.1.295 an update of the bundle from 0.2.0 to 0.3.0 did not install its new
dependency `reply-view` (measured by the person). So an update after the rename leaves the old
ids installed and the new ids missing. With both installed, the two copies collide (measured
with `--plugin-dir` beside the old installed ids): Claude Code refused the commands of one
copy, and `handily-workitems` did not load, because `workitems` had already added
`$.workitems`.

### Signals and colours (2026-10-09, handily-fwkt.8.14)

The person approved this set of marks on 2026-10-09. Every pane draws a state with the same mark
and the same colour. Each mark is one column wide, because an emoji such as ⚡ is two columns
wide in most terminals and breaks the row alignment. A test measures the width of each mark.

| Signal | Kanban meaning | Mark | Nerd | Colour | When the pane shows it |
| --- | --- | --- | --- | --- | --- |
| Doing | in progress | `▶` | `U+EB2C` nf-cod-play | orange | the task in progress, a running agent |
| Done | finished | `✓` | `U+EAB2` nf-cod-check | green | done tasks and agents |
| To do | in the backlog | `○` | `U+EBB5` nf-cod-circle_large | subtle | open tasks |
| Blocked | blocked tag | `■` | `U+EA87` nf-cod-error | red | an agent or a task whose last tool call failed twice |
| Waits for you | needs a person | `◆` | `U+EAA2` nf-cod-bell | yellow | a permission dialog, a question to you |
| Aging | aging dots | `·` `:` `⁝` | none | subtle, then yellow | the task in progress has run 5, 15 or 30 minutes without an update |
| Too much at once | limit on work in progress | `2▶` | none | yellow | more than one task in progress at the same time |
| Stale plan | no update | `⌀` | none | yellow | no plan change for 20 tool calls |
| Retry | rework | `↻` | none | subtle | the same tool call ran again after a failure |

The colours are theme colours of the engine, so they follow the person's theme: orange is
`claude`, green is `success`, red is `error`, yellow is `warning` and subtle is `subtle`. The
handover of 2026-10-09 also names `suggestion`; which signal uses it is open. The task pane
draws its author word in `suggestion`, so a title cannot imitate the author.

The Nerd column gives the Nerd Font icon of each signal when the setting Glyphs is `nerd`
(handily-5jdtf, see "Glyph sets" below). `scripts/signals.test.mjs` checks this column against
`scripts/fixtures/glyphs.mjs`.

`handily-board` keeps the first five signals in its `hooks/signals.ts`, because mods share no
code at run time. `scripts/signals.test.mjs` fails when the table differs from this one, when
another mod keeps a `hooks/signals.ts` that the test does not compare, or when a mark is not one
column wide. The tabs of `handily-board` map their states to the signals as follows. The aging
dots, `2▶`, `⌀` and `↻` are not built yet. In their place, the time of a task in progress reads
`stalled 16m` in `warning` after `STALLED_AFTER_MS` (handily-9uj3n.6, handily-y8t3v).

| Signal | this session: tasks | this session: agents | this machine |
| --- | --- | --- | --- |
| Doing | a task in progress | `running`, `waiting` (drawn as `on hold`) | `working` |
| Done | a done task | `done`, `killed` | an `approved` ask, for 1 hour |
| To do | an open task | `pending`, `idle` | `quiet`, a `withdrawn` ask |
| Blocked | none | `failed` | `dead`, a file not read, a fill not done |
| Waits for you | none | none | `needs you`, an open ask (`decide`) |

The this machine tab draws `stale`, `may wait` and `old ask` with `?` in `inactive`, and the this
session tab draws `not listed` the same way (handily-cjsdh1). It is not a signal.

On 2026-10-09 the person also asked the task pane to drop the author `claude` from each row.
The pane shows the author only for `you` and `tracker`.

The approved example of the task pane:

```text
Tasks  3 of 7 done · 22m
▶ 4 claude  Build the reply view   :  12m   ▸ Edit fold.ts · 14 tools
◆ 5 claude  Ask about the colours          waits for you
○ 6 claude  Release the mods
○ 7 you     Read the mock
[ +3 done ]
Agents  2 running
▶ lane-b   Build compact view   ▸ Bash npm test
■ scout    Probe the engine     ✗ npm test failed twice
```

### Glyph sets (2026-10-29, handily-5jdtf)

The person approved this design on 2026-10-29, with each recommendation. The mocks are in
`docs/mocks.md`, section 11. A mod cannot choose or install a font. A Nerd Font icon is a
Unicode private-use character, and only a Nerd Font draws it. So the plain marks stay the
default, and the Nerd Font icons are an opt-in.

Decisions:

- One setting, Glyphs, with the values `plain` and `nerd`. The default is `plain`. The bundle
  `handily` declares it in its `userConfig`. Six settings could drift apart, and a mod that is
  installed alone draws plain.
- The desktop app draws plain, whatever the setting is. The font of the app is not the font of
  the person's terminal. A render hook knows the surface. A toast does not, so a toast follows
  the setting.
- The git letters `M A ? D R U`, the arrows `↑ ↓`, the running-call mark `▸` and the row bullet
  `●` are the same in both sets.
- No file-type icons in this epic. Each row would lose 2 columns, and a type would mix with the
  git state column.
- The icons are codicons for the states, the family of the VS Code interface. The folders use
  nf-fa-folder and nf-fa-folder_open, because U+F07B is the only icon measured live. No md-
  (Material Design) icon, because those are in plane 15, where each is a surrogate pair.
- An icon right before a digit, as in the Tasks header (`▶1`), may clip the digit, because in
  WezTerm the icon is slightly wider than its cell. Record 5 (handily-5jdtf.5) checks it live.
  If the digit is clipped, both sets get a space, so that the layout stays the same.

Each role of the table changes with the setting. Source of the code points: nerd-fonts
`glyphnames.json` 3.5.1, dated 2026-08-21. The stand-in is the letter that the mocks draw.

| Role | Meaning | Who draws it | Plain | Nerd icon | Code point | Stand-in |
| --- | --- | --- | --- | --- | --- | --- |
| `doing` | in progress, a running agent | board (`signals.ts`), every toast | `▶` | nf-cod-play | `U+EB2C` | Ⓟ |
| `done` | finished | board, toasts, reply-view copy button | `✓` | nf-cod-check | `U+EAB2` | Ⓒ |
| `toDo` | open, pending, idle | board, toasts | `○` | nf-cod-circle_large | `U+EBB5` | Ⓞ |
| `blocked` | failed, refused | board (also `lanes.ts`), toasts, filetree, reply-view copy button | `■` | nf-cod-error | `U+EA87` | Ⓧ |
| `waitsForYou` | needs you | board (also `lanes.ts`, `attention.ts`, `vitals.ts`), toasts | `◆` | nf-cod-bell | `U+EAA2` | Ⓑ |
| `edited` | an agent edited the file | filetree `marks.ts` | `✎` | nf-cod-edit | `U+EA73` | Ⓔ |
| `read` | an agent read the file | filetree `marks.ts` | `◦` | nf-cod-eye | `U+EA70` | Ⓡ |
| `folderClosed` | a closed folder | filetree `pane.ts`, reply-view fold rows | `▸` | nf-fa-folder | `U+F07B` | Ⓕ |
| `folderOpen` | an open folder | filetree `pane.ts`, reply-view fold row | `▾` | nf-fa-folder_open | `U+F07C` | ⓕ |
| `branch` | the separator before the branch in the Files header | filetree `gitview.ts` | `·` | nf-oct-git_branch | `U+F418` | Ⓨ |
| `waiting` | the session waits on background work | board (`background.ts`) | `◷` | nf-cod-watch | `U+EB7C` | Ⓦ |

The five nerd state icons have five different outlines: a triangle, a tick, a ring, a circled x
and a bell. So the states differ in shape without colour, as the plain marks do.

These marks stay the same in both sets:

| Mark | Meaning | Why it stays |
| --- | --- | --- |
| `▸` | a tool call runs now (`▸ Edit …`) | It means "runs now", not "a tool". A wrench would read as a tool on every row |
| `●` | the row bullet, the same as the engine's | A fallback row of the engine draws `●`, so icons would mix in one column |
| `M A ? D R U` | git state | The letter names the state without colour and matches `git status -s` |
| `↑ ↓` | ahead and behind | Every font has the arrows |
| `▰ ▱`, `━`, `─` | the progress bar, lane cells and rules | Geometry, not a state |
| `· … →` | separators, the cut mark, a status move | Text punctuation |
| `?` | an agent that the engine no longer lists | ASCII is safe in any font |
| `▼ ▶ ◀ ▲ ◇ × ▷ ◁` | diagram arrows and frames of reply-view | An icon would break the line that joins them |

The setting:

- `mods/handily/.claude-plugin/plugin.json` declares `userConfig.glyphs`: a string with the
  options `plain` and `nerd`, and the default `plain`.
- `hooks/glyphs.ts` holds the table and `glyphSettingOf(rows)`. It imports only types, so each
  mod keeps a byte-identical copy, as with `toast.ts`. In handily-5jdtf.1 only the bundle keeps
  it. handily-5jdtf.2 adds the other mods.
- A mod reads the setting from `$.config.list()`: the row whose plugin, without the marketplace
  part, is `handily` and whose key ends in `.glyphs`. It needs no `dependencies` entry. A mod
  reads it at `session.start` and after a `config.set` of that row, and keeps it in its own
  state key `glyphs`. A pane that reads the key draws again when the key changes.
- With no glyphs row of `handily`, `glyphSettingOf` returns `plain`. This is the documented
  default for a mod that is installed without the bundle.
- A row with another value makes `glyphSettingOf` throw
  `handily: userConfig glyphs is "nerdfont"; set it to plain or nerd in /config.` The caller
  logs it to the debug log and draws plain.
- `/handily glyphs` replies with the current setting and one line for each role: the plain
  mark and the nerd icon, each between bars, and the icon name. It shows both sets whatever the
  setting is, so the person can test the terminal before the switch. It reads the stored value
  from `pluginConfigs` in the settings, under the plugin id of the glyphs row, and names a
  value outside `plain` and `nerd`.
- The glyph setting is not tracker data, so the rule "read tracker data only through workitems"
  does not apply.

The width rule and the gate:

- `displayWidth` of each `width.ts` counts a private-use character as 1 column, in the BMP
  (U+E000 to U+F8FF) and in planes 15 and 16. The plain marks and the private-use characters
  are both East Asian Width "A" (ambiguous), and handily counts each ambiguous character as
  narrow. So the width rule does not change. `scripts/width.test.mjs` measures U+E000, U+F8FF,
  U+F0000 and U+10FFFD as 1 column in every copy.
- `scripts/glyphs.test.mjs` pins the table in `scripts/fixtures/glyphs.mjs`. It refuses an
  unlisted keeper of `hooks/glyphs.ts`, two copies that differ, a glyph of more than one code
  point, a glyph that any `width.ts` measures other than 1 column, an emoji glyph, a private-use
  plain glyph, a nerd glyph outside U+E000 to U+F8FF, two roles of one set that share a glyph and a
  table that differs from the fixture. It also refuses an import or an export of a value in
  `glyphs.ts`, also one that Prettier wraps over several lines. Each refusal has a positive
  control.
- The emoji check uses `\p{Emoji_Presentation}`, the rule of `isEmoji` in `width.ts`. The
  plain mark `▶` (U+25B6) has the Unicode property Emoji with text presentation, and every
  terminal draws it one column wide. So `\p{Emoji}` would refuse an approved mark.
- `scripts/copies.mjs` holds the byte-identical check of `toast.ts`, `copy-toast.ts` and
  `glyphs.ts`, so the rule is in one place.

Code facts for handily-5jdtf.2 to .4:

- `mods/handily-filetree/hooks/register.ts` writes the blocked mark in a literal text, not
  through `TOAST_MARKS`.
- `mods/handily-board/hooks/lanes.ts` writes `◆` and `■` in `END_MARKS`, not through `SIGNALS`.
- `toast.ts` finds a toast that holds for the time to act (10000 ms) by the characters `■` and
  `◆` (`MARKS_TO_ACT`). With the nerd set this rule must read the role.

Failure modes:

- **No Nerd Font, so boxes or blank cells.** The default is plain, and `/handily glyphs` is the
  test before the switch. An agent row keeps its words, but a task row has only its mark.
  Never make nerd the default.
- **A double-width font.** A Nerd Font that is not Mono draws each icon 2 columns wide, and a
  Propo font draws it proportional. Each icon then moves the rest of its row. handily cannot
  detect the font. The `/config` description and `/handily glyphs` name Nerd Font Mono.
- **A terminal that counts ambiguous characters as wide**, for example WezTerm
  `treat_east_asian_ambiguous_width_as_wide`, or a CJK locale. Both sets break the same way, so
  nerd adds no new risk.
- **Icons copied into a prompt.** A mouse selection of pane text pastes private-use characters.
  No handily copy button copies a mark.
- **Colour blindness.** Neither set depends on colour. The plain marks and the nerd outlines all
  differ in shape, and each agent, session and toast state also has a word.
- **A screen reader or a pipe.** An icon reads as nothing, and the words carry the meaning.
- **The first frame.** Before `session.start` stores the setting, a pane draws plain, then draws
  again as nerd. Only the marks change, never the widths.
- **A wrong stored value.** It draws plain without a sign, because the engine treats it as
  unset. Only `/handily glyphs` names it.
- **Nerd Fonts moves a code point.** The fixture pins each one.

Not verified:

- Only U+F07B was measured live at one cell (term-uy9muk). The other nine icons wait for the
  live check of handily-5jdtf.5.
- The key under `pluginConfigs` for a marketplace install. The engine types name `<name>` or
  `<name>@inline` for a `--plugin-dir` plugin. `/handily glyphs` reads only the key that equals
  the plugin id of the glyphs row it draws from, so two installs never mix. If the live engine
  keys `pluginConfigs` in another form, a wrong stored value is not named, and plain still draws.
- Whether `$.config.list()` shows the default or the stored value for a value outside the
  options. The test kit has no implementation of `config.list` or `settings.read`, so a test
  fakes both (measured 2026-10-29 in `claude plugin test`).
- The `config.set` matcher on `key`, and the `/config handily.glyphs=nerd` form.
- Measured in the test kit on 2026-10-29: `register(on, options)` receives `plain` for a stored
  value `nerdfont`, and the kit reports "option glyphs in settings is not one of plain, nerd; it
  reads as the default, plain".
- Only the terminal font of WezTerm is covered. Windows Terminal and the VS Code terminal may
  draw boxes.

### Colour pass (2026-10-29)

The person found the mods plainer than the originals: the tables, the diagrams, the board and
the filetree drew almost no colour. The cause was the rule in mocks 9.0, "The blocks are plain
text, with no look markup". The mocks named no colour, so the mods drew none. The person
approved the colour pass on 2026-10-29. The mocks and the theme keys are in `docs/mocks.md`,
section 12.

Decisions, each the recommended answer of mocks 12.9:

- Every mock names its colours in a `Colours:` line under the block, by theme key, never by hex.
  Each coloured state also has a mark, a shape or a word, so the mock still reads with no colour.
- From body 41 on the terminal, each section of the this session tab starts with a bold title
  line in the role key of its section (Session `claude`, Tasks `planMode`, Agents `merged`),
  indents its rows by 2 columns and ends with one dim rule. No box draws: the owner approved
  removing the boxes of mocks 8 and 16 on 2026-11-21 (handily-iw7agt). Inline above the prompt
  the board draws no indent (mock B7b).
- Diagram lines and lifelines draw in `inactive`, not in `subtle`, because the lines carry the
  meaning and `subtle` has a contrast of 2.1 to 2.6 to 1. Table rules and box borders stay in
  `subtle`. This decision overrides the `subtle` lines in the Colours lines of mocks D1 to D4.
- The table header keeps `claude` and bold in every theme. In the light-daltonized theme the
  contrast is 2.1 to 1, a known failure. The bold text and the `═` rule still mark the header.
- On the desktop a diagram stays in the engine `Code` element until a desktop probe shows that
  rows of mono `Text` keep their joins.
- An opened agent shows one line of its answer.
- When idle, the receipt row shows the last turn dim, so the layout does not jump.
- The mode shows from the latest classic SessionStart, UserPromptSubmit or Stop event. A mode
  change while idle shows at the next prompt or turn end.
- A table cell that holds only a number draws in `planMode`.
- When a denied check is among the last 20, the gate row shows `1 denied` in `error` in place of
  the family counts. This decision overrides the counts in mock B1.
- The filetree colour record also shows the upstream name. handily-dxnxc keeps the @path reveal
  and the to-prompt button.

Engine facts (Claude Code 2.1.312, `.claude-plugin/types/claude-code/index.d.ts`):

- `ThemeKey` lists the keys. The `diff*` keys are line backgrounds, so `+N` draws in `success`.
- `Color` is a `ThemeKey` or a string. BoxProps has `borderStyle`, `borderColor`,
  `borderDimColor` and `backgroundColor`, and no border title.
- `dimColor` draws in the theme dim colour. `Link` draws an OSC 8 span, or its text and then the
  URL in dim, so a table cell draws the link text as `Text`.
- The model of a step is `TurnStepInput.model`. Its effort is `TurnStepInput.effort`, absent for
  a model without effort. No native event carries the permission mode. `permission_mode` is on
  the classic events.
- `TurnCompleteFields.answer` is the report that a subagent delivered, and `agentId` names it.
- `$.config.list()` returns the `theme` row, so a later record can adjust to a light theme.
- The filetree status call already returns `# branch.upstream`, so the upstream name needs no
  extra git call.

Not verified: whether the engine drops colour for `NO_COLOR`, the theme keys of the engine mode
footer, and whether the desktop draws `Box` borders.

## 3. Facts about the mod API

Sources: the bundled `plugin-authoring` skill (its `reference.md` and the generated
`claude-code.d.ts` of build 2.1.293), and the docs at
<https://code.claude.com/docs/en/plugins/mods/overview.md>,
<https://code.claude.com/docs/en/plugins/mods/create.md> and
<https://code.claude.com/docs/en/plugins/mods/reference.md>.

- A mod is a folder with three files: `.claude-plugin/plugin.json`, `hooks/hooks.json`
  (`{ "modules": ["./register.tsx"] }`) and `hooks/register.tsx`, which exports
  `register(on, options)`.
- A hook has the shape `($, e, next)`. The module runs with no DOM and no Node. It reaches
  everything through `$`: `$.fs`, `$.process.run`, `$.store`, `$.state`, `$.ui`, `$.tool`,
  `$.agent`, `$.clock` and more.
- **The API is early access and changes between releases.** The generated `.d.ts` file is the
  authority, not memory. Load the `plugin-authoring` skill at the start of each session.
- The engine writes the type files into each mod's `.claude-plugin/types/` folder at each
  load. That folder is generated. Gitignore it. The basicly comments gate covers `.ts`, and
  those files hold doc comments.
- Checks: `claude plugin validate <mod>`, `claude plugin test <mod>` (`*.test.ts` with
  `claude-code/testing`) and `tsc -p <mod>`.
- Development load: `claude --plugin-dir <mod>` or `CLAUDE_CODE_PLUGIN_DIRS`.
- Sharing: `.claude-plugin/marketplace.json` at the repo root lists each mod by a relative
  `source`. The install line is `/plugin install handily-<mod> --marketplace niksavis/handily`.
- A mod can add a typed noun to `$` in `engine.create` and ship its contract as
  `types/index.d.ts`. A dependent mod lists it under `dependencies` in `plugin.json`.
- `$.fs` has no watch function. A mod cannot watch a file through `$.fs`.

API surfaces each mod needs:

| Need | API |
| --- | --- |
| Replace a tool row on screen | `ui.render` on `{ component: 'ToolUse' }`. Props: `tool_use_id`, `tool`, `input`, `isRunning`, `isErrored`, `isInterrupted`, `output?`, `onScreen?` |
| Replace a tool's result row | `ui.render` on `{ component: 'ToolResult' }`. A standalone tool row draws its result in this separate component |
| Follow Claude's tasks | `tool.call` on `TaskCreate`, `TaskUpdate`, `TodoWrite`; results carry task ids and status |
| Sidebar or band | `$.ui.open({ id, title })` with `ui.render` on `Pane`; `ui.render` on `AbovePrompt` |
| Toggle | `$.command.register` and `command.run`; per-session state in `$.state`; a `userConfig` field for the default |
| Persist across sessions | `$.store` (JSON, max 4 MiB per plugin) |
| Agents of this session | `$.agent.list()`: id, description, type, status, parentId |
| Run a CLI | `$.process.run(argv, init)`. The argv is positional. The default timeout is 30 s. Each stream is cut at 4 MiB. CLI only, not in the desktop app |
| Status line and toasts | `$.ui.status(text)`, `$.ui.toast(text)` |

## 4. The mods

### 4.1 workitems (provider)

Adds the noun `$.workitems` with a typed contract. Other mods list `handily-workitems` under
`dependencies`.

Detection:

- The provider detects the tracker at `$.session.root()` only. It does not walk up to an
  ancestor folder.
- It detects again on `classic.CwdChanged`.
- "No tracker" is its own state. It is not an error.
- One source per repo (review decision 3). The provider uses the first detected source, or
  the source that `.handily.json` names. It reports each other source as ignored.

Snapshot, published as a typed `$.state` ref:

| Field | Meaning |
| --- | --- |
| `state` | One of `ok`, `failed`, `approval-needed`, `stale`, `no-tracker`, `terminal-only` |
| `reason` | Why the state is not `ok` |
| `at` | The time of the read |
| `root` | The repo root |
| `source` | The adapter name |
| `items` | The normalized work items |

A poll that finds no change does not publish the snapshot again. It publishes only the small
`$.state` value `checked`: the snapshot `version` and the time `at` of the check. The header
age of `lines()` uses the newer of `snapshot.checkedAt` and `checked.at` when both have the same
version (handily-fwkt.2.5).

A poll sends its checks at once: the root, the time, the detection of every source and the
signature of the last source at the last root. When the root or the source changed, it checks
the new one again before it reads. An unchanged poll of a 26 MB beads file took 2 to 4 ms in a
live session, measured with a probe that times `await $.workitems.refresh()` (handily-fwkt.2.5).

Normalized work item:

| Field | Meaning |
| --- | --- |
| `key` | `<source>:<id>`, unique across sources |
| `id` | The tracker's id, for example `handily-ab12` |
| `title` | The title |
| `status` | One of `open`, `in_progress`, `blocked`, `deferred`, `closed`, `other` |
| `rawStatus` | The tracker's own status word |
| `priority` | A number when the tracker has one |
| `type` | The work type when the tracker has one |
| `assignee` | The holder when the tracker has one |
| `updatedAt` | ISO time when the tracker has one |
| `source` | The adapter name |
| `url`, `labels`, `parent` | Optional, when the tracker has them |

Refresh:

- Refresh is single-flight and has a minimum interval.
- `refresh()` returns a diff: created, updated and closed items.
- Trigger: the provider polls file mtimes with `$.clock.every`. `watchPaths` with
  `classic.FileChanged` works for a file or a folder, but never for a glob. A team
  organization's security plugin can skip `classic.SessionStart` for user mods, so the mod
  does not use `watchPaths` (probe 2).

Sources, in order of detection:

| Tracker | Detect by | Read path |
| --- | --- | --- |
| basicly | `.basicly/ledger/template.json`, or a vault file `.basicly/ledger` | `basicly tracker items --json`, one call for every open status |
| beads (`bd`), beads_rust (`br`) | `.beads/issues.jsonl` | Built-in JSONL reader; over 4 MiB, streamed through a fixed system reader with no approval |
| beans | `.beans/**/<id>--<slug>.md` | Built-in front-matter reader |
| Any other | Globs and a field map in `.handily.json` | Generic JSON, JSONL or front-matter reader |
| Any other | An entry for the repo root in `~/.config/handily/adapters.json` | CLI adapter contract |

basicly:

- The ledger holds `template.json`, `pending-<branch>.jsonl` and `snapshot.jsonl`. Files
  `events-*.jsonl` appear only after a fold. So the provider detects basicly by
  `template.json`.
- A ledger that moved to a vault is one file `.basicly/ledger` with the schema
  `basicly.tracker.frozen-ledger.v1`. The provider detects it too and reads it with the same
  command. A vault change touches no repository file, so its signature adds a step of 30 seconds
  from the provider clock, and the polls between two steps run no command (handily-ib002t).
- The provider runs this command from `PATH` (review decision 9):
  `basicly tracker items --json --status open --status in_progress --status blocked`.
  basicly 0.21.1 or later runs only the installed package for this command. An older basicly
  also runs the repo code in `.basicly/core/kit/tracker`. Every basicly command runs only after
  approval (decision F). The key is the root, the resolved `argv[0]`, the argv and the sha256 of
  every file under `.basicly/core/kit/tracker/`, in every subfolder. A second key holds the
  root, the argv and the resolved `argv[0]`. When only the kit files differ, the provider runs
  `<argv[0]> --version`, and a `basicly X.Y.Z` of 0.21.1 or later approves the read. Any other
  output, or a non-zero exit, asks again. The provider runs the recorded `argv[0]`, refuses one
  inside the repo root, and checks the approval once per read, before the call.
- Without `basicly` on `PATH`, the read fails with "basicly is not on PATH. Install it to read
  this tracker." The provider never runs the repo's `cli.py` (decision E).
- `basicly` and `basicly --version` run with `PYTHONDONTWRITEBYTECODE=1` and
  `PYTHONPYCACHEPREFIX` set to a new folder that does not exist, so no cached `.pyc` file from
  the repo runs.
- `isStdoutTruncated` makes the read fail, and the reason names it.
- basicly leaves out tombstoned records.
- Field map: `id`, `title`, `rawStatus`, `priority`, `type`, `assignee` and `updatedAt`.
- `basicly tracker items --json` prints a JSON array of items in the adapter contract shape.

beads and br:

- Fields: `id`, `title`, `status`, `priority` (0 to 4), `issue_type`, `assignee`,
  `updated_at`.
- The reader skips a line whose `_type` is not `issue`. It skips a tombstone.
- `bd` stores its data in Dolt. So `.beads/issues.jsonl` can be stale. Items from `bd` carry
  the label "possibly stale" (review decision 8).
- Over 4 MiB the engine cannot read the file. The provider then streams it through
  `$.process.spawn` with a fixed system reader: `/bin/cat <absolute path>` on Linux and macOS,
  `%SystemRoot%\System32\cmd.exe /d /c type .beads\issues.jsonl` at the root on Windows. No
  repo file can change the reader, so there is no approval and no `br` run. A reader whose real
  path is inside the root fails by name. Lines are parsed as they arrive; a line whose only
  `"status":` key is closed or tombstone is skipped before `JSON.parse`. Only items that are
  not closed are kept, so the outcome is open-only: a missing item reads as closed. The poll
  signature is the size and mtime, so an unchanged file is not read. On Dolt (`bd`) a file
  over 4 MiB fails by name and runs nothing (handily-vli6x, handily-fwkt.2.4).

beans:

- Each item is a file `.beans/**/<id>--<slug>.md`.
- A file under `archive/` is closed.
- Priority is a word. The reader maps it to a number.
- beans has no assignee.

Limits and safety:

- A file over 4 MiB makes the read fail, and the reason names it. The one exception is
  `.beads/issues.jsonl`, which the provider then streams.
- `.handily.json` globs are confined to the root by `realPath`.
- basicly needs approval (review decision 10). The provider never asks for approval when the
  session is not interactive (`!isInteractive`).
- A repo never names a command to run (decision E). The CLI adapter argv comes only from
  `~/.config/handily/adapters.json`, which the person writes. The key of an entry is the exact
  real path of the repo root, with no patterns. A clone at another path does not match.
- The consent in `adapters.json` covers the command, not one version of the code. A pull that
  changes the script runs new code with no new ask. A clone placed later at the same path
  inherits the entry. With the working folder at the root, `npx`, `python -m`, `uv run` and the
  `require` of `node` load repo code. The check that the program is outside the root covers
  only `argv[0]`.
- The provider refuses a program whose real path is inside the repo root, or whose real path
  the engine does not give. Program lookup skips a relative or empty `PATH` entry, such as `.`.
  On Windows the root comparison ignores case.
- A kit file over 4 MiB, or a covered file whose name holds a control character or is over 256
  characters, makes the read fail. A failure reason or caveat that holds a control character
  or is over 1000 characters becomes a fixed text, so a repo name is never echoed.
- The adapter `name`, `writes`, `watch` and `statusMap` keys are refused when one holds a control
  character or is over 256 characters, or when a list has more than 100 entries.
- Each reader refuses an item whose `id`, `title` or raw status holds a control character or is
  too long. Every read of a tracker file stays inside the repo root.
- `$.process.run` works only in the CLI. In the desktop app a CLI source shows the state
  `terminal-only`.

CLI adapter contract (version 1):

- The person names the command in `~/.config/handily/adapters.json`:
  `{ "<real path of the repo root>": ["prog", "args..."] }`. A repo can ship the adapter script
  and document the command. A repo `.handily.json` that names a command fails, and the reason
  names the user file and the root but never repeats the command.
- `<command> items --json` prints a JSON array of normalized work items to stdout, exit 0.
- `<command> describe --json` prints `{ "name", "version", "contract": 1, "watch": [globs],
  "writes": [argv prefixes], "statusMap": {...} }`. The provider re-reads when a file under
  `watch` changes.
- The provider refuses a contract other than the number 1, and names the value it got.
- A non-zero exit, output that was cut off or bad JSON makes the provider report the adapter
  as failed. It never guesses.

The provider also tells the other mods which paths and which CLI commands are tracker
writes. quiet-items reads that list.

### 4.2 quiet-items (mod 1)

Match:

- Hooks `tool.call` on `Bash`, `Write` and `Edit`.
- A command parser decides with an allowlist (handily-gvul). A denylist missed shapes that
  ran code, such as `$'…'`, `python3 -c'…'`, `uv run --default-index=…` and `/tmp/br`.
- A verb allow-list per tracker comes from each CLI's own help. No `basicly-tracker` binary
  exists.

| Tracker CLI | Write verbs, from |
| --- | --- |
| `br` | `br capabilities` |
| `.basicly/core/kit/tracker/cli.py` | Its help (16 write verbs) |
| `basicly tracker` | `close`, `comments add`, `create`, `dep add`, `dep remove`, `gate report`, `update` |

- A command goes quiet only when all of these hold:
  - Each segment starts with `br`, `bd` or `basicly` as a bare word, or with
    `.basicly/core/kit/tracker/cli.py`. It can also start with `python3` or `python`
    directly followed by that kit path.
  - `uv run` is not allowed. It syncs the project first, and a build backend in the tree
    can run any code.
  - Each segment is a tracker write, or `cd` with one word. `--help`, `-h` and `--dry-run`
    are not writes.
  - No `cd` comes before a segment that runs the kit path, because the relative path then
    names a script in another directory. A `cd` before `br`, `bd` or `basicly` is allowed.
  - Only `&&` joins two segments.
  - Every word is a bare word of `[A-Za-z0-9._/:=@,+%-]`, a single-quoted string, or a
    double-quoted string without `$`, a backtick or a backslash.
  - No option of `python` appears.
  - The command has at most 8192 characters. The parser does not read a longer command,
    and it gives `opaque` with reason `syntax` when a tracker name appears.
- Every other command falls back to the engine row. The parser returns `opaque` when the
  command names a tracker program or the kit path, and `none` when it names neither. A
  script such as `bash close.sh` gives `none`, because the parser cannot see inside it.
- A trailing `echo` is the one exception to the `&&` rule. It holds only allowed words, `$?`
  is the one `$` that it may hold, and no word starts with `-`. After `;` or a newline, the
  mod goes quiet only when the last output line shows `$?` as `0`. After `&&`, a plain echo
  stays quiet, because the exit status of the list is the tracker's. `br close a; echo ok`
  falls back to the engine row.

Draw:

- After `next(e)` succeeds, the mod calls `workitems.refresh()`. It stores the diff in
  `$.state`, keyed by `tool_use_id`.
- `ToolUse` and `ToolResult` render from that state. Without state they return `next(e)`.
- A call that is errored, interrupted or still running returns `next(e)`.
- One row: `work item created  handily-ab12  <title cut to N chars>  open  P2`. The verb is
  created, updated, closed or commented. N comes from `userConfig` (default 60).
- A direct `Write` or `Edit` of a tracker file draws a distinct "raw tracker edit" row
  (review decision 4).
- `ToolUse` has no `isExpanded` prop. The mod cannot see the ctrl+o expanded state.
- It never rewrites what the model reads.

Toggle:

- The toggle is per session, in `$.state` (review decision 5).
- `userConfig` holds only the default. A config write reloads the module and acts on all
  sessions.

### 4.3 task-pane (mod 2)

Historical. Replaced by 4.9, `handily-board` (decision of the person, 2026-10-13). This section
stays as the record of the design. The plugin `handily-task-pane` is removed.

- Commands come first: `/task add` and `/task rm`. The `Pane` is optional, because the mobile
  app has no `Input`.
- The mod owns the task list (user decision, 2026-10-07). A default session has no task tool:
  probe 8 found neither `TaskCreate` nor `TodoWrite` in `$.tool.list()`. The `Task*` tools
  appear only with `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, which a mod cannot set.
- At `session.start` the mod registers the model tools `task_add`, `task_update` and
  `task_list` through `$.tool.register`. It adds a system prompt section that tells the model
  to keep its plan in them. The list lives in `$.state`, so it survives a hot reload.
- The list resets on `session.end` with the reason `clear`.
- Failure mode: the model can ignore the tools. Where the variable is set, the built-in list
  also exists, and the pane does not show it.
- A `Pane` docks beside the transcript only in fullscreen mode. Unasked, it docks from 144
  columns. Once the person asks for it, it docks from 110 columns. When the person opens it,
  it docks at any width. Otherwise it draws inline, so the mod needs no `AbovePrompt` band.
- `/task pane` opens it. `userConfig` `mode`: `off`, `toggle` or `always`.
- When the person changes the list, the mod appends a note, so that the model knows. A pane
  Button that runs a tool opened no permission dialog (probe 8).
- Tasks before a session come from the tracker's open items through `workitems` (review
  decision 2). The out-of-session queue is dropped.
- No automatic replay. The person adds open items through an explicit "add N items" button.
- Optional action: promote a task to the tracker through the workitems CLI adapter.
- Risk: Claude can ignore a task added mid-turn until the turn ends.

### 4.4 session-board (mod 3)

Historical. Replaced by 4.9, `handily-board` (decision of the person, 2026-10-13). This section
stays as the record of the design. The plugin `handily-session-board` is removed.

- Main source: `claude agents --json`. It lists interactive and background sessions on
  this machine.

| Field | Meaning |
| --- | --- |
| `startedAt` | Epoch milliseconds |
| `id`, `state` | On a background row |
| `pid`, `status` | On an interactive row |
| `waitingFor` | Optional |

- `--all` adds sessions that ended.
- One call takes 0.73 s (measured three times with `/usr/bin/time`).
- Poll it every 15 s, and only while the pane is visible. One shared poll cache file holds
  the result and its age.
- Worktree and branch: `git -C <cwd> rev-parse --show-toplevel` and
  `git -C <cwd> branch --show-current`. The mod runs git only when a cwd changes.
- Time worked: the spans from `turn.start` to `turn.complete`, for sessions that run handily.
  Other sessions show the elapsed time.
- Completion estimate: completed tasks divided by all tasks, applied to the time since the
  first task. Always labelled `est.`.
  - No estimate until one task is complete.
  - No estimate for N minutes after a task is added.
- Optional extra data from sessions that run handily: the current task, task progress and the
  count of open tasks for the person, under one `$.store` key per session id. `$.store` merges
  writes per key across concurrent sessions that load the board from the same source (probe 6).
  A session started with `--plugin-dir` and an installed session do not share a store (probe
  handily-gmvyf3, Claude Code 2.1.322). The mod writes its key on task events,
  with the current session id. A key is stale when its session is absent from `claude agents`.
  The board does not read the engine's task files on disk, because their format is internal.
- `claude` on `PATH` in a desktop session is not measured (probe 8 needs the person). Until it
  is, the desktop board shows this session and its subagents only.
- This session's own subagents come from `$.agent.list()`.

### 4.5 work-status

Dropped (review decision 7).

### 4.6 item-toasts (lowest priority)

A toast when a work item changes state outside this session. It needs a rate limit.

The toast layout (approved 2026-10-27, handily-ftx0x.2) rests on the measured toast surface in
`docs/mocks.md` section 4. `$.ui.toast` takes plain text and `{ timeoutMs }` only. The box text
is 40 columns wide and shows at most 3 lines. A line break draws as a replacement mark, but a
part padded with spaces to 40 columns starts the next part on its own line.

| Line | Item change | Merged changes |
| --- | --- | --- |
| 1 | `✓ handily-ab12 closed` or `▶ handily-cd34 open → in_progress` | `3 items changed` |
| 2 | `"Draw text mocks for the mods"`, the tracker title, quoted | `✓ 2 closed  ○ 1 created` |
| 3 | A hint, only when there is one | `handily-ab12 handily-cd34 +1` |

- The marks are the approved signals: `✓` done, `○` new or open, `▶` in progress, `■` failed or
  refused, `◆` you must act. An item change takes the mark of the normalised status of its new
  state. `deferred` and `other` take `○`. The status words are the tracker's raw words.
- The title is escaped as the board quotes tracker text, and cut at a whole grapheme with `…`
  to fit its line. Any part longer than its line is cut with `…`, never wrapped into the next
  part. A part that a next part follows keeps 39 columns, so that its line ends in a space. A
  part of exactly 40 columns wraps a word onto the next line (measured on Claude Code 2.1.312,
  handily-ftx0x.2 record comment).
- `timeoutMs` is `2000 + 80` for each visible cell of all parts, at least 6000 and at most 15000.
  A toast with `■` or `◆` outside a quoted title stays at least 10000.
- A failure toast is `■ Work items unavailable`, then the first sentence of the reason, then the
  rest of the reason as the hint. A sentence end inside double quotes, such as quoted adapter
  text, does not split the reason. A recovery toast is `✓ Work items are back`, then the source
  and the open count.
- The 40-column width is `TOAST_COLUMNS` in `hooks/toast.ts`. That file is the one call site of
  `$.ui.toast` in the mod. It exports `TOAST_MARKS`, `toastText`, `toastMs` and `showToast`, and
  it measures width with the mod's copy of `width.ts`.
- `scripts/toast.test.mjs` refuses a mod with a `hooks/toast.ts` that its keeper list does not
  name, two copies that differ, and any use of the `toast` of `ui` in any other file under
  `mods/*/hooks`: a call, a `bind`, a bracket, a plain read or a destructure. `TOAST_MARKS`
  must equal the approved signal marks in `scripts/fixtures/signals.mjs`, which
  `scripts/signals.test.mjs` also reads.
- reply-view and simple-view draw their copy toasts with `showToast` (handily-ftx0x.3). A copy
  toast is `✓ Copied the plan block` or `✓ Copied the output`, then the line count, such as
  `2 lines`. A refused copy is `■ Not copied`, then the reason. A copy that throws is
  `■ Not copied`, then `the transcript shows why`, and the transcript holds the error. The texts
  are in `hooks/copy-toast.ts` of each mod. `scripts/toast.test.mjs` keeps the copies of that
  file equal, as it does for `hooks/toast.ts`.

### 4.7 agent-board (handily-cr7r)

Historical. Replaced by 4.9, `handily-board` (decision of the person, 2026-10-13). This section
stays as the record of the design. The plugin `handily-agent-board` is removed.

- Purpose: one pane that shows what each subagent of this session does. `session-board` shows
  the sessions of the machine. `agent-board` shows the subagents inside one session.
- Decision (2026-10-08, a design lane and a Codex second opinion): a new mod with its own
  `Pane`, not a second view of `session-board` and not an extension of the engine's own
  background agent view. No render component reaches the engine's task list.
- Two panes do not show at once. With both boards open, they are tabs.

Sources of a row:

| Source | Fields |
| --- | --- |
| `$.agent.list()` | `id`, `type`, `status`, `description`, `name?`, `parentId?` |
| `agent.spawn` | the result `{ model, agentId }`; the input `description`, `subagentType`, `name`, `parentAgentId` |
| `tool.call` | `agentId` in a subagent loop, none on the main loop; `tool`, `tool_use_id` and the tool's arguments |
| `turn.complete` | `agentId`, `durationMs`, `usage?` |

Facts from the live probe on Claude Code 2.1.294 (handily-v921):

- A `tool.call` of a subagent carries `agentId`. A main-loop call carries none.
- `agent.spawn` resolved with `model` and `agentId`. `agent.list` showed the Explore agent as
  `running`, then `completed`, and still listed it 90 s after the spawn. A main-loop spawn has
  no `parentId`.
- Two `agentId` values appeared in `tool.call` that `agent.list` never showed. The engine types
  say that the agents of a workflow and the own forks of the engine (compaction, memory) carry
  such ids. The consumer run of the mod saw one more, which called `AskUserQuestion`.

Design:

- Hot path: the `tool.call` hook passes a main-loop call on at once. For a subagent call it
  makes one `$.clock.now()` call and keeps the running call in memory until `next` settles.
  Memory per agent is bounded: a fixed set of fields, the calls in flight, and a target of at
  most 200 characters.
- Every hook on `session.end`, `tool.call`, `agent.spawn`, `turn.complete` and `ui.close` has a
  `.catch` that answers `next(e)`. The `next` of a `.catch` replays a settled call and does not
  run it again.
- Each `session.end` clears the rows. The types say that a `/clear` is a `session.end` with the
  reason `clear`, and that no `session.start` follows it. A resume also ends the session in the
  same process.
- The list and the drawing run only while the pane is drawn. A `$.clock.every(1000)` timer
  redraws while the pane is the shown tab, and stops when the pane closes.
- A loop that `agent.list` never names keeps its row, marked `not listed`. A spawned agent with
  no list row and no loop event gets the same mark, for example a remote workflow agent. The
  header counts these rows apart, so they do not block `all N done`.
- At most 20 rows that `agent.list` never named and that run no call stay. The row seen least
  recently goes first. A row that the list named, or a row with a call in flight, never goes.
- An agent that `agent.list` no longer shows keeps its row. When its turn ended, it stays
  `done`. When its last listed status was not an end and no turn end came, its status becomes
  `unknown` and its time stops at the last sight.

Limits:

- The rows live in the memory of the hooks module. A reload of the mod clears them.
- `agent.list` has no spawn time. An agent that the mod first saw in the list gets the time of
  that sight.
- The mod does not drop the row of an agent that `agent.list` named.

### 4.8 simple-view (handily-v921)

One row for each tool call, one `/simple` switch per session, `/simple show N` to print a
call in full, and `/simple open N` to show it in the `call` tab. The mocks are in
`docs/mocks.md`, sections 6 and 21.

Measured usage (2026-10-08, 94 local session transcripts, top level only): 13356 tool calls.
`Bash` made 11744 of them (88 percent), `Edit` 327 and `Write` 239. So the mod started with
these three tools. `Read`, `Grep` and `Glob` followed.

Generic row (handily-fwkt.8.23, 2026-10-14). The person asked for a row for every tool, with no
list of supported tools. The 6 tools above keep their rich rows. Every other tool draws one
generic row: the tool name (`server · tool` for `mcp__server__tool`), a summary of the input,
the state (`…`, `running`, `done`, `error`), and the line count of the result and the time.

- The summary is the first non-empty text of a fixed list of common field names (`title`,
  `description`, `url`, `query`, `path`, `prompt` and others, in `hooks/generic.ts`), else the
  first non-empty text value of the input. It reads any input shape, so a tool that a new
  release adds gets the row with no change to the mod.
- The line count is the count of lines of `text` in the `tool.call` answer. The API documents
  that field for every tool, while the shape of `result` changes per tool. The mod keeps it in
  `$.state` beside the time.
- An exclusion list keeps the engine row for each tool of the 2.1.300 tool table whose row you
  must read or answer. That covers questions, plans, messages and files to you, findings,
  offers and approvals, and `request_computer`, whose schema has no description. The mod README
  lists each tool and the reason.
- The tests assert what the mod returns: its row, an empty result block, or the element that
  `next(e)` gave. They do not pin the output shape of a tool, so a change of an engine-owned
  output does not break them.

The failure reason under the row (handily-d75xdi, 2026-11-17). The owner asked for clearer
signals in the main window. The reason of a failed `Bash` call (`exit N`, `refused`, `error`)
and of a refused file call moves from the end of the row to its own line under the row, in the
theme key `error`, indented two columns and cut at the row end. The row keeps the state word and
the time, so a long reason no longer pushes the time off the row. Below 60 columns the reason
wraps to at most two lines, a longer one is cut at a word with `…`, and the row keeps only
`more` (handily-z1k1cu, option B; before, the time and the buttons moved to a third line).
`exit N` names four codes dim beside the code, because they say what happened better than the
number: 126 `not executable`, 127 `command not found`, 130 `interrupted` and 143 `stopped`. A
denial keeps its reason on the row, because it is a short word of who denied it, not a failure
text.

Compact error rows and the call tab (handily-z1k1cu, decided 2026-11-19). The owner asked for
compact rows for many tool errors, and for a fold that does not move the view. The probes of
2026-11-19 on Claude Code 2.1.328 set the build:

- In Code Mode a `REPL` result that the engine stored as dispatched (`asyncDispatched` true) draws
  `dispatched #N` in place of `done`, and a `Poll` row names each event whose nonce is on the
  first line of the result, so a quoted event never counts (handily-15iquz).
- A failed call inside a REPL script renders `ToolUse` and `ToolResult` with its real tool name,
  `isErrored` true and `output` undefined (probe P1). The engine draws its own error row. So the
  `tool.call` hook keeps the error text of each failed call, keyed by `tool_use_id`, for the
  last 50 failed calls, in memory, and a session end clears it. `ToolUse` and `ToolResult` call
  one decision: the row draws the tool, its label, the state word and one reason line, and the
  result block is empty. A failed call that the mod did not keep keeps the engine row.
- Every failed `Edit`, `Write`, `Read`, `Grep`, `Glob` and generic call now draws its own row
  and reason, when the text has an error shape (`Error:`, the `<tool_use_error>` tags, or a
  kept `tool.call` answer). A text that starts with `Interrupted by user` keeps the engine row,
  because `ToolResult` carries no `isInterrupted`.
- A press on `more` never changes the height of a row. A row that grows at the bottom of a
  fullscreen transcript pushes itself up (probe P2), and the first docked pane narrows the
  transcript once (probe P6a), while a second pane opens as a tab of the same dock (P6b). So in
  fullscreen from 110 columns, or while the `call` tab is open, `more` shows the call in the
  `call` tab, which opens once and stays: no `closeOnEscape`. Below 110 columns an inline pane
  pushes the transcript up (P6c), so no pane opens and the row adds one line that names
  `/simple open N`.
- The decision asked for an in-place unfold while the view is scrolled up. No sound signal
  exists: `onScreen` gives only which rows of the row itself are visible, and `ui.press`
  carries no scroll position. So every press below 110 columns adds the line.
- A dock is in fullscreen from 110 columns, but a docked pane narrows the transcript, for example
  to 83 at 150 (probe P6a). A first build read every `Pane` render with `{ plugin: "*" }`, but
  the live check on the committed lane cc5fffe found that the board answers its own `Pane`
  without `next(e)` and stands above both mods in the chain, so that hook never heard it. Now
  each mod keeps in memory, from every render that it already hooks, the widest
  `viewport.columns` seen with `isFullscreen` true and the `viewport.rows` seen with it. A
  render with other rows starts the widest again. A press counts as docked when the transcript
  has 110 columns or more, or when the widest seen has 110 or more, the transcript is now
  narrower, and the rows are the same: a dock narrows the transcript and keeps the rows, while a
  resize usually changes the rows. The tab then joins the dock (P6b). It fails when the terminal
  is made narrower from the side only with the rows unchanged: the press opens one inline pane
  once, and later presses use the open tab. reply-view does the same for the `message` tab.
- The press handler is `pressMore(port, site, call, seat)` in `hooks/viewer.ts`. A port carries
  the engine calls, so a test or a probe command can call it.

The second press on shown (handily-nhkdgm, decided 2026-11-20). The owner asked for a toggle. A
press on `shown` while the `call` tab is the tab on show clears the call and keeps the tab open,
so the dock does not move. The row reads `more` again. `/simple close` closes the tab. A press
on a row whose call ended after the tab showed it running shows the ended call, and only the next
press clears it. The setting that expands a call inline waits for probe P8, because a mod gets no
signal that the view is scrolled up.

The output kinds of the call tab (handily-xuhjgx, decided 2026-11-20). The call tab draws grep
and rg matches, git log lines, a unified diff, JSON and markdown in a format of their own, and
any other output as plain text. The mod reads the kind from the command and the text and never
guesses: grep, git log and markdown need the command, and every line must have the shape. A
diff draws with the tokens of the mod on the terminal, and with one engine `Code` element for
each whole file on the desktop, because a cut hunk does not parse. Markdown draws with the engine
`Markdown` element. JSON keeps the number text as printed, and a level 5 deep or more is one dim
mark. A long line wraps after the last space that fits, with a dim `↳` on the next row. The
tab works on the first 60000 characters of the output only, keeps the drawn body per call, and
stops at about 12000 elements, because the engine refuses a tree of more than 20000 nodes. The
mocks are in `docs/mocks.md`, section 23.

Hand-off to other mods. The order of two plugins in the `user` tier is not in the types. In a
live check on 2.1.300 the chain was `handily-board`, `handily-reply-view`,
`handily-simple-view`, `handily-quiet-items`, then `cc-plugin-diff@builtin`. So the `ToolUse`
and `ToolResult` hook calls `next(e)` first. It draws only when the answer is the engine row
(`type: 'engine'`), and returns any other tree unchanged. A plugin above simple-view draws
before simple-view is asked. So a `handily-board` task row and a `quiet-items` row stay in
either order. The tests load an inline board in the `prepend`, `user` and `append` tiers.

Engine facts (Claude Code 2.1.294, from the generated types and two live probes):

| Fact | Consequence |
| --- | --- |
| `ToolUse` props carry no start time | The mod reads `$.clock.now()` before and after `next(e)` in `tool.call`, and keeps the time in `$.state` by `tool_use_id`. The time includes a permission wait |
| A `$.state` read while drawing subscribes the row | A `$.clock.every` of 1 s writes the running time, so the running row redraws. The timer stops when the call ends |
| An errored `Bash` output is a string `Error: Exit code N` and the stderr lines. A timeout is `Error: Exit code 143` (local transcripts, 2026-10-27) | The row shows `exit N` and the first non-empty line after it |
| A call that a `PreToolUse` hook refused has the output `Error: PreToolUse:Bash hook error: [<hook command>]: <message>`, over many lines (198 such outputs in the local transcripts, grep, 2026-10-27) | The row shows `refused` and the first line of the message, and the `call` tab shows the whole message (handily-fwkt.8.26, handily-z1k1cu). A generic row shows `error` and an empty result block. The same shape for a tool other than `Bash` is assumed, not measured |
| Other errored `Bash` outputs start with `Error:` too: a permission denial, a refusal at the permission question, a guard of the engine (local transcripts, 2026-10-27) | The row shows `error` and the first non-empty line after `Error:`. A text without `Error:` draws the engine row |
| A successful `Bash` output has no exit code | The row shows `exit 0`, or `returnCodeInterpretation` when the engine gives one |
| `bashEditDiff` holds the per-file hunks of a `Bash` call | The `ToolResult` shows one line per file with its totals. Replacing that `ToolResult` hides the engine's diff body |
| With Bash edit tracking on, a write call carries `bashEditDiff` and a read-only call carries no field. With tracking off, a write call also carries no field (live probe, handily-s43cv) | A missing field does not prove that the call changed no file. The row draws no result line, and `/simple show N` prints `File diff: not reported by the engine.` (user decision 2026-10-08, option B) |
| The `CLAUDE_CODE_BASH_EDIT_DIFF` variable wins. Else the `bashEditDiffEnabled` setting turns tracking on or off. Else tracking is on only in `auto` or `bypassPermissions` mode, behind a feature gate that the mod cannot read (read in the 2.1.294 binary) | The mod cannot tell whether tracking was on for a call. `/simple show N` prints `File diff: none.` only for a tracked `Bash` call with no changed file |
| `bashEditDiff` with `unavailable` or `skipped` means that the engine did not track the call | The row says `File changes were not tracked for this call`, and `/simple show N` prints `File diff: not tracked by the engine.` |
| An errored `Bash` output is a string, so it carries no `bashEditDiff`. A failed command can still change a file | `/simple show N` prints `File diff: not reported by the engine.` for an errored `Bash` call |
| `Edit` and `Write` outputs hold `structuredPatch` | The totals are the `+` and `-` lines of the patch. A new file counts its content. An update with no patch shows the path only |
| ctrl+o reuses the settled render | No row can expand in place, so `/simple show N` prints the call |
| The normal view folds runs of `Bash` calls into one `ToolGroup` line | While the mode is on, the mod unfolds a group whose calls are all foreground `Bash`, `Read`, `Grep` or `Glob` calls (`isExpanded: true` on `ToolGroup`), so each call draws as its own row (handily-vxxvq). Any other group stays as the engine draws it |
| `$.state.set` on another plugin's key is refused (`quiet-items owns that value and only its owner writes it`) | `/simple` cannot set the `quiet-items` mode. It switches only its own mode |
| The engine folds MCP calls too, as `Called claude-in-chrome` (live, 2.1.300) | The unfold rule also takes a group whose calls draw the generic row (handily-fwkt.8.23) |
| `next(e)` answered `{ type: 'engine', ref: 1 }` for a row that no plugin changed (live probe, 2.1.300). The types say that `ref` 0 draws the original props | The mod reads `type` only. It cannot see a plugin beneath it that only rewrites the props of the engine row |
| The engine draws no row for `ToolSearch` (live, 2.1.300) | `ToolSearch` keeps the engine row and does not keep a group folded |
| A plugin that serves its own tool and stands above simple-view answers `tool.call` without `next` (`handily-board`, live, 2.1.300) | simple-view sees no such call: `/simple show N` does not keep it, and its generic row has no time and no line count |

Defer to quiet-items:

- `handily-simple-view` lists `handily-quiet-items` under `dependencies`, so the `quiet-items`
  contract types the read of its `rows` key.
- When `quiet-items` stored rows for a call and its `mode` key is not `off`, both renders go
  to `next(e)`. quiet-items stores rows also while its mode is off, so the mod reads the mode
  (unset means on, as in quiet-items).

`/simple show` memory:

- The mod keeps the last 50 calls of the main loop in a `StateFamily` of 50 slots, and a
  `count` key that it raises with `ifVersion`.
- It cuts each part (input, output, diff) at 8000 characters.
- `/simple show N` reads the slot of call `count - N` and checks the sequence number in it, so a
  slot that a lost write left behind is not shown as the wrong call.
- `session.end` (every reason, `/clear` and resume included) raises a `generation` key and
  sets `count` to 0. Each kept call holds its generation, and each time record is keyed
  `<generation>:<tool_use_id>`, so nothing of an ended session is reachable. `$.state` has no
  delete. The slots are written over, so they stay at 50. One time record stays per `Bash` call
  and per call with the generic row, and one line count per call with the generic row.
- A call of a tool other than the 6 rich tools prints `File diff: not reported by the engine.`

### 4.9 handily-board (handily-fwkt.8.19)

- Decision of the person (2026-10-13): one plugin, `handily-board`, replaces `task-pane`,
  `agent-board` and `session-board`. It has two panes: `this session` (tasks and this session's
  agents) and `this machine` (the sessions and owner asks of the session store, handily-s3yqhr).
- Decision of the owner (2026-11-17, handily-c6yihd): the board opens one pane at a time.
  `/board` and `/board machine` open the pane asked for and close the other board pane, so one
  close from the tab closes the board. Before, both panes opened as two tabs, and closing the
  board took two closes.
- The old plugins are removed with no alias and no deprecation version. A release note tells a
  person who installed one how to uninstall it and install `handily-board`.
- The bundle `handily` lists `handily-board` in place of the three old plugins. `/handily`
  names `handily-task-pane@handily`, `handily-session-board@handily` and
  `handily-agent-board@handily` as old ids of `handily-board`, with the command that uninstalls
  each (handily-fwkt.8.19.4).
- Command: `/board`. `/board machine` shows the second pane. `/task` is dropped, because it sits
  next to the built-in `/tasks` (background jobs) in the slash menu.
- One plugin, not two, because each plugin has its own `$.store`, and a plugin opens only its own
  panes. With two plugins, the agent data of other sessions would sit in two stores, and
  `/board` could not show the machine tab.
- Facts measured in tmux on Claude Code 2.1.296:
  - A pane in a hidden tab does not draw. The read of the session store also runs only while
    its pane `isShown` (`index.d.ts`, `UiPane`).
  - A command that opens both panes gets both placed at 90 and at 120 columns in fullscreen.
  - A second `ui.open` of a hidden pane without `focus` does not bring it forward. With
    `focus: true` it does, and the pane takes the keyboard. So `/board` passes `focus` only when
    the asked tab is hidden.
- Facts measured in tmux on Claude Code 2.1.312 (handily-9uj3n.10), with a probe mod that logged
  each `ui.focus` event:
  - ctrl+x tab moves the keyboard in a cycle: from the prompt to the first pane in tab order, from
    each pane to the next, and from the last pane back to the prompt. Each pane it reaches comes
    forward.
  - After `/board`, the shown pane already holds the keyboard, because the open passed `focus`.
    Tab then reaches the Session line, the task rows and their buttons. After Esc, ctrl+x tab and
    Tab do the same.
  - ctrl+x tab pressed while the this session tab holds the keyboard gives it to the this machine
    tab. That tab draws cards with no button, so its ring holds only the engine's tab row and close
    mark. Every `ui.focus` event then named `requestId` `sessions`. This was the cause of the
    report that Tab never reached a task row. Neither tmux nor the buttons of the mods caused it.
  - The files pane behaves the same: Tab right after `/tree` reaches its agent filter.
  - Rechecked in tmux on Claude Code 2.1.312 (handily-ykphy): the hotkey `v` of the files tab fired
    right after `/tree`, and again after ctrl+x tab had cycled the keyboard to the files tab. So
    the earlier finding that `r` did not fire had the same cause: ctrl+x tab had moved the keyboard
    to another pane. Pane hotkeys fire while their pane holds the keyboard.
- Release 1 needs neither handily-fwkt.8.10 (needs you) nor handily-fwkt.8.11 (agents of other
  sessions). An agent with the status `waiting` draws as `on hold` until 8.10 proves which waits
  are the person's.
- The approved mock is `docs/mocks.md` section 8.
- The person drives the list as Claude does (handily-9uj3n). `/board done`, `/board start` and
  `/board open`, and the same buttons on an opened task, set a status through the `setStatus`
  that `task_update` uses. A change of the person no longer appends a note at once. It waits in
  `$.state` under `personChanges`, and the next prompt that enters carries one note with every
  change, as `prompt.submit` context. So the person can make many changes in one turn, and
  Claude reads them once. The cost: Claude does not see a change during the turn in which the
  person makes it, unless a task tool answer shows the list. A prompt takes the queue in one
  state update, which stores an empty queue. A prompt that is dropped or fails puts its changes
  back in front. So two prompts that overlap never tell one change twice or lose one.
- `/board clear` and `[ clear done ]` remove every done task (handily-9uj3n.2). Done tasks still
  count against the limit of 100 tasks, so the limit stays one simple rule. When the list is full
  and holds done tasks, the refusal counts them and names the remedy of the caller. The person
  gets `/board clear`. Claude and a subagent get `task_update` with the status `removed`. An
  add never removes a task to make room.
- The task header draws a bar of the done, in progress and pending tasks, with their counts,
  and `✓ all N done` with the time until the list became all done (handily-9uj3n.6). The
  activity keeps that moment as `doneAt`, set by `withClocks` with `isAllDone`. The bar of the
  header and the bar of a this machine card share `barCells` in `hooks/bar.ts`, so one rule
  splits the cells. The approved mock is `docs/mocks.md` 8.2d3.
- `task_add` takes `titles` for several tasks and `before` for a place (handily-9uj3n.5). It
  adds through `addTasks`, which checks the room for the whole batch first and then calls
  `addTask` for each title, so one bad title or a batch over the limit adds nothing. A batch of
  more than one task draws one transcript row of the kind `addedMany` (handily-lqssg). The row
  shows `Tasks`, the ids, `added`, `before N` when the call names a place, and the titles joined
  with a middle dot: `Tasks 3, 4 added  Write the mocks · Ask the person`. The titles are cut at
  the end, and `+N` counts the titles that are not shown. The head is never cut. Two ids read
  as `3, 4`, and three or more consecutive ids read as a range, `3-7`, as the orchestrator
  decided. Ids that are not consecutive are listed and cut with `+N`. The `/board` replies use
  `idsText` and write two consecutive ids as `1-2`, but the row lists them as `1, 2`. A refused
  batch draws the error row of Claude Code.
- `/board edit` gives a task a new title (handily-9uj3n.4). It uses `titleRefusal`, the title
  rule of `addTask`, so an add and an edit refuse the same titles. The task keeps its author: a
  task of Claude stays quoted as data in the list, also after the person gives it a new title.
- `task_update` takes `id`, and `status`, `title` or both (handily-kwl9m1). Before, it took
  only a status, and an agent that sent a title got the refusal of Claude Code that the tool does
  not declare `title`. The new title uses `titleRefusal` and `setTitle`, as `/board edit` does.
  The task keeps its id, its status and its place. A call with neither field, or with `title` and
  the status `removed`, is refused with the correct form. A rename draws a row of the kind
  `renamed`.
- Each task tool description ends with `It takes:` and the fields of its input schema in order,
  with `(required)` after a required field, or `It takes no fields.` (handily-kwl9m1).
  `fieldsSentence` builds the sentence from the schema of each of the six task tools, so the
  description cannot name a field that the schema does not declare. `finding_add` is not a task
  tool and has no sentence. The six descriptions grew from 3166 to 3553 characters, measured from
  the registered descriptions in the test kit: 288 for the sentences and 99 for the new
  `task_update` text. That is about 97 tokens, assumed at 4 characters for each token.
- The default board has no button in a task row and no add field, because each row cost one more
  press function and nobody used them (2026-12-23, handily-evtoev). `[ rm ]` is in the opened row,
  and `taskButtons` set to `row` brings both back. More than six open tasks fold to five and one
  button with the rest. With 100 tasks and four questions the board had 150 press functions, and
  now has 20 (measured). At rest it draws about once a minute and not 6 times.
- Every task row had `[ rm ]` at first, and `/board mv` places a task before another task or at an
  end of the list (handily-9uj3n.3). `/board mv` and `task_move` share `moveTask`, which now also
  takes the end of the list. Claude Code keeps the focus ring at the same index when a pane draws
  again (measured on 2.1.300). So the key of an `up` or `down` button holds the place of its task,
  and after a move the mod calls `$.ui.focus` with the key at the new place. That key exists only
  in the next drawing, so the engine waits for it and moves the focus after the draw. This rests
  on the documented wait of `$.ui.focus`. It is tested through the requested key only. A tmux
  check on 2.1.311 could not reach the task buttons (Tab cycled only the tab row and the close
  mark), so no live check has confirmed it.

#### The Session line, the checks and the agent states (handily-xsjad)

The person approved the design on 2026-10-27 (handily-xsjad.2). The approved mock is
`docs/mocks.md` section 8.10. The board draws a number only when an engine event or an engine
call reports it. The event names and fields come from the generated `index.d.ts` that Claude Code
2.1.300 wrote.

References: claude-flightdeck (github.com/scasella/claude-flightdeck) at commit `f9c3c523`, MIT
licence, by Stephen Casella. claude-agent-flow (github.com/Charlie0113-T/claude-agent-flow) at
commit `76ef8fb`, Apache-2.0 licence, by Charles Tao. handily only read them. It copies no code
from them and adds no dependency.

The engine event behind each number:

| Number on the board | Engine source |
| --- | --- |
| `ctx 62%`, `context 124k of 200k` | `session.measure`: `context.percent`, `context.tokens` and `context.window` |
| `$4.18` | `session.measure`: `cost.usd`, the total of the session |
| `turn +$0.31`, `last +$0.62` | `session.measure`: the growth of `cost.usd` since `turn.start` |
| `last turn 3m` | `turn.start` and `turn.complete` |
| `limits 5h 31% · 7d 13%`, `resets 5h in 2h` | `session.measure`: `rateLimits`, each with `kind`, `percentUsed` and `resetsAt` |
| `full ~1h`, `pace 5h full ~1h` | the readings of `rateLimits` over time, under "A pace for the usage limits" below |
| `ctx 48k · out 6.1k` on an agent | `turn.step`: `usage` of the last step with that `agentId`. Input tokens of all three kinds, and `output_tokens` |
| `stopped at max_tokens` | `turn.step`: `stopReason` |
| `checks 25 · 8 allowed · 16 asked · 1 denied` | `tool.check`: `decision`, with `tool`, `input` and `agentId` |
| `slow 45s`, `3 edits`, `0 errors` | `tool.call`: the time until `next(e)` settles, the count of edit calls, and `isError` |
| `quiet 3m` | the time since the last `turn.step`, `tool.check` or `tool.call` with the `agentId` of the agent |
| `needs you`, `◆ 1 waits`, the notice | `tool.check`: `decision` `ask` with `tool_use_id`, and no `tool_decision` record with that `tool_use_id` on `telemetry.log` to `collector` within 3 s |
| `failed`, `running`, `2 agents spawned` | `$.agent.list()`: `status` |
| `1 compaction` | `session.compact` |

The numbers that the engine does not give:

- No cost for each agent. `cost.usd` is the total of the session. `turn.step` gives tokens, not
  dollars, and the board does not price tokens.
- No context percent for an agent. `turn.step` gives no context window, so an agent row shows
  tokens only.
- No percent of the compaction window on the Session line. `session.measure` never carries the
  breakdown, and only the breakdown measures against the compaction window. The context parts of
  handily-u2exd show such a percent for each part, from a breakdown that the board asks for. The
  next section describes it.
- No sure signal that a permission dialog is open. A `tool.check` answer of `ask` is a verdict,
  and a classifier or a host can answer it with no dialog. The handily-xsjad.1 probe measured
  this on Claude Code 2.1.312 in tmux, with a subagent Bash call:
  - In the default mode, `tool.check` answered `ask` with the agent id and the tool use id. The
    dialog showed, and the `tool.call` of the same id ended 11 s later, after the approval.
  - `classic.PermissionRequest` never reached the probe. Claude Code said that the organisation
    plugin `cc-plugin-sec-default` runs first and sends the event on. `classic.Notification`
    recorded nothing.
  - While the dialog waited, `$.agent.list()` reported the agent as `running`, not `waiting`.
  - In auto mode, `tool.check` also answered `ask`, and the classifier settled the ask with no
    dialog. That quick call ended about 0.6 s later. The end of a call is not the time of the
    decision, because an allowed call ends only after it ran.
  - With the files pane given the keyboard by ctrl+x tab, the hotkey `r` did not fire. So the
    hotkeys `s` and `c` are not adopted, and section 8.7 holds. The recheck of handily-ykphy found
    that ctrl+x tab had moved the keyboard to another pane, and that pane hotkeys do fire. Adopting
    `s` and `c` is now a design choice, not a limit of the engine.

  The handily-bc7hqa probe found the decision on Claude Code 2.1.318 on 2026-11-04. When the
  dialog or the classifier settles an ask, the engine logs the record `tool_decision` on
  `telemetry.log` to `collector`. The record needs no telemetry setting, and it carries the
  attributes `tool_use_id`, `decision`, `source` and `permission_mode`. Then the tool runs.
  - In the default mode the record came 11 ms after the approval, with `decision` `accept` and
    `source` `user_temporary`. The dialog had been open for 5 s.
  - In auto mode the record came 0.4 s after the check, with `source` `config`.

  So the board forgets an ask at its `tool_decision` record, not at the end of the call. The
  hook passes every record on unchanged. An `ask` with no decision after 3 s is the only sign of
  a waiting person.
- No cost and no context where the host gives no usage. Then the Session line reads
  `no context or cost on this host` and draws no number.

The named thresholds:

| Name | Value | Effect |
| --- | --- | --- |
| `CONTEXT_HIGH` | 80 (percent) | From this context percent, the board adds `high` in the warning colour |
| `SLOW_CALL_MS` | 30000 | A call of an agent that runs longer makes the agent `slow` |
| `QUIET_MS` | 120000 | A running agent with no event for this time is `quiet` |
| `LANES_FROM` | body 80 | From this body width, the agent rows have a `ctx` column and a lane |
| `CHECKS_KEPT` | 20 | The board keeps the last 20 checks. `[ last 5 checks ]` shows 5 of them |
| `STALLED_AFTER_MS` | 900000 (15 minutes) | A task whose current run in progress is longer draws its time as `stalled 16m` in the warning colour (handily-9uj3n.6, handily-y8t3v). The clock keeps `runAt`, the start of the current run |

#### Plan tasks, tasks for you and the band (handily-9uj3n.7, .8 and .9)

The person approved the mocks on 2026-10-29, with every recommended answer of the designer. The
approved mocks are `docs/mocks.md` 8.11 (plan tasks), 8.12 (tasks for you) and 8.13 (the band).
Line numbers below are of the `index.d.ts` that Claude Code 2.1.312 wrote.

Decisions of the person (2026-10-29):

1. The sections are numbered 8.11, 8.12 and 8.13. A line in 8.0 says that the margin tags `8.10`
   and `8.11` name handily-fwkt records, not sections.
2. The tasks of an approved plan have the author `claude`. Claude wrote the steps and does them.
   With the author `person`, every row would read `You:` and look like work for the person. The
   note says that the person added them.
3. The band shows the plan offer while an approved plan waits (8.13f). The person approves the
   plan at the prompt, so the band is where they look, and the keyboard reaches it.
4. The setting `band` in `userConfig` takes `on` (the default) or `off`. The engine collapse of
   the band lasts only for the session.
5. The band shows whenever the this session tab is not shown: `isShown` false, and also a tab
   that waits undrawn (`isPlaced` false). The person cannot see the tasks in those states.
6. The tasks for you on a this machine card (8.12l) are built in a later record, handily-nvtbc.
   The store key of a session holds `openForYou`, the count of its open tasks for the person. A
   count over 0 makes the session need you, by the same rule as a permission wait.
7. The answers that Claude received fold under `[ +N closed ]`. They count against the limit
   of 100 tasks, and `[ clear done ]` and `/board clear` remove them, as done tasks.
8. The steps of a plan are the items of the first top-level numbered list with at least 2
   items. The block shows the count and the first two steps, so a wrong pick shows before the
   press. A list under a heading named "Steps" was the rejected choice, because it is fragile.
9. After the approval, when Claude adds tasks with `task_add`, the button stays and a warning
   line says that the steps may repeat (8.11f). The board never removes a repeat by itself.
10. An answer or a reject reason has at most 4000 characters and can have line feeds
    (handily-htdnl7). The control and bidi rules of `titleRefusal` refuse every other control
    character by name.
11. The engine field shows only part of a long answer, so `[ write in prompt box ]` puts
    `/board answer N` and the typed text in the prompt box (handily-269q4g). It replaces no draft,
    because a command works only at the start of the prompt. Measured on Claude Code 2.1.336: the
    prompt box shows a fill of 9997 characters whole and folds one of 10017. A folded fill of
    50046 characters reaches the command whole. A long paste folds too, and the same paste a
    second time shows its text.

The band reads `stalled` before a stalled time since handily-crupjy.2. The pane task row reads
the same word since handily-y8t3v. Both take it from `runTime` in `hooks/activity.ts`.

Source of an approved plan (handily-9uj3n.7):

- The plan text arrives in the tool result, not in the input.
  `BuiltinToolInputs.ExitPlanMode` holds only the deprecated `allowedPrompts`.
  `BuiltinToolResults.ExitPlanMode` (`claude-code-tools/index.d.ts`) holds `plan: string | null`,
  `isAgent`, `filePath`, `planWasEdited`, `awaitingLeaderApproval` and `requestId`.
- The board hooks `tool.call` on `ExitPlanMode` and awaits `next(e)`, which runs the approval
  dialog. A result that is not an error and not a deny, from the main loop (no `agentId`), that
  is an object with a string `plan`, `isAgent` false and `awaitingLeaderApproval` not true, is an
  approved plan. When the person edits the plan, the result carries the edited text.
- Measured on Claude Code 2.1.312, interactive, in plan mode (handily-9uj3n.7 probe):
  - Approved: the tool result has no error. Its record is
    `{"plan": "1. Create a.txt\n2. Create b.txt\n3. Create c.txt\n", "isAgent": false, "filePath": …}`.
  - Rejected, with "Tell Claude what to change" or with Esc: the tool result is an error. Its
    text starts `The user doesn't want to proceed with this tool use.`, and its record is the
    string `User rejected tool use`, with no `plan` field.
  - So an errored call or a result that is not an object gets no offer. The tests use these
    shapes as fixtures.
- A fallback source carries only a path: `prompt.attachment` with `plan_mode_exit` gives
  `planFilePath` and `hasPlan`. The board does not use it.
- The transcript button goes on the `ToolResult` row of the call. `ui.render` allows "return it,
  wrap it", so the board draws `next(e)` and its line under it. The `UiFocusComponent` is
  `'Pane' | 'AbovePrompt'`, so a terminal person can only click the transcript button. The
  keyboard paths are the Plan block of the pane, the band and `/board plan`.
- A toast cannot hold a button: the `ui.toast` argument is `{ text, timeoutMs }`.
- Claude often goes on in the same turn after the approval and can call `task_add` itself. The
  warning of decision 9 covers that.

Tasks for you (handily-9uj3n.8):

- A task for the person is a task of the shared list with `for: 'person'` and a `kind` (`do`,
  `answer` or `decide`). It shares the ids and the limit of 100 tasks. The Tasks section, its
  header and the band count only the other tasks.
- The result of the person (`done`, `answered`, `chose` or `rejected`) is kept on the task, with
  `isSent` false. The next prompt that enters marks every unsent result as sent in one state
  update, and carries one note with the list changes of 8.6 and the answers. A prompt that is
  dropped or fails marks them unsent again. `[ undo ]` and `/board undo` clear an unsent result
  in one update of the list, so an undo never races a prompt. This differs from the designer's
  sketch, which queued each result in `personChanges`. There an undo had to change two state
  keys, and a prompt between the two writes could send an answer that the person had undone.
- `task_close` is the one path for Claude to close or withdraw a task for the person
  (handily-fybumg, mocks 20). `task_update` refuses every status on a task for the person, and
  the status `removed` names `task_close` with `not_needed`. `task_move` refuses a task for
  the person.
- A new title for a task for the person is refused by name (handily-kwl9m1, option A): close it
  with `task_close` how `not_needed` and assign the new text with `task_assign`. The person then
  sees the old task closed and the new one. A tool that changes the text of an open task under
  the eyes of the person (option B) would need a change mark and a note, and a seventh tool.
  `task_add` and `task_move` also refuse a task for the person as `before`, because its place is
  the order of the asks.
- `task_close` takes `how`: `claude_did` (only for `do`), `person_did` with the words of
  the person in `said`, or `not_needed`. Claude never closes an answer or decide task by its
  own choice. The result keeps `by`, `how`, `note` and `said`, and the row says who closed
  the task. A result of Claude is sent at once, so the note of the next prompt leaves it out.
- `person_did` checks `said` literally against the prompts of the person: at most 20, of
  origin `composer` or `bridge`, kept in memory only, since the oldest open task for the
  person. A said that no prompt holds is refused by name. A model can still invent a close, but
  it cannot invent the words of the person. The check is a guard against a mistake, not a gate.
- An `option` counts only when a whole prompt of the person is its number, its full text, its
  short word before the first colon, or `go`, `yes` or `ok` for the recommended option
  (handily-feasvo). One rule holds for every decide task, because a list of the words that mark an
  approval always has a gap. Before, `I forgot` held the option `go`.
- Each kept prompt holds the ids of the decide and answer tasks that were open when the person
  sent it (handily-mk07xa). A short reply counts only for a task that was alone in that list. The
  count at the close is not enough: Claude could close one of two tasks, and the old `go` then
  approved the other one. A task that opens again keeps the time of its last close, and a reply
  from before that time does not count.
- `person_did` on a decide task takes `said` without `option` (handily-yv34jx). The words are then
  the answer, with the verb `answered`. They never count as a chosen option or as an approval, and
  the decision log leaves them out. A refused option names this way to close the task.
- A close of a task that the person closed, before the next prompt sent the result, gives
  Claude the result once, changes nothing, and marks the result as sent (review of 2026-10-29).
  A refused close was the other choice. It would block Claude on a task that it no longer needs,
  and Claude would still not have the words.
- The rows that Claude closed fold only on a prompt that the person types, so the person sees
  each close. `[ reopen ]` and `/board reopen` open such a task again, and the next prompt
  tells Claude once. Nothing sets `isWithdrawn` any more. The board still draws and drops a
  row that an earlier version marked so.
- `task_assign` and `task_list` do not count as a plan update for the plan warning, because
  they do not change the own list of Claude. Only the own tasks count for the empty-list note,
  the task list row, the `Tasks` header and the band.
- `task_assign` refuses a call from a subagent, because a subagent has its own list, which the
  person does not see.

The band (handily-9uj3n.9):

- `AbovePrompt` has `hasSurvey` ("a hook yields to it"), `isWorking`, `maxRows`, `bodyColumns`
  and `view`. `bodyColumns` is the width of the column less the 5 columns of the engine's `[-]`.
  The band is raised on the terminal and desktop surfaces only. From Claude Code 2.1.323 it is
  also raised on mobile.
- From Claude Code 2.1.323 the engine asks `AbovePrompt` once for each plugin that hooks it, and
  `e.plugin` names that plugin. `plugin` is a default matcher key, so a hook that does not name
  it hears the rows of its own plugin only. The new `AbovePromptList` stacks the rows of all the
  plugins in a column. So the band of another mod is its own row and never comes from the
  `next(e)` of the board. Up to 2.1.322 the band is one chain over all the plugins.
- Hooks of one event nest by tier: `prepend`, `user`, `append`, `builtin`, `core`. The types do
  not give the order of two user plugins.
- A bare digit typed into an empty prompt presses a band Button that has a `hotkey`. So the band
  button has no hotkey, and a test checks it.
- The yield rule: the board returns `next(e)` when the setting is off, a survey holds the band,
  the this session tab is shown or nothing waits and no agent row shows. Otherwise it awaits
  `next(e)`. Only an engine
  element (`{ type: 'engine' }`) beneath gets the board's line. Any other drawing beneath is
  returned unchanged, so the board never covers another band mod. On 2.1.323 a drawing beneath
  the board comes from a hook that names `plugin: 'handily-board'` or `plugin: '*'`, and the
  band of another mod draws in its own row of the same band. The yield test registers its drawing
  both ways, so it sits beneath the board on 2.1.322 and on 2.1.323 (handily-fuqm8v).
- A call of a plugin on its own `$.ui.open` or `$.ui.close` runs only the hooks beneath it, so
  the board never sees its own opens. The board counts each open and close of its panes in the
  state key `paneChanges`. Only the band reads that key, so a change draws the band again and
  not the pane.
- The band checks its times every 10 seconds while it shows a task in progress or an agent row,
  and draws again when a shown time changed (handily-evtoev), so its times move and a stalled time
  reads `stalled 16m` in the warning colour after 15 minutes. While it shows neither, it runs no
  timer (review of 2026-10-29).
- The engine raises no event when the person switches tabs: no `ui.*` event names a tab, and
  `isShown` is read only through `$.ui.panes()`. So the band follows what the board can see. A
  render of the this session pane or of the this machine pane after a switch counts a pane
  change at once. A switch from the this session tab to the tab of another plugin shows the band
  at the next tick of the redraw of the board panes, so within 10 seconds. This bound is
  measured in the test kit only.

Probes that are still open, each with a safe path in the code:

- What `next(e)` returns in an `AbovePrompt` render when no hook beneath draws. The test kit
  of Claude Code 2.1.312 has no drawing of its own: a mount with no test hook beneath fails with
  `no implementation for ui.render`. So the tests answer with an engine element, as the
  transcript row tests do. The test kits of 2.1.322 and 2.1.323 answer `{ type: 'engine', ref:
  1 }` (a probe mod in `claude plugin test`, 2026-11-13). If the live engine returns another
  shape, the board yields and draws no band.
- The order of two user plugins on the band, up to Claude Code 2.1.322. Two band mods that each
  yield to the other draw nothing. A second dummy band plugin in tmux can measure it. On
  2.1.323 the engine stacks one row for each plugin, so neither band yields to the other.

Repairs of the plan offer (review of 2026-10-29):

- A step that is empty after the markdown marks are removed, such as an image or an empty
  check box, is no step and does not count toward the 2 items.
- The warning about tasks that Claude added after the approval counts only the own tasks of
  Claude, so a task for the person raises no warning.
- A press locks the plan with the time of the press (`lockedAt`). A lock older than 10 seconds
  is free, so a write that fails or a reload between the lock and the result cannot keep the
  plan "being added" for ever.

Failure modes:

- Claude never reads the new tasks in the turn of the approval. It sees them at the next prompt,
  or when it calls `task_list`. The other task tools answer with the changed task only.
- Plan text is model text. A step can imitate an author or hold a bidi character. A step goes
  through the rule of `titleRefusal`, and what the model reads quotes it with `JSON.stringify`.
  The answers of the person are quoted too.
- A keyboard person cannot press the transcript button. The pane, the band and `/board plan` are
  the keyboard paths, and the README says so.
- On the band and on the pane task row, the word `stalled` names a stalled time, so `NO_COLOR`
  and a red and green colour blindness keep it (handily-y8t3v).
- On the mobile app there is no band and no Input. An answer goes through `/board answer`, and
  the row says so (8.12k).
- With `-p` nothing draws. The tools and the notes still work, so Claude can assign a task that
  nobody sees.
- Undo after the answer was sent is impossible, and the button is gone. A person who answered
  wrongly tells Claude in the prompt.

#### The agent strip in the band (handily-crupjy.2)

The owner approved the mocks and the 8 recommended answers on 2026-11-10. The approved mocks are
`docs/mocks.md` section 16.

- The band reads the same agent rows as the pane (`agentView`, then the steps and the stalls). A
  row shows in the strip by its group, in this order: needs you, failed, done (with killed), then
  running (with asked, on hold, pending, idle and a not listed agent with a call in flight).
  Inside a group, the order is by spawn time.
- A done row (with killed) stays after `$.agent.list()` stops listing its agent. It leaves the
  band at the next prompt that the person sends. A done row of an agent that ended before that
  prompt does not show, also while Claude Code still lists the agent (handily-crupjy.3).
- A failed row stays after the next prompt and after the list drops its agent. It leaves the band
  when the this session tab draws, or when the person runs `/board` with no argument
  (handily-crupjy.3).
- The marks are `isAnswerSeen` and `isFailureSeen` on each stored agent in `$.state` `agents`. A
  person prompt marks each ended done or killed agent. The this session tab and `/board` mark
  each failed agent. A new run or a new turn end of the agent clears both marks, so a resumed
  agent shows its next end. `/clear` empties `agents`, and with it the marks. `stripGroup` in
  `hooks/band.ts` is the one rule that reads them.
- An agent in the `not listed` state with no call in flight still shows no row.
- The band shows at most 3 agent rows and a fold button for the rest. When `maxRows` is too small,
  running rows drop first, and a needs-you row never drops.
- With no open task, no task for the person and no plan offer, the head line reads
  `Agents  N · no open task` with `[ board ]`.
- The `open` button of a needs-you or a running row runs `/tasks`, as the pane does. On a failed or
  a done row, it adds the agent row (and the ended fold for a done row) to `expanded` and opens
  the this session tab. The fold button opens the this session tab.
- A change of an agent group or state word draws at once, because the band reads the agents state
  while it draws. The tool, the ctx, the stall time and the age of a row whose state did not
  change come from the rows kept at the last 10 second tick. So they change on the tick only.
- Every text from an agent or a tool target goes through `escaped`: the name, the tool and its
  target, the answer line and the plan step.

#### Waiting on background work (handily-uht4tq)

The owner asked on 2026-11-16 for a clear mark of idle, working and waiting, because a session
that waits on a CI build looks idle in the terminal. The approved mocks are `docs/mocks.md`
section 18. Owner decisions of 2026-11-16: the waiting colour is the theme key `suggestion`; the
status line carries waiting under the setting `attention`; the band, the status line, the
Session head and the this machine cards show it.

- Probe of 2026-11-16 on Claude Code 2.1.325, under the organisation security plugin: the
  function hook `classic.Stop` at the end of a turn that started `sleep 90` in the background
  received `background_tasks` with the shell and `session_crons` empty. When the shell ended,
  the engine woke a turn, and its Stop reported both lists empty.
- The board extends its one `classic.Stop` hook; the engine refuses a second hook on one event.
  It reads only a Stop with no `agent_id`. `hooks/background.ts` holds the rule: waiting when a
  list is not empty, idle when both are empty, no turn when a list is missing. A main
  `turn.start` sets no turn, and `vitals.isTurnRunning` draws working on top; a subagent turn
  changes nothing, also in the published entry. `/clear` and a resume reset to no turn until the
  next Stop. A new session reads idle before its first Stop: `session.start` sets it, and a
  classic SessionStart with the source `resume`, `clear` or `fork` takes it back, because the
  survival of background work across them is not measured (council of 2026-11-16).
- Claude Code 2.1.325 sends no Stop for a turn interrupted with Esc (measured live on
  2026-11-16). When a main `turn.complete` has the reason `aborted` and no Stop came after its
  `turn.start`, the board restores the waiting state that held before that turn, with its items
  and first seen times. The next Stop or main turn start ends it.
- Every `session.end` stops the waiting timer and publishes no background.
- The age counts from the Stop that first reported the oldest item. The board keeps the first
  time of each task or cron id across Stops, so a woken turn does not reset a long CI watch.
- After 30 minutes with no turn, the age gets `?` and the line adds `not seen since 40m`. The
  board never clears waiting by itself.
- A 10 second timer runs while the session waits and redraws and refreshes the status line, so
  the age moves with no tab and no band.
- Until handily-s3yqhr, the session entry `session:<id>` kept `background` for the this machine
  cards. The reader of the session store replaced the entry, so the this machine tab no longer
  shows waiting.
- The glyph role `waiting` is `◷` (U+25F7) in the plain set and nf-cod-watch (U+EB7C) in the nerd
  set. The code point was checked against the codicon CSS that ships with VS Code extensions on
  this machine, where seven known roles match; it was not checked against nerd-fonts
  `glyphnames.json`, nor measured live in a terminal.

#### Context parts and a trend (handily-u2exd)

The person approved the design on 2026-10-29, with every recommended answer of the designer. The
approved mock is `docs/mocks.md` section 8.14. Line numbers below are of the `index.d.ts` that
Claude Code 2.1.312 wrote.

References: glowup and claude-flightdeck (github.com/scasella/claude-flightdeck), both MIT. The
survey of github.com/karanb192/awesome-claude-code-mods found them on 2026-10-28. handily only
read them. It copies no code from them and adds no dependency.

Decisions of the person (2026-10-29):

1. The breakdown is `summary`, not `full`. `summary` is a local estimate and sends no request
   (`ContextBreakdownDetail`, `:2153`). The parts say `estimated; /context counts exactly`.
2. The parts show on a press of `[ context parts ]`, not always. The details stay short, and the
   call stays rare.
3. The turns left come from the mean growth of the last 5 main turns, shown with `~`. One large
   turn does not swing the count.
4. The rows carry the names of the engine. The code branches on `kind` (`ContextCategoryKind`,
   `:2192`), never on the name, because a name can change between releases.

The engine source of each new number:

| Number on the board | Engine source |
| --- | --- |
| `trend ▁▂▂▃▄▅▅▆`, `8 turns` | `context.tokens` and `context.window` of `session.measure` (`:11814`): the last fresh context measure of each answered `turn.complete` of the main loop (`:4621`) |
| `+6k a turn` | the mean growth of the last 5 readings of the trend |
| `auto-compact at 167k` | `autoCompactThreshold` of the breakdown (`:11587`) |
| `auto-compact is off` | `isAutoCompactEnabled` of the breakdown (`:11591`) is false, or no threshold |
| `in ~7 turns` | the threshold less the last reading, divided by the mean growth; above 99 it reads `in over 99 turns` |
| `Messages 71k 36%` | a breakdown row of `kind` `used` (`ContextCategory`, `:2159`): `name`, `tokens`, and `tokens` over `rawMaxTokens` |
| `free 43k`, `compact buffer 33k`, `on demand 20k` | the rows of `kind` `free`, `buffer` and `deferred` |
| `1 compaction` and the restart of the trend | `session.compact` (`:4533`) of the main conversation, not skipped and not a `precompute` |

- **The breakdown.** `$.session.usage({ breakdown: 'summary' })` (`:2906`) gives
  `context.breakdown` (`SessionContextBreakdown`, `:11525`, and `:11633`). The board asks for it
  when the person opens the details or presses `[ context parts ]`, at each main turn end while a
  shown board pane shows the open details, and for `/board stats`. It never asks while the board
  is closed or the details are, and it starts no timer. When a board draws open details with no
  count yet, or with a count older than the last main turn end or compaction, it asks once. A
  reply with no breakdown reads `no breakdown on this host`. A rejected call reads
  `parts failed; /context shows them`, and the log row names the cause.
- **The trend.** The board keeps at most 20 readings in `$.state` under the key `trend`, so a hot
  reload keeps them. A reading is a fresh context measure, one for each main turn. A measure
  during a turn is kept, and the turn end makes the last one a reading. When a turn ends with no
  fresh measure, the next measure before the next turn starts is its reading. The live check of
  2026-10-29 on Claude Code 2.1.312 suggests that the measure comes after `turn.complete`. A
  measure after the turn end also replaces the reading of that turn. A turn with no fresh
  measure, such as an aborted turn, adds no reading. A compaction empties the trend and the kept
  measure. `/clear` and a resume empty the trend.
- **Two windows.** The breakdown counts against the compaction window (`rawMaxTokens`), and
  `context.tokens` counts against the window of the model. So the turns left are approximate,
  and they show `~`. The bars use the window of the model, the same as the `ctx` percent.

The named constants:

| Name | Value | Effect |
| --- | --- | --- |
| `TREND_TURNS` | 20 | The trend keeps the readings of the last 20 main turns |
| `PACE_TURNS` | 5 | The growth is the mean of the last 5 main turns |
| `PARTS_SHOWN` | 7 | The parts show 7 lines before `[ +1 more part ]` |
| `SOON_TURNS` | 2 | From 2 turns left, the line says `soon` in the warning colour |
| `BREAKDOWN_DETAIL` | `summary` | The breakdown is a local estimate |

#### A pace for the usage limits (handily-cver9)

The orchestrator approved the design on 2026-11-12, and the owner confirmed the two open answers.
The approved mock is `docs/mocks.md` section 8.15.

Reference: limit-watch (MIT). The survey of github.com/karanb192/awesome-claude-code-mods found
it on 2026-10-28. handily only read it. It copies no code and adds no dependency.

Known limit: the engine store has no compare-and-set. Two sessions that pass the read-back at the
same time both show the toast.

The engine source of each new number:

| Number on the board | Engine source |
| --- | --- |
| `full ~1h` on the Session line | `rateLimits` of `session.measure` and of `$.session.usage()`: `percentUsed` and `resetsAt` of each limit, kept as readings with the time of `$.clock` |
| `pace 5h full ~1h · 7d no growth` | the same readings |
| `◆ 5h limit at 80%` | `percentUsed` of the limit, and the store key of the limit kind |

- **Readings.** `hooks/pace.ts` keeps the readings of each limit kind in the vitals, at most 60.
  A reading less than 1 minute after the reading before the last replaces the last. A new reset
  time or a lower percent starts the readings again. A reset time that moves by 10 minutes or
  less is the same cycle. `/clear` keeps the readings, because the limits are the same for every
  session.
- **Projection.** The rise from the first kept reading to the last, over the time between them,
  projects 100 percent from the last reading. The Session line shows `full ~1h` only when that
  time comes before the reset. It shows nothing with fewer than 2 readings, less than 15 minutes
  of readings, flat or falling use, a last reading over 30 minutes old, no reset time, or a limit
  at 100 percent. A projected time that passed with no new reading shows no projection, and the
  details name the age of the last reading. With no limits, the details read
  `limits: none reported`. No number is invented.
- **Warnings.** `hooks/limit-warn.ts` warns once for each level, 80 and 95 percent, in each cycle
  of a limit. A jump past both levels warns only at 95. The store key `limit-warned:<kind>`, such
  as `limit-warned:five_hour`, holds `{ v: 1, kind, cycle, level, at, by }`. `cycle` is the reset
  time or null, and `by` is the session id. A session reads the key. When the key holds the same
  cycle at the same level or higher, it does nothing. Otherwise it writes the key, waits a random
  200 to 800 ms on `$.clock`, and reads the key back. It shows the toast only if `by` is still its
  own id. The first session that claims the key shows the toast. The session also keeps the last
  level that it warned, and it checks one limit kind at a time, so one session never warns twice
  for one level.
- **Stale keys.** A key is stale when its cycle is past, its cycle is more than 10 minutes from the
  reset time of the limit, or the board cannot read its `v`. With no reset time, a fall of 20
  points or more below the warned level starts a new cycle. The board deletes a stale key when it
  reads it, and at session start it deletes each key with a past cycle or a `v` it cannot read.
- **Past resets.** A limit whose reset time is past, or does not parse, shows no toast and
  reads or deletes no key, so it never deletes the key of a new cycle.
- **Failures.** A store call that fails logs to the debug log and shows no toast.
- **Kinds.** The board warns only for a kind of lowercase letters, digits and `_`, at most 40
  characters, because the kind becomes part of a store key.

The named constants, all in `hooks/pace.ts`:

| Name | Value | Effect |
| --- | --- | --- |
| `PACE_SPAN_MS` | 900000 (15 minutes) | The readings must span this time before a projection shows |
| `PACE_STALE_MS` | 1800000 (30 minutes) | A last reading older than this shows no projection |
| `READING_STEP_MS` | 60000 | A reading closer than this to the reading before the last replaces the last |
| `READINGS_KEPT` | 60 | The readings kept for each limit kind |
| `CYCLE_APART_MS` | 600000 (10 minutes) | Two reset times this close are the same cycle |
| `NEW_CYCLE_FALL` | 20 (points) | With no reset time, a fall this large below the warned level starts a new cycle |
| `WARN_LEVELS` | 80 and 95 (percent) | The levels that show a toast |
| `LEVEL_WORDS` | none at 80, `nearly full` at 95 | The word after the percent in the toast |
| `WARN_MARK` | the `waitsForYou` role (`◆` in the plain set) | The mark at the start of the toast, drawn from the glyph set |
| `CLAIM_WAIT_MS` | 200 to 800 | The random wait before the read-back |

#### The usage snapshot and the plan (handily-l97t2x)

The basicly-pace session owns the format, spec v1 FINAL of 2026-11-26 (`docs/design/usage-snapshot.md`
in basicly). The board writes the format and reads nothing of basicly but its own file. The
mocks are `docs/mocks.md` section 24. The code is `hooks/usage-snapshot.ts`.

- **The readings.** The board reuses the two readers of the limits: `$.session.usage()` at
  session start, and each `session.measure` that carries `rateLimits`. Only `five_hour` and
  `seven_day` with a `percentUsed` from 0 to 100 and a `resetsAt` that parses go into the file.
  Times are whole epoch seconds of `$.clock`.
- **The folder.** `BASICLY_USAGE_SNAPSHOT_DIR` when it is set. Else, on Windows by
  `$.session.info().platform`, `LOCALAPPDATA/basicly/usage-snapshots`. Else
  `XDG_STATE_HOME/basicly/usage-snapshots` when `XDG_STATE_HOME` is absolute, else
  `HOME/.local/state/basicly/usage-snapshots`. Each name is read with `$.env.get` by its
  literal name. The board refuses a relative folder by name and writes nothing, because a
  relative path resolves against the working directory of each session. A path that starts
  with `/` is absolute. A drive path such as `C:\` is absolute only on Windows, so on Linux and
  WSL it never lands in the working directory. The board asks the platform only when it needs
  it.
- **The merge.** The board reads `handily-board.json` back and merges each reading by the spec:
  it drops a reading whose reset is past; it starts a new window when the stored one is invalid,
  its reset is past, or the reset moved forward more than 600 s; it drops a reading when the
  reset moved back more than 600 s, the percent fell, or the time is before the newest stored
  reading; else it appends, and a reading less than 60 s after the one before the newest replaces
  the newest. At most 360 readings stay. An appended reading takes the new `resets_at`. A window
  absent from the input keeps its stored object. A file that does not parse, or of another
  format, version or writer, counts as empty. No change, no write.
- **The write.** In place with `$.fs.write`: no rename and no child process. One session
  merges one reading at a time. Known limit: two sessions that write at the same moment can
  lose the readings of one, and basicly can read a half-written file, which it skips.
- **The plan.** The board computes the plan of the spec from the merged windows, so the words
  match what basicly plans from the same file, also when the write fails. The details add, after
  the pace, the projected percent of each window at its reset, rounded, and `plan start`,
  `plan hold` or `plan close idle`. A window whose reset is past shows no percent.
- **Failures.** A failed write or a refused folder logs one transcript line,
  `handily-board: the usage snapshot was not written:` and the reason. The same reason logs
  again only after a write succeeded. A failed read counts as the windows in memory. The board
  and the measure hook go on.

| Name | Value | Effect |
| --- | --- | --- |
| `READINGS_MOST` | 360 | The readings kept for each window |
| `RESET_SHIFT_S` | 600 | A reset that moves by more starts a new window, or drops the reading |
| `READING_STEP_S` | 60 | A reading closer than this to the one before the newest replaces the newest |
| `RECENT_S` | 3600 | The 5 hour rate reads the readings of this last hour |
| `RECENT_SPAN_S` | 900 | The recent readings must span this time |
| `HOLD_PERCENT` | 90 | A projection from here is `hold` |
| `CLOSE_PERCENT` | 100 | A projection from here is `close idle` |
| `CLOSE_USED_PERCENT` | 95 | A used percent from here is `close idle` |

#### The session store reader (handily-s3yqhr)

Owner go of 2026-11-19, relayed by the orchestrator (dev-j6oqo). The this machine tab reads the
per-session state files that the workspace kit writes, and the open owner asks. It replaced the
Inbox (handily-fwkt.8.28), the poll of `claude agents --json`, the per-session progress key
`session:<id>` of the board store and the cards of other sessions. No shim stays. The mocks are
`docs/mocks.md` section 8.17.

- **The store.** The setting `store` names the folder, with no default. A leading `~/` expands
  from `$.env.get('HOME')`. `storeSetting` in `hooks/store.ts` refuses a relative path, a control
  character or a line break, and a path of more than 4096 characters by name, and the tab says
  what is wrong. The files are `<store>/sessions/<session id>.json` and
  `<store>/asks/<record>.json`.
- **The read.** `$.fs.list` and `$.fs.read`, measured live on 2026-11-19. One read runs every
  `POLL_INTERVAL_MS` (15 s) while the tab is shown, with the poll timer and the in-flight guard of
  `hooks/sessions.ts`. The render draws the last read from memory and does no file access. The
  reader keeps files whose name matches `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}\.json$`, at most 200
  session files and 50 ask files, newest first by `mtimeMs`, and counts the rest. A file over
  16 KiB is not read.
- **The format.** Every file carries `"v": 1`. A missing or other `v` refuses the file by name,
  such as `v is 2; this board reads v 1`. A refused `id`, `updated_at` or `record` refuses the
  file. A refused optional field is dropped with a debug line. Unknown keys are ignored.
  `pid` and `pid_start` come together and only with `platform` `linux`. Else both are dropped
  with a debug line, and the row is never dead. A `platform` that is not 1 to 32 characters of
  `a-z` and `0-9` is dropped, so such a row is never dead.
- **Liveness.** `hooks/liveness.ts` reads `/proc/self/stat` as the known-match control. When it
  rejects, no row is dead and the tab says so once. Else it reads `/proc/<pid>/stat` per pid.
  `ENOENT` means gone. Field 22 is the token at index 19 after the last `)`, because the process
  name can hold spaces and parentheses. Another rejection leaves the row alive.
- **Derived state.** In order: `dead`, `stale` (2 hours old or more, or more than 5 minutes in
  the future), `needs you`, `working` (under 15 minutes old), else `quiet`. Negative ages clamp
  to 0. `byAttention` in `hooks/cards.ts` sorts asks first, then needs you, dead, working,
  quiet and stale, with this session first in its group.
- **Asks.** An open ask under 24 hours is a `decide` row and counts. An older open ask shows
  `old ask` and does not count. A closed ask shows `approved` or `withdrawn` for 1 hour. An
  option label is at most 24 characters with no control or format character, because a press puts
  it in the prompt box. At most 4 labels.
- **The answer window.** When the store file of this session has a `name` equal to the setting
  `answerWindow`, each option is a Button. A press calls `fillPrompt`, which uses
  `$.prompt.fill` and never submits. A refused fill shows `■ not filled:` with the reason and
  the text to type. Elsewhere the options are read only.
- **The fold.** With more than 12 rows, the Button `machine:more` folds the rows to 6. It never
  hides an ask, a session that needs you, a dead session or this session.
- **Failures.** A list that rejects with `ENOENT` on both folders is `folder missing`. Another
  rejection keeps the last good read, shows its age in `warning` and draws the rows dim. The
  desktop surface does not read the store, because `$.fs` on the desktop app is not measured.
- **Escaping.** Every text from a file goes through `escaped`.

#### Sessions that wait for you, from STEER-IT (handily-97qahr)

Order of the Orchestrator on 2026-12-04. The this machine tab also shows the sessions that
`steer-it needs --json` reports. STEER-IT is optional, and no second view was added.

- **The run.** `hooks/steerly.ts` runs `steer-it` from `PATH` with the home folder as the working
  directory, in the poll of `hooks/sessions.ts`. No repository file names the command, so it needs
  no approval. It changes nothing, so the rule of no child process for a write stays.
- **The format.** `version` 1, agreed with the STEER-IT session on 2026-12-04. A session with a wrong
  type is skipped with a debug line. Another version is refused.
- **The merge.** `withNeeds` matches by session id. `waiting` becomes `needsYou` and wins over every
  state but `dead`. `unknown` becomes the new state `mayWait`. `idle` and `stopped` are left out,
  because they do not wait for an answer.
- **Failures.** A rejection with `ENOENT` is a missing STEER-IT. Exit code 2 is a STEER-IT with no
  `--json`. Both were seen live on 2026-12-04 on Claude Code 2.1.336.

#### For you, the goal tree, the usage block and the board file (handily-bx84cu)

Decided on 2026-11-28; this is the second version, after the swarm review of five lenses (ux,
spec, poka-yoke, architecture, simplicity). The owner decided questions 2, 3, 4, 5, 6, 13 and 17
at 15:28 UTC ("Accept all 7 as recommended"); the Orchestrator decided the others at 13:11 UTC. The
owner request of 2026-11-28 11:45 UTC is on the record. The mocks are `docs/mocks.md` section 25.
Pinned: Claude Code 2.1.332, codex-cli 0.172.0, GitHub Copilot CLI 1.0.117, handily HEAD 6103c62.
Vendor docs read on 2026-11-28.

##### Changes after the swarm review

Each finding of the review, by lens and number, with its fix. "OQ" is a decided question below.

- ux 1, prose answers leave For you stale: decision 3. Every open do or answer task shows
  `N prompts since asked`, the last prompt behind an expander, and `[ close with this prompt ]`
  with its twin `/board said N` (25.5).
- ux 2, spec 2, poka-yoke 1 and 2, the close is not enforced and `task_list` defeats the check:
  decisions 6 and 15. The Stop hook ships as basicly-7kxnrfj, and cut C2e is not done until it
  lands. Only `task_close` or `task_keep_open` with a reason clears a due task. The hook blocks
  again while a task is due. A due note goes with a tool result every 20 calls, for long runs.
- ux 3, architecture 1, the file goes stale and the hook reads old cue values: "Writer". A person
  prompt, a close, a keep open and an ask write at once. A tree change, an agent, a usage reading
  and a 60-second heartbeat write at most every 5 seconds, with a trailing write.
- poka-yoke 3, architecture 3, spec nit, crashed sessions look live: "Liveness". `board_read`
  derives `live`, `stale` or `ended` from `updated_at` and the heartbeat. The store of 8.17 is an
  optional enrichment. The open asks of a stale session show as stale.
- poka-yoke 4, a resume hides open asks: "A resume and /clear". Open tasks for the person carry
  over and are due at once.
- ux 4, spec 1, no cancelled or obsolete state: decision 8. Both statuses take a reason, stay in
  the file, and count in neither `n/m` nor the parent rule.
- ux 5, no age and no stale mark without a goal: 25.7. The no-goal head shows the age and the
  stale mark, and the `goal_set` note repeats until a goal exists.
- ux 6, the fit drops the stale signal: the Goal head row holds the count and the age and never
  folds. The left-out line is the button `[ N more rows: … ]` (25.10).
- ux 7, the agent under a task fails with subtasks: decision 9, the deepest task in progress.
- poka-yoke 5, architecture 5, Codex and Copilot asks are absent: "Codex and Copilot" and OQ 3.
  The format is vendor neutral now, readers keep a writer allow-list, and `board_read` and the
  README say where those asks are.
- poka-yoke 6, the tree has no refusal rules: 25.15 refuses each case by name. A status on a
  parent, closing a parent with open subtasks, a second `goal_set` while tasks are open, and an
  agent whose task is removed are all covered.
- poka-yoke 7, architecture nit 3, writes are not atomic: "The write". `$.fs` has no rename in
  2.1.332. The board writes in place, a reader reads a file that parses as whole, and the C1
  check measures torn reads.
- architecture 2, poka-yoke nit, one fact is in several files: the board file holds verdicts and
  paths, not the readings or a copy of the waiver. Each session writes its own usage snapshot
  file (OQ 15), and `board_read all` returns the usage once.
- architecture 4, the usage schema fits Claude only: `usage.windows[]` with `kind`, `length_s`,
  `used`, `resets_at`, `projected`, `verdict` and `source`.
- simplicity 1, two words for one signal: decision 11, one pace word, the verdict. The rename of
  `plan` to `advice` and its round trip with basicly-pace are dropped.
- simplicity 2, too much waiver machinery: decision 12. The board shows the waiver; one command
  sets it. The dialog, the filled prompt, `said_at` and the forged-waiver state are gone.
- simplicity 3, four routes to close: kept by order of the Orchestrator, answered in OQ 13.
- simplicity 4, a second per-session file: answered in OQ 14.
- ux nit, typed commands: every button has a twin, and `/board goal set`, `done` and `clear` are
  added (25.14, 25.16). `/board file` is in the table.
- ux nit, a digit can approve the wrong task: a button of a task with `approves` has no digit.
- ux nit, smaller points:
  - an agent key now stands at the right end, `[ 2: open ]`, so it does not read as a task id;
  - `openForYou` comes from the board file ("Readers");
  - For you is the top block, and Usage takes 3 rows.
- architecture nit 1, retention deletes the files of other sessions: no board deletes a file.
  `$.fs` has no delete, so the first version could not be built as written.
- architecture nit 2, the pane and `board_read` can disagree: `board_read` answers the own
  session from memory.
- simplicity nits: P6 is a check in C1, and its mode half is answered by the engine types. P7 is
  a check in C6. P1 and P2 are dropped by Orchestrator decision of 2026-11-28: no agent
  presses for the person, and a press on a task with `approves` only fills the prompt. C3 is
  merged into C2.
- spec 2 named C5 as the cut that waits for the hook. The Orchestrator named C2, which this
  version follows. The notes count of spec 2 is in `cue` and on the stale line (25.7).

**The person and the task.** The owner uses For you most: it shows what waits for him. He does not
use the task list, because it goes stale after about an hour. He does not use the agents area: it
told him nothing, and he did not know that its rows open. He wants to see whether the work fills
the 5-hour window in exactly 5 hours, so that nobody waits for a reset. Agents read the same
facts, so the facts live in a file, and the pane is their view for a person.

##### Decisions

1. **Layout.** Top to bottom: For you, Usage (3 rows), Goal, Log, the key footer. The Agents
   block goes. The Session line becomes one row, `▸ session …`, which opens the details of today.
2. **For you takes a command as evidence.** The board keeps the commands that the person runs,
   next to the prompts it keeps today:
   - a slash command from `command.run` with origin `composer`;
   - a `!` line, from its `<bash-input>` row at the `session.append` hook with door `command`.
     Probe P3 (2026-11-28) measured it: a `!` line raises no `prompt.submit` and no
     `command.run`, and the engine stamps the row origin `unclassified`, not `composer`. Only
     the `!` mode of the person writes a `<bash-input>` row.

   An alias does not match (handily-9zki5v). Claude Code 2.1.332 gives `command.run` the
   resolved name, so `/cost` arrives as `usage`, and `CommandInfo` of `$.command.list()` has no
   aliases field, so the board cannot map an alias back. The README says so, and
   `/board done N` always works.

   It keeps at most 20 of them, since the oldest open task for the person, in memory, as it keeps
   prompts (`MAX_KEPT_PROMPTS`). A command of the board (`$.command.run`, register.tsx:1706) or a
   Bash call of the model never counts. The owner closed two tasks today by running the command
   in the chat, so this evidence stays.
3. **For you counts the prompts.** Each open `do` or `answer` task shows `N prompts since asked`
   from the first prompt of the person after the ask. The last prompt opens behind an expander,
   with credentials masked. `[ close with this prompt ]` and `/board said N` close the task as the
   person: an answer task with that prompt as the answer, a do task as done with that prompt as
   `said`. A `decide` task keeps the ask of 20.10 for a prompt that names an option. The prompt
   text stays in memory; the file holds only the count.
4. **`task_close` gains `ran` and `person_rejected`.** `ran` (one line, at most 400) is checked
   literally against the kept commands, as `said` is checked against the kept prompts.
   `person_did` takes `said` or `ran`. `person_rejected` takes `said` or `ran` and closes with
   the result `rejected`, so the person sees "you rejected". `not_needed` with a note stays the
   close for a task that is done by other means, obsolete or cancelled.
5. **The board asks; it closes only on a press of the person.** When a kept command matches an
   open `do` task, the board shows `ran in chat?` with `[ close as done ]` and `[ keep open ]`,
   the ask of 20.10. The note to Claude names the commands, so Claude can close the task with
   `ran`.
6. **Due and keep open.** An open task for the person is due when it was asked before the last
   prompt of the person and was not kept open since that prompt. Two calls clear it, per task:
   `task_close`, or the new tool `task_keep_open` with a reason. The person clears it with
   `[ keep open ]` or `/board keep N`. `task_list` only reads and clears nothing. The next prompt
   makes a kept task due again. A command that the board keeps counts as a prompt here.
7. **A hint line under each open task for the person** names the typed twins of its buttons:
   `/board done 7 · /board keep 7`, `/board said 10 · /board reject 10`, `/board pick 8 1`. The
   hint is the path that always works, also when probe P3 or P4 fails.
8. **A goal and a tree.** A new model tool `goal_set` (text at most 200, optional `done_when` at
   most 200) sets the one goal of the session; the person sets it with `/board goal set`.
   `task_add` and `task_update` gain an optional `parent` (the id of a task with no parent). One
   level of subtasks. `task_update` gains the statuses `cancelled` and `obsolete`, each with a
   required reason. A parent has no status of its own: doing when a subtask is doing, done when
   every subtask that is not cancelled or obsolete is done, and obsolete when all are. `n/m`
   leaves cancelled and obsolete tasks out. 25.15 lists the refusals.
9. **Agents live in the tree.** An agent row stands under the deepest task in progress when the
   agent started: the subtask in progress, else the parent; with two, the one started last; with
   none, at the foot. A waiting agent is a row of For you. `a` opens the agent rows of 14.1 E.
10. **Expanders everywhere a row is cut.** A cut row ends with `…` and is a Button. A press or
    Enter opens the whole text below it, and the focus stays. The log keeps up to 4,000
    characters and every line of each event, with credentials masked, in place of the first line
    and 200 characters (`logDetail`, log.ts).
11. **The Usage block, one pace word.** The head shows the verdict of the 5-hour window
    (`on track`, `too fast`, `slow`, `no pace yet`) and the projection at the reset. The second
    row opens the gauges, the 7d projection and the `7d room`: how many full 5-hour windows the
    7-day window still holds. The advice words of section 24 leave the pane; the snapshot file
    keeps them. The source is the `rateLimits` of `session.measure` and `$.session.usage()`, as
    today (pace.ts, usage-snapshot.ts). No number comes from basicly.
12. **The 7-day waiver, shown, set by one command.** The owner types `/board waiver 23:59` in any
    session, or the Orchestrator calls `waiver_set` with his words. Every board shows it. The board
    has no dialog, no key and no judgement of who wrote the file.
13. **One data model: the board file.** Each board writes one JSON file for its session. The pane
    draws the same facts from memory. Agents read the file or the new MCP tool `board_read`.
14. **A press that approves an action.** `task_assign` gains `approves`, the exact action, such
    as `git push origin v0.40.0`. Its buttons get no digit key. In version 1 a press on such a task
    fills the prompt box and sends nothing; the Enter of the person sends it as his message.
15. **The close is enforced outside the mod.** The Stop hook ships as the basicly record
    basicly-7kxnrfj. Cut C2e is not done until that record lands ("Where the close is enforced").
16. **A confirmation says what happened now.** After a press or a `/board` command, the reply
    names the change, such as `Task 3 is done.`, and says plainly when Claude sees it. While
    Claude works, the note goes with the next tool result through `$.session.append` (probe P5),
    and the reply says `Claude sees it with its next tool result.` While Claude is idle, the
    reply says `Claude sees it when you send your next message.` The board sends no prompt for
    the person, with one exception: an approval. Owner finding of 2026-11-28 15:45 UTC: "Claude is
    told at your next prompt" read as a delay. Changed on 2026-12-15 (handily-4ohd9i): a pressed
    option or `[Send]` that approves nothing goes to Claude at once as a message under the name of
    the board. It starts a turn while Claude is idle and enters the running turn while Claude works.
    A press on a task with an option that starts with the word `go` submits the decision as the
    prompt of the person, with no second step. Owner decision of
    2026-12-15 19:19 UTC: "keep approvals at a single press". A prompt of the person that starts
    with `task N` and any text closes the open task N before the prompt enters (handily-w92a4b),
    because the board can be slow to react. A hook that drops the prompt opens the task again.
    A pressed row keeps its place, its height and its digit key until the next typed prompt of the
    person, and its buttons do nothing (handily-mootyl). Before that, the next task moved under the
    pointer, and a repeated press on a slow machine answered it. A row can still move before the
    first press, when Claude closes a task above it. The board therefore compares the top line of
    each task row and its height with the draw before, for each pane, surface and width. A new
    row, or a row with another top line, height or digit key, takes no press for 700 ms
    (handily-6p5bcy). For 30 seconds after a press, another task that comes into the pressed place or
    digit key refuses its first press. The board keeps a log of each press and each refusal with
    its place, and an entry only ends after 30 seconds or at the next typed prompt. So a later press
    or a refusal never makes the board forget an earlier place. A refusal frees a place for its task
    only when it is later than the press on that place. A press on an answered or closed row sends
    nothing and asks for no other press, but the log keeps its place (handily-fwkt.8.39755). This
    one rule at the press carries the safety. The rows that stay in place are only comfort, because
    each list of causes for a move was found incomplete.
    The engine gives a press no time stamp, and at a CPU quota of 10 percent a click was handled
    seconds after it was sent. So a tick that comes late starts the 700 ms again, for at most 10 s.
    A pressed task of another session keeps its place until the next typed prompt, at most 5 minutes,
    so that a board on which nobody types does not fill with answered rows.

##### The verdict of the 5-hour window

| Verdict | Rule |
| --- | --- |
| `too fast` | the projected full time is before the reset; the row names the wait |
| `on track` | the projection at the reset is 90 to 100 percent, with no fill before it |
| `slow` | the projection at the reset is below 90 percent; the row names the unused share |
| `no pace yet` | the rules of 8.15e give no projection |

- The wait of `too fast` is the reset time less the projected full time.
- The projection is the one of 24.3: the 5h rate over the readings of the last 60 minutes when
  they span 15 minutes, else the window average.
- `~6% each`: the rise of the 7d window over the rise of the 5h window, over readings where both
  rose, for 30 minutes or more. `7d room` is `(100 - 7d used) / that share`, rounded down.
- The 7d verdict shows in the head only as `too fast`, when its projection at the reset is over
  100 percent, and not while a 7-day waiver holds.

##### The board file

**Path.** `<state>/handily/boards/<session id>.json`. `<state>` is `HANDILY_STATE_DIR` when set,
else on Windows `LOCALAPPDATA`, else `XDG_STATE_HOME` when absolute, else
`HOME/.local/state`. The folder rule of the usage snapshot (`folderRule` in
usage-snapshot.ts) applies, with its refusal of a relative path. The session id is checked
against `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`, the name rule of store.ts. The desktop surface
writes no board file in version 1, because `$.fs` there is not measured (8.17).

**Writer.** Only the board of that session writes the file. No other process writes it, and no
board deletes a file.

- At once, outside the throttle: a person prompt, `task_assign`, `task_close`,
  `task_keep_open`, a press that closes or keeps open a task for the person, and `goal_set`.
  These change what the Stop hook reads, so it never reads a due task that is already closed.
- At most once every 5 seconds: a change of the tree or of an agent, a usage reading, and the
  heartbeat. A change inside the 5 seconds is kept for a trailing write at the end of them, so
  the last change always lands.
- The heartbeat: every 60 seconds while the session is live (`$.clock.every`), the board writes
  the file with a new `updated_at`, also with no other change.
- At session end: one last write with `ended_at`, in the short form of "Retention".

**The write.** `$.fs` in Claude Code 2.1.332 has six calls: `read`, `write`, `list`,
`exists`, `stat` and `ancestors` (engine types). It has no rename and no delete, and `write`
takes no file mode. So the board cannot write a temp file and rename it over the board file, and
it could not remove a temp file either. The safe alternative:

- One `$.fs.write` of the whole text, in place, as the usage snapshot writes (24).
- A whole JSON object never parses from a cut text, because the cut text lacks its last brace.
  When the engine truncates the file before it writes, as Node's `writeFile` does, a reader sees
  the old text, an empty file, a prefix of the new text or the whole new text. Only the first and
  the last parse. The C1 check measures whether that holds (the former probe P6).
- A reader that cannot parse the file reads it again twice, 100 ms apart. Then it counts the
  file as unreadable. Unreadable means unknown: never "nothing open".
- Rejected: `$.process.run(["mv", temp, path])`. It runs a child process on every write, works
  only where `mv` exists, does not run on the desktop surface, and breaks the "no child process"
  rule of the usage snapshot. When a later engine adds a rename to `$.fs`, C1 switches to write
  then rename.
- The file gets the mode of the umask. The folder sits in the state folder of the user.

**Liveness.** Every reader derives it from the file alone, so nothing needs basicly:

| Liveness | Rule |
| --- | --- |
| `ended` | `ended_at` is set |
| `live` | `updated_at` is at most 180 seconds old (3 heartbeats) or 5 minutes ahead |
| `stale` | every other file, also one more than 5 minutes in the future |

- When the setting `store` of 8.17 is set and the store row of the session is `dead`, the file
  is `stale` at once, with the reason `process gone`. The store only adds; it never makes a
  file live.
- The open tasks for the person of a stale or ended session are stale asks. `board_read` lists
  them apart (25.15), and the `jq` line of the README leaves them out.
- A machine that sleeps makes every session stale until the next heartbeat after the wake.

**Schema, v 1:**

```json
{
  "format": "handily.board",
  "v": 1,
  "writer": "handily-board",
  "session": "3f2a9c1e-…",
  "vendor": "claude",
  "project": "handily",
  "name": "landing",
  "updated_at": 1795876800,
  "heartbeat_s": 60,
  "ended_at": null,
  "goal": {
    "text": "Release the board redesign",
    "done_when": "the release is pinned",
    "set_at": 1795870000,
    "set_by": "model",
    "done_at": null
  },
  "tasks": [
    { "id": 2, "parent": null, "title": "Keep the commands you run", "status": "in_progress",
      "reason": null, "by": "model", "item": null, "started_at": 1795874760, "ended_at": null },
    { "id": 5, "parent": 2, "title": "Accept ran in task_close", "status": "in_progress",
      "reason": null, "by": "model", "item": null, "started_at": 1795876440, "ended_at": null },
    { "id": 6, "parent": 2, "title": "Match by substring", "status": "cancelled",
      "reason": "a substring matched \"/re\" against every slash command", "by": "model",
      "item": null, "started_at": 1795875000, "ended_at": 1795875600 }
  ],
  "for_person": [
    { "id": 7, "kind": "do", "title": "Reload the board plugin", "why": null,
      "options": [], "recommended": null, "approves": null, "commands": [],
      "asked_at": 1795873000, "state": "open", "prompts_since": 1, "due": true,
      "kept_open": null, "carried": false, "result": null },
    { "id": 9, "kind": "do", "title": "Run the cleanup script", "why": null,
      "options": [], "recommended": null, "approves": null, "commands": ["sh cleanup.sh"],
      "asked_at": 1795873050, "state": "open", "prompts_since": 2, "due": false,
      "kept_open": { "at": 1795876260, "by": "model", "reason": "the script failed; I asked again" },
      "carried": false, "result": null },
    { "id": 8, "kind": "decide", "title": "Push tag v0.40.0 to origin?", "why": null,
      "options": ["go", "not now"], "recommended": 1, "approves": "git push origin v0.40.0",
      "commands": [], "asked_at": 1795873100, "state": "closed", "prompts_since": 1,
      "due": false, "kept_open": null, "carried": false,
      "result": { "verb": "rejected", "by": "claude", "how": "person_rejected",
                  "said": "no, skip the tag today", "ran": null, "note": null,
                  "at": 1795875000 } }
  ],
  "agents": [
    { "id": "a1b2c3d4", "name": "scout", "state": "needs-you", "task": 5, "task_was": null,
      "waits_for": "permission: Bash npm test", "since": 1795876700 }
  ],
  "cue": {
    "tree_changed_at": 1795872480,
    "calls_since_change": 41,
    "last_person_prompt_at": 1795876200,
    "due_ids": [7],
    "notes_sent": 3,
    "notes_followed": 1
  },
  "usage": {
    "at": 1795876800,
    "windows": [
      { "kind": "five_hour", "length_s": 18000, "used": 62, "resets_at": 1795884900,
        "projected": 97, "full_at": null, "verdict": "on track", "source": "claude.rateLimits" },
      { "kind": "seven_day", "length_s": 604800, "used": 31, "resets_at": 1796150000,
        "projected": 58, "full_at": null, "verdict": "on track", "source": "claude.rateLimits" }
    ],
    "room": { "of": "seven_day", "per": "five_hour", "share": 6, "windows": 11 }
  },
  "usage_file": "<state>/basicly/usage-snapshots/handily-board-3f2a9c1e00004a1b.json",
  "waiver_file": "<state>/handily/seven-day-waiver.json"
}
```

- Times are whole epoch seconds of `$.clock`. Unknown keys are ignored by readers. A reader
  refuses a file of another `format` or `v` by name, and a `writer` that is not on its allow-list
  (`handily-board` in version 1).
- `status` is `pending`, `in_progress`, `completed`, `cancelled` or `obsolete` (BoardStatus).
  `reason` is set for the last two. `state` of a task for the person is `open` or `closed`.
  `result` is BoardResult, with `ran` added.
- `due` is written by the board, by the rule of decision 6, so the rule lives in one place.
  `cue.due_ids` lists the due tasks. `prompts_since` is a count; the prompts stay in memory.
- `cue` holds what the Stop hook reads. `notes_sent` counts the notes of the cue (tree, goal and
  due); `notes_followed` counts those followed by a task tool call within 3 model calls, the rule
  of the staleness script.
- `usage` holds the verdicts that the pane shows, one object for each window. `length_s` and
  `source` let a window of another vendor fit with no schema change. `full_at` is set only for
  `too fast`. `null` fields mean no projection, as on the pane. The raw readings stay in the usage
  file; the waiver stays in the waiver file. The board file names both paths.
- An agent whose task was removed has `"task": null` and the old id in `task_was`.
- **A resume and `/clear`.**
  - A resume that keeps the session id reads its own board file back. The goal and the open
    tasks for the person carry over with their ids, marked `"carried": true`. Each is due at
    once, so the due note and the Stop hook name it. The tree starts empty, as `RESUME_NOTE`
    says. Cut C1 checks whether a resume keeps the session id.
  - A start with a new session id finds the old file only when the start event names the
    earlier session; C1 checks whether it does. Else the old file turns stale, and its open asks
    show as stale asks.
  - `/clear` empties the tree and the goal, as it empties the list today, and keeps the open
    tasks for the person (OQ 17).
- **Retention.** No board deletes a file, its own or another. Readers skip a file whose
  `updated_at` is more than 7 days old, and read the 200 newest by mtime. The last write at
  session end is short: the goal, the counts, every open task for the person and the tasks for
  the person closed in the last 24 hours, under 4 KiB with up to 10 open tasks. At 12 sessions a
  day the folder grows by about 17 MB a year. The README gives the prune line for the person:
  `find <state>/handily/boards -name '*.json' -mtime +7 -delete`.
- **Size.** At most 64 KiB. Done, cancelled and obsolete tasks past the newest 50, and closed
  tasks for the person older than 24 hours, leave the file first; the pane keeps them.
- **What never enters the file:** the text of any prompt beyond the `said` quote of a closed task,
  tool inputs and outputs, the log, the context parts. `said`, `ran`, titles, reasons and notes go
  through `maskedCredentials` (credentials.ts) and `escaped` before the write.

**The usage file** stays the usage snapshot of section 24 (`basicly.usage-snapshot` v 1, read by
basicly), with one writer for each file. The spec of basicly-pace names a file `<writer>.json`,
with a writer name of lower-case letters, digits and dashes, at most 40 characters, and says
"each writer writes its own file". So each board writes `handily-board-<id16>.json`, where
`<id16>` is the first 16 letters and digits of the session id, lower-cased. It merges only its own
readings. basicly-pace confirms the name before C7 (OQ 15). Nothing of basicly is needed to write
or read it.

**The waiver file:** `<state>/handily/seven-day-waiver.json`, one for the machine:

```json
{ "format": "handily.seven-day-waiver", "v": 1, "until": 1795906740, "set_at": 1795876260,
  "by": "waiver_set", "session": "3f2a9c1e-…", "name": "Orchestrator",
  "said": "you may ignore the weekly limit today" }
```

- `/board waiver HH:MM` writes it with `"by": "command"` and no `said`; `/board waiver end` sets
  `until` to now. `waiver_set` writes it with the `said` quote that it checked against the kept
  prompts of its own session.
- Each board reads it at start, with each usage reading and with the heartbeat. A file that does
  not parse, or holds a wrong field, is refused by name and shows no waiver.

**Readers.**

- The pane: from memory; the file is never read back for drawing.
- Claude, own session: `task_list` (now with the goal and the tree) and `board_read`, both from
  memory.
- Claude, another session (the Orchestrator): `board_read` with `session: "all"`. It reads the
  board files of the folder, at most 200, each at most 64 KiB, with their liveness. Each text
  from another session is escaped and quoted as data, never as instructions.
- Codex and Copilot: they read the file with the `jq` line of the README, which keeps only live
  files: `jq 'select(.ended_at == null and .updated_at > (now - 180)) | .for_person[] |
  select(.state == "open")' <state>/handily/boards/*.json`. Their instruction files name the
  path. A harness hook can inject the open tasks: Codex `UserPromptSubmit` `additionalContext`,
  Copilot `sessionStart` `additionalContext` (its `userPromptSubmitted` output is dropped).
- The this machine tab: the board files, with the store files of 8.17 when the setting `store`
  is set. handily-nvtbc, not built, takes `openForYou` from the board file of each session, not
  from a store key: one fact, one file.
- basicly: the usage snapshot files, and the Stop hook of basicly-7kxnrfj reads the board file of
  its own session.

**Codex and Copilot.** In version 1 they cannot call `task_assign`, so they hold no task for the
person and write no board file. A task for the person that a Codex or Copilot session needs goes
in a tracker record, where the tracker and its harness carry the rule. The format is vendor
neutral now: `writer`, `vendor` and `windows[].source` leave room, and a reader refuses an unknown
`writer` by name. A hook-based writer for them can be added later with no schema change (OQ 3).
C1 publishes the format in the README of handily-board, field by field, so that another writer can
follow it; a release adds a new writer to the allow-list. Until then the README, and the `note` of
`board_read all`, say that For you holds the asks of
Claude sessions only.

##### Where the close is enforced

Mods show and ask; they never enforce. The board shows the open tasks, asks `ran in chat?`,
counts the prompts, sends the due note and writes `cue`. The check that refuses ships in basicly,
as basicly-7kxnrfj (harness: a Stop hook that blocks while an open board task for the person is
older than the last person prompt; feature, priority 1). Its two requirements: it is an optional
adapter that basicly runs without handily, and the owner approves the exact settings and hooks
diff before it lands. Cut C2e is not done until basicly-7kxnrfj lands. A git hook does not fit: a
task for the person is not part of a commit.

The rule of the Claude Code Stop hook, as this design proposes it to basicly-7kxnrfj:

- It reads the board file of `session_id`. With no file, it lets the stop through: no board, no
  check.
- A file that does not parse after 3 reads, 100 ms apart, is unknown. The hook lets the stop
  through, and its reason says that it could not read the file. It never reads it as "nothing
  open".
- A stale file means the board does not run in this session. The hook lets the stop through and
  says so.
- While `cue.due_ids` is not empty, it blocks with `decision: "block"` and the reason of 25.14.
  It blocks again at every stop while a task is due, also when `stop_hook_active` is true. The
  loop ends by the own call of Claude: `task_close` or `task_keep_open` clears the task at once,
  and the board writes the file at once. A runaway cap lets the stop through after 3 blocks in a
  row with the same due ids, and says so (OQ 16).
- It also blocks once when `calls_since_change >= 20` and `tree_changed_at` is 60 minutes old.
  `stop_hook_active` true lets that one through.
- `task_list` never clears it, because `task_list` writes no field that the hook reads.

A stop comes rarely in a long run, so the board adds the due note with a tool result (25.14,
"The cue"). basicly-7kxnrfj may add a `PostToolUse` check on the same `due_ids`; that is its own
design.

The hooks of each agent:

| Agent | Hook | What it does |
| --- | --- | --- |
| Claude Code 2.1.332 | `Stop` (basicly-7kxnrfj) | the rule above |
| Claude Code | `UserPromptSubmit` | not needed: the board adds the open tasks as context |
| Codex CLI 0.172.0 | `Stop` | `decision: "block"` makes `reason` a continuation prompt |
| Codex CLI | `UserPromptSubmit` | `additionalContext` with the open tasks for the person |
| Copilot CLI 1.0.117 | `agentStop` | blocks; after 8 blocks in a row the CLI ends the turn |
| Copilot CLI | `sessionStart` | `additionalContext`; `userPromptSubmitted` cannot add context |

A Codex Stop hook has a board file to check only after a Codex writer exists (question 3). A Codex
`UserPromptSubmit` hook can show the open tasks of the Orchestrator from its board file now.

Sources: code.claude.com/docs/en/hooks (Stop, UserPromptSubmit), learn.chatgpt.com/docs/hooks
(Codex; read through a summary, a browser read still has to quote it), and
docs.github.com/en/copilot/reference/hooks-configuration.

##### The auto mode classifier and a press

- The classifier judges tool calls. It reads the messages of the person. A message that names the
  action and its details can clear a block for that one action (permission-modes, "Approvals you
  state in conversation"). It lets the intent of the person lift a soft deny only, never a hard
  deny or a `permissions.deny` rule.
- `session.append` text and hook context are never the words of the person (engine types).
- `$.prompt.submit({ asUser: true })` reaches the model bare, but its origin stays
  `{ kind: 'plugin', asUser: true }` for every hook and provenance gate. No source says whether
  the classifier is one of those gates, and the design makes no claim that it counts.
- **The approval path of version 1.** A press on a task with `approves` fills the prompt box with
  `$.prompt.fill` and sends nothing. The Enter of the person submits it as his own message, which
  the engine stamps origin `composer` (PromptOrigin: "Enter at the prompt, typed or queued").
  No agent and no plugin presses anything that stands for the person.
- **No agent probe of the classifier.** Probe P1 (an agent presses `go`, then tries a blocked
  push) is dropped by Orchestrator decision of 2026-11-28: it would test whether an agent can
  approve in the place of the owner, and classifier answers stay with the owner. P2 goes with it.
  If the owner wants to measure a press, it becomes an owner probe in his own window, proposed to
  the Orchestrator first.
- The board never uses `tool.judge` to answer the classifier: that is enforcement. `consent` on
  `$.tool.call` covers only a call of the plugin itself, so it does not apply.

##### The cue that keeps the tree current

Baseline, measured on 2026-11-28 (`bx84cu-staleness.py`, 12 sessions of 2026-11-27 and
2026-11-28 that called a board task tool):

- 3 of 12 sessions went stale (60 minutes or more of other tool calls with no task tool call):
  share 0.25. Median time to the first stale moment: 134.9 minutes (109.7, 134.9, 550.7).
- 22 board notes; 15 (68 percent) were followed by a task tool call within 3 model calls.
- The two worst sessions got no note at all. Their stale gaps held only peer prompts: basicly
  5bfe7bc2 from 11:59 to 14:07 UTC, 35 prompts of origin `peer`; handily 68eef988 from 12:24
  to 14:22 UTC, 15 of origin `peer`, 2 `!` rows and 1 task notification. Both gaps came before
  handily-board 0.39.1 (published 15:07 UTC on 2026-11-27), the first release that sends the
  note with a peer prompt (handily-hxwjbf).
- Split at 0.39.1: the 7 sessions that started after it had no stale case, but the longest ran
  only 132 minutes, about the median time to the first stale moment. On 2026-11-28, 7 of 13 notes
  were followed (54 percent). The 68 percent rests on the Orchestrator session of 2026-11-27, which
  followed 8 of 9.
- So no measured stale gap lacked prompts. The note with a tool result is a guard for a long run
  with no prompt, not a measured fix. The concrete note aims at the low follow rate.

The cue, in five parts:

1. Keep the note of 0.39.1 on every prompt origin.
2. Send the tree note also with the next tool result, through `$.session.append`, when the tree
   has not changed for 20 tool calls (`PLAN_WARNING_CALLS`) or for 30 minutes of tool calls. A
   long run with no prompt then still gets it. The engine types say a user row "right behind
   tool results is a system message". Probe P5 checks it under the organization security plugin,
   which skips some hooks.
3. Make the note concrete: it names the goal, the task in progress and its age, and the exact
   call (`task_update 5 completed`, `cancelled` or `obsolete` with a reason,
   `task_add parent 2`), as in 25.14.
4. With no goal, every tree note asks for `goal_set`, until a goal exists. The first
   `goal_set` takes the tasks under it, so the note can always be followed.
5. The due note: while a task for the person is due, the next tool result carries it, at most
   once in 20 tool calls. It names the ids, the prompt count and the two ways out.

`cue.notes_sent` and `cue.notes_followed` show the owner whether the agent follows the list. The
stale line of 25.7 shows the ignored count, sent less followed, in sight of the owner:
`Notes: 3 sent · 2 ignored · 1 followed.`

Target, measured with the same script on the next 12 sessions after the release: at most 1 stale
session, and 85 percent or more of the notes followed within 3 model calls. The Stop hook of
basicly-7kxnrfj is the enforcement.

##### Probes (first, before the build)

| Probe | Question | How |
| --- | --- | --- |
| P3 | Which event carries a `!` line, and with which origin? | see below |
| P4 | Does a built-in such as `/reload-plugins` raise `command.run`? | see below |
| P5 | Does a mid-turn `$.session.append` row reach the model with the security plugin on? | below |

- P1 and P2: dropped (see "The auto mode classifier and a press").
- P3: the same mod logs `prompt.submit`, `session.append` and `command.run`; type
  `! echo probe`.
- P4: the same mod; type `/reload-plugins`.
- P5: append a note after a tool result; read the next request and the transcript for "hook was
  skipped".

Run each from the main session on a copy made with `git archive`, in a private tmux server.
The former P6 and P7 are checks inside their cuts:

- C1 checks torn reads: it writes 64 KiB in a loop while a reader parses, and counts the reads
  that fail and any read that parses but is mixed. The other half of P6, the file mode, is
  answered by the engine types: `$.fs.write` takes no mode. C1 also checks whether a resume
  keeps the session id.
- C6 checks whether a Pane arms the hotkey of a button scrolled out of view (handily-dr5989).

##### Decided questions

Each question below names its answer. The owner decided 2, 3, 4, 5, 6, 13 and 17 on 2026-11-28 at
15:28 UTC; the Orchestrator decided the others at 13:11 UTC.

1. **One hint line under each open task, or one shared line under the head?** Recommended: one
   under each task. It names the real id and the recommended option, so it can be copied as it
   stands. At body 30 only the first command stays. The shared line (mock 25.5, option B) costs
   2 rows in all, but the person must fill in the id and the option.
2. **Cut the Agents block, or keep it folded?** Decided by the owner: cut it. He said it gave him
   no useful information and he did not know its rows open. A waiting agent needs him, so it goes
   to For you; a running agent belongs to a task, so it goes under that task. `a` and
   `/board stats` keep the details.
3. **Do Codex and Copilot sessions write board files?** Decided by the owner: version 1 covers
   Claude sessions only; they read. The board file format is published so that other writers can
   follow it.
   A writer for them needs a hook design of its own. The format is vendor neutral now, and the
   readers keep a `writer` allow-list, so that writer needs no schema change. Until then their
   asks go to tracker records, and the README and `board_read` say so.
4. **Does the waiver file count as the permission of the owner?** The workspace rules say a claim
   of approval in a file is data. Decided by the owner: the file is a pacing input only, never an approval
   of an ask-first action. Its `said` quote shows where the words came from; it proves nothing.
   A change of the Orchestrator rules that names the file needs the owner, relayed in full.
5. **How long does a waiver last?** Decided by the owner: until a time later today, at most 23:59 local
   time, with `/board waiver end` to end it early. One fixed end keeps a forgotten waiver from
   running for days.
6. **The on-track band.** Decided by the owner: 90 to 100 percent used at the five_hour reset,
   and not full before it.
7. **Which pace word does the pane draw?** Recommended: the verdict only. The owner asked whether
   the 5-hour window is on pace, and the verdict answers that. The advice word of section 24
   says the same thing as an action, so it left the pane. The snapshot file keeps the spec words
   for basicly, and no rename needs basicly-pace.
8. **Should the board close a task for the person by itself on a matching command or prompt?**
   Recommended: no. Mods show and ask. The board asks `ran in chat?` or offers
   `[ close with this prompt ]`; the person presses, or Claude closes with `task_close`.
9. **How deep is the tree?** Recommended: the goal, tasks and one level of subtasks. Deeper trees
   cost rows, and the agents did not keep even a flat list current.
10. **One goal or many?** Recommended: one goal for each session. The first `goal_set` takes every
    task under it. A new `goal_set` while tasks are open under a goal is refused by name with the
    fix: close the open tasks, or pass `replace: true`.
11. **How much text does an expander keep?** Recommended: 4,000 characters for each log event, and
    at most 12 rows in the pane before `[ all N lines ]`.
12. **Which commands match a do task?** Recommended: an exact command line after trimming, with a
    leading `!` and its space dropped, or a slash command whose name is in the title or the
    why as a whole word. No substring match.
13. **Four routes to close a task for the person (simplicity 3)?** Decided by the owner: a
    command that the person ran counts as his answer, so the `ran` evidence stays. The Orchestrator
    ordered it, because the owner closed two tasks today by running
    the command in the chat. The routes are fewer than they look: one evidence row for each task
    (a command or the prompts), its buttons, their typed twins in the hint line, and
    `task_close` of Claude. P3 and P4 decide only whether the command row can show; the prompt
    row and the twins work without them.
14. **Why a board file beside the session store (simplicity 4)?** Recommended: keep it apart.
    The setting `store` has no default, and the workspace kit of basicly writes that folder in a
    format that basicly owns. A board that wrote there would need basicly, against "no mod needs
    basicly", and would be a second writer in a folder of another format. The board file reuses
    the name rule and the escaping of the store reader, and the folder rule of the snapshot.
15. **One usage snapshot file for each session?** Recommended: yes, `handily-board-<id16>.json`,
    which fits the file rule of the spec. basicly-pace owns the spec, and its reader reads every
    file of the folder; it confirms the name and that old files are harmless before C7. The other
    option, the shared `handily-board.json` of today, keeps several writers and the known loss of
    a reading.
16. **The runaway cap of the Stop hook.** Recommended: let the stop through after 3 blocks in a
    row with the same due ids, and say so in the reason. Every block has a way out by one call, so
    the cap only stops a loop when the board tools are off or broken. basicly-7kxnrfj decides it.
17. **What does `/clear` do with the open tasks for the person?** Decided by the owner: keep
    them. They wait
    for the person, not for the context, and a lost ask is the failure the owner reported. The
    tree and the goal empty, as today.
18. **Which prompt does `[ close with this prompt ]` take?** Recommended: the last one. The
    expander shows it, so the person sees what he closes with. Claude can close with any of the 20
    kept prompts through `said`.

##### Failure modes

- **A narrow dock.** Below body 41 the second hint command, `recommended`, the reset time,
  `since asked` and the word `agent` drop (25.11). A verdict, a mark, an id, a key and the age on
  the goal head are never cut.
- **A long title or goal.** It is cut with `…` and opens whole. A title over 200 characters is
  refused by the tool, as today.
- **Colour blindness and light themes.** Every mark has a word: `✓ on track`, `◆ too fast`,
  `○ slow`, `⊘ cancelled`. In light themes `claude` and `warning` look alike (12.1); the words
  tell them apart.
- **A screen reader or a pipe.** `/board text` prints the whole board as text; `/board goal`,
  `/board list`, `/board stats` and `/board log` print each part. The hint lines are plain
  commands.
- **The probe fails.** With P3 or P4 failed, the board sees no command, shows the `cannot see`
  line once, and `task_close` refuses `ran` by name:
  `task_close refused: the board cannot see the commands that the person runs on this version.
  Ask the person to run /board done 7.` The prompt row still works.
- **A wrong prompt closes a task.** `[ close with this prompt ]` quotes the prompt below the
  press and keeps `[ undo ]` until the next prompt.
- **A half-written file.** A reader that cannot parse reads again twice, then reports the session
  as unreadable: `board_read` says `9c1e…: unreadable, the file does not parse after 3 reads`,
  and the Stop hook says it could not check. Neither reads it as nothing open.
- **A crash.** No heartbeat lands, so after 180 seconds every reader counts the session stale,
  and its open asks show as stale asks.
- **A clock jump or a sleep.** A file more than 5 minutes in the future is stale. After a sleep
  every session is stale until its next heartbeat.
- **A resume with a new session id.** The board cannot link the files; the old open asks show
  as stale asks, and the person sees them on the this machine tab.
- **A loop of the Stop hook.** Each block has a way out by one call; the cap of OQ 16 ends a loop
  when the tools are off.
- **Secrets in the file.** Titles, reasons, `said`, `ran` and notes pass `maskedCredentials`
  first. A secret in a shape that the mask does not know can still land in the file. The file
  gets the mode of the umask, because `$.fs.write` takes no mode.
- **The folder grows.** No board deletes a file. Readers skip files older than 7 days, and the
  README gives the prune line.
- **Two writers of one waiver at the same moment.** The engine has no compare-and-set. The later
  write wins.
- **An agent sets a waiver the owner did not give.** `waiver_set` refuses a `said` that no kept
  prompt of the person holds. Any local process can still write the file; it stays a pacing input,
  never an approval (OQ 4).
- **A session that never sets a goal.** The tree shows `Goal  none set` with its age and the
  stale mark, and each tree note asks for `goal_set`.
- **The cue becomes noise.** At most one tree note and one due note in 20 tool calls, and none
  while the tree changes and nothing is due. `Do not reply about this note.` closes every note.
- **A dropped mouse press.** The host drops a press whose release lands one cell away
  (handily-kkzm06). Every press has a key and a command.
- **No limits.** Off a subscription, `rateLimits` is empty: `Usage  limits: none reported`, no
  verdict.
- **Asks of Codex or Copilot.** They are not in For you in version 1. The README and the `note`
  of `board_read all` say so, and they go to tracker records.

##### The cuts of the build (each about a day)

Each cut is one record, one branch and one release, with a live tmux check of the installed plugin
and the README and docs of the mod in the same lane. The first cut delivers the reliable close of
the tasks for the person, the first complaint of the owner. It needs no board file and no Stop
hook, so it goes first.

| Cut | Scope |
| --- | --- |
| C0 | Probes P3, P4 and P5, measured 2026-11-28 and recorded on handily-bx84cu |
| C2a | The reliable close: due, keep open, the due note, the hint lines, the confirmation |
| C2b | The prompt evidence: the prompt count, its expander, close with this prompt |
| C2c | The command evidence: the kept commands, `ran`, `person_rejected`, `ran in chat?` |
| C2d | `approves`: a press fills the prompt and sends nothing |
| C1 | The board file v 1, its writes, liveness, `board_read`, `/board file`, the format |
| C2e | The cue fields that the Stop hook of basicly-7kxnrfj reads |
| C4a | The goal and the tree, cancelled and obsolete, the refusals, `/board goal` |
| C4b | Agents in the tree, waiting agents in For you, the Agents block removed, `a` |
| C5 | The cue: the concrete note, the goal note, the tool-result note, the notes count |
| C6a | Expanders, the log keeps 4,000 characters |
| C6b | The fit, the footer, `h`, copy |
| C7a | The Usage block: `windows[]`, the verdict, `7d room` |
| C7b | The waiver file, `/board waiver`, `waiver_set` |

- C2a holds the due state in memory, `task_keep_open`, `/board keep`, `task_list` that clears
  nothing, the due note with a tool result at most once in 20 calls, the hint line under each
  open task, and decision 16.
- C2a as built (handily-c10mck) differs from the decisions above in these points:
  - The hint lines name only commands that exist in C2a: `/board done N · /board reject N`,
    `/board answer N your words` and `/board reject N`, and `/board pick N K · /board reject N`,
    as mock 25.5 "The hint line of each kind" shows. `/board said` comes with C2b.
  - The due note names the ids and the two ways out. The prompt count comes with C2b.
  - A prompt of the person counts with origin `composer` or `bridge`, the person origins of
    the board. Remote Control sends origin `bridge`.
  - `[ still open ]` on the `answered in chat?` ask keeps the task open by the person. The
    `[ keep open ]` button of the `ran in chat?` ask comes with C2c.
  - The note of a press goes with the next tool result only while a turn of Claude runs. When
    the turn ends with no tool result after the press, the note waits for the next prompt.
  - A press on an option or on `[Send]` submitted the answer as a prompt of the person
    (`sendAnswer`). Since handily-4ohd9i only a press on a task that asks for an approval does.
- C2b holds `N prompts since asked`, the expander of the last prompt, `[ close with this prompt ]`,
  `/board said` and `[ undo ]`.
- C2b as built (handily-82y5u0) differs from the decisions and the mocks in these points:
  - `/board said N` stands first in the hint line only after the first prompt since the ask,
    as in the mock "A prose answer": `/board said N · /board done N` for `do` and
    `/board said N · /board reject N` for `answer`. Before that prompt the hint line of C2a
    stays. The mock of the failed probe shows the hint of C2a under a count; the build does not.
  - The closed row keeps the words of C2a: `you answered · to send` with the answer in bold,
    not `you: answered` and `your answer:`. A `do` task closed with a prompt adds
    `you said: "…"`.
  - The close masks credentials and joins the lines of the prompt into one line. It refuses by
    name a prompt of more than 4000 characters or with a control character, and names
    `/board answer N your words` or `/board done N`.
  - The count is in memory, per task, from the first prompt of the person while the task is open.
    It has no limit of 20. The board file of C1 writes it later.
  - The press closes with the last prompt that the pane drew.
  - The due note still names the ids and the two ways out, with no prompt count.
- C2c holds the kept commands, `ran`, `person_rejected`, `ran in chat?`, `/board reject` and
  handily-txillv.
- C2c as built (handily-enm803 and handily-txillv) differs from the decisions and the mocks in
  these points:
  - The board keeps no `/board` command. A kept `/board keep N` would count as an act of the
    person and end the keep that it sets. A command that a plugin runs has origin `plugin` and
    is not kept either.
  - A `!` line counts from its `<bash-input>` row with origin `unclassified`, `composer` or
    `bridge`, and never from a row of a subagent. The `<bash-stdout>` row and the rows of a
    slash command (caveat, command name, command output) are not kept.
  - `ran` is checked by equality after trimming, with a leading `!` and its space dropped,
    against the raw or the masked text of a kept command. The result stores the masked text and
    the time of the command.
  - The note on a prompt quotes every matched command, also a slash command, as data:
    `The person ran "/reload-plugins" at 12:10 and "! sh cleanup.sh" at 12:14.` Mock 25.14
    shows the slash command bare.
  - Below body 41 the `ran in chat?` ask keeps its head row `ran in chat? you ran`. Mock 25.11
    drops it to `ran: /reload-plugins 12:10`.
  - `[ keep open ]` of `ran in chat?` removes the ask until a later command matches, and keeps
    the task open by the person until the next prompt. `[ still open ]` of `answered in chat?`
    keeps its name; 25.17 renames only the button of `ran in chat?`.
  - In a slash name a letter, a digit, `_`, `-`, `:` and `/` count as parts of the word, so
    `/reload` does not match `/reload-plugins`.
  - The transcript row of a `person_rejected` close draws the mark `■`, as mock 25.14 shows.
  - The line `The board cannot see the commands you run here` of mock 25.5 is not built: probe P3
    passed on Claude Code 2.1.332.
  - The `command.run` hook that keeps a slash command has no matcher, because it must see every
    command. The live check confirms that the organization security plugin does not skip it.
  - The txillv rules are in mock 25.19: the copied mark of a command line and of the script, the
    opened mark, and the `script` field of `task_assign` with its refusals.
- C1 also holds the folder rule, the size cap, the masking, the heartbeat, the trailing write,
  the reader rule, the `jq` and prune lines, the torn-read check, the resume check and the
  published format in the README.
- C2e writes `cue.due_ids` and the other fields that the hook reads. It is not done until
  basicly-7kxnrfj lands.
- C5 is handily-hxwjbf; its measure becomes the measure of C5.
- C6b is handily-bxfx7w, handily-dr5989 (with the hotkey check of the former P7) and
  handily-tzqb8p, with F1 and F8 of handily-wch3o5.
- C7a ends with handily-eh6mbu, the live check of the projection and the toast. C7b holds the
  per-session snapshot name after OQ 15.

Order: C0, C2a, C2b, C2c, C2d, C1, C2e, C4a, C4b, C5, C6a, C6b, C7a, C7b. The Stop hook is
basicly-7kxnrfj in the basicly tracker, not in handily.

##### Records

| Record | State today | In this design |
| --- | --- | --- |
| basicly-7kxnrfj | open, priority 1, in basicly | the Stop hook; C2e waits for it |
| handily-hxwjbf | 2 cuts released (0.35.1, 0.39.1); a measure open | is C5 |
| handily-kwl9m1 | closed 2026-11-28 after its live check | C4 adds `parent` and `reason` |
| handily-eq3pqp | closed 2026-11-28 after its live check | C2c matches `ran` to its lines |
| handily-8gg9ro | closed 2026-11-28; `task_list` doubles a backslash | the file writes raw lines |
| handily-dr5989 | open, not built | folds into C6b, with the hotkey check |
| handily-h4zh9h | open, not built | keeps its own file, handily-board/history ("The task history") |
| handily-tzqb8p | open, not built | folds into C6b (`[ c: copy ]` on the opened task) |
| handily-bxfx7w | built 2026-12-02: the record fit with a dim row | C6b replaces the dim row with the button of 25.10 |
| handily-eh6mbu | open, deferred | folds into C7a: the live check of the Usage block |
| handily-nvtbc | open, not built | takes `openForYou` from the board files |
| handily-wch3o5 | F7 released; F1, F3, F4, F5, F8, F11, F12 open | F1, F8 into C6b; others stay |

#### The decisions file (handily-nr5jj1, decided 2026-11-29)

The Orchestrator ordered on dev-j6oqo that each decide task the person answers reaches the basicly
goal store. The workspace program `bin/confirm` reads the lines below. The format is the contract
between handily-board and that program. The mod only writes the file. It enforces nothing, and a
failed write never refuses an answer.

- **Folder.** `HANDILY_DECISIONS_DIR` when it is set and absolute. Else
  `%LOCALAPPDATA%\handily-board\decisions` on Windows, `$XDG_STATE_HOME/handily-board/decisions`, or
  `$HOME/.local/state/handily-board/decisions`. A relative value writes nothing and logs the refusal
  to the debug log.
- **File.** One file per session, `<sessionId>.jsonl`. A session id that is not a plain name
  (letters, digits, `-` and `_`) writes nothing. The mod API has no append: the mod reads its own
  file and writes it whole. One writer per file loses no line; one shared file with two writers
  could. A reader reads every `*.jsonl` file of the folder.
- **When.** A line is written only where the answer cannot go back: after a `task_close` of Claude
  with `how person_did` and `option` succeeds, after a prompt that carries the answer entered (not
  dropped), and after the note with the answer was appended to a running turn. A board press or
  `/board pick` stays undoable until then, so an undone press writes nothing. Each of these points
  runs one check over the list, so all paths share one rule. A task id with the same answer time is
  written once.
- **What.** Only a chosen option. A rejected decide task writes no line (decision D2).
- **Known limit.** The `prompt.submit` event carries no prompt id: its fields are `text`,
  `command`, `isMeta`, `attachments`, `context`, `turnId`, `wait` and `origin` (types of the pinned
  Claude Code). `SessionInfo.promptId` names the prompt the session is on. Whether it is the prompt
  of the answer at the moment of the write is not measured, so the line has no `prompt` field.
  `transcript` names the transcript file, where a reader can find the prompt `Decision on task N` of
  a board press, or the words in `said`.
- **Known limit.** Every agent on the machine can write to the folder. A line alone is not proof
  that the person answered.

One line, version 1, one JSON object, with the keys in this order:

| Key | Type | Value |
| --- | --- | --- |
| `v` | number | `1` |
| `at` | string | UTC time of the answer, ISO 8601 with milliseconds |
| `session` | string | last folder name of the session folder (decision D1) |
| `sessionId` | string | session id, also the file name |
| `cwd` | string | absolute session folder |
| `transcript` | string | transcript file of the session; empty when it keeps none |
| `task` | object | `id` number, `title` string, `options` strings |
| `chose` | object | `number` from 1, `text` of the option |
| `said` | string or null | the words of the person that `task_close` copied; null for a press and for a typed answer |
| `via` | string | `chat` for a `task_close` of Claude and for a prompt that starts with `task N`, `board` for a press, `remote` for a press on the board of another session |

```json
{"v":1,"at":"2026-11-29T19:30:00.000Z","session":"app","sessionId":"a1b2c3d4-0000-4000-8000-000000000001","cwd":"/work/app","transcript":"/home/someone/.claude/projects/app/a1b2.jsonl","task":{"id":1,"title":"Push tag v0.1?","options":["push","wait"]},"chose":{"number":1,"text":"push"},"said":null,"via":"board"}
```

A new key keeps version 1. A changed or removed key raises `v`.

#### Open tasks of other sessions (handily-rsqa0k)

The Orchestrator accepted the design on 2026-12-04 in two deliveries. This is delivery 1, read-only.
Delivery 2, the answers, is below.

- **File.** `hooks/shared.ts` writes `<session id>.json` in the folder of `HANDILY_BOARDS_DIR`, else
  `handily/boards` of the state folder, by the folder rule of the decisions file. One session
  writes one file. It is the board file of "The board file" cut to `for_person`, with times in
  milliseconds.
- **Closed tasks (handily-9dy800).** `closed_for_person` holds the last 20 tasks that closed in the
  last 5 minutes, with `id`, `asked_at`, `how` and `at`, and with no title and no answer. The reader
  keeps the row that it last read as open, in its place, and draws the sign of the end: `✓` done,
  answered, not needed or closed, `■` rejected. The kept row also keeps its ending, because the file
  forgets it after 5 minutes. No new signal and no new colour. `◆` stands only on a task that waits
  for the person. A session with an older board writes no such list, so its closed task shows
  `✓ closed`.
- **When.** After each change of the list, and every 60 seconds while a task is open. The end of the
  session writes an empty list. A reader drops a file older than 3 minutes.
- **Listing (handily-pqbc6r).** Measured on 2026-12-24 on Claude Code 2.1.358: `$.fs.list` takes
  1.1 ms for an empty folder, 44 ms for 429 files and 159 ms for 1500, and `$.fs.stat` takes 1 ms.
  So the reader looks at the change time of the folder every 5 seconds and reads the known live
  files. It lists the folder when that time moved, when it cannot read the time, when the last
  change is less than 2 seconds old, when more than 50 files are live, when a live file is over the
  size limit, and at least once a minute.
  A write in place does not move the time of the folder. So the first write of a session, and the
  first write after 3 silent minutes, goes to `<session id>.tmp` and `$.fs.rename` puts it in
  place. When the rename fails, the session writes in place, and the other boards show it within a
  minute.
- **Trust.** Every program of this user can write such a file. So the block shows the
  text escaped, and a button only where the file says `takes_answer`.
- **Name.** `session_title` of the classic hooks, else the last folder of the session path.

Delivery 2 (handily-s84gjh) adds the answers. Measured on 2026-12-04 on Claude Code 2.1.336:
`session.send` reaches the `session.receive` hook of an idle, a working and a plan mode session in
about 0.2 s, and a consumed message is not shown to the model.

- **Path.** A button calls `$.session.send` with one line of JSON to the session id. The hook of
  the board there takes it, checks it and consumes it.
- **Who.** `origin.plugin` is a claim of the sender, so it is no proof. An answer that a model wrote
  has no plugin name and is not an answer. Any program of the same user can still forge one.
- **So an answer approves nothing.** Claude gets it as a plugin message, never with `asUser`, and
  the message says so. `hooks/remote.ts` refuses a task that names a push, a tag, a release, a delete,
  a permission, an approval, a goal, a rule or a setting. It refuses an answer text with such a
  word too. The decisions file has `via: "remote"`.
- **One check.** Only the board that asked decides. It writes `takes_answer` in its board file, so
  another board shows only the button `open` for such a task. A task with no such field is the same.
- **Digit keys (handily-wluv57).** The file also has `recommended`, the number of the recommended
  option. The free keys of `6` to `9` press it. An answer to another session has no undo, so a task
  keeps its key, and the key of an own task that you just answered stays unused for 30 seconds.

#### Open the asking session and fill its prompt box (handily-fwkt.8.39503)

The Orchestrator decided on 2026-12-16. One press opens the session and fills the text. The person
presses Enter there. No press approves by itself.

- **Who owns the text.** The asking board writes the approval text as `approval` of the task in its
  board file. The other board shows it in full before the press.
- **Message.** `handily.fill` version 1 carries the task number, the time of the question, the text
  that was drawn and a press id. The asking board compares all of them with its own list
  (`fillFor` in `hooks/remote.ts`). It fills its own stored text, never the text of the message.
- **Trust.** Any program of the same user can forge the message. The worst result is that the prompt
  box holds an approval text that this session wrote itself. Only Enter of the person sends it.
- **Reply.** The asking board writes the press id and the end to `fills` in its board file, which
  keeps the last 8. The pressing board reads it every 0.5 seconds for at most 10 seconds.
- **Double press.** One row sends one message at a time. The asking board fills one after the other.
- **Draft.** The box must be empty. The fill uses the mode `append`, so a draft that the person
  types in the same moment is not lost. The board reads the box again before it says `filled`,
  and says `mixed` when both stand there.
- **File.** `$.fs.stat` gives no file mode. So the board reads it with `ls -ld` and writes the text
  only to a file that no other user can read or write. `approvingText` gives no text when
  `maskedCredentials` finds a secret. `board_read` never shows the text to a model.
- **Name.** The row reads `session dev asks`. The name wraps and is never cut.

#### Waiting sessions in the same block (handily-d5pcrw)

Order of the Orchestrator on dev-j6oqo, 2026-12-04. The block also shows each other session that
STEER-IT reports as `waiting`, and a press opens it.

- **No answer.** The board never answers a permission prompt and sends no key to another session. It
  starts a program only on a press.
- **Open over the board (handily-6pancn).** `hooks/attach.ts` runs `claude attach` with
  `terminal: true`. So the person answers in the real dialog. A remote answer by message was refused,
  because any program of the user can forge it. Measured on 2.1.336: the board keeps working
  meanwhile.
- **Return.** `claude attach` does not end after an answer. So the board reads `claude agents --json`
  each second. When the session waits no more, it ends the attach process that it started. It finds
  that process below its own process id, never by name alone.
- **Another window.** `claude attach` opens background sessions only. For another session the row
  names the Herdr tab, else the terminal device.
- **Questions as tasks.** The person found no options on the board for a question dialog. So a
  `tool.call` hook refuses `AskUserQuestion` in a background session and makes a decide task
  (`hooks/question.ts`). The answer uses the path of handily-s84gjh and approves nothing. A question
  that can approve an action keeps its dialog. `claude agents --json` tells a background session. The
  prompt origin cannot, because the launch prompt of `claude --bg` reads as typed. So the first
  prompt does not count as typed.
- **Open tab first (handily-5pjhgz).** A press first looks for a Herdr tab that shows the session.
  Herdr gives no session id for an attached background session, so the tab label and the tool match.
  A tab with another session id never matches.
- **Fallback.** Herdr 0.9.5 has no command-line option that opens a pane with a command. So
  `hooks/waiting.ts` creates a tab with the session name in the variable `HANDILY_ATTACH` and runs
  one fixed line there. The name is never part of shell text. A name that STEER-IT refuses gets no
  button.
- **No Herdr.** With no `HERDR_PANE_ID`, or after a failed call, the press copies the command.
- **Read.** Claude Code aborts a process that starts during a drawing. Measured on 2.1.336. So the
  read starts one second after the drawing.

#### Other sessions in the Agents part (handily-o49th6)

Asked by the owner on 2026-12-04. The board lists the running sessions of `claude agents --json`, and
the Codex and Copilot sessions of STEER-IT. Each board adds `doing`, the title of its task in progress,
to its board file, so the other boards can show it. The rows have no digit key, so the keys `6` to `9`
stay with the sessions and tasks that wait for the person. `kind` of `claude agents --json` also tells
which waiting sessions `steer-it attach` can open. Only those get a button.

#### The task history (handily-h4zh9h, proposed 2026-11-30)

Proposed for the record handily-h4zh9h. The owner has not approved it. The idea is credited to
ponytail PR #1138, which keeps one CSV row for each finished task in each project. The terminal pane
comes first. The desktop gets no history in version 1.

Acceptance criteria of the record:

1. When a board task is completed, the board keeps one row in a local file outside the repository.
   The row holds the project, the task title, the cost, the agent minutes, the tokens and the test
   counts.
2. When the person runs `/board history`, the board shows the kept rows of all projects, newest
   first.
3. When the board writes the file, it drops kept rows older than the age limit.

Two conflicts with this document:

- **The Records row of handily-bx84cu (line 2406)** says "its history reads the ended board files".
  The board file of C1 is not built. Its designed last write is short: the goal, the counts and the
  tasks for the person ("Retention"). It also drops done tasks past the newest 50 ("Size"). So it
  holds no cost, tokens or test counts for a finished task. The history keeps its own file. The
  Records row becomes: `| handily-h4zh9h | open, not built | keeps its own file,
  handily-board/history ("The task history") |`.
- **Two folder rules.** The built decisions file uses `HANDILY_DECISIONS_DIR`, then
  `handily-board/decisions` under the state folder (`hooks/decisions.ts:4`, `:62-84`). The board
  file of C1 is designed with `HANDILY_STATE_DIR` and `handily/boards`, but it is not built. The
  history follows the built rule (decision B1). C1 should take the same rule when it is built.

##### The person and the task

The person is the owner. He runs several sessions and lanes over several projects. He wants to see
what the finished work cost, how long it took and whether its tests passed, across all projects. He
also wants to compare a task of today with one of last week. He looks first at the newest finished
task: its time, its project and its cost.

##### A. Where each value comes from

The board keeps its own task list in `$.state` and draws from memory. Today it keeps no value per
finished task except the task clock.

| Value | Source today | Evidence | What the build adds |
| --- | --- | --- | --- |
| Completion time | none. A task clock gets `endedAt` when the task leaves `in_progress`. A task that goes from pending straight to done gets no clock | `hooks/activity.ts:110-116` (`clockOf`), `:123-133` (`withClocks`); every list edit runs `keepClocks` (`hooks/register.tsx:678-686`, `:738-741`) | In `hostOf(...).edit`, compare the list before and after each edit. A task that is `completed` after the edit and was not before gets one row. `at` is `$.clock.now()` of that edit |
| Session | `$.session.id()`, and the last folder of the session path as its name | `hooks/register.tsx:708-709` (`decisionHost`), `hooks/names.ts:9` (`lastSegment`) | `sessionId` and `session`, as in the decisions file |
| Project | none. `lastSegment(cwd)` names the lane in a worktree, such as `board-history` | `hooks/names.ts:9`, `hooks/register.tsx:708` | Open question H8: the main repository folder, read from the `.git` entry with `$.fs` |
| Task title, id, author | the list | `types/index.d.ts` (`BoardTask`), `hooks/tasks.ts:263` (`setStatus`) | Masked with `maskedCredentials` (`hooks/credentials.ts`) before the write. Escaped before each draw |
| Agent minutes | the clock of the task: `took` is `endedAt - startedAt`, as the pane draws it | `types/index.d.ts:86` (`BoardTaskClock`), `hooks/pane.tsx:436` | `took_ms` uses the same rule, so the history and the pane show the same number. Subagent time is open (H4): `BoardAgent` has `startedAt` and `endedAt` (`types/index.d.ts:147`), but nothing links an agent to a task |
| Tool calls | `endCalls - startCalls` of the clock | `hooks/activity.ts:110-116` | `calls`, shown only on an opened row |
| Cost | only the session total, `vitals.usd`, from `session.measure` and `$.session.usage()` | `hooks/vitals.ts:26-27`, `:71`, `:92`; `hooks/register.tsx:2472-2485`, `:1716` | An accumulator for each task in the activity state. Each cost reading adds its rise since the previous reading to the tasks in progress at that moment, split equally. A drop (a reset) adds nothing and starts again from the new value. The engine says the figure is an estimate (`SessionCost`, engine types `index.d.ts:15440-15465`), so the pane labels it `est.` |
| Tokens | none. `vitals.tokens` is the size of the context window, not the tokens used. `turn.complete` carries `usage`, but the board never reads it | `hooks/vitals.ts:21`, `:67`; `hooks/register.tsx:2544-2570`; `TurnStepResult.usage` (engine types `index.d.ts:19909`); the board reads step usage only for agent rows (`hooks/agents.ts:520-528`) | Each `turn.step` result with `usage`, of the main loop (`hooks/register.tsx:2518-2535`) and of each subagent (`noteStep`, `:1389`), adds its four counts to the tasks in progress, split equally |
| Test counts | not on the board. `handily-tests` keeps its last 20 runs in its own state, `{ plugin: 'handily-tests', key: 'runs' }`, each with `endedAt` and `passed`, `failed`, `total` | `mods/handily-tests/types/index.d.ts:29`, `mods/handily-tests/hooks/runs.ts:6`, `:296`, `mods/handily-tests/hooks/register.ts:54` | The last run whose `endedAt` falls inside the window of the task. This waits for probe P-H1: the board reads `handily-workitems` state (`hooks/register.tsx:744`), but it lists that mod under `dependencies` in `.claude-plugin/plugin.json`. It does not list `handily-tests` there (H7) |
| A model for the file | the decisions file: one JSONL file per session; read whole and written whole, because `$.fs` has no append; one writer per file; writes in a queue | `hooks/decisions.ts:4`, `:62-88`, `:172-189`, `:191-206` | The same pattern, with a shared folder function |

`$.fs` has `read`, `write`, `list`, `exists`, `stat` and `ancestors`, but no append, rename or
delete ("The write" above). `$.fs.list` returns `mtimeMs` for each entry (engine types
`index.d.ts:4348`), and the store reader already sorts files by it (`hooks/store.ts:383-391`).

##### B. The file

Decisions, each the recommended answer of its open question:

- **B1, folder.** `HANDILY_HISTORY_DIR` when it is set and absolute. Else
  `%LOCALAPPDATA%\handily-board\history` on Windows, else `$XDG_STATE_HOME/handily-board/history`
  when that is absolute, else `$HOME/.local/state/handily-board/history`. A relative
  `HANDILY_HISTORY_DIR` is refused by name: nothing is written or read, and the pane says so. A
  relative `XDG_STATE_HOME` falls through to `HOME`, as in `decisionsFolder`. One function holds the
  rule for both files: `decisionsFolder` becomes a rule that takes the variable name and the
  subfolder. "Keep each rule in one place."
- **B2, file layout.** One file for each session, `<folder>/<sessionId>.jsonl`. The session id must
  match `^[A-Za-z0-9_-]{1,128}$`, as in `decisionsFile`. The board writes only its own file, through
  a queue (`decisionKeep`). With one writer per file, no row is lost. A shared file with two writers
  can lose a row, because `$.fs` has no append and no compare-and-set (H1).
- **B3, format.** JSON Lines, version 1, keys in a fixed order. A new key keeps `v` 1, and a changed
  or removed key raises it. This matches the decisions file. There is no CSV in version 1 (H3).
- **B4, age limit.** 30 days, counted from `at`. It is a constant in version 1, not a setting (H2).
- **B5, when rows drop.** Each write of the own file drops its rows older than 30 days. Readers skip
  rows older than 30 days. They also skip a file whose `mtimeMs` is older than 30 days, because no
  row in it can be newer than its last write. A file of an ended session is never written again, so
  its old rows stay on disk until the person prunes them. The README gives the prune line: `find
  <folder> -name '*.jsonl' -mtime +30 -delete`. No board deletes a file, as "Retention" says (H1
  names this gap in criterion 3).
- **B6, one row for each task.** The key is `sessionId`, the task id and `started_at`, or `at` for a
  task that never started. Task ids restart after a resume, so the id alone is not unique. A task
  that is reopened and done again replaces its row. Its clock keeps `startedAt`, so `took` covers
  both runs, as on the pane. The cost and tokens add up across both runs, with no double count.
- **B7, which tasks.** Only tasks of the main list of the session. Tasks for the person (`for:
  'person'`) are not included: the decisions file keeps decide tasks. The plan lists of subagents
  are not included either (H9). `/board clear`, `/clear` and a resume never remove a kept row. A
  task in progress at `/clear` or a resume never completes, so it gets no row.
- **B8, caps.** The own file holds at most 1000 rows (the newest are kept) and at most 512 KiB. A
  reader reads the newest 200 files by `mtimeMs`, each at most 512 KiB, and counts the rest by name.
  The pane first draws the newest 20 rows.
- **B9, reads.** The pane reads when it opens, then every 60 seconds while it is shown, as the this
  machine tab reads only while shown. The rows of this session come from memory, so they show at
  once and also when the write fails.
- **B10, the write.** One `$.fs.write` of the whole text, in place. A reader that meets a line that
  does not parse skips it and counts it, and the next read tries again. A cut last line never
  parses.

One row, version 1:

| Key | Type | Value |
| --- | --- | --- |
| `v` | number | `1` |
| `at` | string | UTC time of the completion, ISO 8601 with milliseconds |
| `project` | string | H8 |
| `session` | string | last folder of the session path, as in the decisions file |
| `sessionId` | string | the session id, also the file name |
| `task` | object | `id` number, `title` string (masked), `by` `model`, `person` or `tracker`, `item` string or null |
| `started_at` | string or null | UTC time of the first start; null when the task never was in progress |
| `took_ms` | number or null | `endedAt - startedAt` of the clock |
| `calls` | number or null | tool calls inside the clock |
| `cost` | object or null | `usd`, `split` (a reading was shared with another task), `unknown_price` |
| `tokens` | object or null | `input`, `output`, `cache_read`, `cache_write`, `split` |
| `tests` | object or null | `runs` (in the window). With a run: `runner`, `passed`, `failed`, `total`, `at` of the last run. `{"runs":0}` means no run, a known zero; null means no reading |
| `why` | object | for each null field, a reason word: `never_started`, `no_ledger`, `no_reader` |

```json
{"v":1,"at":"2026-11-30T13:05:12.000Z","project":"handily","session":"board-history","sessionId":"3f2a9c1e-0000-4000-8000-000000000003","task":{"id":3,"title":"Draw the history pane mocks","by":"model","item":null},"started_at":"2026-11-30T12:53:02.000Z","took_ms":730000,"calls":41,"cost":{"usd":0.42,"split":true,"unknown_price":false},"tokens":{"input":14012,"output":31220,"cache_read":1702400,"cache_write":52310,"split":true},"tests":{"runs":3,"runner":"vitest","passed":42,"failed":0,"total":42,"at":"2026-11-30T13:03:40.000Z"},"why":{}}
```

The file holds no prompt, no tool input or output and no path except the session name. Every agent
on the machine can write to the folder, so a row is information and never evidence.

##### C. The pane

- **Opening.** `/board history` opens a third board pane, id `history`, title `history`. It joins
  `BOARD_PANES` (`hooks/board.ts:5-12`), so `showPane` closes the other board pane (`:89-95`). The
  board stays one pane, and one close closes it, as handily-c6yihd decided. When the pane was
  hidden, it opens with `focus` and takes the keyboard. When it is already shown, the keyboard stays
  at the prompt, and the footer reads `keys: ctrl+x tab, then h`.
- **Closing.** The close mark of the engine, or `/board close`. `/board` opens this session and
  closes history, because `isTasksSeen` is false while history is shown (`hooks/board.ts:65`,
  `:104-107`). `/board machine` does the same for this machine.
- **Text.** `/board history text` prints the newest 50 rows as text, then the count of the rest. It
  is the path for a screen reader, a pipe and the desktop. Titles from other sessions are quoted as
  data.
- **Parser.** `hooks/commands.ts` gains the word `history`. The reply to an unknown argument names
  `/board history [text]`.
- **Layout.** A head with the counts and the position, then a day head for each local day, then the
  rows, newest first. Docked, a row takes two lines: the time, the project and the title, then took,
  cost, tokens and tests. Inline, a row is one line of a table. Each row is an expander (`▸` closed,
  `▾` open), as in 25.0.
- **Sums.** A day head and the pane head add the costs of every kept row of the day, also rows
  behind the fold. A row with no cost is left out of the sum and counted: `est. $1.13 · 1 no cost`.
- **Missing values.** `—` means no reading, never zero. `no tests` means that no test ran in the
  task. The opened row names the reason.
- **Keys.** Tab, Shift-Tab, up and down move between rows and buttons. Enter opens or closes a row,
  or presses a button. `m` presses `[ m: +N older ]`. `h` opens the key list. Esc gives the keyboard
  back. The pane has no digit keys: 1 to 5 and 6 to 9 belong to the this session pane
  (handily-e83jxw), and a digit here does nothing.
- **More rows.** `[ m: +N older · to <date> ]` adds 20 rows in its place. The first added row takes
  the focus on the screen row where the button was, so the view does not move (handily-7vcozj). This
  differs from 25.0, where the focus stays on the pressed row. Here the pressed button moves 40
  lines down, so keeping the focus on it would scroll the view. The head shows the position, such as
  `rows 1-40 of 143`. There are no page keys and no scrollbar, as in 25.18: a pane gets no scroll
  event.
- **Resize.** The pane draws again at the new width, as every board pane does.

Mock conventions. The legend at the head of `docs/mocks.md` and the conventions of 8.0, 11.0, 19.0
and 25.0 apply. A note right of a frame explains a row; the mod does not draw it. Widths: docked
body 41 (fullscreen from 110 columns, so also a 120-column fullscreen terminal), docked body 30,
inline body 76 (80 columns) and inline body 116. Body 116 is new to this repository. It is my
reading of a 120-column terminal that is not fullscreen, where the pane stands inline above the
prompt at full width. A script measured every framed line with `unicodedata.east_asian_width`,
counting W and F as 2 and every other character as 1. It read 250 framed lines in 21 blocks: each is
45 columns at body 41, 34 at body 30, 80 at body 76 and 120 at body 116. Each line of the text reply
is at most 113 columns. No wide character is used. The ambiguous characters `· — … ─ │ ╭ ╮ ╯ ╰ ■ ◆ Ⓑ
Ⓒ Ⓧ` count as one column, as in the rest of the file.

Colours for every block: the `History` head and each day head in bold. Times, `tok`, `read 4s ago`,
the column names, the rule and the footer are dim, with each key in bold. `✓ … passed` is in
`success`. `■ … failed` and `■` read failures are in `error`. `◆` lines are in `warning`. `no tests`
and `—` are in `inactive`. Each mark has a word beside it.

###### 26.1 Docked, body 41: a few rows from 2 projects

The scene: Monday 2026-11-30, 14:20. Five tasks finished in two projects since yesterday.

```text
╭─────────────────────────────────────────✕─╮
│ History  5 tasks · 2 projects · 30 days   │  all projects, newest first
│ est. $2.86 · read 4s ago                  │  cost is the /cost estimate
│ ───────────────────────────────────────── │
│ Today  3 tasks · est. $1.29               │  a day head: local date, bold
│ ▸ 14:05 handily   Draw the history pane…  │  focus here after /board history
│     12m · $0.42 · 1.8M tok · ✓ 42 passed  │  took · cost · tokens · tests
│ ▸ 13:40 api       Fix the login redirect  │
│     31m · $0.71 · 4.2M tok · ■ 2 failed   │  a mark and a word: never colour alone
│ ▸ 11:58 handily   Pin the board release   │
│     4m · $0.16 · 610k tok · no tests      │  no test run in the task: a known zero
│ Yesterday  2 tasks · est. $1.57           │
│ ▸ 17:22 api       Add a rate limit to th… │  a cut title ends with …; Enter opens it
│     48m · $1.02 · 6.9M tok · ✓ 118 passed │
│ ▸ 16:03 handily   Write the decisions fi… │
│     22m · $0.55 · 2.7M tok · ✓ 40 passed  │
│ ───────────────────────────────────────── │
│ Enter: open · h: keys · Esc: leave        │  footer of the focused pane
╰───────────────────────────────────────────╯
```

The same pane, shown while the keyboard stays at the prompt:

```text
╭─────────────────────────────────────────✕─╮
│ History  5 tasks · 2 projects · 30 days   │  shown, but the keyboard is at the prompt
│ est. $2.86 · read 4s ago                  │
│ ───────────────────────────────────────── │
│ keys: ctrl+x tab, then h                  │  the footer of 25.2
╰───────────────────────────────────────────╯
```

The rows between the head and the footer are those of the first block.

###### 26.2 Docked, body 41: empty and loading

```text
╭─────────────────────────────────────────✕─╮
│ History  nothing in the last 30 days      │  dim
│ A row is kept when a board task is done:  │
│ the project, the task, the time, the      │
│ cost, the tokens and the tests. Rows      │
│ older than 30 days drop.                  │
│ ───────────────────────────────────────── │
│ h: keys · Esc: leave                      │  nothing to open, so no Enter
╰───────────────────────────────────────────╯
```

```text
╭─────────────────────────────────────────✕─╮
│ History  reading 14 files…                │  the first read after /board history
│ this session first, from memory           │  dim
│ ───────────────────────────────────────── │
│ Today  1 task · est. $0.42                │
│ ▸ 14:05 handily   Draw the history pane…  │  focus
│     12m · $0.42 · 1.8M tok · ✓ 42 passed  │
│ ───────────────────────────────────────── │
│ Enter: open · h: keys · Esc: leave        │
╰───────────────────────────────────────────╯
```

###### 26.3 Docked, body 41: many rows

The top of the pane. The pane is taller than the view; Tab or down moves the view, as in 25.10.

```text
╭─────────────────────────────────────────✕─╮
│ History  143 tasks · 3 projects · 30 days │
│ rows 1-20 of 143 · est. $61.40 · 4s       │  the position: rows drawn of all kept
│ ───────────────────────────────────────── │
│ Today  6 tasks · est. $2.63               │
│ ▸ 14:05 handily   Draw the history pane…  │  focus; the pane is taller than the view
│     12m · $0.42 · 1.8M tok · ✓ 42 passed  │
│ ▸ 13:40 api       Fix the login redirect  │
│     31m · $0.71 · 4.2M tok · ■ 2 failed   │
│ ▸ 13:02 paym…vice Retry the refund webho… │  a long project: first 4 … last 4
│     9m · $0.23 · 1.1M tok · ✓ 311 passed  │
│ ▸ 11:58 handily   Pin the board release   │
│     4m · $0.16 · 610k tok · no tests      │
│ ▸ 10:47 api       Split the session table │
│     26m · $0.63 · 3.5M tok · ✓ 97 passed  │
│ ▸ 09:15 handily   Read the test runs of…  │
│     19m · $0.48 · 2.4M tok · ✓ 40 passed  │
│ Yesterday  9 tasks · est. $4.10           │  Tab or down moves on; the view follows
╰───────────────────────────────────────────╯
```

The end of the 20 drawn rows, after Tab reached the button:

```text
╭─────────────────────────────────────────✕─╮
│ Thu 2026-11-26  3 tasks · est. $0.89      │  counts every kept row of the day
│ ▸ 15:31 api       Log the slow queries    │
│     14m · $0.37 · 1.9M tok · ✓ 97 passed  │
│ ▸ 10:12 handily   Fix the fold of the ba… │
│     18m · $0.40 · 2.2M tok · ✓ 39 passed  │
│ [ m: +123 older · to 2026-11-01 ]         │  focus; 09:40 is behind the fold
│ ───────────────────────────────────────── │
│ Enter: press · m: more · h: keys · Esc    │
╰───────────────────────────────────────────╯
```

After `m` or Enter. The head now reads `rows 1-40 of 143`, and the button stands after the 40th row
as `[ m: +103 older · to 2026-11-01 ]`.

```text
╭─────────────────────────────────────────✕─╮
│ Thu 2026-11-26  3 tasks · est. $0.89      │  after m or Enter: the view does not move
│ ▸ 15:31 api       Log the slow queries    │
│     14m · $0.37 · 1.9M tok · ✓ 97 passed  │
│ ▸ 10:12 handily   Fix the fold of the ba… │
│     18m · $0.40 · 2.2M tok · ✓ 39 passed  │
│ ▸ 09:40 api       Add the health route    │  focus: the first added row, on the
│     7m · $0.12 · 820k tok · ✓ 95 passed   │  screen row where the button was
│ Wed 2026-11-25  5 tasks · est. $2.20      │
│ ▸ 18:02 paym…vice Add the refund report   │
│     33m · $0.88 · 4.6M tok · ■ 1 failed   │
╰───────────────────────────────────────────╯
```

###### 26.4 Docked, body 41: a row pressed open, and rows with missing values

```text
╭─────────────────────────────────────────✕─╮
│ History  5 tasks · 2 projects · 30 days   │
│ est. $2.70 · 1 no cost · read 4s ago      │  a sum skips a row with no cost, and says so
│ ───────────────────────────────────────── │
│ Today  3 tasks · est. $1.13 · 1 no cost   │
│ ▾ 14:05 handily   Draw the history pane   │  pressed open: the whole title wraps
│   mocks of the board for handily-h4zh9h   │
│     task 3 · session board-history        │  the lane name is the session
│     by claude · started 13:53 · 41 tools  │
│     took 12m · est. $0.42                 │
│     part of the cost split with task 4    │  two tasks ran at once
│     tokens 1.8M: in 14k · out 31k         │  the four counts of the engine
│       cache read 1.7M · cache write 52k   │
│     tests ✓ 42 of 42 passed               │
│       vitest · the last run, 14:03        │  the last run inside the task
│ ▸ 13:40 api       Fix the login redirect  │
│     31m · $0.71 · 4.2M tok · ■ 2 failed   │
│ ▸ 11:58 handily   Rename the band setting │  a row with missing values
│     not timed · cost — · tok — · tests —  │  — means no reading, never zero
│ ───────────────────────────────────────── │
│ Enter: close · h: keys · Esc: leave       │  the footer names the action of the focus
╰───────────────────────────────────────────╯
```

```text
╭─────────────────────────────────────────✕─╮
│ ▾ 11:58 handily   Rename the band setting │  the row of the block above, pressed open
│     task 7 · session handily · by you     │
│     not timed · cost — · tok — · tests —  │
│     all four: never in progress           │  done from pending: no clock, nothing accrued
│ ▾ 10:20 api       Bump the lint rules     │  a second row, pressed open
│     task 2 · session api · by claude      │
│     took 6m · cost — · 240k tok · tests — │
│     cost —: this host keeps no cost       │  SessionCost absent
│     tests —: handily-tests not read       │  not installed, or the probe failed
╰───────────────────────────────────────────╯
```

###### 26.5 Docked, body 41: files that cannot be read

```text
╭─────────────────────────────────────────✕─╮
│ History  2 tasks · 1 project · 30 days    │  the rows that were read
│ est. $0.58 · read 4s ago                  │
│ ■ 1 file not read: 9c1e….jsonl is         │  error: a file over the size limit
│   over 512 KiB                            │
│ ◆ 3 lines not read in 2 files: not        │  warning: lines that do not parse
│   JSON or not version 1                   │
│ ◆ rows of this session not kept: EACCES   │  warning: its own write failed
│   they show here until the session ends   │  they stay in memory
│ ───────────────────────────────────────── │
│ Today  2 tasks · est. $0.58               │
│ ▸ 14:05 handily   Draw the history pane…  │
│     12m · $0.42 · 1.8M tok · ✓ 42 passed  │
│ ▸ 11:58 handily   Pin the board release   │
│     4m · $0.16 · 610k tok · no tests      │
│ ───────────────────────────────────────── │
│ Enter: open · h: keys · Esc: leave        │
╰───────────────────────────────────────────╯
```

```text
╭─────────────────────────────────────────✕─╮
│ History  ■ the folder was not read        │  error: EACCES, or not a folder
│   EACCES: ~/.local/state/handily-board/   │
│   history                                 │
│   this session shows from memory          │
│ ───────────────────────────────────────── │
│ Today  1 task · est. $0.42                │
│ ▸ 14:05 handily   Draw the history pane…  │
│     12m · $0.42 · 1.8M tok · ✓ 42 passed  │
│ ───────────────────────────────────────── │
│ Enter: open · h: keys · Esc: leave        │
╰───────────────────────────────────────────╯
```

```text
╭─────────────────────────────────────────✕─╮
│ History  ◆ the folder is refused:         │  a relative HANDILY_HISTORY_DIR
│   HANDILY_HISTORY_DIR is not absolute.    │
│   Nothing is kept or read. Set an         │
│   absolute path, or unset it.             │
│ ───────────────────────────────────────── │
│ Today  1 task · est. $0.42                │  this session, from memory
│ ▸ 14:05 handily   Draw the history pane…  │
│     12m · $0.42 · 1.8M tok · ✓ 42 passed  │
│ ───────────────────────────────────────── │
│ Enter: open · h: keys · Esc: leave        │
╰───────────────────────────────────────────╯
```

###### 26.6 Inline, 120 columns (body 116)

A few rows from 2 projects:

```text
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────✕─╮
│ History  5 tasks · 2 projects · last 30 days · est. $2.86 · read 4s ago                                              │  all projects, newest first
│   time   project    task                                                        took     cost  tokens  tests         │  dim column names
│ Today  3 tasks · est. $1.29                                                                                          │
│ ▸ 14:05  handily    Draw the history pane mocks                                  12m    $0.42    1.8M  ✓ 42 passed   │  focus
│ ▸ 13:40  api        Fix the login redirect                                       31m    $0.71    4.2M  ■ 2 failed    │
│ ▸ 11:58  handily    Pin the board release                                         4m    $0.16    610k  no tests      │
│ Yesterday  2 tasks · est. $1.57                                                                                      │
│ ▸ 17:22  api        Add a rate limit to the login route                          48m    $1.02    6.9M  ✓ 118 passed  │
│ ▸ 16:03  handily    Write the decisions file                                     22m    $0.55    2.7M  ✓ 40 passed   │
│ Enter: open · h: keys · Esc: leave · /board: this session                                                            │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Many rows, files not read, a row pressed open and a row with missing values:

```text
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────✕─╮
│ History  143 tasks · 3 projects · last 30 days · rows 1-20 of 143 · est. $61.40 · 2 no cost · read 4s ago            │  many rows
│ ■ 1 file not read: 9c1e….jsonl is over 512 KiB · ◆ 3 lines not read in 2 files: not JSON or not version 1            │  errors stay on one row
│   time   project    task                                                        took     cost  tokens  tests         │
│ Today  4 tasks · est. $1.36 · 1 no cost                                                                              │
│ ▾ 14:05  handily    Draw the history pane mocks of the board for handily-h4zh…   12m    $0.42    1.8M  ✓ 42 passed   │  pressed open
│       Draw the history pane mocks of the board for handily-h4zh9h                                                    │
│       task 3 · session board-history · by claude · started 13:53 · 41 tools · part of the cost split with task 4     │
│       tokens in 14k · out 31k · cache read 1.7M · cache write 52k · tests ✓ 42 of 42 passed, vitest, last run 14:03  │
│ ▸ 13:40  api        Fix the login redirect                                       31m    $0.71    4.2M  ■ 2 failed    │
│ ▸ 13:02  paym…vice  Retry the refund webhook                                      9m    $0.23    1.1M  ✓ 311 passed  │
│ ▸ 11:58  handily    Rename the band setting                                        —        —       —  —             │  missing values: — is no reading
╰──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

```text
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────✕─╮
│ ▸ 10:12  handily    Fix the fold of the band                                     18m    $0.40    2.2M  ✓ 39 passed   │  the end of the drawn rows
│ [ m: +123 older · to 2026-11-01 ]                                                                                    │  focus; a press adds 20 rows in its place
│ Enter: press · m: more · h: keys · Esc: leave · /board: this session                                                 │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Empty, loading and the folder errors:

```text
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────✕─╮
│ History  nothing in the last 30 days · a row is kept when a board task is done · rows older than 30 days drop        │  empty
│ h: keys · Esc: leave                                                                                                 │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

```text
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────✕─╮
│ History  reading 14 files… · this session first, from memory                                                         │  loading
│   time   project    task                                                        took     cost  tokens  tests         │
│ Today  1 task · est. $0.42                                                                                           │
│ ▸ 14:05  handily    Draw the history pane mocks                                  12m    $0.42    1.8M  ✓ 42 passed   │  focus
│ Enter: open · h: keys · Esc: leave · /board: this session                                                            │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

```text
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────✕─╮
│ History  ■ the folder was not read: EACCES: ~/.local/state/handily-board/history · this session shows from memory    │  not read
│ ◆ rows of this session not kept: EACCES · they show here until the session ends                                      │  own write failed
│ History  ◆ the folder is refused: HANDILY_HISTORY_DIR is not absolute. Nothing is kept or read.                      │  refused
╰──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

###### 26.7 Inline, 80 columns (body 76)

```text
╭────────────────────────────────────────────────────────────────────────────✕─╮
│ History  5 tasks · 2 projects · 30 days · est. $2.86 · 4s                    │
│   time  project   task                          took   cost   tok tests      │
│ Today  3 tasks · est. $1.29                                                  │
│ ▸ 14:05 handily   Draw the history pane mocks    12m  $0.42  1.8M ✓ 42/42    │  passed of total
│ ▸ 13:40 api       Fix the login redirect         31m  $0.71  4.2M ■ 2 failed │
│ ▸ 11:58 handily   Pin the board release           4m  $0.16  610k no tests   │
│ Yesterday  2 tasks · est. $1.57                                              │
│ ▸ 17:22 api       Add a rate limit to the logi…  48m  $1.02  6.9M ✓ 118/118  │  a cut title: Enter opens it
│ ▸ 16:03 handily   Write the decisions file       22m  $0.55  2.7M ✓ 40/40    │
│ Enter: open · h: keys · Esc: leave                                           │
╰──────────────────────────────────────────────────────────────────────────────╯
```

###### 26.8 Docked, body 30

```text
╭──────────────────────────────✕─╮
│ History  5 tasks · 2 projects  │
│ 30 days · est. $2.86 · 4s      │
│ ────────────────────────────── │
│ Today  3 · est. $1.29          │  "tasks" drops
│ ▸ 14:05 handily   Draw the hi… │
│     12m · $0.42 · ✓ 42 passed  │  tokens drop; open the row for them
│ ▸ 13:40 api       Fix the log… │
│     31m · $0.71 · ■ 2 failed   │
│ ▸ 11:58 handily   Pin the boa… │
│     4m · $0.16 · no tests      │
│ Yesterday  2 · est. $1.57      │
│ ▸ 17:22 api       Add a rate…  │
│     48m · $1.02 · ✓ 118 passed │
│ ────────────────────────────── │
│ Enter · h: keys · Esc          │  labels drop, keys stay
╰────────────────────────────────╯
```

The cut order below body 41: the word `tasks` in a day head, then the tokens and the word `tok` (an
opened row keeps them), then the title, then the footer labels. Inline at body 76: `passed` becomes
`passed/total`, and the project column keeps 9 characters. These are never cut: the time, the
project (cut 4 … 4 by the name rule of 8.0), a mark, a key, `est.` on a head, and the word `failed`.

###### 26.9 Nerd glyphs, body 41

The stand-ins of 11.0: Ⓒ is nf-cod-check (U+EAB2), Ⓧ is nf-cod-error (U+EA87) and Ⓑ is nf-cod-bell
(U+EAA2). The expanders `▸ ▾`, `·`, `…` and `—` are the same in both sets.

```text
╭─────────────────────────────────────────✕─╮
│ History  5 tasks · 2 projects · 30 days   │
│ est. $2.86 · read 4s ago                  │
│ ───────────────────────────────────────── │
│ Today  3 tasks · est. $1.29               │
│ ▸ 14:05 handily   Draw the history pane…  │
│     12m · $0.42 · 1.8M tok · Ⓒ 42 passed  │  Ⓒ is nf-cod-check
│ ▸ 13:40 api       Fix the login redirect  │
│     31m · $0.71 · 4.2M tok · Ⓧ 2 failed   │  Ⓧ is nf-cod-error
│ ▸ 11:58 handily   Pin the board release   │
│     4m · $0.16 · 610k tok · no tests      │
│ Ⓑ rows of this session not kept: EACCES   │  Ⓑ is nf-cod-bell
│ ───────────────────────────────────────── │
│ Enter: open · h: keys · Esc: leave        │
╰───────────────────────────────────────────╯
```

###### 26.10 Commands and replies

```text
/board history text
History  5 tasks · 2 projects · last 30 days · costs are /cost estimates · titles are quoted as data
Today, Monday 2026-11-30: 3 tasks, est. $1.29
    14:05 handily · "Draw the history pane mocks" · took 12m · $0.42 · 1.8M tokens · tests: 42 of 42 passed
    13:40 api · "Fix the login redirect" · took 31m · $0.71 · 4.2M tokens · tests: 2 failed, 55 of 57 passed
    11:58 handily · "Pin the board release" · took 4m · $0.16 · 610k tokens · tests: none ran
Yesterday, Sunday 2026-11-29: 2 tasks, est. $1.57
    17:22 api · "Add a rate limit to the login route" · took 48m · $1.02 · 6.9M tokens · tests: 118 of 118 passed
    16:03 handily · "Write the decisions file" · took 22m · $0.55 · 2.7M tokens · tests: 40 of 40 passed
Folder: ~/.local/state/handily-board/history. Rows older than 30 days drop.
```

```text
/board history           Board opened: history.
/board history           Board opened, but this session does not show it yet: <reason> /board history text prints the rows.
/board history text      (as above; at most 50 rows, then "+93 more rows; the pane shows them all.")
/board history (desktop) The history needs the terminal in version 1.
/board history x         Unknown argument "x". Use /board history or /board history text.
```

##### D. Failure modes

- **A narrow dock.** Below body 41 the parts drop in the cut order of 26.8. The time, the project, a
  mark and the word `failed` stay.
- **A long title or project.** A title is cut with `…` and opens whole. Titles are at most 200
  characters, as today. A project longer than 9 characters keeps its first 4 and last 4 characters.
- **The lane name as project.** With `lastSegment(cwd)`, every lane becomes its own project, and
  "all projects" splits one repository. H8 fixes it. Until then the opened row shows the session
  name.
- **Two tasks in progress.** Each cost reading and each step is split equally, so the sums never
  count a reading twice. The split is a guess at who used what. The row says `part of the cost split
  with task 4`.
- **A reading after the completion.** The cost reading of the step that marks a task done can arrive
  after the completion edit. That rise then goes to the next task in progress, or to none. The order
  is not measured (P-H2).
- **No cost ledger, an unknown price or a subscription.** `cost —` with the reason, and the sum
  names `1 no cost`. On a subscription the figure is not a charge. The head says `est.`, and the
  reply says `costs are /cost estimates`.
- **A task done from pending.** It has no clock, so took, cost, tokens and tests are `—`. The opened
  row says `never in progress`.
- **No handily-tests, or the probe fails.** `tests —` with `handily-tests not read`. `no tests`
  appears only when the reader worked and no run fell in the window.
- **More than 20 test runs in one task.** handily-tests keeps 20 runs. The last run is always kept,
  and the history needs only the last run in the window, so the counts stay right. `runs` can then
  count low.
- **A half-written file.** The write is in place, with no rename. A cut last line does not parse.
  The reader skips and counts it, and the next read tries again.
- **A file over the size limit, or too many files.** A file over 512 KiB is named as not read, and
  the other files still show. Past 200 files, the oldest are counted, not read.
- **The folder grows.** One file per session, about 12 a day. Readers skip files older than 30 days
  by `mtimeMs`. The README gives the prune line. No board deletes a file.
- **A clock jump.** A row more than 1 day in the future is counted as not read, so it cannot stay at
  the top. A sleep changes nothing, because rows are written only at completion.
- **Secrets in a title.** The title passes `maskedCredentials` before the write. A secret in a shape
  that the mask does not know can still land in the file. The file gets the mode of the umask,
  because `$.fs.write` takes no mode.
- **Text from other sessions.** It is escaped before each draw. The text reply quotes each title as
  data.
- **A forged row.** Any local process can write to the folder. The history is information, never
  evidence of work done.
- **Colour blindness and light themes.** `✓ passed`, `■ failed`, `◆` with words, and `—` with a
  reason when opened. No meaning rests on colour.
- **A screen reader or a pipe.** `/board history text` prints every fact in words, with `tests: none
  ran` and `cost: no reading`, never a bare `—`.
- **A dropped mouse press.** The host drops a press whose release lands one cell away
  (handily-kkzm06). Every press has a key and a command.
- **The desktop.** It writes no rows and shows no pane in version 1. Tasks finished there are
  missing from the history. The reply says so.
- **A mod reload in a task.** The accumulators live in the activity state, with the clocks, so a
  reload keeps them. A `/clear` resets the list, and its tasks in progress get no row.

Open questions, each with a recommended answer:

- **H1, one file for each session or one shared file.** Recommended: one for each session (B2). A
  shared file can lose a row when two sessions write at once, and nothing can lock it. The cost:
  criterion 3 holds only for the file the board writes. An ended session never writes its file
  again, so its old rows stay on disk until the prune line removes them. Readers never show them.
  The owner should accept this reading of criterion 3, or ask for the shared file and accept a rare
  lost row.
- **H2, the age limit.** Recommended: 30 days, fixed. Seven days, the reader limit of the board
  file, is too short to compare weeks. A setting can come later.
- **H3, the format.** Recommended: JSON Lines, as the decisions file. CSV breaks on a comma or a
  line break in a title and has no version. A `/board history csv` export can come later.
- **H4, the meaning of "agent minutes".** Recommended: the wall time of the task, `took`, as the
  pane draws it. Subagent time needs agents linked to tasks, which cut C4b of handily-bx84cu adds.
  Then an `agent_ms` key can follow, with no version change.
- **H5, which tokens.** Recommended: the pane shows the sum of the four counts, and the file keeps
  each count. The alternative is output tokens alone, which are smaller and easier to compare but
  hide the context cost.
- **H6, two tasks in progress.** Recommended: split each reading equally (A, cost and tokens). The
  alternative, start and end snapshots, counts the overlap twice.
- **H7, the source of the test counts.** Recommended: read the `runs` state of handily-tests with no
  dependency entry, after probe P-H1 shows that `$.state.get` reads a plugin that is not listed
  under `dependencies`. If it does not, tests stay `—` in version 1 and the key stays in the format.
  A dependency entry is not recommended: it would make handily-tests required, and each mod stands
  alone.
- **H8, the project name.** Recommended: walk up from the session folder with `$.fs.exists` and
  `$.fs.read`. A `.git` file holds `gitdir: <main>/.git/worktrees/<lane>`, and the project is the
  last folder of `<main>`. A `.git` folder gives the name of the folder that holds it. With neither,
  `lastSegment(cwd)`. Read once at session start. No child process runs. `session` keeps the rule of
  the decisions file.
- **H9, which tasks.** Recommended: only the main list (B7). Tasks for the person are not work of
  the agent, and the decisions file already keeps decide tasks. Subagent plans would show each step
  twice.
- **H10, the board file.** Recommended: the history stays apart from the board file of C1, and the
  Records row changes as above. C1 then takes the folder rule of B1.
- **H11, the desktop.** Recommended: not in version 1, as for the board file. `$.fs` on the desktop
  is not measured (8.17).
- **H12, a project filter.** Recommended: not in version 1. The pane is newest first across all
  projects, as criterion 2 says. `/board history <project>` can come later.
- **H13, when to read.** Recommended: on open, every 60 seconds while shown, and at once after its
  own write. The this machine tab reads every 15 seconds, but finished tasks change more slowly.
- **H14, the help key.** Recommended: `h`, as in 25.0, not `?`. This is the same deviation as in
  25.18. The history pane footer is the `h: keys` button since handily-board 0.49.0, and the
  footer reads `keys: ctrl+x tab, then h` while the pane does not hold the keyboard.
  `/board keys` prints the keys as text (handily-dr5989). The this session pane has the same key row
  under the Add input since handily-dr5989, on the terminal only.

Probes before the build:

- **P-H1.** Does `$.state.get({ plugin: 'handily-tests', key: 'runs' })` work when the board does
  not list handily-tests under `dependencies`, and what does it return when that mod is not
  installed?
- **P-H2.** Within one step, does the `session.measure` cost reading arrive before or after the
  `task_update` that completes a task?
- **P-H3.** Does the `m` hotkey work for a button scrolled out of view? This is the open check of
  handily-dr5989.
- **P-H4.** Does `$.ui.focus` on the key of the first added row take hold after the draw? It has the
  same open live check as `up` and `down`.

##### Commands and keyboard access

| Action | Key | Command |
| --- | --- | --- |
| Open the history | - | `/board history` |
| Focus the pane | ctrl+x tab (engine) | `/board history` when it is hidden |
| Leave the pane | Esc | - |
| Move between rows and buttons | up, down, Tab, Shift-Tab | - |
| Open or close a row | Enter | `/board history text` |
| `[ m: +N older ]` | m, or Enter on it | `/board history text` |
| The key list, `h: keys` | h (handily-dr5989) | - |
| Print the rows as text | - | `/board history text` |
| Back to this session | - | `/board` |
| This machine | - | `/board machine` |
| Close the board | close mark (engine) | `/board close` |

- Ctrl-C in a focused pane is not measured (wch3o5 F12), as in 25.16.
- Mouse capture: Shift selects text in most terminals, Option in iTerm2 and Fn in Terminal.app. Each
  hit target is the whole label with its brackets. The mouse is optional.
- A digit typed in this pane presses nothing.

##### Migration

- Nothing moves or goes. The history is a third board pane, opened by a new command.
- One pane at a time stays true: `/board history` closes this session or this machine, and `/board`
  brings this session back.
- While history is shown, the band and the status line work as when this machine is shown. They
  depend on `isTasksSeen`, which is false (`hooks/register.tsx:1056-1066`, `:1439`, `:3090-3097`).
- The decisions file keeps its folder. The history folder sits beside it: `handily-board/decisions`
  and `handily-board/history`.
- The plan in handily-bx84cu to read the ended board files is dropped (H10).
- The README of handily-board gets: the command, the pane, the format field by field, the folder
  rule, the age limit and the prune line.

##### Terminal checklist

| Check | Result | State that shows it |
| --- | --- | --- |
| Keyboard | pass | Commands table: every press has a key and a command |
| Keyboard, digits | pass | 26.1: no digit keys on this pane |
| Focus | pass, 1 deviation | 26.1 focus on the first row; 26.3 focus moves to the first added row, not the pressed button (P-H4) |
| Ctrl-C | not measured | wch3o5 F12, as 25.16 |
| Scrolling | pass, 1 deviation | 26.3: a press never scrolls; `rows 1-40 of 143`; no page keys and no scrollbar, as 25.18 |
| Mouse | pass | Commands table: optional; the whole label; the selection keys |
| Colour | pass | 26.1, 26.9: each mark has a word; `—` has a reason when opened |
| NO_COLOR, TERM=dumb | not measured | as 25.18; a pipe and a reader get `/board history text` (26.10) |
| Shortcuts | pass | the 26.1 footer; the unfocused footer `keys: ctrl+x tab, then h`; 26.8 keeps the keys |
| Width | pass | 26.1 to 26.9: 250 framed lines measured at bodies 41, 30, 76 and 116 |
| Resize | pass | the pane draws again at the new width |
| Help key | deviation | `h`, not `?` (H14) |

### 4.10 reply-view: tables, code and diagrams (handily-5zzxk)

The person approved the design on 2026-10-27 (handily-5zzxk.2). reply-view draws the tables,
the code blocks and the mermaid diagrams of a reply for the terminal. The approved mocks are in
`docs/mocks.md`, section 9.

Reference: prismantis (github.com/NahumLitvin/prismantis) at commit `ed085d7c`, MIT licence,
by Nahum Litvin. handily copies no code from it and adds no dependency. prismantis bundles
diagram code of a third party, so handily writes its own text renderer.

Tables:

- A long cell wraps inside its column. A word stays whole when the column has room for it.
  Else the word splits at the column width.
- Below 40 columns, a table draws one block for each row.
- A table never scrolls sideways. `BoxProps.overflow` has only `visible` and `hidden`, and no
  `scroll` (engine types of reply-view, 2.1.300).

Code:

- The engine `Code` element highlights the code. reply-view has no highlighter of its own.
- A code block that holds a drawing and is wider than the reply keeps each line on one row. The
  `Code` element cuts the row at the edge with `…` (`wrap: 'truncate-end'`), and one dim note
  names the width: `drawing cut: it takes 87 columns, the screen has 78. Widen the window to see
  this drawing.` Only a block with no tag or a plain-text tag is cut. It needs at least 2
  drawing lines, and each line wider than the reply is a drawing line or stands between two. A
  box-drawing character, a rule such as `+---+`, a tree branch or an arrow such as `-->` marks a
  drawing line. Any other code block wraps as before, because a cut hides the end of a command
  (handily-2dpxv0.25).

Diagrams:

- reply-view has its own text renderer for twenty-two kinds of mermaid diagram:

  | Header keyword | Kind | Record |
  | --- | --- | --- |
  | `flowchart` or `graph`, with `TD`, `TB` or `LR` | flowchart | handily-5zzxk.5 |
  | `sequenceDiagram` | sequence diagram | handily-5zzxk.7 |
  | `stateDiagram-v2` or `stateDiagram` | state diagram | handily-36bsx.7 |
  | `classDiagram` | class diagram | handily-36bsx.7 |
  | `erDiagram` | ER diagram | handily-36bsx.7 |
  | `pie` | pie chart | handily-36bsx.6 |
  | `xychart` or `xychart-beta` | bar or line chart | handily-36bsx.6 |
  | `gantt` | gantt chart | handily-2dpxv0.4 |
  | `gitGraph` | git graph | handily-2dpxv0.1 |
  | `mindmap` | mind map | handily-2dpxv0.2 |
  | `timeline` | timeline | handily-2dpxv0.3 |
  | `journey` | user journey | handily-2dpxv0.5 |
  | `quadrantChart` | quadrant chart | handily-2dpxv0.6 |
  | `kanban` | kanban board | handily-2dpxv0.11 |
  | `packet` or `packet-beta` | packet diagram | handily-2dpxv0.13 |
  | `sankey` or `sankey-beta` | sankey diagram | handily-2dpxv0.12 |
  | `radar-beta` | radar diagram | handily-2dpxv0.17 |
  | `treemap-beta` or `treemap` | treemap | handily-2dpxv0.19 |
  | `block` or `block-beta` | block diagram | handily-2dpxv0.10 |
  | `requirementDiagram` | requirement diagram | handily-2dpxv0.7 |
  | `C4Context`, `C4Container`, `C4Component`, `C4Dynamic` or `C4Deployment` | C4 diagram | handily-2dpxv0.8 |
  | `architecture-beta` | architecture diagram | handily-2dpxv0.9 |

- `DRAWN_DIAGRAM_KINDS` in `hooks/mermaid.ts` lists the header keywords, and `DIAGRAM_NAMES`
  gives each kind its plain name. A chart takes its name from its plot, such as `bar chart`.
  Tests check the list against the parser, the diagram hint
  names the kinds from the list, and the fold row takes the plain name (handily-2dpxv0.27).
  The hint names the five C4 kinds once, as `C4Context and the other C4 kinds`, to stay under
  its limit of 540 characters (handily-2dpxv0.8).
- A dotted link with a label, `A -. text .-> B`, draws as `A -.->|text| B` does, and an entity
  code in a label, such as `#quot;` or `#35;`, draws as its character. The flowcharts of the
  basicly decision skills use both (handily-2dpxv0.28).
- A flowchart `subgraph` draws as a frame with a dotted border around its boxes, with its title
  on the top edge. A box belongs to the first subgraph that names it, as in Mermaid. The frames
  keep one order in every level, and each frame is only as wide as its boxes and its title need.
- Another diagram kind draws as its source. So do a `subgraph` inside a `subgraph`, an edge to a
  `subgraph`, a `direction` line outside a `subgraph`, `box`, `create` and `destroy`. A flowchart
  draws as its source when a loop needs its box last in a level where the frames keep another
  order. One dim note above the source names the reason.
- A diagram draws whole or as its source. Only the preview of a folded reply shows a part of a
  tall diagram.
- A block diagram draws its blocks in a grid of `columns`, with one width for all columns of a
  group. A group draws as a dotted frame. A link draws only as a straight line between two blocks.
  The gap between two blocks side by side grows to hold the label of their link.
  A link that needs a bend or crosses a block draws the diagram as its source, with a note
  (handily-2dpxv0.10).
- A flowchart `LR` that is too wide draws as `TD`. A box label that is too wide wraps at spaces at
  16 columns, then at 12 columns, and a longer word stays whole. Only when that does not fit, a
  word breaks inside at the room of its level, keeping every character. An edge label is cut to
  12 columns.
- A C4 diagram that is too wide moves the elements of a wide level onto more rows, keeping each
  boundary together, and then wraps its edge labels at 8 columns (handily-2dpxv0.8). A flowchart
  keeps one row per level.
- A drawn diagram has two buttons: `[ copy ]` and `[ copy drawing ]`.
- When the fold of a reply ends inside a diagram, the preview shows the whole diagram when it
  then takes 60 rows or fewer. Else it shows the title line and the first rows when at least 5
  rows of the drawing fit, and the fold row names the kind and the hidden rows. Else the preview
  ends before the diagram. The preview never shows the title line alone (handily-2dpxv0.26).

Limits of one diagram. Over a limit, the diagram draws as its source, and the note names the limit:

| Limit | Value |
| --- | --- |
| Source lines | 80 |
| Source characters | 8000 |
| Boxes | 40 |
| Edges | 60 |
| Participants | 12 |
| Drawn rows | 120 |

Settings and commands:

| Setting or command | Default or use | Record |
| --- | --- | --- |
| `diagrams` | On. Off, a mermaid block draws as today | handily-5zzxk.6 |
| `diagramHints` | Off. On, a typed prompt carries one hint about diagrams | handily-5zzxk.8 |
| `/replies hints` | The command of the diagram hints | handily-5zzxk.8 |
| `/replies copy diagram`, `/replies copy table`, `/replies copy code` | Copies a block of the last reply from the keyboard | handily-5zzxk.9 |

- The hint names the Mermaid kinds that do not draw, from `MERMAID_KINDS` less
  `DRAWN_DIAGRAM_KINDS`, and names the C4 family once while none of it draws. It ends with the
  width of the reply body that the view drew last, and has 536 characters at a body width of 78
  columns, and costs 238 tokens, measured with `npm run hint-cost` on 2026-12-02 with Claude Code
  2.1.334 (handily-dig8k4). Without the width it has 474 characters and costs 215 tokens,
  measured with `claude -p` on 2026-11-05 with Claude Code 2.1.318 (reply-view README).
  prismantis states about 630 prompt tokens for its diagram hints (its README).
- A transcript button takes a click only. The `/replies copy` forms give a path from the keyboard.

#### Block heads, the copy state and the fold row (handily-d75xdi)

The owner asked on 2026-11-17 for better signals, layout and colour in the main window. A design
swarm of three designers proposed 15 changes; the owner took the six that two designers proposed
or that were small. The mocks are `docs/mocks.md` section 19 (reply-view) and section 6
(simple-view). Owner decisions of 2026-11-17: where the design text and a mock differ, the text
wins; items 4 and 5 (the state marks and the slow mark of simple-view) wait for the session state
design, so no glyph role was added.

- **A head on every block.** A table, a code block, a diagram and a chart open with one line: a
  dim rule, the kind word bold in the colour of its kind, the counts dim, and the buttons at the
  right edge. Table `claude`, code `merged`, diagram `suggestion`, chart `planMode`; the
  catppuccin-mocha hexes are in `hooks/roles.ts`. The fold button of a long code block stands
  first, then the copies. A table no longer places its buttons on its header line, its last row
  or a line under it: one rule for every block. A table head ends at the right edge of the
  table, so a narrow table keeps its place in a shared row.
- **The copy state.** The state store keeps one value, `copied`: the key of the last pressed
  button (its label and a hash of the text) and whether the copy worked. Every reply reads it
  while drawing, so the mark leaves a button when another block is copied. `/replies copy`
  writes the same key. The button key and the toast do not change.
- **One space between buttons.** The button group keeps one space between buttons always. The
  head reserves the extra columns of the widest pressed label of the group (`✓ copied …` or
  `■ not copied`, at most 8) as rule to the left of the group, so a press shortens the rule and
  never the gaps or the head text. The fit of a head and the width of a shared row count the
  reserve; when they do not fit, the buttons stand under the head. The live check on Claude Code
  2.1.326 (2026-11-17) found the first build's slots as wide gaps and a press that cut the head
  text, and this rule replaced it.
- **The fold count is never cut.** Under 60 columns, or when the count and the buttons do not fit
  on one line, the buttons stand under the count.
- **The fold row names what it hides.** Each block piece carries its kind words; the fold row
  counts the kinds of the pieces that the preview does not show at all. `▸` and `▾` are the
  `folderClosed` and `folderOpen` glyph roles. Under 60 columns the kinds take their own line.
- **A diagram that does not draw** says `not drawn` in `warning` on its head; the note keeps its
  text (`diagram not drawn: …`) and stands under the head.

#### Peer message rows and a fold that keeps its place (handily-z1k1cu)

The owner asked on 2026-11-19 for compact `Message from` rows and for a fold that keeps the
place on the screen. The mocks are `docs/mocks.md` section 21.

- **Peer message rows.** A `UserMessage` with `origin.kind` `peer` and a sender draws one row:
  `> from`, the sender, the first words, the line count and `more`. Probe P3 measured that
  shape on 2.1.328; the other origins keep the engine row. A leading `sender:` in the body is
  left out. With `isExpanded` true (the ctrl+o view) the row passes to the engine, so ctrl+o
  still shows the whole message. `more` shows the message in the `message` tab under the rule
  of simple-view: docked from 110 columns, else a dim `ctrl+o` line under the row.
- **The message tab draws structured text** (handily-qv5sb8, handily-3o3bzv, handily-7glk45).
  The tab turns a plain text message into markdown by ordered rules per line kind and draws it
  through the reply renderer whole, with no fold: bold labels, numbered lists, warning and note
  boxes, and ids, tags, commits, file names, paths and code names as code. The head reads
  `from` the sender, `ask` or `note` and the line count, with `copy` at its right. Copy gives
  the message as sent. `/replies message N` opens the tab from the keyboard. The desktop draws
  the lines as sent. The owner review of 0.32.0 found the rules off on a message with numbered
  lines; a test keeps that message.
- **The fold keeps the pressed button at its line.** The open reply draws the folded preview
  unchanged, then the fold row with the same text and layout, then the rest. No rule is added
  above the preview. Each cut of a block returns its rest from the same split point, so a
  paragraph goes on from the next word, a table from the next row, a code block from the next
  line with its line numbers, a diagram from its next row, and a shared row from the next row of
  each cell. The rest has no title and no button, so no button key repeats.
- **More keeps the view in place** (handily-7vcozj, reply-view 0.36.0). A press on `more` sets
  the fold state and scrolls nothing. The rest of the reply opens below the button. The scroll to
  the top of the reply of handily-wlanuz is removed: the owner found that the view jumped, and on
  reply-view 0.36.0 it does not jump. The press handler is `pressFold(port, id, next, block)` in
  `hooks/fold-press.ts`. Probe P2 of handily-z1k1cu still describes the engine before the change
  and is to be run again on the current engine.
- **Recaps** have no render site (probe P4): engine gap handily-xaxdjy.

#### The capability file (handily-goaeym)

basicly owns the format, capability file v1, agreed on 2026-11-26 between basicly-604lr63 and
handily-goaeym. reply-view writes the file and reads nothing of basicly but its own file. The
code is `hooks/capability.ts`. The README of reply-view lists the kinds.

- **The folder.** `BASICLY_CAPABILITIES_DIR` when it is absolute. A relative value is ignored,
  unlike the usage snapshot of the board, which refuses it. On Windows by
  `$.session.info().platform`: `LOCALAPPDATA/basicly/capabilities`, else
  `HOME/AppData/Local/basicly/capabilities` when `LOCALAPPDATA` is empty or not absolute. Else
  `XDG_STATE_HOME/basicly/capabilities` when `XDG_STATE_HOME` is absolute, else
  `HOME/.local/state/basicly/capabilities`. Each name is read with `$.env.get` by its literal
  name. A path that starts with `/` is absolute. A drive path or a network path is absolute only
  on Windows. The mod asks the platform only when it needs it.
- **The kinds.** `DRAWN_HEADER_WORDS` in `hooks/mermaid.ts`: each drawn kind, and each other
  header word that the parser accepts for it, such as `graph` and `xychart-beta`. A test fails
  when the parser draws a spelling that the list leaves out. The list is empty when the
  `diagrams` setting or the `mode` setting is `off`.
- **The version.** `writer_version` is the `version` of `.claude-plugin/plugin.json` under
  `$.plugin.root`, read with `$.fs.read` at session start, because `$.plugin` has only `name`
  and `root`.
- **The write.** At session start only, in place with `$.fs.write`: no rename and no child
  process. The mod reads the file back and writes when the text with the stored `written_at`
  differs, or when it is older than the table below says. A file that does not parse counts as
  changed.
- **Failures.** A refused write, a folder with no absolute path or a `plugin.json` with no
  `version` logs one debug line, `reply-view: the capability file was not written:` and the
  reason. The session start goes on.

| Name | Value | Effect |
| --- | --- | --- |
| `FRESH_S` | 43200 | A file older than this is written again |

### 4.11 handily-filetree (handily-02b2v)

The person approved the design on 2026-10-27 (handily-02b2v.1). handily-filetree shows a file
tree that marks which agent read or edited each file, and the git state of each file. The
approved mocks are in `docs/mocks.md`, section 10.

Reference: claude-code-filetree (github.com/data-goblin/claude-code-filetree) at commit
`b98495f8`, MIT licence, by Kurt Buhler. handily copies no code from it.

Decisions:

- Command: `/tree`. The tab label is `files`.
- handily-filetree is a new mod in the `handily` bundle, because a tree needs the full width of
  a pane.
- handily-filetree depends on handily-board. The board owns the task ids and the agent labels.
  So a row of the tree shows the same agent label as the board, and the board links a task to
  the files that were touched while it ran.
- The default view is the work view: only the files that an agent touched or that git shows
  as changed. `[ all files ]` shows the whole tree.
- Marks: `✎` an agent edited the file, `◦` an agent read it. The agent label and the age follow
  the mark.
- Release 1 marks no read by a Bash call.
- One `git status --porcelain=v2` call runs for each change. No call runs while nothing changes.
- The mod reads no environment variable.
- Out of scope: `find`, `du`, a treemap, a preview of media files, and open in an editor.

Keys, only while the pane has the focus:

| Key | Action |
| --- | --- |
| `p` | Preview |
| `d` | Diff |
| `y` | Copy the path |
| `v` | View |
| `r` | Refresh |
| `b` | Back |
| `c` | Clear the task filter |

Limits of release 1:

| Limit | Value |
| --- | --- |
| Entries drawn per folder, before a more button | 200 |
| Rows of the tree | 1000, to be measured |
| Rows of the work view | 40 |
| Rows inline above the prompt | 8 |
| Files revealed per Grep call | 12 |

#### Step through the edits of the last turn (handily-dqmse)

The person approved the design on 2026-10-29, with each recommended answer (handily-rt74l). The
files tab gets the button `[ last turn (3 edits) ]`. A press opens a step view that shows one edit
at a time, with the patch of that edit. The approved mocks are in `docs/mocks.md`, section
10.11. Reference: replay-theater in claude-code-mods (MIT licence), read during the survey of
github.com/karanb192/awesome-claude-code-mods on 2026-10-28. handily copies no code from it.

Decisions:

- The last turn runs from the previous main `turn.complete` up to the latest one. An edit by a
  subagent counts for the main turn in which it ended, so an edit between two turns is not lost.
- An edit is an Edit, Write or NotebookEdit call that ended without an error or a deny. An edit
  by a Bash command, such as `sed -i`, is not listed, and the empty state says so.
- Each edit shows its own patch, from the tool result. No `git diff` runs. The diff against HEAD
  stays on the `[ diff ]` button of the tree.
- No status line. The status line of the board is for attention, and the button carries the
  count.
- The step view draws no `[ preview ]`. So the key `p` presses `[ prev ]` there. After `[ back ]`
  the tree is as before.
- `/tree edits` opens edit 1, and `/tree edits 2` opens edit 2. The command opens the pane with
  the focus, and the focus ring starts on `[ next ]`.
- The edits stay in the memory of the mod for the session, as the marks do. No toast and no
  setting.

Engine facts, from the generated types of Claude Code 2.1.312 (`claude-code-tools/index.d.ts`
and `claude-code/index.d.ts` under `.claude-plugin/types/`):

| Fact | Where |
| --- | --- |
| The Edit result holds `structuredPatch` (`oldStart`, `oldLines`, `newStart`, `newLines`, `lines`), `userModified` and `staged` | tools `BuiltinToolResults.Edit` |
| `staged: true` means the engine held the edit for review, and the file is unchanged | tools `BuiltinToolResults.Edit` and `.Write` |
| The Write result holds `type` (`create` or `update`), `content` and `structuredPatch`. The patch is empty when nothing changed, when the diff timed out, or when the old content was too large | tools `BuiltinToolResults.Write` |
| `turn.complete` fires for the main loop and for each subagent; `agentId` is absent on the main loop | `TurnCompleteFields.agentId` |
| A Code element with format `diff` checks the hunk counts. A source whose counts do not match is drawn as plain code, and the engine logs why | measured in `claude plugin test`, 2026-10-29 |
| A Button with `autoFocus` starts the focus ring of its site when the site takes the keyboard | `ButtonProps.autoFocus` |
| Two Buttons with one `hotkey` clash, and the later one wins | `ButtonProps.hotkey` |

Keys in the step view, only while the pane has the focus:

| Key | Action |
| --- | --- |
| `l` | Opens the last turn, from the tree |
| `n` | Next edit |
| `p` | Previous edit |
| `b` | Back to the tree |
| `y` | Copy the path |

Limits:

| Limit | Value |
| --- | --- |
| Edits kept per turn (`EDITS_KEPT`) | 50 |
| Patch lines kept per edit (`PATCH_LINES`) | 400 |
| Rows of the step view inline above the prompt | 8 |

#### Follow the repository where the agents work (handily-outrnk)

When an agent edits a file in another git repository than the session folder, the files tab
shows the tree of that repository and names it in the header. Reference: claude-code-filetree
commit `3bfea14a` (MIT licence), read on 2026-11-16. handily copies no code from it.

Decisions:

- The tree moves, and the session does not. The reference runs `/cd`; a handily mod shows and
  never acts for the person.
- The newest edit of any agent picks the folder of the tree: an Edit, Write or NotebookEdit call
  that ended without an error or a deny. So with edits in two repositories at once, the tree
  shows the repository of the newest edit. The reference scores reads and writes over three
  minutes, with a lead and a cooldown; handily keeps one rule that a person can predict.
- An edit in the session folder, or in the repository that holds it, brings the tree back, and so
  does a prompt that names a file of the session folder after an `@`.
- A read, a Grep, a Bash call and an edit outside any git repository do not move the tree.
- The top of the repository comes from the same `.git` walk as the session repository. No process
  runs for it.
- The followed repository lives in the memory of the mod. A new session or a change of the
  session folder shows the session folder again.

## 5. Repo layout (proposed)

```text
handily/
  .claude-plugin/marketplace.json   generated from mods/*/.claude-plugin/plugin.json
  mods/
    handily/                the bundle
    handily-workitems/      .claude-plugin/plugin.json, hooks/, types/index.d.ts, tests
    handily-quiet-items/
    handily-board/
    handily-item-toasts/
    handily-simple-view/
    handily-reply-view/
  docs/design.md
  package.json      typescript, linter, scripts that run tsc, validate and test on each mod
```

## 6. TypeScript gates as a basicly pilot

handily is the first TypeScript repo that basicly manages. It pilots the TypeScript gates and
rules that basicly can later distribute as a `typescript` technology tag.

- Fact: the basicly catalog has only the `python` technology tag.
- Fact: the basicly comments gate already covers `.ts`, `.tsx` and `.mjs`.
- Fact: basicly reads skill sources only from `.basicly/core/skills`, which install manages.
  A consumer has no local skill overlay, so handily's mod rules are an overlay fragment
  scoped to `mods/**`.
- basicly tracks this pilot as `basicly-975f0xc` (filed 2026-10-07).

What is in place (handily-fwkt.1):

| Gate | Tool | `basicly.toml` check |
| --- | --- | --- |
| Validate | `claude plugin validate --strict`, plus a name check across folder, manifest and marketplace | `mods-validate` (full mode and CI) |
| Type check | `tsc` 6.0.3 per mod | `mods-typecheck` (full mode and CI) |
| Lint | ESLint 10 with typescript-eslint 8.71 `strictTypeChecked` | `eslint` (full mode and CI) |
| Format | Prettier 3.9 | `prettier` (full mode and CI), `prettier-changed` (pre-commit and pre-push hooks, the changed files, with a fix command) |
| Test | `claude plugin test`; a mod with no test fails | `mods-test` (full mode and CI) |

The pre-commit and pre-push hooks run only `prettier-changed`, the secret scan and the commit
checks. Validate, type check, lint and the mod tests run in CI, and the `every gate ran` job of
`basicly-gates` fails a run in which one of them did not pass (handily-ecyzjc, owner order of
2026-11-27). `CONTRIBUTING.md` gives the `--changed` commands for a run by hand.

Measured facts behind these choices:

- typescript-eslint 8.71.1 accepts TypeScript `>=4.8.4 <6.1.0` (from `npm view`), so
  TypeScript is pinned to 6.0.3, not 7.
- A headless `claude --plugin-dir <mod> -p ok` with an empty config folder and no login
  writes no types (measured on Claude Code 2.1.295, 2.1.296 and 2.1.299). The 2.1.299
  plugin-authoring reference says that Claude Code never writes in a `--plugin-dir` folder
  under `claude -p`. Only an interactive load of a logged-in session lays them, so each mod
  commits its engine type snapshot and CI typechecks against it. `npm run check` refuses a
  snapshot file that git does not track (handily-b1heu), and `npm run types` fails with the
  lay command when a laid tsconfig misses a dependency (handily-1fp3v). The types step also
  compares the `// Written by Claude Code X.` header of each laid `claude-code/index.d.ts`
  with `claude --version`. A header that names another version, or no header, fails by name
  with the lay command (handily-fwkt.24).
- `no-misused-promises` with its default `checksVoidReturn` ran over 80 s on a 9-line mod,
  because it compares callbacks with the large overloads of `on`. With
  `checksVoidReturn: false` it takes about 0.5 s. `no-floating-promises` stays at full
  strength and refused a planted unawaited `$.store.set` in about 0.5 s.
- `claude plugin validate --strict` refuses a marketplace with no plugins. Until the first
  mod exists, the runner validates the marketplace without `--strict` and says so.
- `$.ui.toast` and `$.ui.status` return `void`, not a promise.

## 7. Open questions for the implementation session

Closed:

- **Q1. basicly read path.** Closed by review decision 9 and decision E: `basicly tracker list
  --status <s>` from `PATH` only. Every basicly read runs only after approval. The approval
  covers the kit files only for a basicly below 0.21.1 (decision F). The repo's `cli.py`
  fallback was dropped. handily-8mjdz replaced the three list calls with one
  `basicly tracker items` call.
- **Q2. Repo config file.** Closed by review decision 11: `.handily.json` at the repo root.
- **Q4. Linter.** Decided 2026-10-07: typescript-eslint with Prettier (section 6).
- **Q6. Ignore rules.** Done 2026-10-07: `.claude-plugin/types/` and `node_modules/`.
- **Q7. basicly ready set.** Closed by review decision 9. The basicly tracker needs a recorded
  INVEST/C3 review before a record is ready. So the provider reads each open status, not
  only "ready" records.
- **Q8. Mod release process.** Closed by review decision 6. A release rests on the
  `plugin.json` version and its release tag. Users update when that version changes. Each mod
  has one version, and only a changed mod gets a bump. `claude plugin tag mods/<name>` makes a
  `<name>--v<version>` tag. The command needs a clean tree. Since handily-lh63p0.4 the
  marketplace pins each mod with a `git-subdir` entry at its latest release tag and the commit
  of that tag, so a fresh install gets each mod at that tag. A pinned entry has no `version`
  field. `docs/maintaining.md` gives the release steps.

Closed by the P0 probes (handily-0m93, Claude Code 2.1.293):

- **Q3. Sidecar location.** One `$.store` key per session. No write was lost in 4 rounds of
  concurrent sessions.
- **Q5. Task tools.** `$.tool.call` on `TaskCreate` reaches the main task list. It draws no
  row. It did not ask for permission in a headless session.

| # | Probe | Result |
| --- | --- | --- |
| 1 | `TaskCreate` through `$.tool.call` | Reaches the list. No row. No prompt when headless |
| 2 | `watchPaths` and `classic.FileChanged` | File and folder work. Globs fail. Blocked on a team org |
| 3 | Types of a dependency | Laid when both mods load. A dependent alone does not load |
| 4 | `claude plugin test` in parallel | Safe in 5 rounds |
| 5 | `$.config.set` on the mod's own `userConfig` | Not measured headless. Nothing depends on it |
| 6 | `$.store` from concurrent sessions | No loss. Merged per key |
| 7 | Task-list files on disk | One folder per session, one JSON file per task. Internal |
| 8 | Prompts from pane buttons; task tools in a TUI session | No dialog. No task tool unless the variable is set. Desktop not run |

## 8. Delivery plan

- Each child carries EARS criteria, a file scope, a budget, an integrity level, a demo
  command, the expected reading, and an ASCII mock for terminal and desktop.
- The person approves the mocks per mod before the lanes start (review decision 1).
- `basicly.toml` sets `[worktree] base_branch = "main"`. A lane branch name carries the
  record id.
- A generator writes `marketplace.json` from `mods/*/.claude-plugin/plugin.json`, with the
  versions. A `generate --check` gate refuses a stale file.
- Types are laid again when a dependency contract is newer. The development load is
  `claude --plugin-dir mods`.
- A full verify runs after each landing rebase.

| Phase | Content |
| --- | --- |
| P0 | Decisions, mocks, probes, this doc fix |
| P1 | workitems core: noun, contract, snapshot, beads reader, parser prefilter table, marketplace generator, types re-lay |
| P2 | Lanes A1 then A2, B, C, D, E1. E2 after P1, with a confirmed CI edit |
| P3 | Review, consumer runs, the person's review, then release |
| P4 | Extras |

### A return from the background session list (handily-2zz7g)

Measured on Claude Code 2.1.332 on 2026-11-26: after the Left key at an empty prompt and Esc, the
session runs on as a background job with a new session id and a new transcript file. Plugins load
fresh there with empty `$.state`, so the board shows no session task list and no trend. Neither
`SessionInfo` nor `session.start` links the new session to the old one, and the mod API cannot tell
whether another session is live. So the board keeps no copy across that return: board 0.34.2 tried a
`$.store` copy keyed by session id and transcript path, and 0.34.3 removes it. A later Claude Code
that links the sessions reopens this.
