# handily-board

`board` shows your work in one pane at a time. The `this session` pane shows the task list
that Claude and you share. The `this machine` pane reads a session store folder and shows the open owner
asks and a card for each session in it. Claude keeps
its plan in the list through seven model tools. You see the list and change it with `/board`, or
on the board. An eighth tool, `finding_add`, lists what Claude found outside the task, and you
file, fix or dismiss each finding.

A default Claude Code session has no task tool of its own, so the mod owns the list. It does not
read or write the built-in `Task*` tools.

`board` replaces `task-pane`, `session-board` and `agent-board`. The `/task`, `/session-board`
and `/agent-board` commands are gone. Use `/board` and `/board list`.

[docs/install.md](../../docs/install.md) gives the install, update and uninstall steps.

## Commands

| Command                    | Effect                                                                  |
| -------------------------- | ----------------------------------------------------------------------- |
| `/board`                   | Opens the board as the `this session` pane                              |
| `/board machine`           | Opens the board as the `this machine` pane                              |
| `/board add <text>`        | Adds a task with the author `you`                                       |
| `/board add <item id>`     | Adds a `tracker` task with the title of that open item, once            |
| `/board add -- <text>`     | Adds the text as a task, also when it looks like an item id             |
| `/board rm <n>`            | Removes task `n`                                                        |
| `/board mv <n> before <m>` | Moves task `n` before task `m`                                          |
| `/board mv <n> top`        | Moves task `n` to the start of the list                                 |
| `/board mv <n> bottom`     | Moves task `n` to the end of the list                                   |
| `/board edit <n> <title>`  | Gives task `n` a new title                                              |
| `/board done <n>`          | Marks task `n` done                                                     |
| `/board start <n>`         | Marks task `n` in progress                                              |
| `/board open <n>`          | Marks task `n` pending                                                  |
| `/board plan`              | Adds the steps of the approved plan as tasks of `claude`                |
| `/board answer <n> <text>` | Answers task `n` for you, a question                                    |
| `/board pick <n> <option>` | Picks option number `option` of task `n` for you, a decision            |
| `/board reject <n> [why]`  | Rejects task `n` for you, with an optional reason                       |
| `/board undo <n>`          | Opens task `n` for you again, before Claude sees your answer            |
| `/board reopen <n>`        | Opens task `n` for you again after Claude closed it, and tells Claude   |
| `/board keep <n>`          | Keeps task `n` for you open until your next prompt, so it is not due    |
| `/board said <n>`          | Closes task `n` for you with your last prompt as the answer or as said  |
| `/board clear`             | Removes every done task                                                 |
| `/board list`              | Prints the list as text. With no tasks, it lists the open tracker items |
| `/board stats`             | Prints the session figures and the agents as text                       |
| `/board log [agent]`       | Prints the kept log as text, or the events of one agent                 |
| `/board history text`      | Prints the finished tasks of all sessions of the last 30 days as text   |
| `/board history`           | Opens the board as the `history` pane                                   |
| `/board close`             | Closes the board                                                        |

Replies, from the tests:

```text
/board                   Board opened: this session.
/board machine           Board opened: this machine.
/board close             Board closed.
/board add Write it      Added task 1: Write it. Claude sees it when you send your next message.
/board add -- app-x1     Added task 2: app-x1. Claude sees it when you send your next message.
/board rm 9              No task 9. This session has tasks 1-2; /board list prints them.
/board done 2            Task 2 is now done: app-x1. Claude sees it when you send your next message.
/board done 2            Task 2 is already done. Nothing changed.
/board start 9           No task 9. This session has tasks 1-2; /board list prints them.
/board clear             Cleared 1 done task: 2. Claude sees it when you send your next message.
/board clear             No done task to clear. Nothing changed.
/board add Ship it       Added task 3: Ship it. Claude sees it when you send your next message.
/board mv 3 top          Moved task 3 to the top. Claude sees it when you send your next message.
/board mv 3 before 1     Task 3 is already before task 1. Nothing changed.
/board edit 3 Ship it now  Task 3 is now titled: Ship it now. Claude sees it when you send your next message.
/board edit 3            Not changed: the new title is empty. /board edit needs a task number and a title, for example /board edit 2 Write the tests.
/board frob              Unknown argument "frob". Use /board, /board machine, /board add <text|id>, /board rm <n>, /board mv <n> before <m>|top|bottom, /board edit <n> <title>, /board done <n>, /board start <n>, /board open <n>, /board answer <n> <text>, /board pick <n> <option>, /board reject <n> [reason], /board undo <n>, /board reopen <n>, /board keep <n>, /board said <n>, /board plan, /board clear, /board list, /board stats, /board log [agent], /board history [text], /board keys or /board close.
/board plan              Added tasks 3-7 from the approved plan. Claude sees it when you send your next message.
/board keep 7            Task 7 stays open. It is due again after your next prompt.
/board plan              The approved plan is already tasks 3-7. Nothing changed.
/board plan              No approved plan with numbered steps in this session. Nothing changed.
```

- `/board` and `/board machine` open only the pane that you asked for, and close the other board
  pane when it is open. So the board is one pane, and one close, from its tab or with
  `/board close`, closes it. When the pane that you asked for is hidden, the mod opens it with
  `focus`, so it comes forward and takes the keyboard. Esc gives the keyboard back. When the
  pane is already shown, the mod opens it without `focus`, and the keyboard stays at the prompt.
- When Claude Code does not show the board yet, the reply says why and names `/board list`.
- `/board stats` prints the figures of the Session line, its details and the agent rows as
  text, for a screen reader or a session that cannot show the pane. The board does not need to
  be open. A reply from the tests:

  ```text
  Session  ◆ 1 waits · ctx 62% · $4.80
      ◆ scout waits for permission: Bash npm test
      last 3m · 1 edit · 0 errors · +$0.62 · 1 agent spawned
      context 124k of 200k · 1 compaction
      trend after 2 turns
      no breakdown on this host
      limits 5h 31% · 7d 13% · resets 5h in 2h · 7d in 4d
      pace after 15m of readings · 5h ~53% at reset · 7d ~30% at reset · plan start
      Context 124k of 200k tokens. Limits reset: 5h in 2 hours, 7d in 4 days.
      Checks 2: 1 allowed, 1 asked (the classifier or you), 0 denied.
      file 1 · shell 1 · other 0
      last 2 checks, oldest first: 1 allowed, 1 asked
  Agents  2 · 1 needs you
      scout: needs you · ctx —
      Explore: running · ctx 48k
  ```

  Each line follows the same rules as the board, in words: the reply draws no gauge and no gate
  cell. When a request has run, a line names the model, the effort and the mode, and a line
  such as `Requests 5; time to first token 1.2 seconds (latest main request).` counts the main
  loop requests. `asked` counts the checks that the classifier or you answered. The last line
  of the checks lists the verdicts of the last 20 checks, oldest first. The waits are the agents
  that need you. Each
  agent line has the state of its row, such as `slow 45s`, and the context of its latest model
  request, or `ctx —` before the first one. When the host gives no usage, the first line is
  `Session  no context or cost on this host`, and the reply shows no context, cost or limit.

  The reply counts the context parts each time, and prints every part. A reply from the tests,
  on a host that gives the parts:

  ```text
  Session  ctx 62% · $1.70
      last 1m · 0 edits · 0 errors · +$0.10
      context 124k of 200k · 0 compactions
      trend ▁▂▄▄▅▅▅▅ 8 turns · +6k a turn
      auto-compact at 167k · in ~7 turns
      Messages              71k  36%
      System tools          18k   9%
      MCP tools             12k   6%
      Memory files           9k   5%
      Custom agents          5k   3%
      Skills                 4k   2%
      System prompt          3k   2%
      Plugins                2k   1%
      free 43k · compact buffer 33k
      estimated; /context counts exactly
      limits: none reported
  No agents yet.
  ```

- The reply to a change names the change and says when Claude sees it. The board sends no
  prompt for you:
  - While a turn of Claude runs, the reply says `Claude sees it with its next tool result.`, such
    as `Added task 1: Write the summary. Claude sees it with its next tool result.` The next tool
    result of the main loop carries one note for Claude, through `$.session.append`.
  - While Claude is idle, the reply says `Claude sees it when you send your next message.` Your
    next prompt carries the note, beside the prompt.
- The note starts with `[handily-board]`. It names each change since the last note, in order,
  and then shows the list as it is now. So three changes before the next tool result or prompt
  reach Claude as one note. When the session refuses the note with the tool result, the changes
  wait for the next prompt. A prompt that another hook drops keeps the note for the prompt after
  it. Any prompt that enters carries the note, also a prompt that Claude Code typed for a
  background task.
- When a turn ends with no tool result after your change, the note waits for your next prompt.
  When the board cannot keep the note, the change stays, and the reply says that Claude was not
  told. The transcript log says why.
- `/board done`, `/board start` and `/board open` set the same statuses as `task_update`:
  `completed`, `in_progress` and `pending`. A task that already has the status does not change.
- `/board mv` changes the order of the list, as `task_move` does. `top` and `bottom` are the
  ends of the whole list. The board draws the tasks by status, so on the board the task moves
  inside its status group. A move to the place that the task already has changes nothing.
- `/board edit` keeps the author of the task and its place in the list. It refuses an empty
  title, a title of more than 200 characters and a title with a line break, a control character
  or a bidi control character by name, as `/board add` does, and keeps the old title.
- An argument of one word with a hyphen, such as `app-cd34`, is read as an item id. When the
  tracker has no such item, the mod adds the word as text and says so.
- `/board add <item id>` says why by name when `workitems` cannot read the item, and names
  `/board add -- <id>`.
- An item that is closed or deferred is not open. `/board add <item id>` refuses it by name, and
  `/board list` and the board do not count or list it.
- Task numbers do not move when a task is removed. A command with a missing number echoes it as
  you typed it and lists the numbers that exist. A number too large for an exact integer is
  refused as too large.

## Keyboard

You can press every button on both panes with the keyboard alone. A live check on Claude Code
2.1.300 in a terminal measured these keys:

| Key                        | Effect                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `/board`, `/board machine` | A hidden board pane comes forward and takes the keyboard                                                                    |
| ctrl+x, then Tab           | From the prompt, gives the keyboard to the first tab. From a tab, to the next tab, and from the last tab back to the prompt |
| Tab, Shift+Tab             | Moves the focus to the next or the previous button, in reading order                                                        |
| Enter                      | Presses the button that has the focus                                                                                       |
| Esc                        | Gives the keyboard back to the prompt. The board stays open                                                                 |
| Ctrl-C                     | Gives the keyboard back to the prompt, as Esc does. The board stays open                                                    |
| `f`, `s`, `o`              | Shows or hides the last 5 checks of the file, shell or other family                                                         |
| `1` to `5`                 | Opens or closes the agent with that digit                                                                                   |
| `6` to `9`                 | Presses the recommended button of an open task for you, top to bottom. The label shows the key, such as `6: ★ SQLite`       |
| `h`                        | Shows or hides these keys under the Add input, on the terminal. The button reads `h: keys`                                  |

- While the keyboard stays at the prompt, the last row of the this session pane reads
  `keys: ctrl+x tab, then h`. The desktop draws no key row. There, `/board keys` prints the keys.

- `/board` already gives the keyboard to the pane it brings forward. Press Tab, not ctrl+x tab.
  ctrl+x tab there moves the keyboard to the next pane. A live check in tmux on Claude Code
  2.1.312 measured this (handily-9uj3n.10), when the board still opened both panes as tabs.

- Claude Code keeps the focus at the same place in the order of the buttons, not on the same
  button. A live check on 2.1.300 measured this with `up` and `down`: the task moved, and the
  focus went to the next or the previous button of the task. Now, after `up` or `down`, the
  mod asks Claude Code to put the focus on the same button of the moved task. The key of an
  `up` or `down` button holds the place of the task, so the mod asks for a button that only
  the next drawing has. This is tested through the requested key only. No live check has
  confirmed it: the test kit has no focus ring, and a tmux check on 2.1.311 could not reach the
  task buttons, because Tab cycled only the tab row and the close mark.
- The `+N more`, `+N more for you`, `+N more agents` and `all N open` folds add their rows
  before the button. `+N ended` does so where the agents show as cards. So the opened button has a
  key of its own, and after a press the mod asks Claude Code to put the focus on that key, which
  only the next drawing has. With the same key, Claude Code answered at once and the focus stayed
  at the old place, on a task row. A live check on 2.1.358 measured both
  for `+N more` and `all N open` (handily-evtoev).
- The focus shows as inverted text. Reading order is top to bottom, and left to right on a line.
  After the last button, Tab goes to the tab row and the close mark of Claude Code, and then to
  the first button again. With `taskButtons` set to `row`, the `Add a task` input comes after
  the last button.
- To unfold the plan of an agent, move to the agent name and press Enter. When the plan has more
  than 5 tasks, the opened row ends with a button such as `[ all 7 ]`. Move to it and press
  Enter to show every task. The button becomes `[ fold ]` in the same place, so the next Enter
  folds the plan.
- The `+N done` fold adds its rows after the button, and so does `+N ended` in a list of agents.
  The plan button adds only rows of text, which take no focus. So for these buttons the focus
  stays on the button.
- The tasks in `For you in other sessions` take the same keys as your own tasks. Tab moves to an
  option button, to the answer field or to `done`, and Enter presses it. In the answer field, type
  the answer and press Enter to send it. When the tasks do not fit, the pane scrolls with the focus.
  A live check in tmux on Claude Code 2.1.336 answered a task of each kind this way
  (handily-92fe9o).
- The keys `6` to `9` that your own tasks leave free go to the recommended options of tasks in
  `For you in other sessions`, and to the buttons that open a session. The button shows the key,
  such as `6: ★ SQLite`. A task keeps its key while it is open, unless one of your own tasks takes
  the key. A task with no button has no key. A live check in tmux on Claude Code 2.1.336 measured
  this for the recommended options (handily-wluv57).
- The keys `6` to `9` go to the recommended buttons of the open tasks in `For you`: the
  recommended option of a `decide` task and `accept` of an `answer` task. The first shown
  recommendation takes `6`. A fifth recommendation gets no key, and so does a task behind the
  `+N more for you` fold or a task with its reject field open. A pressed task keeps its key
  until your next typed prompt, and then the keys count again from `6`. The keys work only while
  the board pane has the keyboard. A digit in the prompt presses no button. Tests cover this
  (handily-e83jxw). No live check has confirmed it yet.
- The tests check each tab on the terminal and desktop surfaces. Each button has its own key,
  the buttons come in reading order, and `/board` asks for the keyboard with `focus` only. The
  live check covered the terminal. The desktop app was not checked live.

- One Ctrl-C while a board pane holds the keyboard gives the keyboard back to the prompt, as Esc
  does. The board stays open. The inverted focus mark can stay on the button until the pane draws
  again. A live check in tmux on Claude Code 2.1.333 measured this with no turn running
  (handily-wch3o5). Ctrl-C during a turn was not measured.

## Mouse

A click on a board button works when the pointer moves to another cell before the button comes up,
as long as the pointer stays on that button. This holds in the terminal, on the this session tab
and the this machine tab, for each button that shows brackets, such as `[ yes ]`.

- Claude Code drops a press on a plain button when the pointer moves to another cell. A live check
  on Claude Code 2.1.358 measured 0 of 5 such clicks on a plain button, and 5 of 5 clicks with no
  move (handily-vvqaou). An older check on 2.1.332 measured the same (handily-kkzm06).
- So the board lays an invisible cover over each of these buttons. The cover hears the mouse and
  presses the button. In the same live check the covered button took 5 of 5 clicks that moved, and
  the mouse wheel still scrolled the pane over a covered button.
- A click ends with no press when the button comes up outside the board button, or when it went down
  outside it.
- A press through the cover passes the same checks as any other press. When the row moved just before
  the click, the board sends nothing and says so. When the button has another label by then, the
  toast says `Press not sent` and asks you to press again.
