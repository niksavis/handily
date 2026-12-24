# handily-filetree

`filetree` shows the working folder of the session as a tree in a pane tab named `files`. When
an agent edits a file in another git repository, the tab shows that repository. The tab
opens on the work view: only the files that an agent touched or that git shows as changed.
`[ all files ]` shows the whole tree. Folders come first. The mod lists a folder only when you
open it.

The tab shows the git state of each file and a count on each folder. It marks which agent read or
edited each file, and how long ago. [docs/design.md](../../docs/design.md), section 4.11, gives
the design.

`filetree` depends on `handily-board`. Load both with `claude --plugin-dir mods`.
[docs/install.md](../../docs/install.md) gives the install, update and uninstall steps.

## Commands

| Command         | Effect                                                           |
| --------------- | ---------------------------------------------------------------- |
| `/tree`         | Opens the `files` tab. On a shown `files` tab, it closes the tab |
| `/tree close`   | Closes the `files` tab                                           |
| `/tree task 2`  | Opens the `files` tab with only the files of board task 2        |
| `/tree edits`   | Opens the `files` tab on edit 1 of the last turn                 |
| `/tree edits 2` | Opens the `files` tab on edit 2 of the last turn                 |

Replies, from the tests:

```text
/tree          Tree opened: files.
/tree          Tree closed.
/tree close    The tree is not open. Run /tree to open it.
/tree frob     Unknown argument "frob". Use /tree to open or close the files tab, or /tree close.
/tree task 2   Tree opened: files of task 2.
/tree task     "task" names no task. Use /tree task and the task number, for example /tree task 2.
/tree edits    Tree opened: edit 1 of 3 of the last turn.
/tree edits 9  No edit 9. The last turn has edits 1-3.
/tree edits 55 No edit 55. The last turn has 60 edits; edits 1-50 are kept.
/tree edits    The last turn made no edits. Edits by Bash commands are not listed.
/tree edits    No turn has ended yet, so no edit is listed.
/tree edits x  "edits x" names no edit. Use /tree edits and the edit number, for example /tree edits 2.
```

When the `files` tab is hidden behind another tab, `/tree` opens it with `focus`, so it comes
forward and takes the keyboard. Esc gives the keyboard back.

## The files tab

A button with a key shows the key before its label, as `r: refresh` and `i: +/-`. The buttons
draw without the keys when the keys would add a row of buttons, move the agent filter to its own
row, or cut the text beside them, as at body 24, or on the header row inline above the prompt when
the line counts would drop. The keys work in both cases.

### The work view

The tab opens on the work view. It shows only the files that an agent read or edited, and the
files that git shows as changed, under their folders. The test fixture, docked at body 41, after
`main` edited `hooks/pane.tsx` and the subagent `scout` read `docs/design.md` and
`hooks/register.tsx`:

```text
Files  app · main ↑1 · 7 changed
upstream origin/main
[ all files ] {agent: all} [ refresh ]
Now  2 agents
✎ main      hooks/pane.tsx             4s
◦ scout     docs/design.md             2s
────────────────────────────── [ i: +/- ]
▾ docs/  M2 ?1
  M design.md             ◦ scout      2s
  ? filetree.md
  M mocks.md
▾ hooks/  M1 D1
  D old-pane.tsx
  M pane.tsx              ✎ main       4s
    register.tsx          ◦ scout     40s
▸ scratch/  ?
M README.md
work view: touched and changed files
```

- The folders of the work view are open. A press on one closes it, and a second press opens it.
  The mod lists no folder for the work view.
- An untracked folder, such as `scratch/`, shows closed, because git status does not list the
  files in it. A press opens it and lists it.
- Outside a git repo, a folder that changed while a Bash call ran shows closed with its mark. A
  press opens it and lists it.
- A path with `.` or `..` in it shows at the place that it names. A path outside the folder of
  the tree does not show.
- A more button in the work view draws all entries of that folder in the work view only. The
  200 entry cap of the all files view stays.
- A file that an agent touched under a folder that the mod does not list, such as
  `node_modules/`, shows under that folder.
- When you pick an agent in the filter, or open the transcript of a subagent, the work view
  shows only the files that this agent touched.
- `[ all files ]`, or `v` while the tab has the keyboard, shows the whole tree. The button then
  reads `[ work only ]` and goes back to the work view. The choice lasts for the session.

With nothing touched and nothing changed, the work view says so:

```text
Files  app · main · clean
[ all files ] {agent: all} [ refresh ]
Now  nothing read or edited yet
────────────────────────────── [ i: +/- ]
No changed or touched files.
[ all files ] shows the whole tree.
```

The button in the hint reads like the view button above it. When the controls show their keys,
both read `[ v: all files ]`.

In a narrow dock, the filter moves below the buttons. At body 30:

```text
[ all files ] [ refresh ]
{agent: all}
```

At body 24:

```text
[ all files ]
[ refresh ] {agent: all}
```

### All files

`[ all files ]` shows the whole working folder. The test fixture, docked at body 41, in a folder
that is not in a git repo, with `docs/` open:

```text
Files  app · not a git repo
[ work only ] {agent: all} [ refresh ]
No git status here; git init adds it.
Now  nothing read or edited yet
────────────────────────────── [ i: +/- ]
▸ .git/  not listed
▸ node_modules/  not listed
▾ docs/
    design.md
    guide.md
    install.md
    mocks.md
▸ hooks/
▸ scripts/
  .gitignore
  README.md
```

- A press on a folder opens it or closes it. The mod lists a folder when you open it, and not
  before.
- The mod does not list `.git`, `node_modules`, `target`, `.venv`, `__pycache__`, `dist` and
  `.next`. Each shows `not listed`, and you cannot open it.
- A file or folder whose name starts with a dot is dim, and so is each path that git reports as
  ignored. [Ignored files](#ignored-files) says how the mod finds them.
- A folder draws at most 200 entries. A button `[ +1,640 more in gen/ ]` draws the rest of that
  folder.
- The mod keeps each listing for the session. A redraw, such as a scroll step, lists nothing
  again. The mod lists a folder again when you open it, and every folder again on
  `[ refresh ]`, on `r` while the tab has the keyboard, and after the tab closes. Claude Code
  gives a mod no file watch, so a new file shows only after one of these.
- A folder that the mod cannot list shows `Cannot list hooks/: permission denied.` under it, in
  the error colour. The rest of the tree stays.
- A row that is wider than the pane ends with `…`. This includes the more button and the
  cannot-list row.
- A link shows as an entry, and the mod does not follow it.
- A control or bidi character in a name shows as `\u202e`, so a name cannot change how the row
  reads.

### The files of one task

`/tree task 2` narrows the docked tab to the files that were read or edited while task 2 of
the board was in progress. The `[ files ]` button on an opened task of the board runs it. The
test fixture, docked at body 41:

```text
Files  app · main ↑1 · 7 changed
upstream origin/main
Task 2  Write the tab mocks  [ c: clear ]
{agent: all} [ r: refresh ]
✎ 1 edited · ◦ 2 read while task 2 ran
────────────────────────────── [ i: +/- ]
▾ docs/  M2 ?1
    install.md            ◦ main       1m
  M mocks.md              ✎ main       4m
▾ hooks/  M1 D1
  M pane.tsx              ◦ scout      3m
```

- Each touch keeps the tasks that were in progress when it happened. The mod reads the task
  clocks of the board, `activity` in the `handily-board` state, before and after each tool
  call. A task is in progress from the start of its current run until it ends. A touch at the
  moment one task ends and the next starts belongs to the next task.
- A call keeps the tasks that were in progress at its start and at its end. So a task that is
  done and opened again while the call runs keeps the touch of that call.
- The mod keys a task by its number and the time of its first start. A new task that gets the
  number of a removed task, as after `/board clear`, starts with no files.
- A touch of any agent counts, also of a subagent. A task that runs twice keeps the touches of
  both runs. A touch while no task is in progress belongs to no task.
- The counts line counts the files by their newest mark in the task. With no file, it reads
  `No file touched while task 3 ran.`
- The files that the repository shows as changed but no agent touched in the task are not
  shown. The letters and the folder counts stay.
- `[ clear ]`, or the key `c` while the tab has the focus, returns to the work view. A new
  session clears the task. The inline tab ignores the task.
- The mod keeps the touches of each task in its memory, with the other marks.

### Inline above the prompt

Inline above the prompt, the tab shows only the work view, as a flat list of paths in at most 8
rows. The files in the `Now` block come first, then the other files in the order of the tree.
When there are more than 8, the last row says how many more there are. In a git repo, each row
starts with two columns for the git letter. The test fixture, at 80 columns (body 76):

```text
Files  app · main · 8 changed       {agent: all}  [ i: +/- ] [ r: refresh ]
M hooks/pane.tsx                                          ✎ main          4s
D hooks/old-pane.tsx                                      ✎ f00dfeed      3m
M docs/design.md                                          ◦ scout         2s
? docs/filetree.md                                        ✎ main         30s
M docs/mocks.md                                           ✎ main +1       1m
  hooks/register.tsx                                      ◦ scout        40s
  scratch/  ?                                             ✎ f00dfeed      5m
+2 more: a dock (fullscreen, 110 columns) shows the tree
```

With nothing touched and nothing changed, the one row reads `No changed or touched files.`

In the `widget` placement, the small form of a minimized pane on the desktop app, the tab draws
the `Files` head line alone, such as `Files  app · main · clean`, and no button and no select,
because a click may not reach a widget.

## Git status

In a git repo, the header shows the branch, the commits ahead and behind, and the count of
changed entries. A changed file shows its git state as a letter before its name. The letter and
the name draw in the colour of the state. A folder counts the states of the entries under it, and
each count draws in the colour of its letter. The test fixture, in the all files view with `docs/`
and `hooks/` open:

```text
Files  app · main ↑1 · 6 changed
upstream origin/main
[ work only ] {agent: all} [ refresh ]
Now  nothing read or edited yet
────────────────────────────── [ i: +/- ]
▸ .git/  not listed
▸ node_modules/  not listed
▾ docs/  M2 ?1
  M design.md
  ? filetree.md
    guide.md
    install.md
  M mocks.md
▾ hooks/  M1 D1
  ▸ dist/  not listed
  D old-pane.tsx
  M pane.tsx
    register.tsx
▸ scripts/
  .gitignore
M README.md
```

| Letter | State     | Colour of the letter and the name |
| ------ | --------- | --------------------------------- |
| `M`    | modified  | warning                           |
| `A`    | added     | success                           |
| `?`    | untracked | success                           |
| `D`    | deleted   | error                             |
| `R`    | renamed   | warning                           |
| `U`    | conflict  | error                             |

- A deleted file shows in its folder with `D`, although it is not on the disk.
- A renamed file shows the file it came from under it: `renamed from api.ts · staged`.
- An untracked folder shows `?` and no count. Each entry in it shows `?`.
- A new repo with no files says `no commits yet`. A repo with no change says `clean`.
- A folder name draws in the colour of the strongest state under it: error for `U` or `D`, else
  warning for `M` or `R`, else success for `A` or `?`. Without colour, the counts of the folder
  still name the states.
- The ahead count `↑1` draws in success, and the behind count `↓2` in warning.
- When the branch has an upstream, the second line of the header shows its name dim, such as
  `upstream origin/main`. The mod reads it from the `# branch.upstream` line of the same git
  status. Inline above the prompt, and in the preview, diff and edit views, the upstream line
  does not show.

### Line counts

After each git status that lists a tracked change, the mod runs
`git --no-optional-locks diff --numstat -z --no-relative HEAD -- .` once. Each changed file and
each folder above it shows its added lines as `+N` in success and its removed lines as `-N` in
error. Both counts always show, so `+0` and `-0` appear. The header adds the totals. The test
fixture, docked at body 41, in the work view:

```text
Files  app · main ↑1 · 7 changed +48 -93
upstream origin/main
[ all files ] {agent: all} [ refresh ]
Now  2 agents
✎ main      hooks/pane.tsx             7s
◦ scout     docs/design.md             5s
────────────────────────────── [ i: +/- ]
▾ docs/  M2 ?1     +16 -4
  M design.md       +4 -1 ◦ scout      5s
  ? filetree.md
  M mocks.md       +12 -3
▾ hooks/  M1 D1   +30 -89
  D old-pane.tsx   +0 -87
  M pane.tsx       +30 -2 ✎ main       7s
    register.tsx          ◦ scout     43s
▸ scratch/  ?
M README.md         +2 -0
work view: touched and changed files
```

- The count column takes the width of the widest count drawn. A name is cut before a count, and
  a count is never cut.
- A binary file shows `bin` dim, and so does a folder whose changed files are all binary. An
  untracked file shows no count, because `git diff HEAD` does not list it. A renamed file shows
  the counts of the rename.
- From 1,000 to 9,999 a count shows as `1.2k`, and from 10,000 as `46k`.
- When the totals do not fit on the first line, they move to the second line, before the
  upstream name: `+47k -311 · upstream origin/main`.
- An opened file row says its counts in words too: `modified, not staged · +12 -3`.
- Below body 41 the line counts and the totals drop, and the colours stay. Inline above the
  prompt, the rows and the header keep the counts.
- A repo with no commit, a clean status and a status with only untracked files run no
  `git diff`.

The call starts when the git status call ends, so a Bash call never waits for it. It follows the
rules of git status: one call at a time, at least 2 s from the start of one call to the start of
the next, and the 10 s timeout. When the status changes while the call runs, the mod drops the
result and runs it again. When it fails, the tree stays, no count shows, and a dim note at the
foot names the cause:

```text
line counts not shown: git
diff exited 128.  [ retry ]
```

- A timeout reads `git diff gave no answer in 10 s.` An output over 4 MiB reads
  `git diff is over 4 MiB.` A stale count never shows.
- `[ retry ]`, or `r` for refresh, runs git status and the count again.
- After two runs of the count that take over 5 s, the mod runs it no more in this folder, and the
  foot reads `line counts off: git is slow here.` The second slow run draws no count.

How the mod reads the state:

- The mod finds the repo from the folder of the tree upward. It reads a `.git` folder, or the
  `gitdir:` line of a `.git` file, as a worktree has. It reads the branch from `HEAD`, and runs no
  process for it. With no `.git` above, it runs no git process.
- Every 2 s, while the tab is shown, the mod reads the time stamps of the git `index` and `HEAD`.
  It reads `HEAD` again only when its stamp changes. While nothing changes, no process runs.
- When a stamp changes, the mod runs
  `git --no-optional-locks status --porcelain=v2 --branch -z --untracked-files=normal -- .` once.
  It also runs it after a Bash, PowerShell, Edit or Write call ends, on a prompt, when the tab
  gets the keyboard, on `[ refresh ]` and on `[ retry ]`.
- One run at a time, and at least 2 s from the start of one run to the start of the next. A
  request during a run starts one more run after it. The run at the start of a Bash call is the
  only run that does not wait for the 2 s gap. [A Bash call](#a-bash-call) says when it runs.
- After two runs that take over 5 s, the mod adds `--untracked-files=no` and says so.
- Claude Code can abort a git call when the call that started it is gone, for example a draw of
  the tab that a newer draw replaced. An aborted call is not a git failure: the tab shows no
  error and keeps its counts. The next tool call, prompt or `/tree` runs git status again after
  an abort, and so does a keeper every 30 s while the tab is watched. The keeper also starts git
  status again after a wait that never ended.
- The line counts and the ignored status each count a run over 5 s also when a newer status
  replaced its result, so two slow runs turn them off in a repo that changes all the time.
  When git fails, the tree stays, and the header says what failed:

```text
Files  app · git status failed
[ all files ] {agent: all} [ refresh ]
git status failed: exit 128.
Run git status in a shell to see why.
retry in 10s  [ retry ]
```

- After the first failure, the mod tries again in 10 s. After the next failure, `[ retry ]` runs
  it again.
- When git gives no answer in 10 s, the line reads `git status failed: no answer in 10 s.`
- When git is not on the PATH, the header reads `git not found`, and no run follows.
- While a run takes over 5 s, the header shows the age of the last status, such as `2m old`.
- When the output of git is over 4 MiB, the mod drops the record that the limit cut. The tree
  ends with `git status is over 4 MiB; the first 61,204 entries are marked.`

## Marks: which agent read or edited a file

A file that an agent read shows `◦`, and a file that an agent edited shows `✎`. The agent label
and the age follow the mark. A closed folder shows the latest mark of the files under it. An open
folder shows no mark and no age, because the rows under it show them. The `Now`
block above the rule shows the latest file of each agent. The mod keeps the marks of the 500 files
that were touched last, and of each file the 100 agents that touched it last. `Now` keeps at most
100 agents, and `main` always stays. The filter by task keeps the 100 task runs that touched a file
last. Everything else in the tree stays the same. The test fixture, in the all files view,
after `main` edited `hooks/pane.tsx` and the subagent `scout` read `docs/design.md`:

```text
Files  app · main ↑1 · 6 changed
upstream origin/main
[ work only ] {agent: all} [ refresh ]
Now  2 agents
✎ main      hooks/pane.tsx             4s
◦ scout     docs/design.md             2s
────────────────────────────── [ i: +/- ]
▸ .git/  not listed
▸ node_modules/  not listed
▾ docs/  M2 ?1
  M design.md             ◦ scout      2s
  ? filetree.md
    guide.md
    install.md
  M mocks.md
▾ hooks/  M1 D1
  ▸ dist/  not listed
  D old-pane.tsx
  M pane.tsx              ✎ main       4s
    register.tsx
▸ scripts/
  .gitignore
M README.md
```

| Tool                            | Mark                                       |
| ------------------------------- | ------------------------------------------ |
| `Read`                          | `◦` on the file                            |
| `Edit`, `Write`, `NotebookEdit` | `✎` on the file                            |
| `Grep`                          | `◦` on the first 12 files that it found    |
| `Bash`, `PowerShell`            | `✎` on each file that changed while it ran |

- The main loop is `main`. A subagent shows the label that `handily-board` draws for it. When
  the board has no label for it yet, the mark shows its name, its type or the first 8
  characters of its id.
- A file that two or more agents touched shows the latest agent and a count: `✎ main +1`.
- The age uses the short form of the board: `9s`, `5m`, `1h`, `2d`. It rounds down.
- The mark shows while the call runs. When the call is denied, fails or ends in an error, the
  mark goes, and an earlier mark of the file shows again.
- While a call of any agent runs on a file, its row draws on the `subtle` background. The age
  reads `now` in bold only when the mark on the row is that running call, so another agent that
  touched the file later keeps its own age. The `Now` line of the agent that runs the call also
  reads `now`. The agent and task filters apply. When the call ends, the background goes and the
  age counts from the start of the call. The background does not move.
- A `Grep` that found 40 files marks 12. The `Now` line of the agent then reads
  `and 28 more files from one Grep`.
- At body 30 the age drops and the label cuts to 5 characters. Below body 28 the label drops,
  and the mark and the git letter stay. Inline, each flat row carries its mark.

### A Bash call

The mod does not read the command of a `Bash` or `PowerShell` call. It compares the files at the
start of the call with the files after it, and runs no `find` for it.

- In a git repo, the call waits for a git status before it starts. The mod uses the last status
  when it ended less than 2 s ago and no change came after it. Otherwise it runs git status
  once, at most one run at a time, and does not wait for the 2 s gap. The call waits at most
  1 s. The mod also reads the time stamp and the size of each changed file.
- After the call ends, git status runs once, as for every change. A file whose git state or time
  stamp changed after the start of the call gets `✎` with the agent that ran the call.
- Outside a git repo, the mod lists each open folder at the start of the call and again after it
  ends, with no process. A new entry, or a file whose size or time stamp changed, gets `✎`. A
  closed folder is not listed, so a change in it shows only after you open it or press
  `[ refresh ]`.
- A file whose time stamp is later than the end of the call gets no mark for that call, so a
  write by another process after the call does not count.
- A deleted file gets no mark, because it has no time stamp.
- The age counts from the end of the call. For a call that still runs, it counts from the git
  status that found the change.
- The mod reads at most 1,000 time stamps for each git status. A file past that limit gets `✎`
  only when its git state changes.
- A call that the person denies marks no file. A call that never ends stops counting at the end
  of the turn of its agent, or at the end of the turn of the main loop.

The mod never guesses one agent. When it has no files from the start of a call, that call marks
no file, and a change while that call ran gives no agent a mark. This happens when git status
fails, when its output is cut at 4 MiB, when it takes over 1 s, and when the `files` tab is
closed. In a git repo it also happens while another tab is shown.

The `Now` block and the marked rows of the test fixture, after the subagent `scout` ran a `Bash`
call that changed `docs/design.md` and `hooks/pane.tsx`:

```text
Now  1 agent
✎ scout     docs/design.md             2s
  and 1 more file from one Bash

  M design.md             ✎ scout      2s
  M pane.tsx              ✎ scout      2s
```

When a file changed while calls of two or more agents ran, or while one agent ran a call and
another agent edited the file, the row shows how many agents, and the open row names them. A
file that an `Edit` changed and a later call did not change keeps the mark of the `Edit`. The
test fixture, after a call of `main` and a call of `scout` that ran at the same time:

```text
  M mocks.md              ✎ 2 agents   2s
      changed while Bash of main and
      scout ran 2s ago
```

Such a change does not show in the `Now` block, because the block names one agent for each line.

The agent filter `{agent: all}` shows the marks of one agent or of all. On the desktop app it is
a select. When you open the transcript of a subagent, the tab shows only that agent and says so:

```text
[ work only ] {agent: scout} [ refresh ]
scout is in view, so only scout shows
Now  scout
◦ scout     docs/design.md             2s
```

The marks and the filter stay in the memory of the mod for the session. They are not in
`$.state`, so a reload of the plugins clears them.

## Folders, icons and the right column

The test fixture, docked at body 41, in the all files view with the line counts, in the plain
set and in the nerd set. The nerd mocks of `docs/mocks.md` write each icon as a circled letter:
Ⓕ a closed folder, ⓕ an open folder, Ⓢ TypeScript, Ⓚ Markdown, Ⓙ data and Ⓓ the default icon.

```text
────────────────────────────── [ i: +/- ]   ────────────────────────────── [ i: +/- ]
▸ build/  ignored                           ▸ Ⓕ build/  ignor…
▸ docs/  M2        +16 -4                   ▸ Ⓕ docs/  M2      +16 -4
▾ hooks/  M1       +30 -0                   ▾ ⓕ hooks/  M1     +30 -0
  M pane.tsx       +30 -0                     M Ⓢ pane.tsx     +30 -0
    register.tsx                                Ⓢ register.tsx
▸ scripts/                                  ▸ Ⓕ scripts/
  .gitignore                                  Ⓓ .gitignore
  debug.log                                   Ⓓ debug.log
  LICENSE                                     Ⓓ LICENSE
  package.json                                Ⓙ package.json
M README.md         +0 -2                   M Ⓚ README.md       +0 -2
```

- A folder with a git change below it draws its name in the colour of its strongest state. A
  folder with no change draws its name in `planMode`. In the nerd set, the folder icon draws in
  the same colour as the name.
- The chevrons `▸` and `▾` draw dim, in both sets. The nerd set adds the folder icon after the
  chevron.
- In the nerd set on the terminal, a file row draws a type icon after the git letter. Code draws
  in `suggestion`, docs in `merged`, and data, images and an unknown type in `inactive`. The file
  name keeps the colour of its git letter. A name cuts 2 columns sooner. Below body 41 the type
  icon drops, and the folder icon stays. The desktop draws no icon.
- An open folder draws no agent mark and no age. A closed folder and a file keep both.
- A count of zero, `+0` or `-0`, draws dim and keeps its sign.
- Each row is one Button that draws to the body width, so the focus inversion covers the whole
  row. A press on a folder row opens or closes it. The diff of a folder is the
  `[ diff docs/ ]` button of an opened file row in it.

| Type       | Extensions                                               | Icon                 | Code point |
| ---------- | -------------------------------------------------------- | -------------------- | ---------- |
| TypeScript | `ts`, `tsx`, `mts`, `cts`                                | `nf-seti-typescript` | `U+E628`   |
| JavaScript | `js`, `jsx`, `mjs`, `cjs`                                | `nf-seti-javascript` | `U+E60C`   |
| Python     | `py`                                                     | `nf-seti-python`     | `U+E606`   |
| Shell      | `sh`, `bash`, `zsh`                                      | `nf-seti-shell`      | `U+E691`   |
| Markdown   | `md`, `mdx`, `markdown`                                  | `nf-seti-markdown`   | `U+E609`   |
| JSON       | `json`, `jsonc`                                          | `nf-seti-json`       | `U+E60B`   |
| YAML       | `yaml`, `yml`                                            | `nf-seti-yml`        | `U+E6A8`   |
| TOML       | `toml`                                                   | `nf-custom-toml`     | `U+E6B2`   |
| Image      | `png`, `jpg`, `jpeg`, `gif`, `webp`, `svg`, `ico`, `bmp` | `nf-seti-image`      | `U+E60D`   |
| Other      | any other name                                           | `nf-cod-file`        | `U+EA7B`   |

The code points come from nerd-fonts `glyphnames.json` 3.5.1. `scripts/fixtures/glyphs.mjs` pins
them, and `scripts/glyphs.test.mjs` checks them.

### The right column

The button on the rule, or `i` while the tab has the keyboard, cycles the right column through
`+/-`, `date`, `size` and `lines`. The focus stays on the button, and its label names the
column. The choice lasts for the session. On the desktop the button sits after `[ refresh ]`,
and inline above the prompt it sits before `[ refresh ]` on the header row. Below body 41 the
column and its button drop.

The `lines` column of the test fixture, with `docs/` open:

```text
──────────────────────────── [ i: lines ]
▸ build/  ignored
▾ docs/  M2
  M design.md                       1,525
    diagram.png                       bin
    guide.md                            5
    huge.md                       over 4M
    locked.md                           ?
  M mocks.md                           88
```

- `+/-` is the line count column of [Line counts](#line-counts).
- `date` shows the time of the last change: `14:05` today, `10-27` this year, and the year
  before that.
- `size` shows `512B`, `3.1K`, `84K`, `1.2M` or `2.0G`, with one decimal under 10.
- `lines` counts the lines of the file. A binary file shows `bin`, a file over 4 MiB shows
  `over 4M`, and a file the mod cannot read shows `?`. The opened row says why, such as
  `lines not counted: a binary file`.
- The values draw dim and right-aligned. With no agent mark in the tree, they reach the right
  edge. A folder shows no date, size or line count. A deleted file shows none.
- The mod reads the size and the time of a file with one stat, and its lines with one read. It
  does this only for the rows it draws, and only while the column shows `date`, `size` or
  `lines`. It reads a file again after `[ refresh ]`, a git status, or a Bash, PowerShell, Edit
  or Write call.

### Ignored files

After each git status, the mod runs
`git --no-optional-locks status --porcelain=v2 -z --ignored=matching --untracked-files=normal -- .`
once. Each path that it reports, and each path under a reported folder, draws dim. An ignored
folder reads `ignored`. A folder that the mod does not list keeps `not listed`.

- The call follows the rules of the line counts: one call at a time, at least 2 s from the start
  of one call to the start of the next, and the 10 s timeout.
- After two calls that take over 5 s, the mod runs it no more in this folder.
- When it fails, gives no answer or prints over 4 MiB, nothing draws dim and the tree stays. The
  debug log names the cause.

## Preview and diff

A press on a file row opens it. One row is open at a time. A press on another row opens that
row, and a second press on the open row closes it. The open row shows the agents that read or
edited the file, its git state and its buttons. The test fixture, after `scout` read
`docs/mocks.md` and `main` edited it 2 minutes later:

```text
  M mocks.md              ✎ main +1    1m
      edited by main 1m ago
      read by scout 3m ago
      modified, not staged
      [ preview ] [ diff ] [ copy path ]
      [ @ to prompt ] [ diff docs/ ]
```

| Button            | Effect                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| `[ preview ]`     | Shows the file in the tab                                                                        |
| `[ diff ]`        | Shows the change of the file against `HEAD`. Only in a git repo                                  |
| `[ copy path ]`   | Copies the path, such as `docs/mocks.md`, to the clipboard                                       |
| `[ @ to prompt ]` | Puts `@docs/mocks.md` in the prompt at the cursor. It does not send it                           |
| `[ diff docs/ ]`  | Shows the change of each file in the folder of the file. Only when that folder has a change list |
| `[ back ]`        | Goes back to the tree                                                                            |

The buttons have no key, because a key does not reach the tab inside tmux.

The preview of a code file, as the test fixture draws it:

```text
Files  app · main ↑1 · 6 changed
[ back ] [ diff ] [ copy path ]
hooks/pane.tsx  M · 3,000 lines
first 2,000 lines shown of 3,000
─────────────────────────────────────────
(the file in the Code element of Claude Code, with line numbers)
```

- The preview shows at most 2,000 lines. A drawing of a tab holds at most 100,000 characters, so
  the preview ends at the last whole line that fits. The note says how many lines it shows.
- A Markdown file shows in the Markdown element of Claude Code.
- A control or bidi character in the file shows as `\u001b`.
- A file that the mod does not show has a one-line note:

| File                                          | Note                                   |
| --------------------------------------------- | -------------------------------------- |
| A NUL character in the first 8,000 characters | `binary file, no preview`              |
| Over 4 MiB                                    | `over 4 MiB, no preview`               |
| Cannot be read                                | `Cannot read it: permission denied.`   |
| Deleted (`D`)                                 | `deleted; [ diff ] shows what it held` |

The diff of a changed file, as the test fixture draws it:

```text
Files  app · main ↑1 · 6 changed
[ back ] [ preview ] [ copy path ]
hooks/pane.tsx  M · +3 -2 vs HEAD
─────────────────────────────────────────
(the hunks in the Code element of Claude Code, in diff format)
```

- The mod runs this command once, with no shell. The counts `+3 -2` come from the lines of the
  diff.

  ```text
  git -c core.quotePath=false --literal-pathspecs diff HEAD --no-color --no-ext-diff --no-renames
      --src-prefix=a/ --dst-prefix=b/ --no-relative -- hooks/pane.tsx
  ```

  The options make the output the same under every git configuration. git prints each name as
  it is, and a name that starts with `:` or holds `*` is a path, not a pattern. A file moved by
  hand shows as a deleted file and a new file. The mod also reads a name that git still quotes,
  such as a name with `"`, a tab or a line break.

- The diff ends only at the end of a hunk. The note then reads `first 2 of 3 hunks shown`. When
  the first hunk of a file is larger than the pane, the mod shows its first lines under a header
  that counts them, and the note reads `hunk cut: 1,999 of 3,000 lines shown`.
- When the output of git is over 4 MiB, a file that git did not reach reads
  `not shown; git diff was cut at 4 MiB`.
- An untracked file, and every file in a repo with no commit, shows as one added hunk that the
  mod builds from the file text. No process runs for it.
- A deleted file shows what it held as removed lines.
- A binary change reads `binary file changed`. A file with no change reads
  `no change against HEAD`.

`[ diff docs/ ]` on an opened file row shows the diff of each changed file in the folder of that
file, one Code element for each file:

```text
[ back ] [ copy path ]
docs/  3 changed files vs HEAD
─────────────────────────────────────────
docs/design.md  M +1 -1
(Code)
docs/filetree.md  ? new, 1 line
(Code)
docs/mocks.md  M +1 -0
(Code)
```

- One `git diff` runs for the tracked files of the folder. The mod reads each untracked file.
- The diff shows at most 50 files. Over 50, the note reads `first 50 of 60 changed files shown`,
  and `[ copy the git diff command ]` copies the command for the whole folder. Each argument
  that a shell would split or expand is in single quotes.
- A file in an untracked folder, `?`, has no folder diff button, because git status does not
  list the files in it. Its own `[ diff ]` shows the whole file.
- When the 2,000 lines or the 100,000 characters are used, the next files read
  `not shown; the pane is full`.

## The repository where the agents work

When an agent edits a file in another git repository than the session folder, the files tab
shows the tree of that repository and names it in the header. Git status, the marks and the
buttons then work in that repository. The test fixture, docked at body 41 in the work view, after
`main` edited `/work/lib/src/util.ts` in a session in `/work/app`:

```text
Files  lib · dev · 1 changed
[ all files ] {agent: all} [ refresh ]
Now  1 agent
✎ main      src/util.ts                2s
────────────────────────────── [ i: +/- ]
▾ src/  M1
  M util.ts               ✎ main       2s
work view: touched and changed files
```

- The newest edit picks the folder of the tree. An edit is an Edit, Write or NotebookEdit call of
  any agent, also of a subagent, that ended without an error or a deny. When the agents edit in
  two repositories at once, the tree shows the repository of the newest edit.
- An edit in the session folder, or in the repository that holds the session folder, brings the
  tree back to the session folder.
- A prompt that names a file of the session folder after an `@` also brings the tree back.
  [A file that a prompt names](#a-file-that-a-prompt-names) says how.
- A read, a Grep, a Bash call and an edit outside any git repository do not move the tree.
- The mod finds the top of the repository from the folder of the edited file upward, as it finds
  the repo of the session folder. It runs no process for it.
- A move closes a preview or a diff and drops the file that a prompt named. The open folders, the
  view and the filters stay.
- The mod keeps the repository in its memory. A new session, or a change of the session folder,
  shows the session folder again. The mod never runs `/cd`: Claude keeps working where it was.

## A file that a prompt names

When you send a prompt that names a file of the session folder after an `@`, such as
`@docs/design.md`, the files tab opens the folders of that file and opens its row. When the tab
takes the keyboard, the focus starts on that row. The test fixture, in the work view, after the
prompt `Read @docs/design.md and sum it up`:

```text
▾ docs/
    design.md
      [ preview ] [ copy path ]
      [ @ to prompt ]
work view: touched and changed files
```

- The work view shows the file with no mark until a prompt names another file, the tab closes or
  the session ends. With an agent filter or a task filter, the work view does not show it. The
  list inline above the prompt does not show it.
- When a prompt names several files, the tab shows the last name that passes the checks below.
- `@"docs/my notes.md"` also works. `[ @ to prompt ]` writes this form for a name with a space.
  A line range, such as `@docs/design.md#L10-20`, also works.
- A mark after the name, such as `@docs/design.md.` or `@docs/design.md?`, does not stop the
  reveal. When the name with the mark is not a file, the mod tries the name without the marks
  `.,;:!?)` at its end. An `@` straight after `(` is not read.
- Only your own prompt counts: a prompt that you type, or send through Remote Control. A prompt
  from another session, from a background task or from a plugin changes nothing. A slash command
  line changes nothing.
- The mod does not open the tab. A preview, a diff or the edits of the last turn stay on the
  screen, and `[ back ]` shows the tree with the file open.

The mod changes nothing for a name that is not a file of the session folder:

| The name                                   | Example                     |
| ------------------------------------------ | --------------------------- |
| A path that leaves the folder              | `@../other/notes.md`        |
| An absolute path outside the folder        | `@/etc/hosts`               |
| A link in the folder that leads outside it | `@docs/leak.md`             |
| A name that is not there, or a folder      | `@docs/missing.md`, `@docs` |
| An `@` inside a word                       | `me@docs/design.md`         |

The mod reads where the path lands, with each link followed. The file must land inside the
session folder. A prompt with no `@` makes the mod read no file.

## The edits of the last turn

After a main turn ends, the files tab shows a button under the controls. It counts each Edit,
Write and NotebookEdit call that ended without an error, from the end of the previous main turn
to the end of the latest one. A subagent edit counts for the main turn in which it ended. The
test fixture, docked at body 41, after `main` edited `hooks/pane.tsx` and `docs/mocks.md`, and
the subagent `scout` wrote the new file `docs/filetree.md`:

```text
Files  app · main ↑1 · 6 changed
upstream origin/main
[ all files ] {agent: all} [ refresh ]
[ l: last turn (3 edits) ]
Now  2 agents
```

A press, or the key `l`, shows edit 1. The focus starts on `[ next ]`:

```text
Files  app · main ↑1 · 6 changed
[ back ] [ prev ] [ next ] [ copy path ]
edit 1 of 3 · first · last turn · 4m
hooks/pane.tsx  ✎ main · Edit · +2 -1
─────────────────────────────────────────
(the patch in the Code element of Claude Code, in diff format)
─────────────────────────────────────────
this edit only, not the file vs HEAD
```

| Key | Button          | Effect                                                 |
| --- | --------------- | ------------------------------------------------------ |
| `n` | `[ next ]`      | Shows the next edit. On the last edit, nothing changes |
| `p` | `[ prev ]`      | Shows the previous edit. On edit 1, nothing changes    |
| `b` | `[ back ]`      | Goes back to the tree                                  |
| `y` | `[ copy path ]` | Copies the path of the edited file                     |

- The patch comes from the `structuredPatch` of the Edit or Write result. No process runs for
  it. A Write of a new file shows its content as one added hunk.
- The step view draws no `[ preview ]`, so the key `p` means the previous edit there. After
  `[ back ]`, the tree buttons work as before.
- The title names the agent with the label of the board, the tool and the counts. A new file
  reads `new`.
- An edit that Claude Code held for review reads `held` and shows no patch. An edit that you
  changed before it ran says so. A NotebookEdit shows no patch.
- An edit with an empty patch says only what its result shows:

  | Result                              | Title       | Note                                 |
  | ----------------------------------- | ----------- | ------------------------------------ |
  | A Write that changed nothing        | `no change` | `no change to the file`              |
  | A Write of a file too large to diff | `no patch`  | `the old file was too large to diff` |
  | Any other empty patch               | `no patch`  | `no patch in the result`             |

- When a later edit of the same turn changed the same file, the note reads
  `a later edit changed this file again`.
- The mod keeps the first 50 edits of a turn, 400 lines of each patch and 100,000 characters of
  each patch. Over 50 edits, the header reads `edit 1 of 50 · first 50 kept`, and
  `/tree edits 55` replies `No edit 55. The last turn has 60 edits; edits 1-50 are kept.` A note
  under the patch counts the lines that the mod did not keep, and names the limit:
  `+20 lines not kept; 400 per edit` or `+1 line not kept; over 100,000 characters`.
- When a newer main turn ends while you read an edit, the step view keeps the turn you read. The
  header then reads `earlier turn`, and a dim line reads `a newer turn ended · [ newest ]`.
  `[ newest ]` shows edit 1 of the newer turn.
- A turn with no edit shows `[ last turn (no edits) ]`. A press shows
  `edits by Bash commands are not listed`, because the mod does not read a change by `sed -i`
  or another Bash command as an edit.
- At body 30 the buttons wrap, and the header drops `last turn` and the tool. Inline above the
  prompt, at body 76, the step view takes at most 8 rows. `/tree edits` opens it there, and a
  dock (fullscreen, 110 columns) shows the whole patch.
- The edits stay in the memory of the mod for the session.

Reference: replay-theater in claude-code-mods (MIT licence), from the survey of
github.com/karanb192/awesome-claude-code-mods on 2026-10-28. handily copies no code from it.

## State

The mod keeps six values in `$.state`: the view (`work` or `all`), the right column, the open
folders, the folders of the work view that you closed, and the folders that show all entries,
one list for each view.
`types/index.d.ts` declares them. The values last for the session. The folder listings stay in
the memory of the mod, not in `$.state`.