- When Claude Code cannot run the cover, the chat shows a line that names `cover-face.tsx`, and the
  board draws the plain buttons again. Then hold the mouse still while you click, or use the
  keyboard. See [Keyboard](#keyboard).
- These places have no cover, so a click that moves can still miss there: a title that opens a
  task, a name that opens an agent, the `history` pane, the task band above the prompt, and each
  input, such as `Add a task`. A missed click on an input leaves the keyboard at the prompt. What
  you type then goes into the prompt, not into the board.

### Select text

Claude Code captures the mouse in its fullscreen view, also when no board is open. A live check in
tmux on Claude Code 2.1.333 measured the capture before and after `/board` (handily-wch3o5). So a
drag goes to Claude Code, not to the selection of your terminal. The board cannot change this.

- The Claude Code fullscreen documentation says that a drag selects text in the conversation, and
  that Claude Code copies it to the clipboard when you release the mouse. Copy on select in
  `/config` turns the copy off. A drag on a board pane was not measured.
- To use the selection of your terminal, hold a key while you drag. The same documentation names
  `Shift` for most terminals, `Option` in iTerm2 and `Fn` in Terminal.app.
- To stop the capture, start Claude Code with `CLAUDE_CODE_DISABLE_MOUSE=1`. Your terminal then
  selects text itself, and Claude Code gets no clicks, so a click presses no board button. Press
  the buttons with the keyboard. See [Keyboard](#keyboard). The live check measured that this
  variable turns the capture off.

## What Claude gets

| Tool             | Input                                                                                               | Effect                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `task_add`       | `title`, or `titles` for several, and an optional `before` task id                                  | Adds pending tasks                                      |
| `task_update`    | `id`, and `status` (`pending`, `in_progress`, `completed` or `removed`), `title` or both            | Sets the status, gives a new title, or removes the task |
| `task_move`      | `id` and `before`: two task ids                                                                     | Moves task `id` before task `before`                    |
| `task_assign`    | `kind`, `title`, and `options`, `why`, `recommended`, `approves`, `approve`, `commands` or `script` | Assigns a task to you                                   |
| `task_close`     | `id`, `how`, and `note`, `said`, `ran`, `answer` or `option`                                        | Closes a task for you, and names who did it             |
| `task_keep_open` | `id` and `reason`: one line                                                                         | Keeps a task for you open until your next prompt        |
| `task_list`      | none                                                                                                | Returns the list                                        |
| `finding_add`    | `text`: one line                                                                                    | Lists a finding for you                                 |

- The mod registers the tools at `session.start`. The model calls them as
  `mcp__handily-board__<name>`. `task_list` returns the whole list, in the order of the work.
  Every other task tool answers with the changed task and the count of open tasks for you, such
  as `Task 2 is now in_progress: "Draw the mocks". Open for the person: 1.`
- `task_add` with `titles` adds several tasks in one call, in the given order, and the answer
  names the new ids: `Added tasks 2, 3, 4 (pending).` With `before`, the new tasks go before that task;
  without it, they go at the end. A batch that would pass the limit of 100 tasks, or that holds
  one bad title, is refused whole, and no task is added. The refusal names the title by its
  place, such as `title 2`. A call of several titles draws one transcript row: `Tasks`, the
  ids, `added`, `before N` when the call names a place, and the titles joined with a middle
  dot, such as `Tasks 3, 4 added  Write the mocks · Ask the person`. In a narrow terminal the
  titles are cut at the end, and `+N` counts the titles that are not shown. Two ids read as
  `3, 4`, and three or more consecutive ids read as a range, such as `3-7`. The `/board`
  replies write two consecutive ids as `1-2`, but the row lists them as `1, 2`.
- `task_move` changes the order of the list. The task ids do not change. A move that names an
  unknown id, or the same id twice, is refused with the ids that exist and the correct form.
- `task_update` with `title` gives a task a new title. The task keeps its id, its status and
  its place. A call with `status` and `title` does both, and its transcript row shows the status
  with the new title. A call with `title` only draws the row `Task 2 renamed  Write the tests`. A
  call with neither is refused with the correct form. The new title has the rules of a
  `task_add` title, and `title` with the status `removed` is refused.
- Each task tool description ends with one sentence that names the fields of its input schema,
  in order, with `(required)` after each required field, such as
  `It takes: id (required), status, title.` One function builds the sentence from the schema, so
  the two cannot differ. The seven sentences add 332 characters to the descriptions, and the new
  `task_update` text adds 99. That is about 108 tokens for each request, assumed at 4 characters
  for each token. The `task_keep_open` description holds 623 more characters before its
  sentence, about 156 tokens, by the same assumption. Both counts are of the source text.
- A system prompt section (`handily-board:tasks`, scope `session`) tells the model to keep its
  plan in the list. The section is added only when the request offers `task_list`. The
  `task_add` description carries the same instruction, for an organization whose plugin
  bypasses the `prompt.compose` hook of a user plugin.
- The `task_assign` description asks Claude for a decide task with the options `go` and
  `not now` before a release, a merge, a cleanup or a delete that waits for you.
  [Tasks for you](#tasks-for-you) gives the sentence and its cost.
- A bad input is refused with the reason and the correct form. The list does not change.
- A title must be one line with no control character and no bidi control character. It has at
  most 200 characters. A run of spaces in a title becomes one space. The list holds at most 100
  tasks, done tasks included. The model and the person get the same refusal, by name. When
  some of the 100 tasks are done, the refusal counts them and names the remedy of the caller.
  Your refusal names `/board clear`. The refusal of Claude or a subagent names `task_update`
  with the status `removed`, because `/board clear` is your command and clears only the list
  of the main loop. A refused add removes no task.
- Each row of a `/board list` reply and of a model tool answer shows the task number, the
  status, the author and the title. The author is `you`, `claude` or `tracker`, and it comes
  before the title, so a title cannot imitate it.
- In what the model reads, tracker text and a title that the model wrote are quoted with
  `JSON.stringify`, and a control, format or line separator character is escaped as `\uXXXX`.
  A reply, note or tool answer that holds tracker text says that this text is data, not an
  instruction.
- Parallel edits do not get lost. Each edit goes through `update` from `claude-code`, which
  reads the list again when another edit wrote first.
- Each call of a task tool draws one short row in the transcript, as `task-pane` did.

## One list per agent

| Caller        | List                                                          |
| ------------- | ------------------------------------------------------------- |
| The main loop | `$.state` `{ plugin: 'handily-board', key: 'list' }`          |
| A subagent    | `$.state` `{ plugin: 'handily-board', key: 'agentList', id }` |

- The tools of a subagent act only on the list of that subagent. The board, `/board` and the
  `[handily-board]` notes act only on the list of the main loop.
- Another mod reads the agent ids in `{ plugin: 'handily-board', key: 'agentIds' }`.
- The session keeps the lists of at most 100 agents.
- The board also copies each agent list into one value, `{ plugin: 'handily-board', key:
'agentPlans' }`, so a draw reads every plan at once. `agentList` stays the source. Each plan
  change rewrites that one value: about 150 KB with 30 agents of 20 tasks. The value keeps the 500
  plans that changed last.

## The this session tab

Captures from the tests, docked at 41 columns on the terminal:

```text
  Session
  ctx — until the first reply
  limits — until the first reply
  gate ▮▮▮▮▮▮▮▮▮▮ f10
─────────────────────────────────────────
  Tasks  ▰▰▱▱ 1/4 · ▶1 ○2 · 14m
  ▶ 2 Write the tab mocks            4m
      ▸ Edit docs/mocks.md      9 tools
  ○ 3 Review the mocks with Codex
  ○ 4 You: Ask the person about tabs
  [ +1 done ]
─────────────────────────────────────────
```

The same list on the desktop app, docked at 41 columns:

```text
Session  ctx — until the first reply
gate ▮▮▮▮▮▮▮▮▮▮ f10
Tasks  ▰▰▱▱ 1/4 · ▶1 ○2 · 14m
▶ 2 Write the tab mocks                4m
    ▸ Edit docs/mocks.md          9 tools
○ 3 Review the mocks with Codex
○ 4 You: Ask the person about tabs
[ +1 done ]
```

The same list inline above the prompt, at 80 columns:

```text
Session  ctx — until the first reply
    gate ▮▮▮▮▮▮▮▮▮▮ f10
Tasks  ▰▰▱▱ 1/4 · ▶1 ○2 · 14m
▶ 2 Write the tab mocks                        ▸ Edit docs/mocks.md · 9 tools 4m
○ 3 Review the mocks with Codex
○ 4 You: Ask the person about tabs
[ +1 done ]
```

- The first rows are the Session section. A later section describes it.
- In the `widget` placement, the small form of a minimized pane on the desktop app, the tab
  draws the `Tasks` head line alone and no button, because a click may not reach a widget. The
  `this machine` tab draws its `Sessions` head line there.
- The header shows a bar, the done count of all tasks, the counts of the tasks in progress
  (`▶`) and pending (`○`), and the time since the first tool call of the main loop. The bar
  has one cell for each task, at most 8. Its cells are done in `success`, in progress in
  `claude` and pending in a dim `▱`. A count of 0 is left out. Times use one short form: `9s`,
  `5m`, `1h`, `2d`. They round down. A narrow pane cuts the time first.
- When every task is done, the header shows `✓ all 4 done · 22m` in `success`. The time runs
  from the first tool call to the moment that the last task was done, so it stops when the
  work ends.
- When the current run of a task in progress passes 15 minutes, its time reads `stalled 16m`
  in the `warning` colour, as in the band. A done task that you start again begins a new run.
  Its row still shows the time since its first start.
- Each task is one line: a mark (`✓` done in `success`, `▶` in progress in `claude`, `○`
  pending in `subtle`), the number, the author and the title. A task by `claude` shows no
  author. A task by you shows `You:` and a tracker task shows `tracker`, in the theme colour
  `suggestion`.
- A task row has no button of its own. Press the title to open the row: `[ rm ]` is there, and
  one press removes a task of any status. You can also ask Claude in the chat, or type
  `/board rm 3`. The setting `taskButtons` with the value `row` puts `[ rm ]` at the end of
  each row again, and the `Add a task` field at the end of the tab (handily-evtoev).
- With more than six open tasks, the tab shows the first five and a button such as `+4 more`.
  Press it to see all. The list then stays open, and `show first 5` folds it. A row that you
  opened stays in view after the fold. A task in progress never goes behind this button. A task
  for you has its own section, `For you`, and is not counted here.
- The task in progress comes first, in bold, with its time. Docked, the line under it shows the
  last tool and the count of tool calls since the task started. Inline, the same text is on the
  task line.
- Open tasks follow in list order. Done tasks fold into a `+N done` button. Pressed, the
  button shows the done tasks and a `[ clear done ]` button after them. It acts as
  `/board clear`: every done task leaves the list, and the toast is the reply.
- When the board has more rows than the pane height, it folds rows until they fit, in this
  order: done tasks, ended agents, older Log rows, then open tracker items. Done tasks and ended
  agents stay folded unless you opened them. The Log shows fewer rows, down to the newest one,
  and `+N earlier` holds the rest. With no tasks, the tracker list shows fewer items, down to
  one, and `all N open` holds the rest. Then `For you` shows fewer of your open tasks, down to
  one, and `+N more for you` holds the rest, so that `For you in other sessions` below it stays
  in view. A fold that you opened stays open. These rows never fold: a task for you from another
  session, a waiting agent, a permission ask and a task in progress. A short pane does not change
  the number of open tasks in the list: that is five, or all after a press on `+4 more`.
- The head of `For you` also counts the open tasks for you of other sessions, such as
  `For you  ◆ 7 open · 1 in other sessions`. So a short pane always shows that they exist. When the
  head is wider than the pane, it says `1 elsewhere` or `1 other`. The narrowest pane shows only
  the open count.
- When the smallest board is still taller than the pane, the first row is dim and says how
  many rows do not fit, such as `3 rows do not fit`. Tab or down moves the view to them. The
  board counts the rows of its own drawing. Tests cover this; no live check has confirmed it
  yet.
- Press a task title to open it. An opened task shows its full title when the row cut it, then
  `not started yet`, `started 4m ago · 9 tools in all` or `took 3m · 2 tools in all`.
- An opened task then shows a line of status buttons: the two statuses that the task does not
  have, in the order `done`, `start` and `open`. They act as `/board done`, `/board start` and
  `/board open`, and the toast is the reply of the command. A task that you start or finish
  keeps its clock, as when Claude does it.
- The last line of an opened task has a `[ copy ]` button and, after it, `[ rm ]`. `[ copy ]`
  works like this. It puts the task on the clipboard as
  Markdown: a heading with the number and the title, the status and the clock line. The
  commands of a do task follow in one `sh` code block, and its script in a second one, so a
  Markdown renderer keeps them exact. The options of a decide task follow as a numbered list.
  The toast says `Copied` or names why the copy failed.
- When the slash command `/tree` of handily-filetree is listed, `[ files ]` follows `[ copy ]`,
  before `[ rm ]`. It runs `/tree task 2`, so the files tab shows only the files that were read or
  edited while the task ran. When `/tree` is not listed, the button is not drawn. When the run
  fails, the board logs why and says so in a toast.
- A task that is not in progress also gets `[ up ] [ down ]` on the next line. `up` and `down`
  move the task past its neighbour with the same status, as `task_move` does, and Claude is
  told. The mod then asks Claude Code for the focus on the same button of the moved task. The
  Keyboard section says what is tested.
- The columns before the title have a fixed width. The title fills the room that is left and is
  cut with `…`, so a row never wraps. The tests check this at 30, 41 and 80 columns.
- With no task, the tab says `New task: ask in the chat`. With `taskButtons` set to `row` the tab
  has the `Add a task` field. The mobile app has no input, so it then says
  `Add tasks with /board add <text>.`

### An approved plan

When you approve a plan of Claude that has numbered steps, the board offers the steps as tasks.
It adds nothing by itself. A capture from the tests, docked at 41 columns:

```text
Plan  approved · 3 numbered steps
  1 Create a.txt
  2 Create b.txt
  … 1 more step
  [ add 3 as tasks ]  [ dismiss ]
```

- The steps are the items of the first top-level numbered list with at least 2 items. The
  board removes the markdown marks and makes each run of spaces one space. A step of more than
  200 characters is cut to 199 characters and `…`, and the reply of `/board plan` names it.
- The offer shows in three places: a line under the plan row in the transcript, the Plan block
  above `Tasks`, and `/board plan`. The transcript button takes a click only, because Claude
  Code gives the keyboard only to a pane and to the band above the prompt. Use the Plan block
  or `/board plan` from the keyboard.
- A press adds every step as a pending task of `claude`, in order, at the end of the list. The
  next note tells Claude: `it added tasks 3, 4, 5 from the approved plan.` A successful add
  shows no toast, because the board shows the new tasks.
- A rejected plan, a plan of a subagent, a plan that waits for a team leader and a plan with no
  numbered list of 2 items get no offer.
- When the list has no room for every step, or a step has a control or a bidi control
  character, nothing is added. The Plan block and the transcript line say why, and the button
  stays for a retry.
- When Claude adds tasks with `task_add` after the approval, the offer warns that the steps may
  repeat. The board never removes a repeat by itself.
- A later approved plan replaces the offer. The line under the older plan says so and has no
  button. `[ dismiss ]` hides the Plan block. The transcript button stays.
- `/board list` prints an offered plan above the tasks.

### Tasks for you

Claude assigns a task to you with `task_assign`: something to do (`do`), a question
(`answer`) or a choice of 2 to 4 options (`decide`). The section `For you` comes first, above
`Tasks`. A title of more than 200 characters, up to 2000, is cut to 199 characters and `…`.
The board shows the whole text under the task, and the copied Markdown holds it under
`Full title`. The reply of `task_assign` names the cut. A capture from the tests, docked at 41 columns:

```text
For you  ◆ 3 open
◆ 2 do      Rotate the staging API key
    [ done ] [ reject ]
    /board done 2 · /board reject 2
◆ 3 answer  Which port does staging use?
    [ Your answer ][Send]
    [ write in prompt box ] [ reject ]
    /board answer 3 your words
    /board reject 3
◆ 4 decide  Which cache store for now?
    [ Postgres ] [ SQLite ] [ Redis ]
    [ reject ]
    /board pick 4 1 · /board reject 4
─────────────────────────────────────────
```

- A dim hint line under each open task names the typed twins of its buttons, so you can copy a
  command that always works:
  - `do`: `/board done N · /board reject N`;
  - `answer`: `/board answer N your words` and `/board reject N`;
  - `decide`: `/board pick N K · /board reject N`, where `K` is the recommended option, else 1.
  - After your first prompt since the ask, `/board said N` comes first:
    `/board said N · /board done N` for `do`, and `/board said N · /board reject N` for `answer`.
- The hint names the real task number. From body 41 both commands stand on one line when they fit,
  else each on its own line. Below body 41 only the first command stays.

- The `task_assign` description holds this sentence: "When a release, a merge, a cleanup or a
  delete waits for the person, assign a decide task with the options go and not now, and act
  only after the answer go, while a permission prompt stays as it is." The call does not
  block. A press on an option sends your answer to Claude at once. A decide
  task does not replace a permission prompt. Claude Code still asks for each permission as
  before.
- The sentence costs 59 input tokens for each model request. This count was measured on
  2026-11-12 with Claude Code 2.1.322 and the model `claude-opus-5-5`. Two sets of `claude -p`
  runs of the same prompt differ only in this sentence, in a copy of the mod that
  `--plugin-dir` loads. The run without the sentence used 27946 input tokens three times. The
  run with the sentence used 28005 input tokens three times. Input tokens are the sum of
  `input_tokens`, `cache_creation_input_tokens` and `cache_read_input_tokens` in the `usage` of
  `--output-format json`.
- `◆` marks an open task. `✓` marks a task that you did, answered or decided, and `■` with the
  word `rejected` marks a rejected one. An answer that was not sent also has `■` until it goes out.
- `[ reject ]` asks for an optional reason first, so one press cannot reject a task. The
  mobile app has no input, so the row names `/board answer`.
- A press on an option of a decide task, or `[Send]` on an answer task, sends the answer to
  Claude at once, as a message of the board and not as your prompt. The message says
  `The person pressed this answer on the board.` and holds the whole answer, such as
  `Decision on task 4, "Which cache store for now?": "SQLite"`. While Claude is idle, the press
  starts a turn. While Claude works, the message enters the running turn. The row then shows
  `received` and, when Claude has the answer, `sent` with the answer. An answer that is sent cannot
  be undone.
- A pressed task keeps its place, its height and its digit key until you type your next prompt. Its
  buttons draw dim and do nothing, and the tasks under it do not move. A task that Claude closes
  after your press also keeps its place until that prompt. Lines that do not fit in the height of the
  row stand under the list, after `More of task 2:`. When an answer is not sent and the reason does
  not fit, the row says `not sent: see below`.
- A task that is new in its place, or that moved, changed its height or got another digit key in the
  last 700 ms, takes no press on a button or a digit key, because the press was aimed at what stood
  there before. For 30 seconds after a press, another task that comes into the place or the digit key
  of the pressed task also refuses its first press. Your next typed prompt ends these 30 seconds.
  On a slow machine the 700 ms count from the moment when the session reacts in time again, for at
  most 10 seconds. After a refused press the row says `moved, not sent, press again`. For a task of
  another session it says `moved, press again`. The words stay for 30 seconds or until your next
  press on that task, and a toast says the same. Text that you send from a field always goes out.
- A task with an option that starts with the word `go`, such as `go` and `not now`, asks for your
  approval. One press sends your decision as your own prompt, such as
  `Decision on task 1, "Ship the build?": "go"`. When a turn runs, that prompt waits until the
  session is idle. On a task with `approves` or `approve`, option 1 fills your prompt box instead,
  as described below, and each other option sends your own prompt in the same way.
- You can also answer in the chat. A prompt that starts with `task`, the number and any text, such
  as `task 10 go` or `Task 10: use the old port`, closes the open task 10 at once, also when the
  board does not react. Claude gets the prompt as you typed it.
  - Text that is exactly an option chooses that option. `go` also chooses `go (recommended)` and
    `go: land this key`, when no other option has that short word. On a task with `approves` or
    `approve` the short word chooses nothing. On a `do` task, `done` marks it done. Any other text
    is stored as your answer or instruction, and the board guesses no option from it.
  - A small typing error in the word `task`, such as `tasl 10`, and a mark after the number, such
    as `task 10.`, do not matter. `tasks 1 and 2` is no answer.
  - A number that matches no open task for you changes nothing on the board. The first answer to a
    task counts, so a press and a typed answer count once.
  - An answer sent in the chat cannot be undone, and the decisions file says `chat` for it.
- When Claude Code does not take the prompt, the mod puts the same text in your prompt box,
  and the row says why with `■ not sent:` and shows `in your prompt box:`. Enter sends it, and
  Claude gets the answer once. When the prompt box does not take it either, the answer waits for
  the next note, and the row says `Claude sees it with its next tool result` or
  `Claude sees it when you send your next message`.
- `[ done ]`, a rejection, `[ close with this prompt ]`, and the commands `/board answer`,
  `/board pick` and `/board said` show
  `you: done · to send` with `[ undo ]` until Claude sees them. One note for Claude carries
  every such result, after your list changes: with the next tool result while a turn of Claude
  runs, else with your next prompt. The line under them says
  `Claude sees them with its next tool result.` or
  `Claude sees them when you send your next message.` After the note the results fold under
  `[ +N closed ]`. `[ clear done ]` and `/board clear` remove them.
- A long title, question, reason of Claude or option wraps over as many lines as it needs, at
  any width, and so does the text that a press sent. None of these is cut. When an option does
  not fit on a button, its button shows its number, such as `[ 1 ]`, and the full option wraps
  beside it.
- An answer or a reject reason has at most 4000 characters and can have several lines. A closed
  answer draws each of its lines on its own row.
- The answer field is one row, so it cuts a long answer. `[ write in prompt box ]` puts
  `/board answer N` and the text of the field in the prompt box, where the text wraps and you can
  read and edit all of it. Enter there runs the command, and the answer waits as `to send`. When
  the prompt box has a draft, the row says so and the draft stays.
- A long answer can also go in with a paste after `/board answer N`. Claude Code can show the
  paste as `[Pasted text #1]`, and the same paste a second time shows its text. The command gets
  all of it. Paste only the answer. When one paste holds the whole command line, Claude Code
  sends it to Claude as text.
- An empty answer, an answer of more than 4000 characters and an answer with a bidi control
  character or a control character other than a line feed are refused on the row, by name.
  Nothing is sent.
- Claude closes a task for you with `task_close`: when it did the task itself (`claude_did`,
  only for `do`), when you say in the chat that you did, answered or decided it, or ran its
  command (`person_did`), when you say that you reject it (`person_rejected`), or when the task
  is no longer needed (`not_needed`). It never closes an answer or decide task by its own choice.
  When your words name no option of a decide task, Claude closes the task with your words as the
  answer. Then no option counts as chosen, and no action is approved. `task_update` refuses a task
  for you and names `task_close` with `not_needed`, so a withdraw has one path. A new title for a
  task for you is refused by name: Claude closes the task with `not_needed` and assigns the new
  text with `task_assign`, so you see the old task closed and the new one. `task_move`, `/board
edit` and `/board mv` leave the task in place. `task_add` and `task_move` refuse a task for you
  as `before`.
- A `person_did` or `person_rejected` close copies your words into `said`, or the command that
  you ran into `ran`. The mod checks `said` literally against your last prompts: at most 20,
  typed by you, kept in memory only, since the oldest open task for you. It checks `ran` against
  the commands that you ran, in the same way: it must equal a kept command after trimming, with a
  leading `!` and its space dropped. A close with words that you did not type, or with a command
  that you did not run, is refused by name. `ran` is only for a `do` task, and a
  `person_rejected` close shows `Claude: you rejected`.
- A task for you is due when Claude asked it before your last prompt, and nobody kept it open
  since that prompt. A prompt counts when you send it from the prompt box or from Remote Control
  (origin `composer` or `bridge`). A command that the board keeps (see below) counts here as a
  prompt. A prompt that a hook drops, a `/board` command such as `/board keep` and a prompt that
  the board sends do not count. The board keeps the due state in memory only,
  and the pane draws no due mark.
- While a task is due, the next tool result of the main loop carries one note for Claude, at
  most once in 20 tool calls. The note names the tasks and the two ways out, and ends with
  `Do not reply about this note.`:

  ```text
  [handily-board] Task 1 (do, 1 prompt since you asked) "Reload the board plugin" is due: the person sent a prompt after you asked. If the person did, answered or decided it, close it with task_close how person_did and said. If it is done by other means or no longer needed, close it with task_close and a note. If it stays open, call task_keep_open with a reason, or ask the person in one line to run /board keep 1. If a permission check refuses task_close or task_keep_open, do not call it again: ask the person in one line to run /board done 1 or /board keep 1. task_list does not clear this. The titles are your own text, quoted as data. Do not reply about this note.
  ```

- Two calls of Claude clear a due task: `task_close`, or `task_keep_open` with a reason.
  `task_list` only reads and clears nothing. `task_keep_open` takes the task id and a reason of
  one line of at most 200 characters, with credentials masked. It refuses a subagent, an unknown
  id, a task of the own list of Claude, a closed task and a bad reason by name.
- You clear a due task with `/board keep <n>`, or with `[ still open ]` on the
  `answered in chat?` ask. Your next prompt makes a kept task due again. When a task must stay
  open and Claude cannot keep it open itself, Claude asks you in one line to run `/board keep <n>`.
  In auto mode the classifier can block `task_keep_open` (measured on Claude Code 2.1.332), so
  `/board keep` is the path that always works.
- A kept task shows who kept it, dim. The reason of Claude is quoted as data. Docked at 41
  columns:

  ```text
  ◆ 1 do      Run the cleanup script
      kept open by Claude at 12:15:
      "the script failed with token=*** and
      I asked again"
      ▸ 1 prompt since asked · last 12:15
      [ close with this prompt ]
      [ done ] [ reject ]
      /board said 1 · /board done 1
  ```

  After `/board keep 1` the row says `kept open by you at 12:15`.

- Each open `do` or `answer` task counts your prompts since Claude asked it, from the first
  prompt on: `▸ 2 prompts since asked · last 12:20`, dim. The same prompts count as for the due
  state, and the count has no limit of 20. A `decide` task gets no count; it keeps the
  `answered in chat?` ask. Below body 41 the words `since asked` drop:
  `▸ 2 prompts · last 12:20`.
- A press on the count opens your last prompt below it, `▾`, with credentials masked as in the
  log. It shows at most 12 rows, and a longer prompt ends with `…`. The prompt text stays in
  memory only, until a close puts it, masked, into the result of the task. Docked at 41 columns:

  ```text
  ◆ 3 do      Rotate the staging token
      ▾ 1 prompt since asked · last 12:20
        "done, I rotated it in the vault
        and pasted the new id with
        token=***"
      [ close with this prompt ]
      [ done ] [ reject ]
      /board said 3 · /board done 3
  ```

- `[ close with this prompt ]` and `/board said <n>` close the task as you, with your last
  prompt: an `answer` task with the prompt as the answer, and a `do` task as done with the
  prompt as `said`. The board masks credentials and joins the lines of the prompt into one.
  It sends no prompt. The row shows `you answered · to send` or `you: done · to send`, and
  `you said: "…"` under a `do` task, with `[ undo ]` until Claude sees it. The reply says
  when Claude sees it, as for `[ done ]`, and the note for Claude quotes the prompt, such as
  `task 3 (do) done, saying "done, I rotated it …"`.
- `/board said` refuses by name, and changes nothing, for a task that is not for you, a
  `decide` task, a task with no prompt since the ask, and a last prompt of more than 4000
  characters or with a control character. The reply names `/board answer`, `/board done` or
  `/board pick` instead.

- A `task_keep_open` call draws one transcript row, with the reason below it:
  `Task 1 ◆ kept open by Claude  Run the cleanup script`.
- The line under a closed task says who closed it: `you: done · to send`, `you answered`,
  `Claude did it`, `Claude: you did it`, `Claude: you ran it`, `Claude: you answered`,
  `Claude: you chose`, `Claude: you rejected` or `Claude: not needed`. Then the answer or the
  option, in bold, and the note of Claude, `you said: "…"` or `you ran: … at 12:10`, dim.
  Nothing on these lines is cut. Docked at 41 columns:

  ```text
  ✓ 3 decide  Which cache store for now?
      Claude: you chose          [ reopen ]
      "SQLite"
      you said: "sqlite"
  ```

- A row that Claude closed stays until a prompt that you type. `[ reopen ]` and
  `/board reopen <n>` open the task again, and the next note tells Claude once.
- When you closed a task before Claude closes it, the answer of `task_close` gives Claude your
  result once and changes nothing.
- While tasks for you are open, each prompt that you type carries one line for Claude that names
  at most 5 of them, so Claude can close the one that your prompt is about. When your prompt
  holds an option that 2 or more open decide tasks share, such as `go` in `go ahead`, the line
  names those tasks and tells Claude to ask which one and to close none. The line also tells
  Claude to keep a task that stays open with `task_keep_open` and a reason.
- When your whole prompt is an option of an open decide task, and the turn of Claude ends with
  the task still open, the row asks `answered in chat?`. The line quotes your prompt and its
  time. A prompt such as `do not go` is no option, so the row shows only the buttons of the
  options. Docked at 41 columns:

  ```text
  ◆ 1 decide  Ship the build?
      answered in chat? you said "go" ·
      18:12
      [ close as go ] [ still open ]
      [ go ] [ not now ]
      [ reject ]
  ```

- `[ close as go ]` is the same press as the option `[ go ]`, so the board sends your choice to
  Claude at once. `[ still open ]` removes the question until a later prompt is an option of the
  task again, and keeps the task open by you until your next prompt, as `/board keep` does. A
  later prompt that only holds an option, such as `do not go`, also removes the question. An
  `answer` or `do` task never gets the question. The question is kept in memory only, and `/clear`
  removes it.
- The board keeps the commands that you run, next to your prompts, in memory only: at most 20,
  since the oldest open task for you. It keeps a slash command that you send from the prompt box
  or from Remote Control (origin `composer` or `bridge`), and a `!` line, from its
  `<bash-input>` row. Claude Code 2.1.332 stamps that row with the origin `unclassified`
  (probe P3 of handily-bx84cu). The board never keeps a `/board` command, a command that a
  plugin runs, a row of a subagent, or a Bash call of Claude.
- A kept command matches an open `do` task when it equals a command line of the task after
  trimming, with a leading `!` and its space dropped. A slash command also matches when its
  name, such as `/reload-plugins`, stands in the title or the why of the task as a whole word.
  In that name a letter, a digit, `_`, `-`, `:` and `/` count as parts of the word, so
  `/reload` does not match `/reload-plugins`.
- An alias of a slash command does not match. Claude Code gives the board the name that the
  alias stands for, so `/cost` arrives as `/usage` and does not match a task that names `/cost`.
  Name the full command in the task, or run `/board done <n>`, which always works.
- On a match the task asks `ran in chat?`. The line quotes the command, with credentials
  masked, and the time when you ran it. Docked at 41 columns:

  ```text
  ◆ 9 do      Run the cleanup script
      ran in chat? you ran
      "! sh cleanup.sh" at 12:14
      [ close as done ] [ keep open ]
      /board done 9 · /board keep 9
  ```

- `[ close as done ]` closes the task as you, with the result `done` and `[ undo ]`, as
  `[ done ]` does. `[ keep open ]` and `/board keep <n>` remove the question until you run a
  matching command again, and keep the task open by you until your next prompt. While the
  question shows, it takes the place of `[ done ] [ reject ]`. `/board reject <n>` still works.
- A kept command makes a task due, as a prompt does. The prompt count and the opened prompt show
  only your prompts.
- The line for Claude on your next prompt names the commands that match, such as
  `The person ran "/reload-plugins" at 12:10 and "! sh cleanup.sh" at 12:14.`, so Claude can
  close the task with `ran`.
- A task for you that is open for 2 hours or more draws dim and says how long it is open and
  `still needed?`, unless a prompt that you typed since Claude asked it names it. A prompt names
  a task by its number, or by a word of 4 or more letters from its title. `[ not needed ]`
  closes the task, with `[ undo ]` until Claude sees it. The next note tells Claude once, such
  as `The person closed task 3 (decide) as not needed.` Until the press, the task counts as
  open. The board checks the time each time the pane draws, by the board clock.

  ```text
  ◆ 3 decide  Ship the build?
      open 2h 10m · still needed?
      [ not needed ]
      [ go ] [ not now ]
      [ reject ]
  ```

- Claude can recommend a choice with `recommended` in `task_assign`: the number of an option
  for a `decide` task, or one line of at most 200 characters for an `answer` task. A `do` task
  takes no recommendation, and an option number out of range is refused. The recommended option
  draws first, as `[ 6: ★ SQLite ]` in the suggestion colour of the theme, with the dim word
  `recommended`. The other options follow in their order. An answer task shows `recommended:`
  and the answer, with `[ 7: accept ]`. One press on the option or on `accept` sends it, the
  same way as a press on an option or `[Send]`. Docked at 41 columns:

  ```text
  ◆ 1 decide  Which cache store for now?
      [ 6: ★ SQLite ] recommended
      [ Postgres ] [ Redis ]
      [ reject ]
  ◆ 2 answer  Which port does staging use?
      recommended: "Use port 8443 on the
                   staging host"
      [ 7: accept ]
      [ Your answer ][Send]
      [ write in prompt box ] [ reject ]
  ```

- Claude can name the exact action that a `decide` task approves with `approves` in
  `task_assign`, as one line of at most 400 characters, such as `git push origin v0.40.0`:

  ```text
  ◆ 1 decide  Push tag v0.40.0 to origin?
      approves: git push origin v0.40.0
      [ ★ go ] recommended [ not now ]
      [ reject ]
  ```

  - A press on an option sends nothing. It puts one line in your empty prompt box, which names the
    task, the option and the action: `"go", for exactly this action: git push origin v0.40.0`.
    Enter sends it as your own message, and the task closes. When the prompt box has a draft, the
    row says so and the draft stays.
  - When you change the line, send another prompt or clear the box, the task stays open.
  - The buttons of such a task have no digit key, and no other board can answer it.
  - `/board pick N K` refuses such an option and names its text, so the action is approved only by
    the text that you send.

- Claude can give `approve` in place of `approves`: the exact `command`, the `target` folder or
  repository, and the `condition`, each one line. Option 1 is then the approving option:

  ```text
  ◆ 1 decide  Push tag v0.40.0 to origin?
      go fills: I approve: run git push origin v0.40.0 in the handily repository, once, after
      CI is green on main.
      [ go ] [ ★ not now ]
      [ reject ]
  ```

  - The row shows the full text before any press. A press on option 1 puts that text in your empty
    prompt box and sends nothing. You read it and press Enter, and the task closes.
  - Any other option sends your decision as your own prompt and fills no approval.
    `/board pick N 1` refuses option 1.
  - `task_assign` refuses a part that holds `*`, a `?` outside a URL, a glob bracket such as
    `[ab]`, or the word `all`, `any`, `every`,
    `anything`, `everything` or `everywhere`, a task with both `approve` and `approves`, and a
    second open task with the same approval.

- `task_list` shows `recommended 2 (SQLite)` or `recommended "8443"` on the row of an open
  task.
- Claude can give the exact shell commands of a `do` task with `commands` in `task_assign`:
  1 to 8 lines of at most 400 characters each, one command line in each. A leading `!` is
  removed. The board refuses `commands` for an `answer` or `decide` task, an empty line, a
  longer line, a line with a line break, and more than 8 lines, by name.
- When you open the task, each line draws dim, cut to the width with `…`, with `copy` at the
  right. A press copies the full line and shows the toast `Copied` with
  `type ! in the prompt, then paste`. When the copy fails, the toast `Not copied` says why.
  When the copy fails with an error, the toast says `the transcript shows why`, and the
  transcript holds the error.
- Each line draws the same characters that `copy` puts on the clipboard. So a Windows path such
  as `C:\Users\me\x.ps1` shows each backslash once. Only a control character shows as its
  code, such as `\u001b`, so that an escape sequence cannot change the terminal.
- Only an open task draws the lines and the `copy` buttons. A task that is closed or withdrawn
  draws none when you open it.
  `task_list` and `/board list` show the full lines on the row of an open task. Docked at 41
  columns:

  ```text
  ◆ 1 do      Push the release tag
      opened by you at 12:14
      asked 0s ago
      git push origin v1.2.0           copy
      git push origin main --follow-t… copy
      [ done ] [ reject ]
  ```

- A copy that succeeded marks its line: the button reads `✓ copied` in the success colour until
  the task closes. A refused copy changes nothing. The mark is kept on the task in the stored
  list, so it stays after a redraw and after the task folds. A close or a withdrawal drops it.
- The first time you open a `do` task, the row `opened by you at 12:14` shows under the title,
  dim. It stays while the task is open, also after you fold the task again. The board tells
  Claude nothing about the marks, and `task_list` does not show them.
- Claude can give a script in place of `commands` with `script` in `task_assign`: one string of
  1 to 40 lines joined with a line feed, at most 4000 characters, for a `do` task only. A tab is
  allowed. A carriage return, any other control character, a bidi control character, an empty
  script and `script` beside `commands` are refused by name. The opened task shows
  `script · 3 lines` with one button `[ copy script ]`, which copies the script exactly. After a
  copy it reads `[ ✓ copied ]`. Each line draws mono and dim, with a tab as two spaces, cut to
  the width with `…`. `task_list` shows `script of 3 lines`. A command that you run never
  matches a script line. Docked at 41 columns:

  ```text
  ◆ 2 do      Rotate the staging token
      opened by you at 12:20
      asked 1m ago                 [ copy ]
      script · 3 lines      [ copy script ]
      set -eu
      vault kv put kv/staging/probe ttl=24…
        systemctl --user restart probe
      [ done ] [ reject ]
  ```

- An opened open task for you has a `[ copy ]` button beside its `asked` line. It puts the whole
  task on the clipboard as Markdown, as the `[ copy ]` of an opened task in Tasks does: the
  commands in one `sh` code block, the script in a second one, and the options as a numbered
  list. The Clock line reads `asked 1m ago`. A task that is done, answered or withdrawn has no
  such button.
- The board only copies a command. It never runs a command, and it never puts one in your
  prompt box. A mod cannot start the bash mode of Claude Code: a leading `!` that a mod fills
  or submits reaches Claude as text. A probe with Claude Code 2.1.332 measured this, as record
  handily-eq3pqp says. So you type `!` yourself, and paste the line.
- When your prompt is only `go`, `yes`, `ok`, the number of an option or an option label, in
  any case and with an optional final `.` or `!`, it is one word for Claude. When exactly one open
  task for you is a decide or answer task, the line for Claude names the option or the answer
  that the word accepts, so Claude closes the task with `task_close`. `go`, `yes` and `ok`
  accept the recommendation, and an option label beats it. When two or more open tasks for you
  are decide or answer tasks, the line tells Claude to ask which one and to close none.
- Such a word counts only for a task that was your one open decide or answer task when you sent
  it. When two or more were open, it counts for none of them, also after the others are closed.
  It never counts for a task that Claude assigns later, or for a task that was closed and
  opened again after it. `task_close` then refuses, such as
  "task_close refused: "go" alone names no task, because tasks 1 and 3 were open for the person."
  To answer one of them, press its option, or type `task 1 go`.
  A bare `go`, `yes` or `ok` on an answer task with a recommendation accepts only the
  recommended answer.
- Claude records an option as chosen only when your whole prompt is that option: its number, its
  full text, its short word, which is the text before the first colon, or `go`, `yes` or `ok` for
  the recommended option. Case, outer spaces and one final `.` or `!` do not count. So `go` chooses
  `go: land this key`, and `do not go`, `go?` or `go...` chooses nothing. A prompt that fits two
  options chooses nothing, but a full text beats a short word.
- Every other prompt, such as `Take SQLite for now`, closes the task with your words as the
  answer and no option as chosen. Claude can act on a clear choice, and asks again for an approval.
- The text `Decision on task 1, "title": "option"` chooses the option when the number, the title and
  the option are those of the open task. For a task that approves an action, the text also names
  that action.
- At the end of a turn in which Claude assigned tasks, one toast names them while the
  `this session` tab is not shown.
- A subagent cannot assign a task. At most 20 tasks for you are open at a time. The tasks for
  you count against the limit of 100 tasks. The `Tasks` header counts only the other tasks.
- The open rows and the unfolded groups are kept in `$.state` under `expanded`. `/clear`
  closes them.

### Tasks for you in other sessions

The board also shows the open tasks for you of every other session on this machine that runs
handily-board. A capture from the tests, docked at 60 columns:

```text
For you in other sessions  ◆ 1 open
◆ session dev asks  decide  2m
  Push the tag?
  options: go | not now
  fills: I approve: run git push origin v0.40.0 in the
  handily repository, once, after CI is green on main.
  [ 6: open dev, fill go ]
```

That task names a push, so only its own session can take the answer. The button opens that session.

- The newest task comes first, by the time that its session asked it.
- You answer a task here with its button or its answer field. The answer goes to the session that
  asked, and that session's board records it. The row then shows `received`, then `sent`, or
  `not sent` when the answer did not arrive. It keeps its place until you type your next prompt, at
  most 5 minutes after your last press. For 30 seconds after a press, a new task of this session
  adds no row. The count at `For you` holds it.
- The session that asked gets the answer as a message of the plugin. The message tells the session to
  take it as your answer and to go on. It also says that it approves no action.
- A task that names a push, a tag, a release, a delete, a permission, an approval, a goal, a rule or
  a setting has one button, `open`. It approves nothing. The board of that session refuses an answer
  from another board for such a task. See
  [Open the session that asks](#open-the-session-that-asks).
- An answer that can be an approval, such as `allow it`, is refused too.
- Both sessions need this version of handily-board. A task of an older version is read-only.
- The name is the title of the session, such as the one of `claude -n`, or else its folder. When
  two sessions have the same name, the first 4 characters of the session id follow it.
- The board reads the tasks every 10 seconds while the tab is shown, and while the tab is not
  shown, for the [band](#the-task-band). It shows up to 20 tasks of each session and 160 in all,
  and counts the rest.
- A task that closes while you see it loses `◆` at the next read. Its row keeps its place, shows no
  button and says how the task ended. Its digit key goes to another task, but the row of a task that
  you pressed, or of a session that ended, keeps the key while it is shown:

  | Sign           | Meaning                                            |
  | -------------- | -------------------------------------------------- |
  | `✓ done`       | You or Claude did it.                              |
  | `✓ answered`   | You answered or decided it.                        |
  | `✓ not needed` | Claude closed it as no longer needed.              |
  | `✓ closed`     | It is closed. Its session has an older board.      |
  | `■ rejected`   | You rejected it.                                   |
  | `○ closed`     | Its session ended with the task open.              |
  | `■ not sent`   | Your answer did not arrive, and its session ended. |

- The answer field of a closed task stays, so a text that you type does not go to another task. When
  you send it, a toast says `the task is closed`.
- The closed rows leave when you type your next prompt, or 5 minutes after the last close or your
  last press. The head counts them, such as `◆ 1 open · ✓ 1 closed`, without `○ closed`. With no open
  task, the head shows no `◆`. A narrow pane drops the closed count.
- When its session ends, a task leaves at once. While closed or pressed rows hold their places, it
  stays as `○ closed` until they leave. When a session stops with no end, its tasks leave after 3
  minutes.
- With no open task, no closed row and no waiting session elsewhere, the block is not shown.
- Each session writes its open tasks to its own [board file](#the-board-file).

#### Open the session that asks

- One press opens the Herdr tab of the session and puts the approval text in its prompt box. You
  read the text there and press Enter. The board never presses Enter for you.
- The row shows the full text after `fills:` before you press. It is the text that the asking board
  wrote. The button names the option that the text approves.
- The asking board compares the task and the text at the time of the press. When the text changed,
  it fills nothing, the row shows the new text, and you can press again.
- A draft in that prompt box stays as it is. When you type there in the same moment, the text can
  land after your words. The row then says so.
- The session name is never cut. A long name goes on to the next line.
- A task with no approving option, such as `release | wait`, gets a button that only opens the
  session.
- The row keeps its place and shows the result for 30 seconds:

| Line                                                             | What to do                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------ |
| `dev is open and filled: press Enter there`                      | Read the text there and press Enter.                   |
| `dev is open, not filled: it has a draft`                        | Send or clear the draft, then press again.             |
| `dev is open, not filled: a dialog is open`                      | Answer the dialog, then press again.                   |
| `dev is open: its box holds a draft and the text. Read it there` | You typed in the same moment. Correct the text there.  |
| `already answered in dev`                                        | The task was answered or closed there in the meantime. |
| `not filled: the text changed. Read it above and press again`    | Read the new text first.                               |
| `dev is open: answer there`                                      | The task has no approval text.                         |
| `dev is open but did not answer: look at its prompt box`         | The board there gave no reply in 10 seconds.           |

- Outside Herdr the board cannot open another terminal. It fills the text and names the terminal,
  such as `no Herdr. dev is filled: go to the terminal pts/7 and press Enter`.
- The approval text stands in the [board file](#the-board-file). The board writes it there only when
  `ls` shows that no other user can read or write the file, and only when the text holds no
  secret. Else the button only opens the session. On Windows there is no such check, so the button
  only opens the session there.
- Both sessions need a version of handily-board with this button.

### The board file

Each board writes one JSON file for its session, `<session id>.json`, in
`$XDG_STATE_HOME/handily/boards/`, or `~/.local/state/handily/boards/`, or
`%LOCALAPPDATA%\handily\boards\` on Windows. `HANDILY_BOARDS_DIR` sets another absolute
folder. Only the board of that session writes the file, and no board deletes one. Version 1 covers
Claude Code sessions only. Another tool can read the files, and another writer can follow this
format.

- The board writes the file when its open tasks change, and every 60 seconds as a heartbeat.
- The first write of a session, and the first write after three silent minutes, goes to
  `<session id>.tmp` in the same folder and then replaces the file. So the change time of the folder
  moves when a session starts or comes back. Every other write changes the file in place.
- After two idle hours with no open task, the heartbeat stops, and the file turns stale.
- At session end, the last write sets `ended_at`.
- A reader refuses a file with another `format`, `v` or `writer` and names the field.

| Field               | Value                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `format`            | `"handily.board"`                                                                             |
| `v`                 | `1`                                                                                           |
| `writer`            | `"handily-board"`                                                                             |
| `vendor`            | `"claude"`                                                                                    |
| `session`           | the session id, equal to the file name                                                        |
| `name`              | the session title, or else its folder name                                                    |
| `updated_at`        | the time of the write, in milliseconds since 1970                                             |
| `heartbeat_s`       | `60`                                                                                          |
| `ended_at`          | the time of the session end in milliseconds, or `null`                                        |
| `doing`             | the title of the task in progress, or `null`                                                  |
| `state`             | `"working"`, `"waiting"` or `"idle"`                                                          |
| `waits_on`          | what the session waits on, or `null`                                                          |
| `failures`          | recent failures: `kind`, `at` and `passed_at`                                                 |
| `for_person`        | the open tasks for you: `id`, `kind`, `title`, `options` and more                             |
| `closed_for_person` | the last 20 tasks for you that closed in the last 5 minutes: `id`, `asked_at`, `how` and `at` |
| `usage`             | the Usage verdicts, or `null` when the board has no reading                                   |
| `fills`             | the ends of the last 8 presses from other boards                                              |

`usage` holds `at`, the time of the newest reading in seconds since 1970, and `windows`, one
object for each window: `kind`, `length_s`, `used`, `resets_at` in seconds, `projected`,
`full_at`, `verdict` and `source`. `verdict` is `on track`, `too fast`, `slow` or `no pace yet`.
`projected` and `full_at` are `null` when there is no projection, and `full_at` is set only for
`too fast`. `room` holds `of`, `per`, `share` and `windows` of the 7d room, or `null`. The raw
readings stay in the usage snapshot file.

`how` is `done`, `answered`, `chose`, `rejected` or `dropped`. `dropped` means that the task is not
needed. The list holds no title and no answer. A reader that does not know the list
ignores it.

A task in `for_person` can hold `approval` with the approving `option` and its exact `text`, as
[Open the session that asks](#open-the-session-that-asks) explains. Each entry of
`fills` holds `press`, the id of the press, and `end`: `filled`, `draft`, `mixed`, `unsure`,
`dialog`, `answered`, `changed` or `failed`.
`board_read` leaves `approval` out.

A reader derives the liveness from the file alone:

| Liveness | Rule                                                               |
| -------- | ------------------------------------------------------------------ |
| `ended`  | `ended_at` is set                                                  |
| `live`   | `updated_at` is at most 180 seconds old or at most 5 minutes ahead |
| `stale`  | every other file                                                   |

The board reads the files of the live sessions every 5 seconds while a view shows them. It lists the
whole folder only when the change time of the folder moved, and at least once a minute. So old files
in the folder cost almost nothing. It lists the folder at each look when it cannot read that time,
when more than 50 sessions are live, or when a live file is over 64 KiB.

The model reads the files with the tool `board_read`. With no input, it returns the own session
from memory. With `session` set to `all`, it also returns every other board file, at most 200
of at most 64 KiB each, with its liveness, and lists each refused file with the reason. A file that
does not parse is read again twice, 100 ms apart, and then refused.

This `jq` line prints the open tasks for you of every live session:

```sh
jq 'select(.ended_at == null and .updated_at > (now * 1000 - 180000)) | .for_person[]' \
  ~/.local/state/handily/boards/*.json
```

### Sessions that wait for you

The block also shows each other session that [STEER-IT](#sessions-from-steer-it) reports as waiting,
such as at a permission prompt. A capture from the tests, docked at 60 columns:

```text
For you in other sessions  ◆ 1 open
◆ lane-a  waits  2m
  permission prompt
  [ 6: open lane-a ]
```

- Click the button, or press its key `6` to `9`, to open the session over the board. You see its real
  question or permission prompt and answer it there. This needs a recent Claude Code; 2.1.336 is
  tested.
- About 1 to 3 seconds after your answer, the board comes back by itself. The next waiting session
  has its own key. Ctrl+Z brings the board back without an answer.
- The board never answers a question dialog or a permission prompt. It starts a program only when
  you press.
- When a Herdr tab already shows the session, the press goes to that tab, and no second tab opens.
  With two such tabs, it goes to the newest. You return by yourself.
- When Claude Code cannot open the session here, such as in the desktop app, the button opens a new
  [Herdr](https://herdr.dev) tab with `steer-it attach`. Outside Herdr it
  copies a command to run in a terminal.
- Only background sessions of Claude Code can be opened. For a session in another window, the row
  names its Herdr tab or its terminal, such as `open in the terminal pts/7`. Answer it there.
- A session of Codex or Copilot has no button.
- The board asks STEER-IT every 15 seconds while the tab is shown. A session that you answered leaves
  the block at the next read.
- A Claude Code session that is idle, with no open dialog and no reason to wait, is not in this block.
  It shows as `idle` under `Other sessions`. Its last reply can still hold a question in its text.
- With no STEER-IT, the block shows only the tasks.

### Questions of background sessions

When a background session asks a question and you did not type in it, its board makes a task for you
instead of a dialog. The task shows on every board with the question and its options as buttons. One
press answers it, and the session gets the answer as a message.

- This needs another session that runs in a terminal window, and the board of this version in the
  session that asks.
- These questions keep their dialog: one that can approve an action, such as a push or a delete, one
  with several answers, one longer than 200 characters, and one of a subagent.
- A session where you typed the last prompt keeps its dialog too.
- The task shows the question and the option names, not the option descriptions.
- Set `questions` to `dialog` in `/config` to keep every dialog.

### Other sessions in the Agents part

Under the agents, the board lists the other running sessions of this machine. A capture from the
tests, docked at 60 columns:

```text
Other sessions  3 open
▶ [ lane-a ]  working  Fix the parser
○ codex  may wait
○ front  idle  All done.
```

- The list comes from `claude agents --json`, and from [STEER-IT](#sessions-from-steer-it) for Codex
  and Copilot. The board reads it every 15 seconds while the tab is shown. When `claude agents`
  gives no list, the rows stay and one line gives the age of the last list.
- A row shows the name, the state and what the session does: the task in progress on its board, the
  reason why it waits, or its last line. The task needs this version of handily-board in that session.
- Click a background session, or press Tab to reach it and Enter, to open it in its Herdr tab, or
  in a new one. A session that waits for you opens as in the block above. The digit keys stay with
  the sessions that wait for you. A session of another kind has no button.
- The list shows 12 sessions, the waiting ones first, and counts the rest.

### The decisions file

Each decide task that you answer adds one JSON line to a file outside the repository, so another
program can read your decision. The file is `$XDG_STATE_HOME/handily-board/decisions/<session
id>.jsonl`, or `~/.local/state/handily-board/decisions/` when `XDG_STATE_HOME` is not set, and
`%LOCALAPPDATA%\handily-board\decisions\` on Windows. `HANDILY_DECISIONS_DIR` sets another absolute
folder. A line is written when your answer is sent to Claude, so an undone press writes nothing. The
line holds the task id, title and options, the option you chose, your words when Claude closed the
task from your prompt, the UTC time and the session. `docs/design.md`, "The decisions file", lists
every field.

### The task history

When a task of your main list is done, the board keeps one JSON line for it in a history file
outside the repository: `$XDG_STATE_HOME/handily-board/history/<session id>.jsonl`, or
`~/.local/state/handily-board/history/` when `XDG_STATE_HOME` is not set, and
`%LOCALAPPDATA%\handily-board\history\` on Windows. `HANDILY_HISTORY_DIR` sets another absolute
folder, and a relative one is refused by name. Tasks for you and the lists of agents are not kept.

- A row holds the project, the session, the task id and title, the time it was done, the start,
  the time it took and the tool calls. It also holds the cost and the tokens spent while the task
  ran: each `/cost` reading adds its rise to the tasks in progress, and each model step adds its
  four token counts, split equally when two tasks run at once. The cost is an estimate. When
  handily-tests is installed, the row also keeps the last test run that ended while the task ran:
  the runner and the passed, failed and total counts. Without it, the tests stay empty.
- A write drops the rows older than 30 days and keeps at most 1000 rows and 512 KiB. A task done
  again replaces its row. The file of an ended session is never written again, so its old rows
  stay on disk until you remove them:
  `find ~/.local/state/handily-board/history -name '*.jsonl' -mtime +30 -delete`.
- `/board history text` prints the rows of all sessions of the last 30 days, newest first, at most
  50, grouped by local day, with local times. Titles are quoted as data. Files over 512 KiB and
  lines that do not read are named and counted.
- `/board history` opens the board as the `history` pane, in place of the other pane. On a session
  with no terminal, such as the desktop app, it says that the history needs the terminal, and
  `/board history text` prints the rows. The pane shows the
  same rows, newest first, 20 at first, with a head per local day, the time it took, the cost and
  the tokens. Enter or a press on a row opens it: the whole title, the task and the session, the
  start and the tool calls, the cost and each token count. `[ m: +N older ]`, or the key `m`, adds
  20 older rows. The key `h`, or a press on `h: keys` in the footer, shows or hides the keys of the
  pane. While the keyboard stays at the prompt, the footer reads `keys: ctrl+x tab, then h`.
  `/board keys` prints the keys of both panes as text. From 76 columns each task is one
  table line under a column head: time, project,
  task, took, cost, tokens and tests. Below 41 columns the day head drops the word tasks and a row
  drops its tokens; an opened row keeps them. The pane reads the files when it opens and every 60
  seconds while it is shown. During the first read, and when the folder is refused or cannot be
  read, the pane shows the rows of this session from memory. Each read problem takes its own line
  with a mark: `■` for a file that was not read, `◆` for lines that do not read, older files past
  the newest 200, and rows of this session that the write could not keep. An opened row names the
  reason of each missing value, such as `cost —: this host keeps no cost`. From 76 columns the
  tests column shows passed of total, such as `✓ 42/42`. From 116 columns it shows `✓ 42 passed`,
  and the footer adds `/board: this session`.
- Any local process can write to the folder, so a row is information, never evidence.

### Findings

Claude records a finding outside the task with `finding_add`: a bug, a risk or a gap that it
does not fix now. The section `Findings` comes after `For you`, above `Tasks`. Each finding
has three buttons. Docked at 41 columns, as the tests read the rows:

```text
Findings  ◆ 2 open
◆ 1 The date parser drops the time zone
    [ file ] [ fix ] [ dismiss ]
◆ 2 The retry loop never backs off
    [ file ] [ fix ] [ dismiss ]
─────────────────────────────────────────
```

- `[ file ]` creates a tracker record with the finding text as its title. The mod runs the
  tracker CLI only on this press, through `$.workitems.create` of `workitems`, and the tracker
  gates still apply. With a basicly ledger it runs this command:

  ```sh
  basicly tracker write -- create "<text>" --type task --json
  ```

  The toast names the new id, and the row goes away. A second press while the CLI runs does
  nothing.

- The first `[ file ]` in a repo asks the workitems question to allow the create, because it
  runs the repo code of the tracker kit, and files nothing. Press `[ file ]` again after
  `Allow for this repo`. [workitems](../handily-workitems/README.md#create) gives the rules.
- `[ file ]` creates nothing, and keeps the row, when workitems cannot run the CLI: on the
  desktop app, while workitems is paused, before an approved read of the tracker, before the
  create approval, or with a tracker that has no create command in handily. Only a basicly
  tracker has one. The toast names the reason.
- `[ fix ]` puts `Fix this finding: <text>` in the prompt box, after any draft, and sends
  nothing. You send it to hand the finding to Claude. The row stays until you send a prompt
  that holds that text, so a cleared prompt keeps the finding.
- `[ dismiss ]` removes the row. Nothing is told to Claude.
- No button calls a model. The mod writes to the tracker only on `[ file ]`.
- The text is one line of at most 200 characters, with no control or bidi control character,
  and it does not start with `-`. A subagent cannot record a finding. The board holds at most
  20 findings. A bad input is refused with the reason, and the board does not change.
- A filed record is a bare task with the finding as its title and no other field, so it fails
  the Definition of Ready of a basicly tracker until someone shapes it. In a repository whose
  tracker uses a basicly vault, a filed record can take up to the share slot (180 s on basicly
  0.46.1) to reach other machines, and `python3 .basicly/core/kit/tracker/cli.py status` shows
  it as queued until then. This was measured on 2026-11-16 with basicly 0.46.1 in a scratch
  vault.
- A long finding is cut on its row, and its whole text shows under it.
- The findings live in `$.state` under `findings`. `/clear` empties them.

### The Session section

The Session section shows the context, the cost, the limits, the model, the turn and the
permission checks of this session. On the terminal, from a body of 41 columns, the Session,
Tasks, Agents and Log sections each start with a bold title line and end with one dim rule. The
rows are indented by 2 columns, and no box draws. A capture from the tests, docked at 41
columns, while a main turn runs and before the first model request:

```text
  Session                    ▶ working
  ctx ▰▰▰▰▰▰▱▱▱▱ 62% · 124k/200k
  $4.18
  req —
  turn 0s · 0 edits · 0 errors · +$0.31
  gate 10 ▮▮▮▮▮▮▮▮▮▮
  ▮ 10 allowed · ▯ 0 asked · ╳ 0 denied
  f: file 10  s: shell 0  o: other 0
─────────────────────────────────────────
```

The same session on the desktop app, docked at 41 columns, draws the rows with no indent:

```text
Session  ▶ working
ctx ▰▰▰▰▰▰▱▱▱▱ 62% · 124k/200k · $4.18
req —
turn 0s · 0 edits · 0 errors · +$0.31
gate 10 ▮▮▮▮▮▮▮▮▮▮
▮ 10 allowed · ▯ 0 asked · ╳ 0 denied
f: file 10  s: shell 0  o: other 0
```

Inline above the prompt, at 76 columns, the board draws no indent and joins the rows that fit:

```text
Session  ▶ working · ctx ▰▰▰▰▰▰▱▱▱▱ 62% · 124k/200k · $4.18
    req — · turn 0s · 0 edits · 0 errors · +$0.31
    gate 10 ▮▮▮▮▮▮▮▮▮▮ ▮ 10 allowed · ▯ 0 asked · ╳ 0 denied
    f: file 10  s: shell 0  o: other 0
```

- The title line ends with the waits, if any, and then the turn state: `▶ working` in
  `claude` while a main turn runs, `◷ waiting 3m` in `suggestion` while background work runs
  after the turn, `○ idle` dim when the last turn left nothing running, and `○ no turn` dim when
  the board does not know. Below 41 columns, inline and on the desktop, the same words follow
  the title. The section "Waiting on background work" below gives the rule.
- When the board knows the context window, the context shows the tokens over the window, such
  as `124k/200k` or `663k/1.0M`, after the percent. A narrow row moves them to the next line.
- From a body of 56 columns, each limit shows when it resets, such as `5h ▰▱▱▱▱ 31% resets 2h`.
  A narrower body keeps the reset times in the details.
- When the use of a limit rises over at least 15 minutes of readings and reaches 100 percent
  before its reset at that pace, the limit shows when it fills, such as
  `5h ▰▰▰▱▱ 62% full ~1h resets 2h`. Fewer readings, flat or falling use, or a last reading over
  30 minutes old show no projection. The details show a `pace` line, such as
  `pace 5h full ~1h · 7d no growth` or `pace after 15m of readings`.
- The `pace` line also shows the plan: the projected percent of each limit at its reset and
  one word, `start`, `hold` or `close idle`, such as
  `5h ~129% at reset · 7d ~30% at reset · plan close idle`. The board computes them by the plan
  rules of the usage snapshot format v1, which the basicly-pace session owns. `close idle` means
  a projection of 100 percent or more, or 95 percent used. `hold` means a projection of 90
  percent or more. The line shows the most careful word of the limits.
- Each new reading of the 5 hour or the weekly limit goes into the usage snapshot file
  `handily-board.json`, in the format `basicly.usage-snapshot` version 1. The board reads the
  file back, merges the reading by the rules of the format, and writes the file in place with
  `$.fs.write`, with no rename and no child process. A reading that changes nothing writes
  nothing. The folder is `BASICLY_USAGE_SNAPSHOT_DIR`, else `XDG_STATE_HOME/basicly/usage-snapshots`
  when `XDG_STATE_HOME` is an absolute path, else `~/.local/state/basicly/usage-snapshots`. On
  Windows it is `LOCALAPPDATA/basicly/usage-snapshots`. The board reads no other file of
  basicly and needs no basicly. A write that fails logs one line in the transcript, and the
  board draws on. The `this machine` tab draws the same file in its [Usage](#usage) block.
- At 80 and 95 percent of a limit, one session of this machine shows a toast, such as
  `◆ 5h limit at 80%` and `full ~50m at this pace · resets in 2h`, once for each level in each
  cycle of the limit. The sessions share the store key `limit-warned:<kind>`. Known limit: two
  sessions that read the key back at the same time can both show the toast.

The context and a limit at 80 percent or more, from the tests at 41 columns:

```text
  ctx ▰▰▰▰▰▰▰▰▰▱ 91% high
  $12.40 · 5h ▰▰▰▰▱ 84% high · 7d 13%
```

- The title of each section is bold in the theme key of the section: Session `claude`, Tasks
  `planMode`, Agents `merged`. The rule under each section is dim. From 41 columns on the
  terminal the indent takes 4 columns, so an agent row at 41 columns has no tool column.
- `ctx 71%` is the context percent of the engine event `session.measure`. It is the figure that
  the Claude Code status line shows. The gauge has 10 cells and rounds down, so 71 percent fills
  7 cells. The percent always prints. Filled cells take `claude`, empty cells `subtle`.
- `$9.33` is the cost of the session, to the cent. `5h` and `7d` are the rate limits of
  `session.measure`, each with a gauge of 5 cells and the percent used. When the row is too
  narrow, the gauge of a limit goes first and its percent stays.
- From 80 percent, a gauge and its percent take the theme key `warning`, with the word `high`.
- The model row counts the main-loop requests as `5 req` and shows the time to first token of
  the latest one as `ttft 1.2s`. Before the first request it shows `req —` and no ttft. A narrow
  row drops the ttft first. `/clear` and a resume set the count and the ttft back to `req —`.
- When the prompt cache of the main loop has probably expired, a row such as
  `cache likely cold 12m · next send writes ~301k` follows the model and receipt rows. The
  board counts the cache lifetime from the start of the last main-loop request that wrote or
  read the cache: one hour after a 1-hour write, five minutes after a 5-minute write. The token
  count is the context that the next send sends again. The row says likely because a summary or
  an agent that reads the same prompt can keep the cache warm without the board seeing it. A
  session that wrote no cache, or whose writes name no lifetime, shows no row. The row shows
  tokens and no price.

- The model row shows the model of the latest main-loop request, from `TurnStepInput.model`,
  with no leading `claude-`. The effort comes from `TurnStepInput.effort` of that request. A
  model with no effort shows none. The permission mode comes from the latest classic
  `SessionStart`, `UserPromptSubmit` or `Stop` event of the main loop: `default`, `accept edits`
  in `autoAccept`, `plan` in `planMode`, `bypass` in `error`. A part with no source is left out,
  so an organisation that skips these classic hooks for user mods shows no mode. A narrow row
  cuts the mode word with `…`.
- While a main turn runs, the receipt row shows `turn 3m`, the edits, the errors and the cost
  that the turn added since its first measure. After the turn, the same row shows the last turn
  as `last 3m · …`, so the layout does not move. `3 edits` counts the Edit, Write and
  NotebookEdit calls of the main loop that ended without an error. An error count above 0 takes
  `error` and is never cut. A narrow row drops `0 errors` first. When there is room, the row also
  counts the agents that the main loop spawned in the turn. A subagent turn does not start or end
  a turn here.
- The gate row starts with the total of the checks, such as `gate 25`, then has one cell for
  each of the last 20 permission checks, oldest first: `▮` allowed in `success`, `▯` asked in
  `permission`, `╳` denied in `error`. A counts row leads each count with its strip mark, as
  `▮ 8 allowed · ▯ 16 asked · ╳ 1 denied`. A mark takes its colour when its count is above 0. When
  the row does not fit, as at 30 columns, the words `allowed` and `asked` drop and `denied` stays.
  A denied count above 0 takes `error` and is never cut. When the counts fit, they join the gate
  row. On the terminal from 41 columns, `gate no checks yet` shows before the first check.
- Three plain buttons name the counts of the file family (`f`, Read, Edit, Write,
  NotebookEdit, Glob and Grep), the shell family (`s`, Bash and PowerShell) and every other tool
  (`o`). Press `f`, `s` or `o`, or the button, to show the last 5 checks of that family, verdict
  word first, under `shell: last 5 of 7`. The same key hides them again. A narrow row drops the
  family words, and a count over 999 reads `999+`.
- Before the first reply, the head reads `ctx — until the first reply`, also when the engine
  reports a cost of `$0.00`. A resumed session shows the figures that `$.session.usage()` gives
  at session start. `/clear` empties the figures again.
- When the host gives no usage, the head reads `no context or cost on this host` and draws no
  number.
- A narrow tab moves each whole piece that does not fit to the next line. The tests check the
  section at 30, 41, 76 and 89 columns.
- The board draws again only when a drawn text changes, so a cost change under one cent does not
  redraw it.
- When a subagent needs you, the head starts with the count of the waits, in `warning`. A narrow
  tab never cuts the waits. Two waits read `◆ 2 wait`.
- After the first reply, the first main turn, the first compaction or the first permission check
  of the session, the first row is a button. A press opens the details under it. The next section
  describes them.
- `/board stats` prints the same figures as words, for a screen reader.

### Waiting on background work

When a turn ends with work still running in the background, such as a `gh run watch` shell, a
monitor, a background subagent or a scheduled wakeup, Claude Code shows a quiet prompt. The
board marks this state as waiting, so it does not look idle. Captures from the tests, docked at
41 columns on the terminal, and inline at 40 columns:

```text
  Session                 ◷ waiting 3m
  on shell   Watch the CI run        3m
     monitor deploy log              3m
     [ tasks ] +1 more
```

```text
Session  ◷ waiting 3m
    on shell Watch the CI … +2 more open
```

The board reads the turn state from engine facts only:

| State   | When                                                                                                 | Shows                        |
| ------- | ---------------------------------------------------------------------------------------------------- | ---------------------------- |
| working | a main turn started and has not ended                                                                | `▶ working`, `claude`        |
| waiting | the last Stop listed background tasks or session crons                                               | `◷ waiting 3m`, `suggestion` |
| idle    | the last Stop listed none of both, or a new session before its first Stop                            | `○ idle`, dim                |
| no turn | a turn ended with no Stop, after a `/clear` or a resume until the next Stop, or a Stop without lists | `○ no turn`, dim             |

- The board reads `background_tasks` and `session_crons` from the Stop input of the main loop,
  through its function hook `classic.Stop`. A Stop of a subagent changes nothing. The next main
  turn start clears waiting. A subagent turn keeps it.
- A new session reads `○ idle` until its first Stop, because no background work can run yet.
  After `/clear` and after a resume, the head reads `○ no turn` until a Stop reports the lists,
  because it is not known whether background work survives them.
- Claude Code sends no Stop when you interrupt a turn with Esc. When a main turn ends aborted
  with no Stop after its start, the board restores the waiting state of the Stop before, with
  the same items and ages, until the next Stop or main turn start.
- The age counts from the Stop that first reported the oldest item, so a long CI watch keeps
  its age when Claude Code wakes a turn for another item. The oldest item comes first.
- A shell row shows the description and the command. A monitor row shows the server and the
  tool. A subagent row shows the agent type and the description. A one-shot wakeup shows
  `at 14:00` from the minute and hour of its cron, and a recurring one shows `cron */10 * * * *`.
- Each text is cut to its first line, masked as the permission checks mask a call target, and
  shows control and bidi characters as escapes.
- After 30 minutes with no turn, the age reads `40m?` and the line adds `not seen since 40m`.
  The board never clears waiting by itself, because only Claude Code knows when the work ends.
- A Stop without the lists, such as on an older Claude Code, shows `○ no turn` and, on the
  terminal from 41 columns, `background: not reported`. The board never guesses idle.
- `[ tasks ]` and `open` run `/tasks`. A wakeup has no button.
- While the session waits, the board draws again about once a minute, also with no tab open. So
  the age can stand still for up to a minute.
- The mark is `◷` in the plain set and the Nerd Font icon nf-cod-watch in the nerd set. The
  word `waiting` always stands beside it, so the state reads without colour.

### The Session details

Press the first row of the Session section to open its details. A capture from the tests on
the desktop app, docked at 41 columns, on a host that gives no context parts:

```text
Session  ctx ▰▰▰▰▰▰▰▱▱▱ 71% · $9.33
5h ▰▱▱▱▱ 31% · 7d ▱▱▱▱▱ 13%
    context 142k of 200k · 0 compactions
    trend after 2 turns
    no breakdown on this host
    limits 5h 31% · 7d 13%
    resets 5h in 1h · 7d in 1h
    checks 3 · 2 allowed · 1 denied
    file 2 · shell 1 · other 0
    [ last 3 checks ]
opus-5-5 · high · accept edits
turn 3m · 2 edits · 1 error · +$0.31
gate ▮▮╳ 1 denied
```

On the terminal from 41 columns the details open under the context row, indented by 2:

```text
  Session
  ctx ▰▰▰▰▰▰▰▱▱▱ 71%
    context 142k of 200k
    0 compactions
    trend after 2 turns
    no breakdown on this host
    limits 5h 31% · 7d 13%
    resets 5h in 1h · 7d in 1h
    checks 3 · 2 allowed · 1 denied
    file 2 · shell 1 · other 0
    [ last 3 checks ]
  $9.33 · 5h ▰▱▱▱▱ 31% · 7d ▱▱▱▱▱ 13%
  opus-5-5 · high · accept edits
  turn 3m · 2 edits · 1 error · +$0.31
  gate ▮▮╳ 1 denied
─────────────────────────────────────────
```

After 8 main turns on a host that gives the context parts, with `[ context parts ]` pressed,
the details of the desktop app at 41 columns read:

```text
    context 124k of 200k · 0 compactions
    trend ▁▂▄▄▅▅▅▅ 8 turns · +6k a turn
    auto-compact at 167k · in ~7 turns
    [ hide parts ]
    Messages              71k  36%
    System tools          18k   9%
    MCP tools             12k   6%
    Memory files           9k   5%
    Custom agents          5k   3%
    Skills                 4k   2%
    System prompt          3k   2%
    [ +1 more part ]
    free 43k · compact buffer 33k
    estimated; /context counts exactly
```

- `context 124k of 200k` is the context of the window, from `context.tokens` and
  `context.window` of `session.measure`. `1 compaction` counts each compaction of the main
  conversation that the engine event `session.compact` reports as done. A compaction of a
  subagent, a `precompute` and a skipped compaction do not count.
- `trend` has one bar for each answered main turn: the last `context.tokens` that a measure
  reports for the turn, against the window. A measure that comes just after the turn ends still
  counts for that turn. A main turn with no new context measure, such as an aborted turn, adds no
  bar. It keeps the last 20 bars. `+6k a turn` is the mean growth of the last 5 bars. A turn of
  a subagent adds no bar. A compaction of the main conversation starts the trend again
  from the next reading. Before 2 readings the line reads `trend after 2 turns`, and a trend that
  does not grow reads `no growth`.
- `auto-compact at 167k` is the threshold of the context parts. `in ~7 turns` is the room left
  under it, from the last bar, divided by the mean growth. The count is approximate, because the
  parts count against the compaction window and the bars against the model window. From 2 turns
  left the line reads `auto-compact soon: ~2 turns`, with `soon` in the theme colour `warning`.
  Above 99 turns it reads `in over 99 turns`. With auto-compact off the line reads
  `auto-compact is off`.
- The board counts the parts with `$.session.usage({ breakdown: 'summary' })`. That is a local
  estimate with no request to the model. It counts them when you open the details or press
  `[ context parts ]`, and again at the end of each main turn while the board shows the open
  details. It counts nothing while the board is closed or the details are, and it starts no
  timer. When the board shows open details again, after a resume or after turns with the board
  closed, it counts them once.
- `[ context parts ]` lists each used part with the name that Claude Code gives it, its tokens and
  its percent of the compaction window, the largest first. It shows 7 lines, then
  `[ +1 more part ]`. From 76 columns it shows two parts on a line. `free` is the free space and
  `compact buffer` the reserve for the compaction. Tool schemas loaded on demand add
  `on demand 20k, not in the window`. `/context` counts the parts exactly.
- A host that gives no parts shows `no breakdown on this host`, with no number and no button. A
  count that fails shows `parts failed; /context shows them`, and a row in the transcript names
  the cause.
- From 80 percent, the details add that Claude Code compacts the context near the limit, and that
  `/compact` or `/clear` frees it.
- The last turn is no longer in the details. The receipt row of the Session section shows it.
- `limits 5h 31% · 7d 13%` are the rate limits of `session.measure`, with the percent used, and
  `resets 5h in 2h` is the time until each limit resets. A reset time that is past reads
  `5h now`. A measure that names only the context and the cost but carries the limits updates
  them too, so the limits stay after `/clear`. A plan that reports no rate limits, as off a
  subscription, shows `limits: none reported`. Before the first reply, and on a host that gives
  no usage, the details show no context, and they show the limits only when a measure carried
  some.
- The permission checks follow, with the count of each family in words:
  `file 2 · shell 1 · other 0`. A later section describes them.
- A narrow tab moves each part that does not fit to the next line. The trend, the auto-compact
  line and the parts take a shorter form, such as `compact at 167k · ~7 turns`. The tests check
  the details at 30, 41 and 76 columns.
- The trend and the context parts follow glowup and claude-flightdeck
  (github.com/scasella/claude-flightdeck), both MIT. The survey of
  github.com/karanb192/awesome-claude-code-mods found them on 2026-10-28. handily only read them.
  It copies no code and adds no dependency.
- The board draws again when a compaction or a measure changes the details.

### The status line

While you do not see the `this session` tab, the board sets the Claude Code status line under
the prompt when a subagent needs you. You see the tab when it is shown and placed. Captures from
the tests:

```text
◆ scout waits for permission: Bash npm test
◆ 2 agents wait for permission
◆ scout asks a question: Which region?
◆ 2 agents wait for you
```

It also sets the line while the session waits on background work:

```text
◷ waiting 3m · shell Watch the CI run · gh run watch 18842 --exit-status
◷ waiting 3m · monitor deploy log · ci-mcp watch_deploy
◷ waiting 3m · wakeup at 14:00 · Check the CI run again and merge when it is green
◷ waiting 3m · agent Explore · Map the hooks
◷ waiting 3m · shell Watch the CI run · +3 more in background
◷ waiting 40m? · not seen since 40m · shell Watch the CI run · gh run watch 18842 --exit-status
◆ scout waits for permission: Bash npm test · ◷ +1 in background
```

- The age stands at the left, so a narrow terminal cuts the command first. The line comes under
  the setting `attention` and clears when the next turn starts.

- A wait is the same wait that the agent rows show as `needs you`: an ask of a subagent that is
  not settled after 3 seconds. One wait names the agent and the call. Two or more waits show
  their count. An agent that the engine lists as `waiting` (`on hold`) is no wait. An ask that
  is settled before 3 seconds, by you or by the auto mode classifier, sets no line, also when
  the call then runs longer.
- The line never names the context, because the Claude Code status line already shows it. A
  context of 80 percent or more shows `high` on the Session line of the board.
- The board clears the line when nothing waits for you and no background work runs, and while
  the `this session` tab is shown and
  placed. When the board closes, the line comes back. A tab
  that waits undrawn, as with the mode `always` on a narrow terminal, does not clear it. The board checks
  which tab is shown every 10 seconds while a tab is open, so a switch to `this machine` shows the
  line within 10 seconds.
- The call target is masked as in the permission checks.
- The kind of the wait comes from one rule, `askSight` in `hooks/waits.ts`. An
  `AskUserQuestion` ask reads `asks a question` with the first question, and an `ExitPlanMode`
  ask reads `waits` with the tool name. Two or more waits that are not all tool permissions read
  `wait for you`. The line says `permission` only for a tool permission.
- The setting `statusLine` turns the line off. The Settings section names it.

### The desktop notice

When a permission ask of this session is still not settled after 3 seconds, and you do not see
the `this session` tab, the board sends one desktop notice through `$.ui.notify`.
Captures from the tests, for a session in the folder `app`:

```text
app needs you: scout waits for permission: Bash npm test
app needs you: Claude waits for permission: Bash npm test
app needs you: Claude asks a question: Which region?
app needs you: Claude waits: ExitPlanMode
```

- The notice names the folder of the session, who waits and the call. `Claude` is the main
  loop. A subagent is named as on its agent row.
- A question of `AskUserQuestion` reads `asks a question` with the first question, and a plan
  approval of `ExitPlanMode` reads `waits` with the tool name, as in the status line.
- Each wait sends at most one notice. The board decides at the 3 second mark. A wait that starts
  while the `this session` tab is shown and placed sends no notice, also when the tab closes
  later.
- An ask that is settled before 3 seconds sends no notice, also when the call then runs longer.
  An ask is settled when Claude Code records the decision for the call. You settle it in the
  dialog, or the auto mode classifier settles it with no dialog. The next section names the
  record.
- Claude Code sends the notice through the notification channel of your settings
  (`preferredNotifChannel`). When it reports that it sent nothing, for example on the desktop
  app, with notifications turned off, or when a hook refused it, the board shows the same text as
  a toast.
- The notice and the status line escape a control character or a bidi control in the folder
  name and in the agent name, as `\u001b` or `\u202e`.
- Claude Code gives a mod no signal that you left the terminal window. So the board reads "you
  are away" as "the `this session` tab is not shown and placed". While the board is closed, every
  wait sends a notice, also when you look at the terminal. This reading waits for a decision of
  the person.

### Permission checks

The board keeps the last 20 permission checks of the session, from the engine event
`tool.check`, with their verdict. Press the Session line, then `last 5 checks`. A capture from
the tests, docked at 41 columns:

```text
Session  ctx — until the first reply
    checks 6 · 3 allowed · 2 asked
    1 denied
    [ hide checks ]
    denied   Bash GITHUB_TOKEN=*** git p…
    allowed  Bash curl -H "Authorization…
    asked    Edit docs/mocks.md
    asked    Bash npm test   scout
    allowed  Read hooks/agents…   Explore
```

- The first line counts every check of the session, and each verdict that is not zero:
  `allowed`, `asked` and `denied`. `denied` takes the theme colour `error`.
- Each check shows the verdict word, the tool and the target, newest first. A check of a
  subagent ends with the agent name.
- The board masks the credentials in a target before it keeps the check, with `***`: a
  password in a URL, a value after a key such as `token=`, `password:` or `--api-key`, a
  `Bearer` or `Basic` value, `-u user:password`, and token shapes such as `ghp_…`, `sk-…`,
  `AKIA…` and a JSON Web Token. The tests check each kind.
- After a `mysql` or `mariadb` word, the board masks from a password glued to `-p` to the end
  of the line, so `mysql -phunter2 app` shows as `mysql -p***`.
- The board counts only the checks of the calls that Claude Code raises for the model. It keeps
  the checks in memory, so a reload of the mod or `/clear` empties them.
- The masking covers the checks and the `waits for:` line. The agent rows and the task rows draw
  the target of a call as the call gives it.

### Agents

The subagents of this session follow the tasks. A capture from the tests, docked at 41 columns:

```text
Agents  3 · 1 failed
■ lane-b    failed                     4m
    failed after Bash npm test
▶ Explore   plan 2/7  ▸ Read pa… open  1m
▶ scout     on hold   ▸ Agent find t…  2m
[ +2 ended ]
```

A subagent that waits for your permission answer, captured from the tests, docked at 41 columns:

```text
Agents  1 · 1 needs you
◆ scout     needs you            open  2m
    waits for: permission · Bash npm test
```

In the same test, the Session line reads `Session  ◆ 1 waits · ctx 62% · $4.18`.

- Each agent is one row: the mark, the name, the state, the current tool and the time since the
  spawn. The time stops when the agent ends.
- The name is the name of the Agent call, else the agent type, else the first 8 characters of
  the id. A name of more than 9 characters keeps its first 4 and its last characters around `…`,
  such as `gene…pose`. When two rows show the same name, the later one gets a number, such as
  `Explore 2` or `gene…se 2`.
- The state is `needs you`, `asked`, `running`, `plan 2/7` while a running agent keeps a task
  list, `retry 3`, `slow 45s`, `quiet 3m`, `on hold`, `pending`, `idle`, `failed`, `done`,
  `killed` or `not listed`.

  | Mark | State                                      | Colour    |
  | ---- | ------------------------------------------ | --------- |
  | `◆`  | `needs you`                                | `warning` |
  | `■`  | `failed`                                   | `error`   |
  | `▶`  | `asked`, `running`, `on hold`              | `claude`  |
  | `○`  | `pending`, `idle`                          | `subtle`  |
  | `✓`  | `done`, `killed`                           | `success` |
  | `?`  | `not listed`: Claude Code does not list it | `subtle`  |

- A running agent whose current tool call has run for more than 30 seconds reads `slow` and the
  time of that call. A running agent with no event for 2 minutes reads `quiet` and the time since
  its last event. An event is a model request (`turn.step`), a permission check (`tool.check`) or
  a tool call (`tool.call`) of the agent, or its spawn. `slow` comes before `quiet` and before
  `plan 2/7`. The word takes the theme colour `warning`, and the mark stays `▶`. Captures from the
  tests, docked at 41 columns:

  ```text
  ▶ Explore   slow 45s  ▸ Bash np… open  3m
  ▶ Explore   quiet 2m  Read src/… open  5m
  ```

  The board starts no timer for these states. It reads them when it draws, and a shown tab draws
  again every 10 seconds. The board keeps the times in memory, and each end of the session clears
  them with the agent rows.

- A subagent that fails the same Bash command 3 times, with an Edit or a Write between the
  failures, reads `retry 3` in `warning`, and the mark stays `▶`. The same command is the whole
  command with each line trimmed and each run of white space made one space. The first failure
  always counts. A later failure counts only after an Edit or a Write of that agent. Another
  command between the failures does not reset the count. A failure is a call that Claude Code
  returns as an error. An exit that Claude Code names and does not file as an error, such as
  `No matches found` of `grep` or `Condition is false` of `test`, is normal work and does not
  count. A call that a check or you refuse does not count. The mark clears when the command passes
  or the agent ends. The order of the words is `needs you`, `failed`, `retry 3`, `slow`, `quiet`.
  The header counts the rows, such as `Agents  2 · 1 retry`. Inline, the detail is the command and
  the count, such as `▸ Bash npm test · 3 fails`. Docked, a second line under the row says
  `3 fails: Bash npm test`. The board shows the first line of the command through the credential
  mask, and keeps only a hash of the whole command.

- `on hold` is the engine status `waiting`: the agent waits for its own background work, an
  Agent call or a plan approval. The status does not say which, so the board does not draw it
  as a wait for you.
- `asked` and `needs you` come from the engine event `tool.check`. When the verdict for a call of
  a subagent is `ask`, the row says `asked`. When the call is still not settled 3 seconds later,
  the row says `needs you`, the header counts it, and the Session line counts it as a wait.
  Docked, the row gets a second line, `waits for: permission ·` and the call. A question of
  `AskUserQuestion` reads `waits for: an answer`, and a plan approval names its tool. Inline, that
  text is in the tool column.
- The mark clears when Claude Code records the decision for the call, the telemetry record
  `tool_decision`. The record comes when you answer the dialog, or when the auto mode classifier
  answers with no dialog. It needs no telemetry setting. The board reads the record as it goes
  to the collector, and passes it on unchanged. The mark also clears when the call ends and when
  the turn of the agent ends.
- So an ask that is settled before 3 seconds never shows `needs you`, also when the call then
  runs longer. A probe on Claude Code 2.1.318 measured the record 11 ms after an approval in the
  dialog, and 0.4 seconds after the check in auto mode.
- Claude Code gives a mod no event when a permission dialog opens. So the board reads an ask
  that has no decision after 3 seconds as a wait for you.
- The tool column shows `▸` and the call that runs now, or the last call. Below 36 columns the
  tool column is left out. Docked, a failed agent gets a second line, `failed after` its last
  call. Inline, that text is in the tool column.
- On the terminal, from a body of 41 columns, the agents that are not folded draw as cards side
  by side when each card gets at least 18 columns: 2 at body 41, 4 at body 89, never more than
  five. A card shows the name as a plain button with its digit, the state word, the wait or
  failure line, the task, the type, the `ctx` and `out` tokens, the steps and a clock. The clock
  ticks each second while the tab shows, and stops when it is hidden. A capture from the tests:

  ```text
    Agents  2 · 1 failed
    ╭────────────────╮ ╭────────────────╮
    │ 1: ■ scout     │ │ 2: ▶ Explore   │
    │ failed         │ │ quiet 2m       │
    │ Bash npm test  │ │ map the hooks  │
    │ find the elem… │ │ Explore        │
    │ gene…l-purpose │ │ ctx 48k out 6k │
    │ ctx 31k out 2k │ │ 1 step    2:00 │
    │ 3 steps   2:10 │ │                │
    ╰────────────────╯ ╰────────────────╯
  ─────────────────────────────────────────
  ```

- The first 5 agents have the digits 1 to 5. Press a digit to open that agent under the cards
  or in its row, and the same digit to close it. A sixth agent has no digit.
- When the cards do not fit, a terminal body of 80 columns or more draws the lanes below, and a
  narrower body draws rows. Inline and on the desktop app the agents always draw as rows.
- With lanes, each agent row adds a `ctx` column and a lane. `ctx` is the context of the latest
  model request of the agent, or `ctx —` before the first one. The lanes share one time axis, from
  the first spawn of the drawn rows to now, in 20 cells. An agent in a closed fold does not move the
  axis. The header names the axis. A lane draws `━` while the agent ran and `·` before and after.
  The lane of an agent that waits for you ends in `◆` in the theme colour `warning`, and the lane of
  a failed agent ends in `■` in the theme colour `error`. The `waits for:` and `failed after` text
  moves into the tool column, so each agent keeps one line. A capture from the tests, docked at 89
  columns with 5 agents, unframed:

  ```text
  Agents  5 · 1 needs you · 1 failed · lanes from 20m ago to now
  1: ◆ scout     needs you waits for: permission… ctx 31k ············━━━━━━━◆ open  8m
  2: ■ lane-b    failed    failed after Bash npm… ctx —   ━━━━━━━■············       8m
  3: ▶ Explore   running   Read src/a.ts          ctx 48k ·················━━━ open  3m
  4: ▶ tester    running                          ctx —   ···················━ open  1m
  5: ▶ docs      running                          ctx —   ···················━ open  1m
  ```

  Rows keep the form above, with no `ctx` and no lane.

### Log

The Log section shows the prompts, the spawns, the completions, the edits, the errors and the
denials of the session, newest first, as time, who and what. A capture from the tests, docked at
41 columns on the desktop app:

```text
Log  7 events
14:03 scout     ✓ done 4m
14:02 scout     ■ denied Bash git push h…
14:02 scout     ■ failed Bash npm test
14:02 scout     Edit docs/design.md
14:02 main      Edit hooks/vitals.ts
[ +2 earlier ]
```

- The board keeps the last 100 events in memory. It shows 5 at body 41 and 3 at body 30, with a
  button for the earlier ones. Inline above the prompt it shows no log. From body 76 the time
  has seconds.
- `you` is a prompt of the person, `main` the main loop, and an agent its name. `denied`,
  `failed` and `aborted` take `error`, `done` takes `success`.
- An answer that the board sends for you, when you press an option of a decide task or Send on
  an answer task, shows as a `you` row with the text sent, once. An answer that a hook holds
  back gets no row until you send it.
- An agent end shows once for each run: `done`, `failed`, or `aborted` for an interrupted or
  killed agent. The board logs it when the turn of the agent ends, or at the time the agent list
  first says that the agent ended. An agent that had ended before the board saw it run, also
  after `/clear`, gets no end line.
- The board masks the credentials of each event with `***`, as for the permission checks.
- While an agent card or row is open, or the transcript of an agent is in view, the Log shows
  only the events of that agent, under a dim line such as `only scout, while card 1 is open`.
- `/board log` prints the kept log as text, newest first. `/board log scout` prints the events of
  one agent. It takes the name that the board draws, such as `Explore 2`, the full name of the
  agent or its id, and `main` or `you`.

- Order: needs you first, then failed, then asked and running, on hold, pending and idle, each
  in spawn order. Ended agents fold into `+N ended`. At most 6 active agents show. The rest fold
  into `+N more agents`, so the Add input stays on screen.
- A running agent row, and an agent row that says `asked` or `needs you`, has an `open` button
  before the time. A press runs `/tasks`, which opens Claude Code's view of the background
  agents: with one running agent its detail view, with more the list, where you pick the agent.
  Claude Code has no way for a plugin to pick the agent. An agent that is on hold, pending, idle,
  failed or ended has no button. When Claude Code refuses the run, the board logs why and says so
  in a toast. At 30 columns the button takes the place of the tool column:
  `▶ Explore   plan 2/7  open  1m`.
- Press an agent name to open it. The opened row shows the task description, the parent and the
  spawn age (`under scout · spawned 1m ago`), the count of finished tool calls and the task list
  of the agent. A list of more than 5 tasks shows the task in progress with 2 tasks before and
  2 after it, and `all 7` shows every task.
- After the first model request of the agent, the line of the tool calls also shows its context
  and its output tokens, as `7 tool calls · ctx 48k · out 6.1k`. Both come from the latest
  request of the agent, from the usage that the engine event `turn.step` reports. The context
  adds the three kinds of input tokens: uncached, written to the cache and read from the cache.
  When the latest request stopped at its output limit, the line below reads
  `stopped at max_tokens · ctx 198k`, with `stopped at max_tokens` in the theme colour `warning`.
  A request with no usage changes nothing. The board keeps the tokens in memory, and each end of
  the session clears them with the agent rows.
- An opened row also shows the last 3 tool calls of the agent, oldest first, each with a mark
  for its outcome and its age: `✓` done in `success`, `■` failed in `error`, `▸` running, dim.
  Then `answer:` shows the first line of the report of the agent once it has ended, from
  `turn.complete`. A running agent shows `answer: none yet`, and a failed agent shows
  `answer: none, the run failed` in `error`. The call targets and the answer pass through the
  same credential masking as the permission checks. A capture from the tests on the terminal,
  at 41 columns:

  ```text
        last calls
          ✓ Bash echo ***             20s
          ■ Bash npm test              3s
          ▸ Bash npm run check         3s
        answer: none yet
  ```

- The board reads the result of a request of a subagent only. It passes the response of a main
  loop request on as it arrives, and reads no part of it. It reads the model and the effort of
  a main-loop request for the Session section.
- An agent loop that Claude Code does not list, such as a fork of the engine, gets a `?` row with
  the first 8 characters of its id. It stays with the active agents while a call runs, and goes
  under `+N ended` after. The board keeps at most 20 such rows that run no call.
- The board keeps every agent that Claude Code still lists or that runs a call. Of the other agents
  it keeps at most 100. The ended agents whose end you saw leave first, then the other ended agents,
  then the agents with no known end, and in each group the oldest leaves first. So `+N ended` counts
  only the agents that the board still keeps. An agent keeps the number in its name, such as
  `Explore 2`, after older agents leave. When Claude Code gives an agent another name, the board
  numbers the agents with its old name again.
- Only a tool call that Claude Code raises for the model moves a row. A call that a plugin raises
  does not.
- The rows live in `$.state` under `agents`, so a hot reload keeps them. The board reads the list
  of agents each time it draws, and keeps the statuses every 10 seconds while a tab is shown, and
  at the end of each subagent turn.

### Empty states

With no tasks, the tab lists the open tracker items. The first and the last lines of a test
with 12 open items, docked at 41 columns:

```text
Session  ctx — until the first reply
Tasks  none in this session yet
Open in tracker: beads · 12 open
P2 app-10 Open item 10            [ add ]
```

```text
[ all 12 open ]  [ Add 10 as tasks ]
No agents yet.

New task: ask in the chat
```

- The tab lists the first 10 open items. `all N open` shows every open item, and `first 10`
  folds them again. Each `[ add ]` and `Add N as tasks` is explicit. An item that is already a
  task is not added again.
- `No agents yet.` shows only while the task list is empty and the board knows no agent.
- When the main loop keeps no list, a `▶ Now` line shows the last tool, the count of tool calls
  and the time. After 20 tool calls with no list, the tab says
  `No plan from Claude for 20 tool calls.` With a list that did not change, it says
  `No plan update for 20 tool calls.` `Ask Claude for a plan` puts a request into the prompt box.
  It does not send it.
- When the warning holds and you submit a prompt, the mod adds one note for Claude beside the
  prompt, at most once per 20 tool calls.
- When more than 20 tool calls pass with no plan update and no prompt, the mod adds the same note
  to the next tool result. The limit of once per 20 tool calls covers the prompt and the tool
  result together. A note that the tool result refuses waits for the next prompt.
- A message from another Claude session also gets the note, as in an orchestrated worker
  session. That note says that it is for the session itself and not for the sender, and that
  Claude must not reply about it. The limit of once per 20 tool calls covers both kinds of
  prompt. A notification of a background task gets no note.
- Only a tool call that Claude Code raises for the model counts. A tool call that a plugin
  raises does not count. An example is the `AskUserQuestion` call of the `workitems` approval
  question.

## The task band

While the `this session` tab is not shown, the band above the prompt shows the current task, and
under it up to 3 agent rows. Captures from the tests, at 80 columns (the band body is 75 columns):

```text
▶ 2 Write the tab mocks                               4m ▰▰▱▱ 1/4 [ board ]
○ 3 Review the mocks with Codex                     next ▰▱▱▱ 1/4 [ board ]
◆ 3 for you: Rotate the key · ▶ 2 Write the… stalled 20m ▰▰▱▱ 1/4 [ board ]
Plan  approved · 3 steps  [ add 3 as tasks ]                      [ board ]
```

```text
Agents  6 · no open task                                          [ board ]
◆ scout     needs you waits for: permission · Bash npm test        open  1m
■ lane-b    failed    after Bash npm run build                     open  4m
✓ Plan      done      Found 3 callers of drawBand; .npmrc holds t… open 30s
[ +3 more agents · 3 running ]
```

- While another session has an open task for you or [waits for you](#sessions-that-wait-for-you),
  the first band row names the session of the oldest and counts the others. A capture from the
  tests, at 80 columns (the band body is 75 columns):

  ```text
  ◆ session tracker asks: Release tracker 0.2.0? · +1 more          [ board ]
  ```

  `+1 more` counts the others. In a narrow terminal the title goes first, then the count. The
  session name is never cut. When the name does not fit, the row reads
  `◆ 2 in other sessions`. `[ board ]` opens the `this session` tab, where
  the block [Tasks for you in other sessions](#tasks-for-you-in-other-sessions) shows each task and
  each waiting session. The row only shows and opens. It answers no task and opens no other
  session. The band reads the board files and STEER-IT every 10 seconds while the tab is not
  shown, and reads at most the 50 newest board files, as the tab does. When more fresh board files
  wait, the row shows `+49+ more` and the head of the tab block shows `◆ 50+`.

- The current task is the first task in progress, or else the first pending task with the dim
  word `next`. After 15 minutes the time reads `stalled 16m` in the `warning` colour.
- While the band shows a task in progress or an agent row, it checks the times every 10 seconds, so
  the times move.
- A switch to the `this machine` tab shows the band at once. Claude Code tells a plugin nothing
  about a switch to the tab of another mod, so the band shows within 10 seconds then.
- Open tasks for you come first. From a band body of 50 columns, the band names the title of the
  oldest open task for you. The title of the task of Claude is cut first, then the title of the
  task for you. Below 50 columns the band shows only the count. While an approved plan waits, the
  band shows the plan offer, and its button adds the steps as the Plan block does.
- `[ board ]` acts as `/board`: it shows the `this session` tab and gives it the keyboard. The
  band then goes. The band buttons have no hotkey, because Claude Code presses a band button
  with a digit typed into an empty prompt.
- The time and the bar never cut. The title cuts first. Below 50 columns the bar drops, and
  below 30 columns the time drops.
- The band draws nothing while the `this session` tab is shown, with no open task, no plan, no
  agent row and no background work, while a survey holds the band, and with the setting `band`
  at `off`. Claude Code draws the band on the terminal and the desktop app only.
- When another mod beneath the board draws the band, the board shows that drawing unchanged.
  The board draws only over the engine drawing.

### Agent rows

- The rows come in this order: needs you, failed, done, then running. Inside running, a
  `retry 3` row comes first. Inside a group, the oldest agent comes first. A killed agent sorts
  with done. An agent that is asked, on hold, pending or idle sorts with running and keeps its
  word.
- Each row has the mark, the name, the state word, a detail, `open` and the age. The state word
  of a running agent is `running`, `retry 3`, `slow 45s` or `quiet 3m`.
- The detail of a needs-you row is what it waits for. A failed row says after which tool call it
  failed. A done row shows the first line of its answer, with secrets masked, or `no answer`. A
  running row shows its plan step, or its tool when it has no plan. A retry row shows the
  command that fails again, such as `▸ Bash npm test`. From a band body of 100
  columns, a running row shows the step and then the tool, and every row shows its `ctx`.
- Under a band body of 50 columns, the age drops and the state word is not padded. The detail
  cuts first. The mark, the name, the state word and `open` never cut.
- When more than 3 agents have rows, a fold button names the rest by group, such as
  `[ +3 more agents · 3 running ]`. It opens the board. When the band has too few rows, the
  running rows drop first. A needs-you row never drops.
- With no open task, the head line reads `Agents  6 · no open task` and keeps `[ board ]`.

### Background rows

While the session waits on background work, the head line starts with the waiting mark and age,
and the band draws even with no open task. Captures from the tests, at a band body of 120 and
35 columns:

```text
◷ waiting 3m · 3 in background · no open task                                                                  [ board ]
◷ shell     waiting   Watch the CI run · gh run watch 18842 --exit-status                                       open  3m
◷ monitor   waiting   deploy log · ci-mcp watch_deploy                                                          open  3m
◷ wakeup    waiting   at 14:00 · Check the CI run again and merge when it is green                                    3m
```

```text
◷ waiting 3m · no task    [ board ]
◷ shell     waiting Watch the… open
◷ monitor   waiting deploy log open
◷ wakeup    waiting at 14:00…
[ +1 more · 1 in background ]
```

- With a task, the head reads `◷ waiting 3m · ▶ 1 Write the tab mocks` and keeps the time, the
  bar and the count.
- Background rows come after the agent rows and share the 3 rows of the strip. A background
  subagent has an agent row already, so it has no background row.
- The detail cuts first. The mark, the kind, `waiting` and `open` never cut. Below a band body
  of 50 columns the age of a row drops, and the head keeps it.
- `open` on a shell, monitor or workflow row runs `/tasks`. A wakeup row has no button.
- `open` on a needs-you or a running row runs `/tasks`. On a failed or a done row, it opens the
  board with that agent row open, so you see its answer and its last calls.
- A done row stays after Claude Code stops listing its agent, and leaves at your next prompt.
  A failed row stays after your next prompt, and leaves when the this session tab shows or you
  run `/board`.
- A change of state draws the band at once. A new tool and the times change on the 10 second
  tick only.
- Each name, tool target, answer and plan step shows control and bidi characters as escapes.

## The this machine tab

The tab reads the session store: a folder that another tool writes, with one JSON file for each
session and one for each open owner ask. The tab lists the open asks first and then every
session with its state. The board reads the store and never writes it. The tab also shows the
sessions that wait for you from [STEER-IT](#sessions-from-steer-it), when it is installed, and
the sessions that `claude agents` and the shared board files list (see
[Sessions from claude agents and the board files](#sessions-from-claude-agents-and-the-board-files)).
A capture from the tests, docked at 41 columns:

```text
Sessions  6 · 2 need you · 1 dead · 12s
◆ decide  handily-s3yqhr               6m
  Release handily-board 0.24.0?
  options: go | not now
  answer in the Orchestrator window
─────────────────────────────────────────
◆ api-login  needs you                 2m
  api · claude
  waits on: owner go for the 0.24.0 rele…
─────────────────────────────────────────
■ old-lane  dead                      25m
  handily · claude · process gone
  ▸ runs npm run check · 25m old
─────────────────────────────────────────
▶ dev  this  working                   1m
  development · claude
  ▸ builds the work overview
  next: rehearsal 7c after 16:20
─────────────────────────────────────────
▶ lane-b  working                      4m
  handily · codex
  ▸ writes the store reader
─────────────────────────────────────────
○ docs-pass  quiet                    40m
  docs · claude
  ▸ reviewed the README · 40m old
─────────────────────────────────────────
? scout  stale                         3h
  app · claude · last write 3h ago
```

The same store inline above the prompt at 76 columns:

```text
Sessions  6 · 2 need you · 1 dead · read 12s ago
◆ decide     handily-s3yqhr               Release handily-board 0.24.0?   6m
    options: go | not now · answer in the Orchestrator window
◆ api-login  needs you       api          waits on: owner go for the 0.…  2m
■ old-lane   dead            handily      process gone · ▸ runs npm run… 25m
▶ dev        this · working  development  ▸ builds the work overview      1m
    next: rehearsal 7c after 16:20
▶ lane-b     working         handily      ▸ writes the store reader · c…  4m
○ docs-pass  quiet           docs         ▸ reviewed the README · 40m o… 40m
? scout      stale           app          last write 3h ago               3h
```

- The header counts the sessions, the asks and sessions that need you, the dead sessions, and
  the age of the read. Below 36 columns, or when it does not fit, the age drops first.
- Asks come first: `decide`, then `old ask`, `approved` and `withdrawn`. Sessions follow by
  state: `needs you`, `may wait`, `dead`, `unsure`, `waiting`, `working`, `quiet`, `idle` and
  `stale`. This session goes first in its group and has the badge `this`.
- The first line of a card is the mark, the name, the state word and the age. These four are never
  cut. When they do not fit on one line, the state and the age go on a second line.
- A session file with no `name`, or a name of only spaces, shows the first 8 characters of its
  session id as the name.
- The second line is the project, the vendor and a note: `process gone` for a dead session,
  `last write 3h ago` for a stale one, or `clock ahead`.
- A session that needs you has a `waits on:` line. A session that waits for a command, such as a CI
  run, has an `on:` line with what it waits for. The `▸` line is the now text of the session.
  A now text older than 15 minutes shows its own age, such as `· 25m old`. The `next:` line
  is the next text. Below 30 columns, the `next:` line drops.
- The line under the facts is the item of the session: the `item` of its store file, such as
  `handily-1smtn2`, in the code colour. With no `item`, it is the first record id in the now
  text. `orch state set --item` writes it.
- The line after the `▸` line is the last result: `✓` in green for a pass, `■` in red for a
  failure, the `last` text and its age, such as `✓ reply-view 0.33.0 released · 10m ago`.
  `orch state set --last` writes it. With no `last`, the line drops.
- A session dead for 2 hours or more folds into one dim line at the end, such as
  `+2 dead for 2 hours or more`, so the live sessions stay on top.
- Inline from 60 columns, each session is one row: the name, the state, the project, the detail
  and the age. The `next:` line goes under the row. When the names are too long for a row, the
  tab draws the cards.
- The board escapes each control and bidi character in a text from a file.

| Mark | Word                                     | Colour       |
| ---- | ---------------------------------------- | ------------ |
| `◆`  | `decide`, `needs you`                    | `warning`    |
| `■`  | `dead`, a file not read                  | `error`      |
| `◷`  | `waiting`                                | `suggestion` |
| `▶`  | `working`                                | `claude`     |
| `○`  | `quiet`, `idle`, `withdrawn`             | `subtle`     |
| `?`  | `stale`, `unsure`, `old ask`, `may wait` | `inactive`   |
| `✓`  | `approved`                               | `success`    |

### Asks

An ask file names a tracker record, a question and up to 4 options. An open ask under 24 hours
shows `decide` and counts in the header. An open ask of 24 hours or more shows `old ask` with
`(open, not counted)`. A closed ask shows `approved` or `withdrawn`, dim, for 1 hour, and
then drops.

In the session whose store file has a `name` equal to the setting `answerWindow`, each option
is a button. A press fills the prompt box with the record id and the label, such as
`handily-s3yqhr: go`, and never sends it. You send it with Enter. An ask with no options has
an `[ answer ]` button that fills the record id and a colon, such as `handily-ab12:`, and you
type the rest. After a press the
row says `in your prompt box, not sent:` and the text. When the prompt box refuses the text,
the row says `■ not filled:`, the reason and `Type it:` with the text.

In every other session, the options show read only with `answer in the Orchestrator window`.

### The fold

With more than 12 rows, the tab folds. The fold keeps every ask, every session that needs you,
every dead session, every unsure session and this session, and fills up to 6 rows with the
rest. One button, `+58 · 4 working · 9 quiet · 45 stale`, counts what it hides by state:
`may wait`, `waiting`, `working`, `quiet`, `idle` and `stale`. Pressed, it shows every row
and becomes `hide 58`. The fold never hides an ask, a session that needs you, a dead session or
an unsure session.

### Where the data comes from

- The setting `store` names the folder. The tab reads `<store>/sessions/<session id>.json`
  and `<store>/asks/<record>.json` with `$.fs`, every 15 seconds and only while the tab is
  shown.
- The tab reads the newest 200 session files and 50 ask files by their change time. It counts
  the rest, such as `5 files over the limit of 200 not read`. It does not read a file over
  16 KiB.
- A file must carry `"v": 1`. A session file needs `id`, equal to the file name, and
  `updated_at`, an ISO 8601 time with `Z` or an offset. An ask file needs `record`, equal to
  the file name. A file that fails one of these, or is not JSON, shows under `files not read`
  with its reason, and the debug log has each reason. Every other file still shows.
- The other fields are optional: `name`, `project`, `vendor`, `platform`, `pid`,
  `pid_start`, `state`, `state_at`, `now`, `now_at`, `next` and `waiting_on` of a
  session, and `question`, `options`, `opened_at`, `closed_at` and `closed_by` of an ask.
  The tab drops a field that it refuses, writes a debug line, and still shows the file. It
  ignores a key that it does not know.
- On Linux, `pid` and `pid_start` name the process of the session. `pid_start` is field 22 of
  `/proc/<pid>/stat`. They come together and only with `platform` `linux`. Otherwise the tab
  drops both, and the session is never dead.

### Sessions from STEER-IT

[STEER-IT](https://github.com/niksavis/STEER-IT) is an optional command line tool that lists the
agent sessions that wait for you, from Claude Code, Codex and GitHub Copilot CLI. The tab runs
`steer-it needs --json` every 15 seconds and only while the tab is shown. It needs no setting
`store`. A capture from the tests, docked at 41 columns, with no store:

```text
Fix  ◆ 1 blocked
◆ lane-c  waits  2m
  input needed
  [ 6: copy steer-it attach lane-c ]
Usage  ○ no reading yet
limits show after the first reply
─────────────────────────────────────────
Sessions  2 · 1 needs you · 0s
◆ lane-c  needs you                    2m
  handily · claude
  waits on: input needed
─────────────────────────────────────────
? codex  may wait                      5m
  codex
```

- A session that waits for you shows `needs you`. A session that works or waits shows `may wait`,
  because its tool does not say which. The tab does not show the idle and the stopped sessions of
  STEER-IT.
- A session that is also in the store shows once, with the name of the store. When STEER-IT says that
  it waits, it shows `needs you`, unless its process is gone.
- STEER-IT hides the name, the folder and the text of Codex and Copilot sessions from other programs.
  Such a row shows the name of the tool.
- An unknown age shows `?`.
- The tab reads STEER-IT and `claude agents` together. A session that opens a dialog shows
  `needs you` at the first read of STEER-IT that lists it, and a session that you answer loses it at
  the next read, within 15 seconds.
- When `claude agents` fails or takes over 10 seconds, the board keeps the rows of its last list and
  adds one line with the age of that list, such as `claude agents: last list 45s ago.` A session
  that STEER-IT lists as waiting since a later time still shows `needs you`.
- When STEER-IT does not work, the store rows stay as they are, and one line at the end says why:
  `No steer-it command. Install STEER-IT.`, `STEER-IT is too old for this board.` or
  `STEER-IT gave no list of sessions.` A tool that STEER-IT could not read shows after `STEER-IT:`.
- The tab runs STEER-IT from your `PATH`, in your home folder, and only in a terminal session.
- The board needs the command `steer-it`. Each release of STEER-IT has it, and a build from source
  from before 2026-12-18 does not. With such a build, the tab shows
  `No steer-it command. Install STEER-IT.` Install the latest release, and the sessions come back.

### Sessions from claude agents and the board files

The tab also reads two other sources and joins them with the store by session id:

- `claude agents --json`, every 15 seconds in a terminal session. A session that waits for you
  shows `needs you` with its question, a busy one `working`, an idle one `idle`, and one with an
  unknown state `may wait`.
- The shared board files that each board writes, read at most every 5 seconds while the tab
  draws (see [Tasks for you in other sessions](#tasks-for-you-in-other-sessions)). A board that
  says it waits shows `waiting` and an `on:` line, such as `on: gh run watch 18842`. A board with a
  task in progress shows `working`, and one that says it is idle shows `idle`.

A session that two or three sources list shows one row, with the name of the store when the store
has it. The row takes the strongest state in this order: `dead`, `needs you`, `unsure`,
`waiting`, `working`, `may wait`, `quiet`, `idle`, `stale`. A session that only `claude agents` lists
and that has no name shows the first 8 characters of its id, and `?` as its age.

A store session of vendor `claude` that reads `working` shows `? unsure` when two whole reads of
`claude agents` in a row do not list its id. Its card has the line
`store: working · not in claude agents`, so both sources show and the board does not guess which
is right. A read counts as whole when it does not fail, its output is not cut, and it lists at most
200 sessions; any other read starts the count again. This session and the sessions of other
vendors never show `unsure`.

### Fix

The tab starts with a Fix block when a commit, a push, a CI watch or a test run failed in this
session or in another board of this machine, or when a session waits for you. A blocked session
shows with what it waits for and its open button. Each failure shows its session, kind and age.
A failure of another session adds the line `the command stays in <name>`. A failure that passed
again shows dim for one hour.

Fix shows at most 6 failures: failed ones first, then those that passed again, newest first. A
button holds the rest with its counts, such as `[ +2 more · 2 passed again ]`. A press shows
every failure and a `[ hide ]` button. The cap never hides a blocked session, and the head of
the block keeps the full counts.

### Usage

The Usage block comes after Fix and For you, above Sessions, so the verdict keeps its place near
the top however many sessions run. Every board merges its own 5-hour and 7-day readings into the
usage snapshot file, so an idle session still shows the readings of the sessions that work. The
tab reads the file at most every 15 seconds while it draws. A capture from the tests, docked at 41
columns:

```text
Usage  ✓ 5h on track · reading 1m old
5h 70% · +12%/h · ~97% at reset 2h
7d 31% · +0.3%/h · ~54% at reset 3d
```

The head gives the verdict of the 5-hour window and the age of the newest reading:

| Verdict            | Rule                                                       |
| ------------------ | ---------------------------------------------------------- |
| `✓ 5h on track`    | the projection at the reset is 90 to 100 percent           |
| `◆ 5h too fast`    | the window fills before its reset; the head names the time |
| `○ 5h slow`        | the projection at the reset is below 90 percent            |
| `○ 5h no pace yet` | the readings give no rate yet                              |

- Each row gives the used percent, the burn per hour and the projection at the reset. The burn is
  the rise over the last 60 minutes when the readings span 15 minutes, else the window average.
  The average needs 30 minutes of a 5-hour window and one day of the 7-day window.
- A slow 5h row names the unused share, such as `11% unused at reset 2h`. A too fast 5h row
  names the wait after the window is full, such as `waits 1h`. A row with no rate yet shows the
  used percent and the time to the reset, such as `5h 5% · reset in 4h`.
- A 7-day window that fills before its reset joins the head as `7d too fast`, with the
  `◆` mark.
- When both windows rose over readings that span 30 minutes or more in the current 5-hour
  window, a third row gives the 7d room: how many full 5-hour windows the 7-day window still
  holds, and the 7d share of one full 5-hour window, such as `7d room 5 × 5h · ~13% each`. The
  share is the 7d rise over the 5h rise times 100. The room is 100 less the 7d used percent, over
  the share, rounded down.
- A newest reading over 30 minutes old shows `○ reading 31m old · no verdict` in dim and the used
  percents with the clock time of that reading, such as `5h 62% · 7d 31% at 15:29`.
- With no file, or a file with no valid window, the block shows `○ no reading yet` and the line
  `limits show after the first reply`.
- When the tab is taller than its pane, the window rows and the room row fold into one button,
  such as `[ 5h 70% · 7d 31% ]`. A press opens them, and the `[ hide ]` button under them folds
  them again. When the folded tab is still too tall, its first row says how many rows do not fit,
  such as `28 rows do not fit`, and the pane scrolls.
- An inline tab draws the block in one row when it fits, such as
  `Usage  ✓ 5h on track · 5h 70% +12%/h ~97% · 7d 31% +0.3%/h ~54% · 1m`.

### States

The tab derives the state of a session of the store in this order:

| State       | Rule                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------- |
| `dead`      | `/proc/<pid>/stat` is missing, or its start differs from `pid_start`                      |
| `stale`     | `updated_at` is 2 hours old or more, or more than 5 minutes in the future (`clock ahead`) |
| `needs you` | `state` is `needs-you`                                                                    |
| `working`   | `state` is `working` and `updated_at` is under 15 minutes old                             |
| `quiet`     | anything else                                                                             |

When `/proc/self/stat` cannot be read, the tab has no process check. No row shows dead, and
the tab says once: `No process check on this system; a session that ended shows as stale.`

| State of the tab                     | The tab shows                                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| The setting `store` is not set       | `No store folder is set.` and the option to set, or the sessions of STEER-IT       |
| The setting `store` is not usable    | `The handily-board option store in /config is not usable:` and the reason          |
| The first read has not answered      | `Reading the store…`                                                               |
| The folder is missing                | `The store folder is missing:`, the folder and `retry in 15s`                      |
| The store holds no file              | `No session has written to the store.` and `No ask is open.`                       |
| A read failed after a good read      | `The store was not read:`, the reason, and `Showing the read of 2m ago.`, rows dim |
| No terminal, such as the desktop app | `The store is read only in a terminal session.`                                    |

## Settings

| `userConfig` `mode` | Effect                                                                |
| ------------------- | --------------------------------------------------------------------- |
| `off`               | The board opens only on `/board` or `/board machine`                  |
| `toggle` (default)  | As `off`, and `/board` on a shown `this session` tab closes the board |
| `always`            | The board opens when the session starts                               |

- With `always`, the mod opens the board without your input. Claude Code places such a pane only
  from 144 columns, or 110 once you opened it before. Below that, the board waits undrawn, and the
  mod shows one toast: `Board waits for a wider terminal. Run /board to open it here.`

| `userConfig` `statusLine` | Effect                                                |
| ------------------------- | ----------------------------------------------------- |
| `attention` (default)     | The status line names a wait, as The status line says |
| `off`                     | The board never sets a status line                    |

- When the mod loads, it refuses any other `statusLine` value by name, for example
  `handily-board: userConfig statusLine is "sometimes"; set it to attention or off in /config.`

| `userConfig` `band` | Effect                                                         |
| ------------------- | -------------------------------------------------------------- |
| `on` (default)      | The band above the prompt shows, as The task band section says |
| `off`               | The board draws no band                                        |

- When the mod loads, it refuses any other `band` value by name.

| `userConfig` `taskButtons` | Effect                                                              |
| -------------------------- | ------------------------------------------------------------------- |
| `opened` (default)         | `[ rm ]` shows only in an opened task, and the tab has no add field |
| `row`                      | Each task row ends with `[ rm ]`, and the tab has the add field     |

- When the mod loads, it refuses any other `taskButtons` value by name.

| `userConfig` `store` | Effect                                                         |
| -------------------- | -------------------------------------------------------------- |
| not set (default)    | The this machine tab names the option to set and reads nothing |
| an absolute path     | The this machine tab reads the session store in that folder    |
| `~/` and a path      | As an absolute path, from the folder in `HOME`                 |

- The tab refuses by name a relative path, a control character or a line break, and a path of
  more than 4096 characters, and says what is wrong.

| `userConfig` `answerWindow` | Effect                                                                       |
| --------------------------- | ---------------------------------------------------------------------------- |
| not set (default)           | Every session shows the ask options read only                                |
| a session name              | The session whose store file has this `name` fills the prompt box on a press |

### Glyphs

The marks of the board follow the setting Glyphs of the bundle `handily`. The board has no
setting of its own. The captures in this file show the plain marks.

| Glyphs value      | Where                                       | Marks               |
| ----------------- | ------------------------------------------- | ------------------- |
| `plain` (default) | every surface                               | `▶ ✓ ○ ■ ◆`         |
| `nerd`            | a terminal                                  | the Nerd Font icons |
| `nerd`            | the desktop app, a session with no terminal | `▶ ✓ ○ ■ ◆`, plain  |

- The panes, the band, the plan line and the task rows in the transcript draw by the surface
  they draw on. The status line and `/board stats` draw plain when the session has no terminal.
  A toast follows the setting on every surface.
- Without the bundle `handily`, or with a stored value other than `plain` or `nerd`, the board
  draws plain.
- The board reads the setting when the session starts and after a change of it in `/config`. An
  open pane then draws again.
- Each icon takes the place of one mark, so every line keeps its width.
- These marks are the same in both sets: the running call mark `▸`, the progress bar `▰ ▱`, the
  gauges, the gate strip cells `▮ ▯ ╳`, the lane cells `━ ·`, the rules `─` and the row bullet
  `●`.

### Palette

The section titles, the gauge fill and the rules follow the setting Palette of the bundle `handily`.
With `catppuccin-mocha` on a dark theme or the theme `auto`, they draw the Catppuccin Mocha
colours, such as `#cba6f7` for the Session title. With `theme`, on a light theme, on an ANSI
theme, on a theme that the board cannot read, and on the desktop app, they draw the theme keys.
States keep the theme keys in every palette: done, failed, waits, denied, high gauges and the
git letters. `/handily palette` lists each role. The board reads the setting when the session
starts and after a change of it or of the theme in `/config`.

## Lifetime

- The list and the tool calls live in `$.state`, so they survive a hot reload of the mod.
- Your words in the chat and the commands that you ran, which `task_close` checks, also survive it.
- The figures of the Session line and of its details live in memory. A hot reload or a new
  process asks `$.session.usage()` again at session start, and counts the compactions and the
  last turn from zero. `/clear` and a resume empty them, because each starts a new session id.
  The permission checks stay until `/clear`.
- `/clear` ends the session with the reason `clear`. The list of the main loop, the lists of all
  subagents, the findings and the tool calls reset.
- Each end of the session, `/clear` and a resume included, clears the agent rows.
- The board draws again at each change and at each tool call. While a turn or an agent runs, and
  for 70 seconds after the last change, it also draws every 10 seconds. After that, it draws when
  the shown time of a task in progress changes, every 10 seconds while a question of another
  session is younger than one minute, and at least about once a minute. So a session at rest draws
  about once a minute and not 6 times. The `this machine` tab draws every 10 seconds as before.
  The board still reads the other sessions every 10 seconds (handily-evtoev).

## Develop

```sh
claude --plugin-dir mods
claude plugin test mods/handily-board
```

`board` depends on `workitems`, so load the `mods` folder. The tests replace `workitems` with an
inline fake. `[ file ]` needs the `$.workitems.create` of workitems at this version or later.
