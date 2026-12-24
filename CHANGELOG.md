# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each mod has its own version in
its `plugin.json` and follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## handily-board 0.79.3 - 2026-12-24

A click on a button of the board now counts when the mouse moves a little.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **A click on a board button counts when the mouse moves by a cell.** Claude Code drops such a
  click. In the terminal, the board now hears the mouse itself on each button with brackets, such as
  `[ yes ]`, on the this session tab and the this machine tab. The click counts when the mouse
  button goes down and comes up on the same board button. A name or a title that you can press has no
  brackets, so there you still hold the mouse still. (handily-vvqaou)

## handily-simple-view 0.18.4 - 2026-12-24

The simple view does less work when you press a button on a tool row.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **handily-simple-view does less work when you press a button on a tool row.** A press on `more`
  or `copy` draws only the pressed row again, and the row whose call was in the `call` tab before.
  Before this change, each press drew every tool row on the screen that has a button. The screen
  looks the same. (handily-pqbc6r)

## handily-board 0.79.2 - 2026-12-24

The board does less work in an open session when many old board files exist.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Changed

- **Old board files no longer slow down each open session.** The board listed the whole folder of the
  board files every 5 seconds, and that took longer with each session that you ever started. Now it
  lists the folder when a session starts or comes back, and at least once a minute. A new status of
  another session shows as fast as before. A session that still runs an older version of the board,
  or an older Claude Code such as 2.1.332, can show up to a minute later when it comes back after
  three silent minutes. The board also keeps a bounded number of rows about agents and presses in a
  long session. (handily-pqbc6r)

## handily-reply-view 0.40.2 - 2026-12-24

The reply view does less work while a reply streams and when you press a button.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **handily-reply-view does less work while a reply streams and when you press a button.** In the
  fullscreen layout, the finished parts of the reply no longer draw again each time only the line
  count of the spinner changes. A press on a fold draws only its own answer again, not every answer
  on the screen. An answer reads its kept folds only after a press on that answer, and a table draws
  with fewer elements. The screen looks the same. If you load this version into an open session, the
  answers and code blocks that you opened before fold once. Press the button to open them again.
  (handily-pqbc6r)

## handily-board 0.79.1 - 2026-12-24

The keyboard focus stays on two more fold buttons of the board.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The keyboard focus stays on `+N more for you` and `+N ended` after you press them.** After
  Enter on `+N more for you`, the focus went to a question of the longer list, so a second Enter
  opened that question. The same happened with `+N ended` where the agents show as cards. Now a
  second Enter folds the list again. (handily-5xhcj7)

## handily-workitems 0.10.0 - 2026-12-24

The writes of your own CLI adapter count as tracker writes.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Added

- **handily-quiet-items draws a short row for a write of your CLI adapter.**
  `$.workitems.classify` reads the `adapterWrites` of the snapshot. So a command that runs the
  adapter command with one of its write verbs is a write with the tracker `adapter`. The parser
  refusals hold for it, and handily-item-toasts uses the same rule. (handily-vdzt)

## handily-quiet-items 0.5.1 - 2026-12-24

The code of the mod needs less memory. With handily-workitems 0.10.0 the mod also draws a short row
for a write of your CLI adapter, and the README now describes it.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)

## handily 0.12.1 - 2026-12-24

The code of the mod needs less memory, and the text of the palette setting names the theme `auto`.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)
- **The text of the palette setting in `/config` names the theme `auto`.** The fixed colours from
  Catppuccin are for dark themes and for the theme `auto`. (handily-90dcn)

## handily-filetree 0.16.2 - 2026-12-24

The code of the mod needs less memory. Nothing on the screen changes.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)

## handily-item-toasts 0.8.1 - 2026-12-24

The code of the mod needs less memory. Nothing on the screen changes.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)

## handily-reply-view 0.40.1 - 2026-12-24

The code of the mod needs less memory. Nothing on the screen changes.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)

## handily-simple-view 0.18.3 - 2026-12-24

The code of the mod needs less memory. Nothing on the screen changes.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)

## handily-tests 0.2.3 - 2026-12-24

The code of the mod needs less memory. Nothing on the screen changes.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The code of this mod needs less memory.** Special signs in its code files made Claude Code keep
  those files with two bytes for each character. The files now hold the codes of the signs, and the
  screen shows the same signs as before. The change to all mods together saves about 2 MB for each
  session. (handily-aybvii)

## handily-board 0.79.0 - 2026-12-24

The board is calmer: it shows five open tasks, has less to press and draws less often at rest. To
get the row buttons and the add field back, set `taskButtons` to `row`.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Changed

- **The board is calmer and has less to press.** A task row no longer ends with `[ rm ]`, and the
  `Add a task` field is gone. To add or remove a task, ask Claude in the chat, type `/board add` or
  `/board rm`, or open the row: `[ rm ]` is there. To bring both back, set `taskButtons` to `row`
  in `/config`. With more than six open tasks, the board shows five and a button such as
  `+4 more`. Tasks in progress and questions for you do not go behind it. (handily-evtoev)
- **A session at rest draws its board about once a minute, not every 10 seconds.** While Claude or
  an agent works, the board draws as often as before. (handily-evtoev)

### Fixed

- **The keyboard focus stays on `all N open` and `+N more agents` after you press them.** After
  Enter on one of these buttons, the focus went to a row of the longer list. A second Enter then
  pressed the button of that row, such as `add` on a tracker item. Now a second Enter folds the
  list again. (handily-evtoev)
- **The code of the board needs less memory.** Special signs in its code files made Claude Code
  keep those files with two bytes for each character. The files now hold the codes of the signs,
  and the screen shows the same signs as before. (handily-aybvii)

## handily-reply-view 0.40.0 - 2026-12-23

A reply shows part by part while Claude writes it, and the buttons of old replies no longer keep
their text in memory. To get the old way back, set `streaming` to `held`.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Changed

- **The reply view shows each finished part of a reply while Claude still writes it.** A heading,
  a paragraph, a list, a table, a code block or a diagram shows once, at its end, in its final
  layout. With all handily mods the first text of an answer of 62 lines now shows after about 80
  ms, before after about 660 ms (medians of 12 answers on one machine). Each such answer needs
  about 245 ms of processor time, before about 225 ms. The new value `parts` of the `streaming`
  setting is the default. (handily-pqbc6r)
- **To get the old way back, set `streaming` to `held`.** The reply then shows once, at its end.
  The value `live` streams the reply as Claude Code draws it. (handily-pqbc6r)
- **A line on the screen does not change later.** Only the fold row after 30 lines counts on. The
  buttons work while the reply grows, and a reply that you open stays open at its end.
  `/replies less` folds it. A reply over 60,000 characters shows its parts, and at its end Claude
  Code draws it. (handily-pqbc6r)
- **One form keeps its brackets.** No raw text shows, with one exception: a link by reference, such
  as `[docs][d]`, stays as written when its definition is not above it. With `held` and `live` it
  draws as a link, also with its definition below it, except for three rare forms of a definition:
  an address on the next line, and an escaped quote or bracket in the title or the label.
  (handily-pqbc6r)
- **The line of a definition shows.** On the terminal a definition such as
  `[d]: https://example.com` shows as its own line, so a list of sources keeps its addresses. Two
  rare forms still lose their address: a definition right after a task box, and a label over two
  lines. (handily-pqbc6r)

### Fixed

- **The buttons of old replies no longer keep the text of those replies in memory.** Each reply
  button held its whole text for the life of the session. Now all buttons share one function that
  holds no text. A press asks the row to draw again and takes the text from it, so an old reply
  still copies its own text. When the row is gone, a toast says so and nothing is copied.
  This does not solve all of the memory. In a test on one machine, with all handily mods and a
  small memory limit, a session went from 104 MB at 10 answers to 203 MB at 960 answers before.
  Now it goes from 105 MB to 144 MB. Claude Code with no mod goes from 39 MB to 62 MB. So all
  handily mods together still need about 80 MB more than Claude Code alone after 960 answers, and
  about 66 MB of that are there after 10 answers. (handily-pqbc6r)

## handily-simple-view 0.18.2 - 2026-12-23

The buttons of old tool calls no longer keep their text in memory.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **The buttons of old tool calls no longer keep the text of those calls in memory.** Each
  `[ more ]` and `[ copy ]` of a tool call held its whole text for the life of the session. Now all
  buttons share one function that holds no text. A press takes the text from the row. When the row
  is gone, a toast says so and nothing is copied. The notes of handily-reply-view 0.40.0 give the
  measured memory of all handily mods together. (handily-pqbc6r)

## handily-board 0.78.3 - 2026-12-23

An idle session with the board uses much less processor time.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **An idle session with the board uses much less processor time.** Every redraw of the board also
  drew each tool row on the screen again, through every mod. Now a redraw draws only the board and
  the line above the prompt. With 40 tool rows on the screen, an idle session went from 9.4 to 2.2
  percent of a processor core, measured over 57 seconds. A long session still becomes slower with
  each answer. That is a different cause, and this version does not change it. (handily-4aybeg)

## handily-reply-view 0.39.2 - 2026-12-23

A streamed reply uses much less processor time.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **A streamed reply uses much less processor time.** The reply view drew each reply on the screen
  again at each new line of a streamed reply. It now draws only the spinner line again. In a scripted
  session of 210 seconds with all handily mods, the mods used 63 percent of one processor core before
  and 12 percent after. Longer sessions were not measured. In the prompts tab, the time of the running
  prompt, such as `runs 3s`, now changes at the next tool call or at the end of the turn, not at each
  new line. (handily-pqbc6r)

## handily-board 0.78.2 - 2026-12-22

An answer that you press on the board leaves after the board shows `received`.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it.

### Fixed

- **An answer leaves after the board shows `received`.** Before, the board sent an answer to
  another session at the press and drew the row later, so on a slow machine the press looked lost.
  An answer to a task of its own session waited at most 2 seconds. Now both wait until the row is
  drawn. The wait ends early when you close the board or open another tab over it, and after 10
  seconds in any case. If the row needs longer than 10 seconds, the answer leaves before the row
  shows `received`. When you press the same task of another session in both tabs, only the first
  answer is sent. (handily-vhvilb)

## handily-board 0.78.1 - 2026-12-22

A closed task of another session shows the done sign.

To update, type `/plugin marketplace update niksavis` in one Claude Code session. Then type
`/reload-plugins` in every open session, or restart it. Every open session must update, because an
older board does not write how a task ended.

### Fixed

- **A closed task of another session shows the done sign, not the waiting sign.** In
  `For you in other sessions` and in `For you` of the `this machine` tab, every row had the yellow
  `◆`, also after the task was closed. Now a closed row shows `✓` in green with `done`, `answered`,
  `not needed` or `closed`, or `■ rejected`, and its buttons are gone. An open task keeps `◆` until
  you answer it. The head counts both, such as `◆ 1 open · ✓ 1 closed`. A closed row stays until your
  next prompt, at most 5 minutes after the last close or press. In your own list, an answer that was
  not sent now has `■`, not `✓`. (handily-9dy800)

## handily-board 0.78.0 - 2026-12-22

The board calls the command `steer-it` and names STEER-IT.

### Changed

- **The board calls STEER-IT by its new name.** STEER-IT was called steerly. The board now runs
  `steer-it needs --json`, opens and copies `steer-it attach`, and names STEER-IT in its texts, so
  it no longer needs the old command. When there is no `steer-it` on your `PATH`, the machine tab
  shows `No steer-it command. Install STEER-IT.`, and the block `For you in other sessions` shows
  only the tasks. Each release of STEER-IT has the command. A build from source from before
  2026-12-18 does not, so install the latest release. (handily-fyn46u)

## handily-board 0.77.4 - 2026-12-18

A task for you with a long title reaches the board.

### Fixed

- **A task for you with a title over 200 characters reaches the board.** `task_assign`
  refused such a title, so a long action never reached you. The board now cuts the title to 199
  characters and `…`, and shows the whole text under the task. The copied Markdown and the
  decision entry hold the whole text too. A title of more than 2000 characters, or a title with a
  line break, is still refused. Another board cannot answer such a task, because it shows only the
  cut title. (handily-dx866f)

## handily-board 0.77.3 - 2026-12-17

The machine tab shows a session that just opened a dialog at once.

### Fixed

- **The machine tab shows a new dialog at once.** The tab joined a new steerly list
  with an older list of `claude agents`, so a session that just opened a dialog could show `needs
  you` up to 15 seconds late. The tab now reads both lists together. (handily-gvy5e9)
- **The session rows stay when `claude agents` gives no list.** When that command hung
  or failed, its rows left both tabs, and an idle session could show `needs you`. The board now keeps
  the last list and adds one line with its age, such as `claude agents: last list 45s ago.` A
  session that steerly reports as answered leaves `needs you` in that time too. (handily-gvy5e9)
- **A used percent above 100 is stored as 100.** The usage snapshot refused such a
  value, so the window kept its old percent and looked old. A stored value above 100 is also read
  as 100. (handily-bbfgx5)

## handily-board 0.77.2 - 2026-12-16

`For you` lists no idle session that asks nothing, and its head line fits a narrow pane.

### Fixed

- **An idle session that asks nothing is no longer listed under `For you`.** Claude
  Code marks a background session as blocked after many turns that only end in text, and the board
  listed it with `your next message`. Such a session now shows as `idle` under `Other sessions` and
  on the machine tab. A session with an open dialog, a reason to wait or a task for you stays
  listed. (handily-q3l706)
- **The head line of `For you` fits the pane.** With open tasks, closed tasks to send
  and tasks in other sessions, the line was 51 columns wide and did not fit a pane of 42 or 50
  columns. It now says `1 elsewhere` or `1 other` in a narrow pane. (handily-toam9n)
- **A decision holds the time of your press.** The board stored the time of its last
  draw for an option, an answer, a rejection and a done task. On a slow or idle session that time
  was many seconds too early. (handily-s7puxw)

## handily-board 0.77.1 - 2026-12-16

A first press can no longer answer another task on the place of your last press in the cases that
0.76.2 named as known.

### Fixed

- **An old refusal no longer lets a task answer on a pressed place.** A task that refused a press
  earlier could take the place of your last press, and the first press on it counted. Now only a
  refusal after that press counts. (handily-fwkt.8.39755)
- **A press on an answered or closed task counts for its place.** Another task that comes there
  within 30 seconds refuses its first press. This also holds for `[ reopen ]` and `[ undo ]`.
  (handily-fwkt.8.39755)
- **A press on a closed task of another session no longer says `press again`.** The row says
  `closed`, and no later press could answer it. (handily-fwkt.8.39755)

## handily-board 0.77.0 - 2026-12-16

The board names the session that asks, and one press takes you to its prompt box.

### Added

- **`open dev, fill go` for an approval in another session.** One press opens the Herdr tab of the
  session and puts the approval text in its prompt box. You read it there and press Enter. No press
  approves by itself. The row shows the full text before the press and the result after it. A draft
  in that prompt box stays as it is. Both sessions need this version. (handily-fwkt.8.39503)

### Changed

- **`session dev asks` names the session.** The rows of other sessions and the band use these words.
  A long name goes on to the next line and is never cut. (handily-fwkt.8.39503)

## handily-board 0.76.5 - 2026-12-16

One short reply answers only the one decision that was open when you sent it.

### Fixed

- **One `go` for two open decisions never counts later.** When you typed `go` while two decide tasks
  were open and Claude then closed one of them, the old `go` could still approve the other one. Now
  a short reply counts only for a task that was your one open decision when you sent it. To answer
  one of several, press its option or type `task 1 go`. After `/board reopen`, an old `go` also
  no longer counts. (handily-mk07xa)
- **`task 1 go` chooses an option such as `go: land this key`.** The short word before the first colon
  now counts after a task number too. `task 1 go...` chooses nothing. (handily-mk07xa)
- **The board no longer offers `[ close as go ]` for `do not go`.** The question `answered in chat?`
  shows only when your whole prompt is an option. (handily-mk07xa)

## handily-board 0.76.4 - 2026-12-16

An option of a decide task counts as chosen only when your whole reply is that option.

### Fixed

- **An option counts as chosen only when your whole reply is that option.** Before, `hold on for now`
  could choose the option `no`, and `do not go` could choose `go`. Now your whole prompt must be the
  number, the full text or the short word of the option before its first colon, or `go`, `yes` or
  `ok` for the recommended option. Case and one final `.` or `!` do not count. (handily-feasvo)
- **Three reply forms no longer choose an option.** They are a sentence that holds the option, such
  as `Take SQLite for now`, one word quoted from such a sentence, and the title with the option,
  such as `Merge the lane: go`. The task still closes with your words, and Claude reads them. For
  an approval Claude asks again. (handily-feasvo)

### Known cases

- **One `go` for two open decisions can count later.** When you type `go` while two decide tasks are
  open, Claude must ask you which one you mean. When Claude then closes one of them as not needed,
  the old `go` can still choose the option `go` of the other one. Earlier versions do the same for
  an option that is exactly `go`. (handily-mk07xa)

## handily-board 0.76.3 - 2026-12-16

Your own words close a decide task, and a short pane draws faster.

### Fixed

- **Claude can close a decide task with your own words.** When you answered in the chat and named no
  option, `task_close` refused, and the task stayed open on the board. Now the words are stored and
  shown as the answer. No option counts as chosen. When the task asks for an approval, Claude tells
  you that nothing is approved yet and gives you the text that approves. (handily-yv34jx)
- **A short tasks pane draws faster.** When the rows did not fit the height of the pane, the board
  drew the pane up to 16 times for one picture. Now it draws the pane at most 8 times, and the
  picture is the same. (handily-4jvjih)

### Known cases

- **A short option can match inside a longer word.** When you type `hold on for now`, Claude can
  close a task with the option `no`, because the word `now` holds it. 0.76.2 does the same.
  (handily-feasvo)

## handily-board 0.76.2 - 2026-12-16

A press on a task that just moved, or on the place of your last press, sends nothing and says so.

### Fixed

- **A press on a task that just moved answers nothing.** When Claude closed a task, the tasks under
  it moved up, and a click on its way could answer the wrong task. For 700 ms after a move, or after
  a change of the digit key, the board now sends nothing. The row says
  `moved, not sent, press again`. On a machine under heavy load the row can say it some seconds
  later, and a toast says it first. (handily-6p5bcy)
- **Another task that comes to the place of your last press refuses its first press.** This holds
  for 30 seconds or until your next typed prompt, also for the digit key, and the row says so. The
  tasks of this session also keep their rows and digit keys. A pressed task of another session keeps
  its place until your next typed prompt, at most 5 minutes. (handily-6p5bcy)
- **A failed send keeps the height of its row and says `not sent`.** In a narrow pane the reason
  made the row grow, and the machine pane said `answered`. (handily-6p5bcy)
- **`+N more for you` works again after a press on a task of another session.** (handily-6p5bcy)

### Known cases

- **A press can still answer the wrong task in this order.** You press a task that just moved, and it
  refuses. You press the task next to it, and that answer goes out. Then the list moves once more,
  and the first task comes to the place of your last press. One more press there answers the first
  task. 0.76.1 does the same. (handily-fwkt.8.39755)
- **A press on a task that you already answered does not protect its place.** Another task that comes
  there can take the next press. 0.76.1 does the same. (handily-fwkt.8.39755)
- **A task that Claude closed can ask for another press.** The toast says `press again`, but the row
  says `closed` and takes no answer. (handily-fwkt.8.39755)

## handily-board 0.76.1 - 2026-12-15

A second press on the same place never answers the next task.

### Fixed

- **A repeated press never answers the next task.** After a press the next task moved to the same
  place, so a second press on a slow machine answered it. A pressed task now keeps its place, its
  height and its digit key until you type your next prompt. Its buttons do nothing, and its row says
  `received`, then `sent`. A pressed task of another session keeps its place until 30 seconds after
  your last press. (handily-mootyl)

## handily-board 0.76.0 - 2026-12-15

You can answer a task for you in the chat, and a pressed answer comes from the board.

### Added

- **You can answer a task for you in the chat.** A prompt such as `task 10 go` or
  `task 10 use the old port` closes the open task 10 at once and stores your text as the answer,
  also when the board does not react. (handily-w92a4b)

### Changed

- **A pressed answer reaches Claude as a message of the board, not as your prompt.** A press on an
  option or on `[Send]` starts a turn while Claude is idle and enters the running turn while
  Claude works. A task with an option that starts with `go` still takes one press and sends your
  decision as your own prompt. When an answer cannot be sent, the row says when Claude sees it. (handily-4ohd9i)

## handily-board 0.75.0 - 2026-12-15

The board shows how many 5-hour windows the 7-day limit still holds.

### Added

- **The board shows the 7d room.** When the 5-hour and the 7-day windows both rose over 30
  minutes or more, the Usage block adds a row such as `7d room 5 × 5h · ~13% each`: how many
  full 5-hour windows the 7-day window still holds. The board file now carries `usage`, the
  verdict and projection of each window and the 7d room, for other sessions and scripts.
  (handily-8073bj)

## handily-board 0.74.2 - 2026-12-14

The board draws backslashes once and shows the text of a pasted prompt.

### Fixed

- **The board draws each backslash once.** A path such as `a\b.md` in the Log, a task or a
  card showed every backslash twice, on the terminal and in the desktop app. Control
  characters still show as `\u` codes. (handily-cymgo8)
- **The board Log shows the text of a pasted prompt.** A prompt that held a paste showed the
  paste tag of Claude Code in the Log, in place of its first line, on the terminal and in the
  desktop app. The Log now skips the tag lines. (handily-1n47q2)

## handily-simple-view 0.18.1 - 2026-12-14

simple-view writes no state while a row is drawn.

### Fixed

- **simple-view no longer writes state while a row is drawn.** Claude Code refused that write
  with `state.set: denied: it was made while ui.render is being dispatched`, and simple-view
  printed `no time for` in the transcript, for example after a long Poll call in Code Mode.
  simple-view now keeps a call that it does not hear in `tool.call` from the conversation: the
  response with its tool use starts the call, and its tool result ends it. Such a call is also kept
  in a headless session now, and `/simple show` prints its output as the text of its tool result.
  (handily-h8398x)

## handily-board 0.74.1 - 2026-12-13

The count of other sessions shows a plus past the board file cap.

### Fixed

- **The count of other sessions no longer looks exact when the board reads only part of
  them.** The board reads at most the 50 newest board files. When more fresh board files wait,
  the band row and the head of the tab block `For you in other sessions` show the count with
  a plus, such as `◆ 50+`. Under the cap the count stays exact. (handily-cjygqj)

## handily-board 0.74.0 - 2026-12-12

The band shows the tasks and waits for you of other sessions.

### Added

- **The board band shows the tasks and waits for you of other sessions.** While the `this
  session` tab is not shown, the first band row counts the open tasks for you of other sessions
  and the sessions that wait for you, names the oldest, and opens the tab with `[ board ]`. The
  row only shows and opens. (handily-c8t3l2)

## handily-simple-view 0.18.0 - 2026-12-12

A failed call with no error text names the file that took its output.

### Added

- **simple-view names the file that took the output of a failed call.** When a failed `Bash`
  call has no error text and the last segment of its command sends its output to a named file
  with one plain `>` or `>>`, the line under the row reads `output went to cl-test.log` in
  place of `no output`, or `no error text · output went to cl-test.log`. (handily-7cq9mm)

### Fixed

- **`/simple show N` keeps a call that a plugin before simple-view answers itself.** Such a
  plugin is a `prepend` plugin, managed by an administrator, or a `user` plugin listed before
  simple-view. simple-view keeps the call from its row, and its time runs from the first running
  draw to the first draw after it is done, so it can be late by one draw. (handily-fwkt.8.25)

## handily-board 0.73.0 - 2026-12-11

The history pane draws the remaining states of its design.

### Changed

- **The history pane draws the remaining states of its design.** During the first read, and when
  the history folder is refused or cannot be read, the pane shows the rows of this session from
  memory. Each read problem takes its own line with a mark, and a failed write of this session is
  named. An opened row names the reason of each missing value. From 76 to 115 columns the tests
  column shows passed of total, and from 116 columns the footer names `/board`. (handily-2f4wd2)

## handily-simple-view 0.17.0 - 2026-12-11

Read, Grep and Glob rows open in the call tab.

### Added

- **Read, Grep and Glob rows open in the call tab.** These rows now have `more` and `copy`, as a
  `Bash` row has. A `Read` shows its lines with line numbers, or as markdown or JSON by the file.
  A `Grep` with content shows in the grep format with the pattern marked. A `Glob` lists one path
  per line. (handily-cpt5jv)

## handily-board 0.72.0 - 2026-12-11

The board file has its own folder, a published format and a tool that reads it.

### Changed

- **The board file moved and has a published format.** Each board now writes its board file to
  `handily/boards` in the state folder, not `handily-board/boards`. The file names its `writer`,
  `vendor`, `heartbeat_s` and `ended_at`. The README of handily-board lists each field and the
  liveness rule: live, stale or ended. The new tool `board_read` returns the own board from memory,
  or every board file with its liveness, and names each refused file. An older board reads no file
  of this version, so update every session. (handily-zepp39)

## handily-simple-view 0.16.2 - 2026-12-11

simple-view counts every tool call that runs at the same time and keeps its miss note out of the transcript.

### Fixed

- **simple-view counts every call that runs at the same time.** Several tool calls of one REPL
  script no longer race on the kept count, so `/simple show` numbers each of them, and the miss
  note goes to the debug log, not to the transcript. (handily-l9r2un)

## handily-board 0.71.0 - 2026-12-11

The Session section shows when the prompt cache has probably expired.

### Added

- **The board shows when the prompt cache has probably expired.** The Session section adds a row
  such as `cache likely cold 12m · next send writes ~301k` once the lifetime of the last main-loop
  cache write has passed: one hour or five minutes, as the reply reported it. A session that wrote
  no cache shows no row. (handily-s6fav)

## handily-board 0.70.2 - 2026-12-11

The Usage block of the this machine tab comes before Sessions, so the 5-hour verdict stays in view.

### Changed

- **The Usage block of the this machine tab comes before Sessions.** The person reads the 5-hour
  verdict to pace the day, so it keeps a fixed place under Fix and For you. Before, many session
  cards pushed a last Usage block out of a 120 by 48 window. (handily-q9twxj)

## handily-board 0.70.1 - 2026-12-11

The Fix block shows at most 6 failures, so the Usage block stays in the pane.

### Fixed

- **The Fix block shows at most 6 failures.** Failed ones come first, then those that passed
  again, newest first, and one button holds the rest with its counts. Before, a machine with
  many recent results filled the this machine tab and pushed the Usage block out of the pane. A
  blocked session always shows. (handily-p2ty6j)

## handily-board 0.70.0 - 2026-12-11

The Usage block shows the verdict of the 5-hour window and folds its rows when the tab is too tall.

### Added

- **The Usage block shows the verdict of the 5-hour window.** The head reads on track, too fast
  with the time to full, slow, or no pace yet, and a 7-day window that fills first joins it as 7d
  too fast. A slow row names the unused share and a too fast row the wait. With no reading the
  block says no reading yet, and an old reading shows the clock time of its numbers. When the tab
  is taller than its pane, the two window rows fold into one button, and an inline tab draws the
  block in one row. (handily-cdvhli)

## handily-board 0.69.0 - 2026-12-11

The this machine tab shows a Usage block from the usage snapshot file.

### Added

- **The this machine tab shows a Usage block from the usage snapshot file.** It reads the file
  that every board writes, at most every 15 seconds, and shows the age of the newest reading and,
  for the 5-hour and the 7-day window, the used percent, the burn per hour and the projection at
  the reset, or the time to full when the window fills first. A reading over 30 minutes old shows
  its age and the used percents only. (handily-lks4a8)

## handily-board 0.68.1 - 2026-12-11

A task for you from another session stays in view on a short pane.

### Fixed

- **A task for you from another session stays in view on a short pane.** With many open tasks of
  its own, the board pushed `For you in other sessions` below the bottom of a short pane, such as
  a pane of 32 rows with 7 open decide tasks. Now `For you` shows fewer of its own tasks before
  the bottom is cut, its head counts the tasks of other sessions, such as
  `For you  ◆ 7 open · 1 in other sessions`, and the newest task of other sessions comes first.
  (handily-sosrmr)

## handily-board 0.68.0 - 2026-12-11

A working Claude session that claude agents no longer lists shows unsure.

### Added

- **A working Claude session that `claude agents` no longer lists shows `? unsure`.** When two
  whole reads of `claude agents` in a row miss a store session of vendor `claude` that reads
  `working`, the Sessions block shows it as `unsure` with the line
  `store: working · not in claude agents`. The fold never hides it. (handily-sfuaem.86008)

## handily-board 0.67.0 - 2026-12-11

The Sessions block shows one row per session from the store, claude agents and the shared board files.

### Added

- **The Sessions block of the board shows every session that the store, `claude agents` or a
  shared board file lists, in one row each.** A session listed by more than one source takes the
  strongest state. The new states `waiting`, with an `on:` line, and `idle` have their own words,
  and the fold counts them. (handily-sfuaem.76934)

## handily-board 0.66.0 - 2026-12-10

An open store ask shows once, in For you.

### Changed

- **board: an open store ask shows in For you, not in the Sessions rows.** The machine tab draws
  each open ask once, in the For you block with its record id, question and answer buttons. The
  Sessions block counts and lists only sessions. A closed ask stays dim in the Sessions rows.
  (handily-sfuaem.21278)

## handily-board 0.65.0 - 2026-12-10

The machine tab shows the failures and the open tasks of all sessions, and the usage snapshot takes
a manual weekly reset.

### Added

- **board: the machine tab shows the failures of this session in a Fix block.** A shell call
  that runs a commit, a push, a CI watch or a test run and fails shows as one row with its kind
  and age, at the top of the machine tab. A later call of the same kind that passes marks it
  passed again for 1 hour. A session that needs the person heads the block with what it waits
  for and a key from 6 to 9 that opens it. A failure of another session shows with its kind and
  age; its command stays in that session. (handily-4rcc91)
- **board: each session keeps its shared board file fresh while it lives.** The board writes the
  file every 60 seconds even with no open task, with the state of the session (working, waiting or
  idle), the kind of background work it waits on, and the kind and times of its failures. No
  command text enters the file. (handily-h409bl)
- **board: the machine tab shows a For you block.** It lists the open tasks of this session and
  of other sessions, newest first, with the session, kind and age. A recommended option gets the
  next free key from 6 to 9 after the Fix block. A task that only its own session may answer gets
  no key and no button. (handily-g1g9v5)

### Fixed

- **board: the usage snapshot takes a manual weekly reset.** A seven_day reading at most 10
  percent that is at least 50 points below the stored one starts a new window with `reset_at`. A
  later reading 50 points or more higher in that cycle is dropped as a lagging session. The rule
  matches the orch writer. (handily-33msdz)

## handily-board 0.64.1 - 2026-12-10

An opened task for you can be copied whole.

### Fixed

- **An opened task for you can be copied whole.** The `[ copy ]` button of 0.64.0 was drawn only
  on tasks in Tasks, and a task for you never shows there, so the commands, the options and the
  script were never copied. An opened open task under For you now has a `[ copy ]` button beside
  its `asked` line that puts the task on the clipboard as Markdown: the commands in one `sh`
  block, the script in a second one and the options as a numbered list. (handily-8t2ynr)

## handily-board 0.64.0 - 2026-12-10

The board copies an opened task as Markdown.

### Added

- **The board copies an opened task as Markdown.** An opened task row has a `[ copy ]` button.
  It puts the title, the status and the clock on the clipboard, then the commands and the
  script of a do task in `sh` code blocks and the options of a decide task as a list. A failed
  copy shows a toast that names the reason. (handily-tzqb8p)

### Changed

- **A refused task close names the way out.** When the person answered a task in their own words,
  such as "yes, i approve", `task_close` still refuses to close it, for every task kind. The
  refusal now tells Claude not to try again with other words, to ask the person for
  `/board pick N K`, `/board answer N` or `/board done N`, or to close it with `not_needed`.
  (handily-tbbz4w)
- **A refused close offers the option that Claude tried.** When Claude closes a task that
  approves an action with words that do not hold the option, the refusal now offers the press and
  the approval text of that option, not of the recommended one. (handily-fycw6l)
- **task_assign refuses options that differ only in case.** A decide task with options such as
  "Go" and "go" is refused, as an option given twice already was. A short reply of the person
  matches an option without case, so both options would match it. (handily-jas43e)
- **The approve wildcard check reads URLs.** A `*`, a glob bracket or a percent-encoded `*` in
  the path or the fragment of a URL now makes `task_assign` refuse the approve command. Only the
  query of a URL, from `?` to `#`, is still left out of the check. (handily-j4k3f2)

## handily-board 0.63.0 - 2026-12-09

A task can name the exact command, its target and its condition, and one press fills the approval.

### Added

- **A task can name the exact command, its target and its condition, and one press fills the
  approval.** Claude gives `approve` with `command`, `target` and `condition` on a decide task. The
  row shows "I approve: run the command in the target, once, after the condition." in full. A press
  on option 1 puts that text in your prompt box and sends nothing. You read it and press Enter.
  Wildcards, a second open task with the same approval and `/board pick` of option 1 are refused.
  (handily-f2rgrg)

### Changed

- **`/board pick` refuses an option that approves an action.** For a task with `approves` or
  `approve`, the command names the text to send, so the action is approved only by your own
  message. (handily-f2rgrg)

## handily-board 0.62.0 - 2026-12-04

One press and Enter answer a task that approves an action.

### Added

- **One press and Enter answer a task that approves an action.** The press puts your
  answer and the exact action in the prompt box and sends nothing. Enter sends it as your own
  message. (handily-228scs)

## handily-board 0.61.3 - 2026-12-04

A command that you ran still counts after a plugin reload.

### Fixed

- **A command that you ran still counts after a plugin reload.** The board keeps what you said and the
  commands that you ran with `!` when new plugin code loads. (handily-yer5hf)

## handily-board 0.61.2 - 2026-12-04

A choice pressed on another board counts as your answer.

### Fixed

- **A choice pressed on another board counts as your answer.** The session that asked takes it as your
  answer and goes on. It still approves no action. (handily-2l9wzn)

## handily-reply-view 0.39.1 - 2026-12-04

A flowchart parses faster.

### Fixed

- **A flowchart parses faster.** The reply view reads a long flowchart line with fewer steps, so a slow
  machine draws it sooner. (handily-lpc0kq)

## handily-board 0.61.1 - 2026-12-04

A press on a session goes to its open tab, and a working Codex or Copilot session reads as working.

### Fixed

- **A press on a session goes to its open Herdr tab.** The board opens a new tab only when no tab shows
  the session. (handily-5pjhgz)
- **A working Codex or Copilot session reads as working.** The board takes the state `working` from
  steerly. A state that it does not know shows as `may wait`, and the row stays. (handily-2j978t)

## handily-board 0.61.0 - 2026-12-04

The board shows the questions of background sessions with their options, and opens waiting dialogs.

### Added

- **Answer a waiting session from the board.** A press on a session that waits for you opens its real
  question or permission prompt over the board. You answer there, and the board comes back by itself.
  A session in another window shows where it is open. (handily-6pancn)
- **Questions of background sessions show as tasks.** When a background session asks a question, the
  question and its options show on every board, and one press answers it. Set `questions` to `dialog`
  in `/config` to keep the dialogs. (handily-6pancn)

## handily-board 0.60.0 - 2026-12-04

The board lists the other running sessions.

### Added

- **See every running session on one board.** Under the agents, the board lists the other running
  sessions with their name, state and current task. A click opens a background session in a new Herdr
  tab. (handily-o49th6)

## handily-board 0.59.0 - 2026-12-04

The board shows the sessions that wait for you and opens them.

### Added

- **Open a session that waits for you from one board.** The block `For you in other sessions` also
  shows each other session that steerly reports as waiting, such as at a permission prompt. Press its
  button or key, and a new Herdr tab opens the session, where you answer. Outside Herdr, the button
  copies the command. (handily-d5pcrw)

## handily-board 0.58.0 - 2026-12-04

A task tool answers with one short line, not with the whole board.

### Changed

- **A task tool answers with one short line.** `task_add`, `task_update`, `task_move`,
  `task_assign`, `task_close` and `task_keep_open` returned the whole board on each call. Now they
  return the changed task and the count of open tasks for you. `task_list` still returns the whole
  board. (handily-7bxy56)

## handily-board 0.57.2 - 2026-12-04

A session of an agent with a tools line starts sooner.

### Fixed

- **A session of an agent with a tools line starts about 56 seconds earlier.** Claude Code waits
  up to 8 seconds for each tool that such an agent does not get. The board now registers its 8
  tools at the same time, so the session waits once and not 8 times. (handily-eczqzu)

## handily-board 0.57.1 - 2026-12-04

The board shows every open task of eight other sessions, and the digit keys press their recommended
options.

### Added

- **Press the recommended option of another session with a digit key.** The keys `6` to `9` that your
  own tasks leave free go to the tasks in `For you in other sessions`. The button shows its key. A
  task that stays read-only has no key. (handily-wluv57)

### Changed

- **The board shows every open task of eight other sessions.** It hid the tasks after the tenth. Now
  it shows up to 160, and Tab scrolls to the last one. The README names the keys that answer a task
  of another session. (handily-92fe9o)

## handily-board 0.57.0 - 2026-12-04

You can answer the open tasks of every session on one board.

### Added

- **Answer the tasks of every session from one board.** The block `For you in other sessions` has a
  button for each option, a `done` button and an answer field. The answer goes to the session that
  asked. A task that names a push, a release, a delete, a permission, a goal or a rule stays
  read-only: answer it in its own session. (handily-s84gjh)

## handily-board 0.56.0 - 2026-12-04

One board shows what every session on this machine waits for.

### Added

- **The board shows the open tasks for you of every session.** The this session tab has a new
  read-only block, `For you in other sessions`, with the name of the session that asked. You answer
  a task in its own session. With one session the board looks as before. (handily-rsqa0k)
- **The board shows the agent sessions that wait for you, from steerly.** The this machine tab runs
  `steerly needs --json` while it is shown and adds the sessions of Claude Code, Codex and GitHub
  Copilot CLI that wait for you, also with no session store. steerly is optional. When it is missing
  or too old, the tab says so in one line and shows the rest as before. (handily-97qahr)

## handily-board 0.55.0 - 2026-12-03

A long answer to a task for you can be written in the prompt box.

### Added

- **An answer task on the board has a `write in prompt box` button.** It puts `/board answer N`
  and the typed text in the prompt box, where a long answer wraps and you can read and edit all of
  it. (handily-269q4g)

## handily-board 0.54.0 - 2026-12-03

An answer and a reject reason on the board can be longer.

### Changed

- **An answer and a reject reason on the board take up to 4000 characters and several lines.**
  Before, the limit was 1000 characters and one line. A closed answer draws each of its lines on
  its own row. (handily-htdnl7)

## handily-reply-view 0.39.0 - 2026-12-03

The diagram hint tells Claude how wide the reply is.

### Changed

- **The diagram hint names the width of the reply body.** With the `diagramHints` setting on, the
  hint of handily-reply-view ends with the body width of the last reply that it drew, so Claude
  can fit a diagram in it. The hint costs about 240 tokens for each prompt, before about 215.
  (handily-dig8k4)

## handily-board 0.53.0 - 2026-12-02

The board fits the pane height, and the checks counts row reads as a legend of the strip.

### Changed

- **The board fits the pane height.** When the board has more rows than the pane, it folds
  older Log rows, down to the newest one, and then open tracker items, down to one, until the
  rows fit. Done tasks and ended agents stay folded, a fold that you opened stays open, and rows
  that need you never fold. When the smallest board is still too tall, a dim first row says how
  many rows do not fit, such as `3 rows do not fit`. (handily-bxfx7w)
- **The checks counts row of the board reads as a legend of the strip.** Each count now starts
  with its strip mark, as `▮ 8 allowed · ▯ 16 asked · ╳ 1 denied`. When the row does not fit, as
  in a 30 column pane, the words `allowed` and `asked` drop and the word `denied` stays.
  (handily-eopbqn)

## handily-filetree 0.16.1 - 2026-12-02

The last turn label and the hint button match the view buttons, and a git status costs fewer
file reads.

### Fixed

- **The last turn label and the hint button follow the button keys.** The last turn label now
  reads `last turn (3 edits)` and `last turn (no edits)`. The hint button of an empty work
  view draws the label of the view button, with its key when the buttons show keys, such as
  `[ v: all files ]`. (handily-nx98jv)
- **A git status no longer reads every changed file.** The files tab stamped each changed file,
  up to 1,000, after every `git status` run. Now it stamps the changed files once, when a Bash
  run starts. In a repository with 1,000 changed files, the work view opens in less than half
  the time. An edit that a Bash run makes still shows in the work view. (handily-zcp1g1)

## handily-reply-view 0.38.0 - 2026-12-02

A long reply opens and folds from the keyboard.

### Added

- **`/replies more` and `/replies less` open and fold a long reply from the keyboard.**
  `/replies more` opens the last long reply as its `more` button does, and `/replies less` folds
  the last opened reply as `less` does. The README names them in the keyboard part.
  (handily-z8rzek)

## handily-board 0.52.0 - 2026-12-01

The due note names how many prompts the person sent since Claude asked each task.

### Changed

- **The due note names the prompt count.** For each due task, the handily-board due note names
  how many prompts the person sent since Claude asked it, such as
  `Task 1 (do, 3 prompts since you asked)`. A dropped prompt, a prompt of the board and a
  `/board` command do not count. (handily-9pgtl0)

## handily-filetree 0.16.0 - 2026-12-01

The buttons of the files tab show their keys.

### Changed

- **handily-filetree: each button with a key shows the key before its label.** Claude Code
  draws no key on these buttons, so the labels now read `r: refresh`, `v: all files`,
  `i: +/-`, `c: clear`, `l: last turn: 3 edits`, and `b: back`, `p: prev`, `n: next` and
  `y: copy path` in the step view. Where the keys would add a row of buttons, move the agent
  filter to its own row, or cut the text beside them, the buttons draw without the keys.
  (handily-dkpnjn)

## handily-reply-view 0.37.0 - 2026-12-01

The buttons of the prompts and message tabs show their keys, and the README says how to use the
reply view from the keyboard.

### Changed

- **The buttons of the prompts and message tabs show their keys.** The labels read `p: prev`,
  `n: next`, `l: last`, `y: copy prompt` and `c: copy`. Where the three prompts tab buttons
  do not fit, they draw without the keys. The README says how to select text, what Ctrl-C does in
  a pane, and that `more` and `less` take a click: `/replies copy reply`, or ctrl+o and then
  `v`, reads the whole reply from the keyboard. (handily-npe1u7)

## handily-board 0.51.0 - 2026-12-01

The plan note also comes with a tool result, and the board tells Claude what to do when a
permission check refuses a close.

### Changed

- **The plan note also comes with a tool result.** When more than 20 tool calls pass with no plan
  update and no prompt, the next tool result carries the plan note. Before, a long run with no
  prompt got no note. (handily-rxbbme)
- **The README says how to select text and what Ctrl-C does in a board pane.** Claude Code
  captures the mouse, so the README names the key that hands a drag to the terminal and the
  variable that turns the capture off. One Ctrl-C in a board pane gives the keyboard back to the
  prompt. (handily-wch3o5)

### Fixed

- **Claude asks for `/board done` when a permission check refuses a close.** The auto mode
  classifier can refuse `task_close` and `task_keep_open`, and an allow rule does not let the
  call pass. The due note and the note of the commands that the person ran now tell Claude not to
  call the tool again and to ask the person in one line to run `/board done` or `/board keep`
  with the task number. (handily-fhdyh0)

## handily-board 0.50.0 - 2026-12-01

The this session pane shows its keys with `h`, and every key row names how to reach the pane.

### Added

- **The this session pane shows its keys with `h`.** On the terminal the pane ends with a key
  row under the Add input. While the pane holds the keyboard, the row is the `h: keys` button.
  The key `h`, or a press on it, shows or hides the list of the pane keys. While the keyboard
  stays at the prompt, the row reads `keys: ctrl+x tab, then h`. The desktop draws no key row,
  and `/board keys` prints the keys there. (handily-dr5989)

### Changed

- **The history pane names its keys when it does not hold the keyboard.** While the keyboard
  stays at the prompt, the footer of the history pane reads `keys: ctrl+x tab, then h` in place
  of the `h: keys` button, as mock 26.1 shows. (handily-2f4wd2)

## handily-board 0.49.0 - 2026-11-30

The history pane shows its keys, and /board history names the text form on the desktop.

### Changed

- **`/board history` names `/board history text` where the pane cannot show.** On a session
  with no terminal it says that the history needs the terminal. When the engine does not place the
  pane yet, the hint names `/board history text` in place of `/board list`. (handily-2f4wd2)
- **The history pane shows its keys with `h`, and `/board keys` prints the board keys.** The
  footer of the history pane is the `h: keys` button. The key `h`, or a press on it, shows or
  hides the list of the pane keys. `/board keys` prints the keys of the this session pane and of
  the history pane as text. (handily-2f4wd2)

## handily-board 0.48.0 - 2026-11-30

A history row keeps the test counts of the task.

### Added

- **A history row keeps the test counts of the task.** When handily-tests is installed, the board
  reads its runs and keeps the last run that ended while the task ran. The pane shows `✓ 42
  passed` or `■ 2 failed`, with the nerd glyphs when that glyph set is on, and `no tests` when no
  run ended in the task. (handily-tgb912)

## handily-board 0.47.1 - 2026-11-30

The history pane fits below 41 columns.

### Changed

- **Below 41 columns the history pane drops the word tasks and the tokens.** The day head reads
  `Today  3 · est. $1.29`, a row keeps the time, the cost and the tests, and an opened row keeps
  the tokens. (handily-2f4wd2)

## handily-board 0.47.0 - 2026-11-30

A history row opens, m shows older rows, and the history pane is a table from 76 columns.

### Added

- **A row of the history pane opens, and `m` shows older rows.** Enter or a press on a row shows
  the whole title, the task and the session, the start, the tool calls, the cost and each token
  count. `[ m: +N older ]`, or the key `m`, adds 20 older rows to the 20 the pane shows first.
  (handily-2f4wd2)

### Changed

- **From 76 columns the history pane is a table.** Each task is one line under a column head:
  time, project, task, took, cost, tokens and tests. (handily-2f4wd2)

## handily-board 0.46.0 - 2026-11-30

/board history opens the task history as a board pane.

### Added

- **`/board history` opens the task history as a board pane.** The pane shows the finished tasks
  of all sessions of the last 30 days, newest first, at most 20, with a head per local day and
  the time, the cost and the tokens of each task. It reads the history files when it opens and
  every 60 seconds while it is shown. (handily-734i00)

## handily-board 0.45.1 - 2026-11-30

/board history text prints local times.

### Changed

- **`/board history text` prints local times and groups the tasks by local day.** It printed
  UTC times in 0.45.0. (handily-ckg9nf)

## handily-board 0.45.0 - 2026-11-30

The board keeps a history of finished tasks, and /board history text prints it.

### Added

- **The board keeps one row for each finished task in a history file outside the repository.**
  The file is `$XDG_STATE_HOME/handily-board/history/<session id>.jsonl`, or
  `~/.local/state/handily-board/history/` when `XDG_STATE_HOME` is not set, and
  `%LOCALAPPDATA%\handily-board\history\` on Windows. `HANDILY_HISTORY_DIR` sets another
  absolute folder. A row holds the project, the session, the task, the start time, the time it
  took and the tool calls. Test counts stay empty for now. A write
  drops rows older than 30 days and keeps at most 1000 rows. `/board history text` prints
  the rows of all sessions of the last 30 days, newest first; the history pane comes in a later
  release. (handily-h4zh9h)

### Changed

- **A history row holds the cost and the tokens spent while the task ran.** Each `/cost`
  reading adds its rise to the tasks in progress, and each model step adds its four token
  counts, split equally when two tasks run at once. The row marks a split share, and a cost
  with an unknown price. A task done from pending has no cost and no tokens. (handily-h4zh9h)

## handily-board 0.44.1 - 2026-11-30

A decide answer that you press on the board reaches the decisions file at once.

### Fixed

- **A decide answer that you press on the board reaches the decisions file at once.** Before, the
  board wrote the line only at the next prompt that did not come from the board, so a reader
  of the file saw no line in between. (handily-zzf2ba)

## handily-board 0.44.0 - 2026-11-30

The README says that a slash command alias does not match a task.

### Changed

- **The board README says that a slash command alias does not match a task.** Claude Code
  gives the board the name that an alias stands for, so `/cost` arrives as `/usage` and does not
  match a task that names `/cost`. Name the full command in the task, or run `/board done <n>`,
  which always works. (handily-9zki5v)

## handily-board 0.43.0 - 2026-11-29

Each decide task that you answer adds one JSON line to a decisions file outside the repository.

### Added

- **Each decide task that you answer adds one JSON line to a decisions file outside the
  repository.** The file is `$XDG_STATE_HOME/handily-board/decisions/<session id>.jsonl`, or
  `~/.local/state/handily-board/decisions/` when `XDG_STATE_HOME` is not set, and
  `%LOCALAPPDATA%\handily-board\decisions\` on Windows. `HANDILY_DECISIONS_DIR` sets another
  absolute folder. A line holds the task id, title and options, the chosen option, your words
  when Claude closed the task from your prompt, the UTC time and the session. It is written only
  when your answer cannot go back, so an undone press writes nothing. The mod only writes the
  file. `docs/design.md`, "The decisions file", gives the format. (handily-nr5jj1)

## handily-board 0.42.0 - 2026-11-29

For you takes a command that you ran as evidence. A do task marks what you copied and opened,
and takes a script.

### Added

- **For you takes a command that you ran as evidence for a do task.** The board keeps the slash
  commands and the `!` lines that you run, at most 20, in memory only. When one equals a command
  line of an open do task, or names a slash command that stands in its title or why, the task asks
  `ran in chat? you ran` with `[ close as done ]` and `[ keep open ]`, and the hint names
  `/board done N · /board keep N`. Your next prompt tells Claude the commands, and `task_close`
  takes `ran`, checked against the kept commands. The new close `person_rejected` shows
  `Claude: you rejected`. (handily-enm803)
- **A do task marks the command lines that you copied and the time when you opened it, and takes a
  script.** A copy that succeeded turns the button of its line into `✓ copied` until the task
  closes. The first open of a do task shows `opened by you at HH:MM` under the title. Claude can
  give a script of 1 to 40 lines with `script` in `task_assign`, in place of `commands`. The
  opened task shows it as one block with `[ copy script ]`, which copies it exactly.
  (handily-txillv)

## handily-board 0.41.0 - 2026-11-28

For you counts your prompts since a task was asked and closes a task with your last prompt.

### Added

- **For you counts your prompts since a task was asked and closes a task with your last prompt.**
  Each open do or answer task shows `N prompts since asked · last HH:MM`. A press opens your last
  prompt, at most 12 rows, with credentials masked. `[ close with this prompt ]` and
  `/board said N` close an answer task with that prompt as the answer, and a do task as done
  with it as said, with `[ undo ]` until Claude sees it. The hint line names `/board said N`
  first. (handily-82y5u0)

## handily-board 0.40.1 - 2026-11-28

The due note names the command that keeps a task for you open.

### Changed

- **The due note names `/board keep` as the way to keep a task for you open.** In auto mode the
  classifier can block `task_keep_open`, so the note now tells Claude to ask you in one line to
  run `/board keep` with the task id when a task must stay open. The tool is unchanged.
  (handily-1dw2mb)

## handily-board 0.40.0 - 2026-11-28

Tasks for you stay due until Claude closes them or keeps them open with a reason.

### Added

- **A task for you is due after your next prompt, until Claude closes it or keeps it open.**
  Only `task_close`, or the new tool `task_keep_open` with a reason, clears a due task;
  `task_list` clears nothing. While a task is due, the next tool result carries a note to
  Claude, at most once in 20 tool calls. `/board keep N` keeps a task open until your next
  prompt, and the row shows who kept it open and when. (handily-c10mck)
- **Each open task for you shows a hint line with its typed commands,** such as
  `/board done 7 · /board reject 7`, so the command path always works. (handily-c10mck)

### Changed

- **A confirmation says when Claude sees the change.** In place of "Claude is told at your next
  prompt", a reply says `Claude sees it with its next tool result.` while Claude works, and
  `Claude sees it when you send your next message.` while Claude is idle. While a turn runs,
  the note now goes with the next tool result. (handily-c10mck)

## handily-workitems 0.9.3 - 2026-11-28

A session with no reader runs no tracker poll.

### Fixed

- **A session that shows no board and runs no other reader runs no tracker poll.** Each session
  started its poll at session start and stopped it only after 5 minutes with no read. So a
  session without a board still ran `basicly tracker items` about once a minute for its first 5
  minutes. Now a session reads the tracker once at the start, and the first read by another mod,
  such as a board draw, starts the poll. (handily-egnvhi)

## handily-workitems 0.9.2 - 2026-11-27

All sessions share one tracker read per ledger change.

### Fixed

- **Sessions on one basicly ledger share one tracker read.** Each session ran
  `basicly tracker items` on its own. For a vault ledger it ran twice a minute in every
  session, all in the same second. One run costs about 1.2 CPU seconds and 320 MB, so 5
  sessions ran 10 of them a minute in bursts. Now the first session writes the result to a cache
  file under `~/.cache/handily/workitems`, and the other sessions read it for up to 60 seconds.
  A lock file lets one session run the command while the others wait for the cache. A vault
  ledger is read again once a minute. The poll also stops when no mod read the work items for 5
  minutes, and the next read starts it again. (handily-egnvhi)

## handily-board 0.39.2 - 2026-11-27

Command lines draw exactly as they copy.

### Fixed

- **The command lines of a `do` task show the characters that `copy` puts on the
  clipboard, and only an open task shows them.** The board drew each line escaped like a task
  title, so a backslash showed twice, and `C:\Users\me\x.ps1` read as `C:\\Users\\me\\x.ps1`.
  Now each line shows as it copies. Only a control character shows as its code, such as
  `\u001b`, so that an escape sequence cannot change the terminal. A closed or withdrawn task
  no longer draws the lines and the `copy` buttons when you open it. A new test covers a copy
  that fails with an error: the toast `Not copied` shows. (handily-8gg9ro)

## handily-board 0.39.1 - 2026-11-27

The plan note reaches worker sessions.

### Fixed

- **handily-board: a worker session gets the plan note on a message from another session.** An
  orchestrated worker session gets its later prompts as messages from another Claude session,
  not from the person. Before, the plan note went only with a prompt of the person, so it never
  reached such a session. Now a prompt with the origin kind `peer` or `coordinator` also
  carries the note. Its text says that the note is for the session itself and not for the
  sender, and that the session must not reply about it. The note of the person, the notes about
  changes of the person, the answers and the resume note did not change. The limit of one note
  per 20 tool calls covers both kinds of prompt. (handily-hxwjbf)

## handily-board 0.39.0 - 2026-11-27

task_update renames a plan task, and each task tool names its fields.

### Changed

- **`task_update` gives a plan task a new title, and each task tool names its fields.**
  `task_update` takes `id`, and `status`, `title` or both. The task keeps its id, its status and
  its place. Before, a call with a title was refused by Claude Code, because the tool did not
  declare `title`. A new title for a task for the person is refused by name, and the refusal
  names `task_close` with `not_needed` and a new `task_assign`. `task_add` and `task_move` refuse
  a task for the person as `before`. Each task tool description now ends with the fields that the
  tool takes, such as `It takes: id (required), status, title.` (handily-kwl9m1)

## handily-board 0.38.0 - 2026-11-27

A do task shows a copy button for each command line.

### Added

- **A do task of the board shows each shell command line with a copy button.** Claude gives the
  exact lines in the new `commands` field of `task_assign`: 1 to 8 lines of at most 400
  characters each, only for the kind `do`. When you open the task under For you, each line
  draws dim, cut to the width, with `copy` at the right. A press copies the full line. Then
  type `!` in the prompt and paste. The board never runs, fills or submits a command, because a
  mod cannot start the bash mode of Claude Code. (handily-eq3pqp)

## handily-board 0.37.0 - 2026-11-27

The question mark status is easier to read.

### Changed

- **handily-board: the `?` mark of a stale session, an old ask and a not listed agent is easier
  to read.** It now draws in the theme colour `inactive` in place of `subtle`. Measured on the
  theme tables of Claude Code 2.1.332: 5.74:1 on a white background and 7.37:1 on black, where
  `subtle` reached 2.07:1 to 2.60:1. The ANSI themes draw both keys the same (handily-cjsdh1).

## handily-board 0.36.0 - 2026-11-27

The check strip draws a denied check as a cross.

### Changed

- **handily-board: the check strip draws a denied check as `╳`.** Before, a denied check was
  `■`, a filled block like the allowed `▮`, so the two differed only in width. The cross is red
  and differs in shape, also in the daltonized themes. The counts row is unchanged
  (handily-d3nkj8).

## handily-board 0.35.2 - 2026-11-27

The more agents and all open buttons keep the keyboard focus.

### Fixed

- **handily-board: the `+N more agents` and `all N open` buttons keep the keyboard focus.**
  After a press, the board asks Claude Code to put the focus back on the same button, as `up`
  and `down` do. Before, the new rows came before the button, so the focus went to the first new
  row (handily-wch3o5).

## handily-board 0.35.1 - 2026-11-27

The plan note reaches a session that never called a board tool.

### Fixed

- **handily-board: the plan note reaches a session that never called a board tool.** After 20
  tool calls with an empty task list, the next prompt of the person carries the note that asks
  Claude to add its plan with `task_add`. Before, the note went out only after the session had
  called a board tool once, so a session that never started a plan never got it. On local
  transcripts from 2026-11-20 to 2026-11-27, 0 of 55 sessions without the note added a plan.
  (handily-hxwjbf)

## handily-board 0.35.0 - 2026-11-27

The keys 6 to 9 press the recommended task buttons, and the README names why a mouse click can miss.

### Added

- **The keys 6 to 9 press the recommended task buttons on the board.** While the board pane
  has the keyboard, `6` presses the first recommended option or `accept` in `For you`, `7` the
  next, up to `9`. Each label shows its key, such as `6: ★ SQLite`. The agents keep `1` to `5`,
  and a digit typed in the prompt presses no button (handily-e83jxw).
- **The board README names why a mouse click can miss.** Claude Code drops a press when the
  pointer moves to another cell before the release, so the board gets no press. The note gives
  the measured counts and the workarounds: hold the mouse still, or use Tab and Enter
  (handily-kkzm06).

## handily-reply-view 0.36.0 - 2026-11-27

A click on more in reply-view keeps the view in place.

### Changed

- **A click on more in reply-view keeps the view in place.** The transcript no longer scrolls the
  reply to the top of the window. The rest of the reply opens below the button (handily-7vcozj).

## handily-simple-view 0.16.1 - 2026-11-26

simple-view leaves the result line of a rejected or stopped call in a new wording to Claude Code.

### Fixed

- **simple-view shows the result line of a rejected or stopped call in a new wording.** When
  the result text of a failed call was not the error text that the call answered, simple-view
  drew an empty result under the row. A rejection or an interruption in a wording that the mod
  did not know was then not in view. Now Claude Code draws its own result line in that case. A long
  error output that Claude Code cut in the text of the call keeps the simple-view row, because
  its first line is the same. The rows of the known texts did not change. (handily-dcebxy)

## handily-board 0.34.3 - 2026-11-26

The board drops the store copy that could not restore after the background session list.

### Removed

- **The board no longer keeps a store copy of the task list and the trend.** handily-board 0.34.2
  wrote a copy to restore them after a return from the background session list. A live check on
  Claude Code 2.1.332 showed that the return starts a new session with a new id and transcript,
  and nothing links it to the old one, so the copy never restored. The copy and its debug line
  are removed. (handily-2zz7g)

## handily-board 0.34.2 - 2026-11-26

The board keeps its task list and trend after the background session list, and a question wait
reads an answer.

### Fixed

- **The board keeps the task list and the trend of a session that returns from the background
  list.** In handily-board, a session sent to the background session list with the Left key runs
  on in another process, where the board started with an empty task list and an empty trend. Now
  the board keeps a copy of both in its store under the session id, and the new process restores
  them by the session id or else by the transcript path. The store keeps the copies of at most 20
  sessions, and `/clear` and a resume delete the copy of the ending session. Each process writes
  the session id that it sees to the debug log. (handily-2zz7g)
- **An agent that asks a question reads waits for: an answer.** In handily-board, the row of a
  subagent that waited on an `AskUserQuestion` call read `waits for: permission · AskUserQuestion`.
  Now it reads `waits for: an answer`, as mock 8.2e shows, and a plan approval names its tool.
  A permission wait still reads `waits for: permission` with the call. (handily-4oqnks)

## handily-reply-view 0.35.0 - 2026-11-26

The reply view tells basicly skills which diagram kinds it draws.

### Added

- **reply-view writes a capability file at each session start.** The file
  `handily-reply-view.json` follows capability file v1, a format that basicly owns. It lists the
  Mermaid header words that the reply view draws, so a basicly skill draws a Mermaid diagram only
  when the reply view can show it, and prints plain text otherwise. The folder is
  `BASICLY_CAPABILITIES_DIR` when it is absolute, else `basicly/capabilities` under
  `LOCALAPPDATA` on Windows or under `XDG_STATE_HOME` or `HOME/.local/state` elsewhere. The mod
  writes in place, and only when the content changed or the file is more than 12 hours old. A
  failed write logs one debug line. (handily-goaeym)

## handily-board 0.34.1 - 2026-11-26

The board keeps the agent plans it finds while it draws.

### Fixed

- **The board keeps the agent plans it finds while it draws.** In handily-board, a plan of an
  agent that the board found during a draw was written from a timer, and Claude Code refused that
  write because drawing is pure. So the plan was lost and read again on each draw. Now the board
  keeps it in memory and writes it at the next command, prompt, main turn end or pane close.
  (handily-gjucwo)

## handily-board 0.34.0 - 2026-11-26

The board writes the usage snapshot file and shows the plan on its pace line.

### Added

- **The board writes the usage snapshot and shows the plan on the pace line.** Each new reading
  of the 5 hour and the weekly limit goes into `handily-board.json` in the usage snapshot folder,
  in the format `basicly.usage-snapshot` version 1. The board merges the reading into its own
  file and writes the file in place. The folder is `BASICLY_USAGE_SNAPSHOT_DIR`, else
  `XDG_STATE_HOME/basicly/usage-snapshots`, else `~/.local/state/basicly/usage-snapshots`, and
  `LOCALAPPDATA/basicly/usage-snapshots` on Windows. The `pace` line of the Session details
  adds the projected percent of each limit at its reset and `plan start`, `plan hold` or
  `plan close idle`. The board needs no basicly. (handily-l97t2x)

## handily-simple-view 0.16.0 - 2026-11-26

The call tab formats each output kind, a second press on shown clears it, and an exit row says
exit once.

### Added

- **A second press on shown clears the call tab.** In simple-view, a press on `shown` while the
  `call` tab is on show clears the call from the tab and keeps the tab open. The row reads
  `more` again. The new `/simple close` command closes the tab. (handily-nhkdgm)
- **The call tab draws each output kind in its own format.** In simple-view, the `call` tab
  draws grep and rg matches, git log lines, a unified diff, JSON and markdown in a format of their
  own, and wraps a long line with a dim marker. Any other output stays plain text. On the
  desktop, a diff draws with the engine `Code` element. (handily-xuhjgx)

### Fixed

- **An exit row says exit once.** In simple-view, a Bash call with no description showed its
  program word again after the command, and a call that ran `exit 3` read `exit 3  exit  exit 3`.
  Now the row leaves out a program word that repeats the first word of the command, and a call
  that ended with an exit code and printed nothing shows a dim `no output` line. (handily-cwzxm1)
- **/simple open reads a saved output.** `/simple open N` of a call whose output Claude Code
  saved to a file showed the short preview text in the `call` tab. Now the tab reads the file,
  and copy copies all of it. (handily-xuhjgx)

## handily-board 0.33.0 - 2026-11-25

The this session tab draws its sections with rules in place of boxes.

### Changed

- **Board sections draw without boxes.** From a body of 41 columns on the terminal, each section
  of the this session tab starts with a bold title line in its colour, indents its rows by 2
  columns and ends with one dim rule, in place of a rounded box. (handily-iw7agt)

## handily-reply-view 0.34.1 - 2026-11-24

A press on more keeps the long reply in view.

### Fixed

- **More keeps the pressed reply in view.** A press on `more` of a long reply at the bottom of
  a fullscreen transcript jumped the view to the end of the reply, so the reply and its `less`
  button left the screen. Now the press scrolls the reply to the top of the window first, and the
  rest opens under the fold row. (handily-wlanuz)

## handily-reply-view 0.34.0 - 2026-11-21

A long reply draws each markdown block once, already formatted.

### Fixed

- **A long reply no longer draws raw markdown first.** Text that streams longer than 8 seconds
  now draws one whole markdown block at a time: a paragraph or a list at its blank line, a table
  at its end, a code block or a diagram at its closing fence. Before, it streamed raw and changed
  to the formatted view at the end. A block that stays open past 6,000 characters streams as it
  comes. (handily-j2wg8z)

## handily-board 0.32.0 - 2026-11-21

The this machine tab shows each session's item, step and last result.

### Added

- **The this machine tab shows each session's item, step and last result.** Each session card
  adds its record id in the code colour and its last result, `✓` for a pass or `■` for a
  failure, with its age, read from the `item` and `last` fields that `orch state set` writes.
  Without an `item` the card takes the first record id in the session's now text. Sessions dead
  for 2 hours or more fold into one line at the end, so the live ones stay on top.
  (handily-1smtn2)

## handily-reply-view 0.33.0 - 2026-11-21

The message tab structures a message with numbered lines and shows a new head.

### Fixed

- **The message tab structures a message with numbered lines.** A message from another session
  with lines that start with `1.` turned every plain text rule off, so labels, boxes and code
  colours were missing. Now each line gets the rules by its kind. File names, paths and names
  such as `BASICLY_REF` draw as code, a label inside a numbered line draws bold, and a closing
  question draws in a note box. The head names the sender, `ask` or `note` and the line count,
  with `copy` at its right. A long message draws whole in the tab, with no fold row.
  (handily-7glk45)

## handily-workitems 0.9.1 - 2026-11-21

The work items of a basicly vault show again.

### Fixed

- **The board, the toasts and quiet-items list the work items of a basicly vault again.** Since
  basicly moved a ledger to a vault, `.basicly/ledger` is a file and not a folder, so handily
  found no tracker and showed `No tracker found at the repo root`. handily-workitems now reads
  such a repository through `basicly tracker items`, as before, and reads it again once in each 30
  seconds, because a vault change touches no file in the repository. (handily-ib002t)

## handily-reply-view 0.32.0 - 2026-11-21

The message tab opens from the keyboard.

### Added

- **`/replies message` opens the message tab from the keyboard.** The `more` button of a message
  from another session takes a mouse click. `/replies message` opens the last such message in the
  `message` tab, and `/replies message 2` the one before it. The mod keeps the last 20 messages
  that the transcript drew in the session. A number out of range or a word gets a reply that names
  the range and the command. (handily-3o3bzv)

## handily-reply-view 0.31.0 - 2026-11-21

The message tab draws a message from another session as structured text.

### Added

- **The message tab draws a message from another session as structured text.** In the terminal,
  the `message` tab that opens on `more` draws paragraphs, numbered lists, bold labels, warning and
  note boxes, and record ids, tags, commits and links in their own colours. A message with markdown
  draws as a reply does, and a message that looks like a log draws its lines as sent. No word is
  changed, and `copy` copies the message as it was sent. (handily-qv5sb8)

## handily-simple-view 0.15.0 - 2026-11-21

In Code Mode, a REPL row says when a script only started, and a Poll row says which scripts
ended and how.

### Added

- **A REPL script that Claude Code started without waiting shows its number.** The row shows
  `dispatched #12` in place of `done`. A script that ran to its end keeps `done` and its line
  count. (handily-15iquz)
- **A Poll row names each event that arrived.** It shows the script number with `done` or
  `error`, such as `#12 done`, the count of scripts that still run, or `no new events`. A row
  with an error is red. An event that a script output only quotes does not count.
  (handily-15iquz)

## handily-reply-view 0.30.0 - 2026-11-21

reply-view draws the flowcharts of the basicly decision skills, such as council and swarm.

### Added

- **A dotted link with a label draws as a dashed line with the label.** `A -. dissent .-> B`
  draws as `A -.->|dissent| B` does. Before, the whole diagram showed as source under a note.
  (handily-2dpxv0.28)
- **An entity code in a label draws as its character.** `#quot;` draws as `"`, and a number
  such as `#35;` draws as the character with that code. Before, the code showed as text.
  (handily-2dpxv0.28)

## handily-board 0.31.0 - 2026-11-20

Claude can recommend an option or an answer on a task for you. The board draws it first with a
star, and you accept it with one click or with one word in the chat.

### Added

- **Claude can recommend an option or an answer, and you accept it with one click or one
  word.** `task_assign` takes `recommended`: an option number for a decide task, or one line
  for an answer task. In handily-board, the For you row draws the recommended option first as
  `[ ★ go ]` with the word `recommended`, and an answer task shows the recommended answer with
  `[ accept ]`. One press sends it. A prompt of only `go`, `yes`, `ok` or an option number
  tells Claude which task it accepts, or to ask which one when two or more match. `task_list`
  shows the recommendation on the row. (handily-psv8fp)

## handily-board 0.30.2 - 2026-11-20

The mod keeps working on Claude Code 2.1.329 and says so when no app answered a copy or a
fill.

### Fixed

- **A copy or a prompt fill that no app answered now says so.** Claude Code 2.1.329 adds the
  `unanswered` reason: an app was asked and none answered, so the text may still have landed.
  The copy toasts of reply-view and simple-view, the copy path and @ to prompt toasts of the files
  tab, and the "not filled" line of the board's machine tab now say that no app answered and that
  the text may still be there. Before this fix, the files tab showed no toast for such a copy, and
  the machine tab showed the bare word `unanswered`. (handily-6798pw)

## handily-simple-view 0.14.1 - 2026-11-20

The mod keeps working on Claude Code 2.1.329 and says so when no app answered a copy or a
fill.

### Fixed

- **A copy or a prompt fill that no app answered now says so.** Claude Code 2.1.329 adds the
  `unanswered` reason: an app was asked and none answered, so the text may still have landed.
  The copy toasts of reply-view and simple-view, the copy path and @ to prompt toasts of the files
  tab, and the "not filled" line of the board's machine tab now say that no app answered and that
  the text may still be there. Before this fix, the files tab showed no toast for such a copy, and
  the machine tab showed the bare word `unanswered`. (handily-6798pw)

## handily-reply-view 0.29.1 - 2026-11-20

The mod keeps working on Claude Code 2.1.329 and says so when no app answered a copy or a
fill.

### Fixed

- **A copy or a prompt fill that no app answered now says so.** Claude Code 2.1.329 adds the
  `unanswered` reason: an app was asked and none answered, so the text may still have landed.
  The copy toasts of reply-view and simple-view, the copy path and @ to prompt toasts of the files
  tab, and the "not filled" line of the board's machine tab now say that no app answered and that
  the text may still be there. Before this fix, the files tab showed no toast for such a copy, and
  the machine tab showed the bare word `unanswered`. (handily-6798pw)

## handily-filetree 0.15.1 - 2026-11-20

The mod keeps working on Claude Code 2.1.329 and says so when no app answered a copy or a
fill.

### Fixed

- **A copy or a prompt fill that no app answered now says so.** Claude Code 2.1.329 adds the
  `unanswered` reason: an app was asked and none answered, so the text may still have landed.
  The copy toasts of reply-view and simple-view, the copy path and @ to prompt toasts of the files
  tab, and the "not filled" line of the board's machine tab now say that no app answered and that
  the text may still be there. Before this fix, the files tab showed no toast for such a copy, and
  the machine tab showed the bare word `unanswered`. (handily-6798pw)

## handily-simple-view 0.14.0 - 2026-11-19

A failed tool call draws one row with its reason, also inside a REPL script, and more opens the
call in a tab beside the transcript, so the row you pressed stays where it was.

### Changed

- **simple-view: a failed call draws one row and one reason line, and more keeps the row in
  place.** A failed call inside a REPL script, which Claude Code 2.1.328 draws with no output,
  takes its reason from the error text of its `tool.call`. A failed `Edit`, `Write`, `Read`,
  `Grep`, `Glob` or other tool now draws its own row with the first line of the error, in place
  of the red rows of the engine. Under 60 columns the reason wraps to two lines and is cut with
  `more`. `more` no longer opens the output under the row: in fullscreen from 110 columns it
  shows the call in a `call` tab that stays open, and below that the row names
  `/simple open N`. The new `/simple open N` and `/simple open error` show a kept call in the
  tab. (handily-z1k1cu)

## handily-reply-view 0.29.0 - 2026-11-19

A message from another session draws one row, and more on a long reply keeps its button where you
pressed it.

### Changed

- **reply-view: a message from another session draws one row, and the reply fold keeps its
  place.** `Message from @name: name: …` becomes `> from name  first words  3 lines  [ more ]`,
  and ctrl+o still shows the whole message. `more` on a long reply keeps the preview and the
  button at their lines and draws the rest of the reply under the fold row, with no rule above
  the preview. (handily-z1k1cu)

## handily-board 0.30.1 - 2026-11-19

A decide task that you answered in the chat but the agent left open now says so, with a button
that closes it. A task for you that nobody named for 2 hours asks if it is still needed.

### Fixed

- **The board and the chat agree on the tasks for the person.** When a prompt that you type
  holds an option of an open decide task and the turn ends with the task still open, the row asks
  `answered in chat?` and offers `[ close as go ]` and `[ still open ]`. A task for you that
  is open for 2 hours or more, with no prompt that names it, draws dim with `still needed?` and
  a `[ not needed ]` button, which tells Claude at your next prompt. When a prompt holds an
  option that 2 or more open decide tasks share, the line for Claude tells it to ask which one
  and to close none. On the this machine tab, a session file with no name shows the first 8
  characters of its session id. Nothing closes by itself. (handily-yb14h4)

## handily-board 0.30.0 - 2026-11-19

The this machine tab now reads a session store folder: open owner asks come first, then every
session with its state (dead, stale, needs you, working, quiet), project, what it does now and how
old that text is. Two new options, store and answerWindow, set it up. In the answer window a press
on an option of an ask fills the prompt box and never sends. The claude agents poll, the Inbox, the
cards of other sessions and their task bars are removed.

### Changed

- **The this machine tab of `handily-board` reads a session store folder.** The tab no longer
  polls `claude agents --json`. It reads `<store>/sessions/<session id>.json` and
  `<store>/asks/<record>.json` every 15 seconds while it is shown, and lists the open owner asks
  first and then every session with its state: `dead`, `stale`, `needs you`, `working` or
  `quiet`. Set the new option `store` in `/config` to the absolute path of the folder. With no
  `store`, the tab names the option and reads nothing. The new option `answerWindow` names the
  session whose board fills the prompt box when you press an option of an ask. The board never
  sends it. A file that the tab cannot read shows under `files not read` with its reason.
- **Removed without a replacement:** the Inbox, the cards of other sessions with their tasks,
  agents and context, and the store keys `agents` and `session:<id>` that each session wrote for
  the others. Old keys stay in the store of the board and are not read. There is no setting to
  bring the old tab back. (handily-s3yqhr)

## handily-board 0.29.0 - 2026-11-19

The agent can now close a task it gave you: when it did the task itself, when you say in the chat
that you did it, or when the task is no longer needed. The board says who closed each task and how.
While a task for you is open, each of your prompts carries one line that names at most 5 open tasks.
That line measured 273 characters with 2 short titles in a live check. The estimate is 70 to 150
tokens per prompt (assumed at 4 characters per token, not measured).

### Added

- **handily-board: Claude can close a task that it assigned to you, and the board shows who
  closed it.** The new tool `task_close` closes a `do`, `answer` or `decide` task with
  `claude_did` (only for `do`), `person_did` with your own words in `said`, or `not_needed`.
  The board checks `said` literally against your last prompts, kept in memory only.
  `task_update` no longer withdraws a task for you; it names `task_close` with `not_needed`.
  Each closed row starts with who closed it, such as `Claude: you answered` or
  `you: done · to send`, and wraps its whole text with no `…`. `[ reopen ]` and
  `/board reopen <n>` open a task that Claude closed and tell Claude at your next prompt. The
  fold reads `[ +N closed ]`. A prompt that you type names at most 5 open tasks for you to
  Claude. The transcript draws one row for each `task_assign` and `task_close` call. From a
  body of 50 columns, the band names the oldest open task for you. (handily-fybumg)

## handily-board 0.28.3 - 2026-11-19

### Fixed

- **handily-board: the plan reminder counts Code Mode work as steps, and stays quiet where the
  board is not used.** In Code Mode every call inside a REPL script counted as a tool call, so one
  script could bring the "your task list did not change in N tool calls" note. Now a REPL call
  counts once and the calls inside it count not at all. The note goes out only in a session that
  called a board tool. After a resume, the next prompt tells Claude once that the task list is
  empty and the old task ids are gone. (handily-n1no1o)

## handily-board 0.28.2 - 2026-11-19

### Fixed

- **handily-board: a failed agent row leaves the band with no refused write.** When the this
  session tab drew a failed agent row, the board marked the row as seen from a timer that Claude
  Code 2.1.327 and later can refuse while the draw runs, so the failed row could stay in the band.
  Now the draw writes no state, the band hides the row at once, and the next command, prompt or
  pane close keeps the mark. A failure after the draw stays in the band. (handily-m4zwe0)

## handily-reply-view 0.28.0 - 2026-11-19

### Added

- **reply-view: a reply appears once, in its final layout.** While the text of a reply streams on
  the terminal, the reply view holds it back, and the spinner line shows its progress, such as
  `writing reply · 12 lines · 1 table`. Text that streams longer than 8 seconds shows at once and
  streams on. Esc shows the held text at once, and the transcript keeps it. The `streaming`
  setting `live` streams replies as Claude Code draws them. (handily-sr0k5y)

## handily-board 0.28.1 - 2026-11-18

### Fixed

- **handily-board: the band follows a closed board or a tab switch at once, with no refused
  write.** When a board pane drew after a close or a tab switch, the board wrote state from that
  draw. Claude Code 2.1.327 refuses a state write while a draw runs, so the debug log read
  `the band may show a closed board late: ... state.set: denied` and the band could show the
  closed board late. Now the draw only asks for a redraw and writes no state. (handily-cli304)
- **handily-board: an answer sent by a press shows in the board Log.** When you pressed an option
  of a decide task or Send on an answer task, the board submitted the answer as your prompt, but
  Claude Code skips the hooks of the plugin that submits, so the Log had no row for it. Now the
  board writes the `you` row itself when Claude Code takes the answer, with the same look as a
  typed prompt, and once only. (handily-5tixgg)

## handily-simple-view 0.13.1 - 2026-11-18

### Fixed

- **simple-view keeps a narrow Bash row whole.** At 40 columns the `more` and `copy` buttons of a
  successful `Bash` row covered its line count, and the description was gone. Now a row that does
  not fit with its buttons puts the time and the buttons on a line of their own under the row,
  as a failed row does. A wide row keeps its buttons at the row end. (handily-zidozd)

## handily-board 0.28.0 - 2026-11-17

### Added

- **A press on a task for you sends the answer to Claude at once, and the board is one pane.**
  In `handily-board`, a press on an option of a decide task, or `[Send]` on an answer task, now
  submits the answer as your own prompt. When a turn runs, it waits until the session is idle.
  The row shows `sent` and the exact text, so a wrong press shows at once. When Claude Code does
  not take the prompt, the text waits in your prompt box. Done, a rejection and the commands
  `/board answer` and `/board pick` still go with your next prompt. A long title, question or
  option of a task for you now wraps in full instead of being cut. `/board` and
  `/board machine` open only the pane you asked for, so one close closes the board.
  (handily-c6yihd)

## handily-reply-view 0.27.0 - 2026-11-17

### Added

- **reply-view opens every table, code block, diagram and chart with a head.** A dim rule holds
  the kind word bold in the colour of its kind (table `claude`, code `merged`, diagram
  `suggestion`, chart `planMode`) and the buttons at the right edge, the fold button of a long
  code block first. A diagram that does not draw says `not drawn` on its head, with the reason
  under it. (handily-d75xdi)
- **reply-view shows the outcome of a copy on its button.** A pressed copy button reads
  `✓ copied` in the success colour, or `■ not copied` in the error colour, until another block is
  copied, also by `/replies copy`. One space stands between the buttons, and the head keeps
  room for a pressed label, so a press never cuts the head text. (handily-d75xdi)
- **The fold row of a long reply names the blocks that it hides.** After the count, such as
  `▸ 15 more lines · 1 table · 1 sh block · 1 flowchart`, each kind in the colour of its head.
  The count is never cut; under 60 columns the kinds and the buttons take their own lines.
  (handily-d75xdi)

## handily-simple-view 0.13.0 - 2026-11-17

### Added

- **simple-view puts the reason of a failed call on its own line under the row.** The first
  error line after `exit N`, the hook message after `refused` and the text after `error` draw in
  the error colour under the row, so the state word and the time stay on the row. Below 60
  columns the time and the buttons move under the reason. `exit N` names 126, 127, 130 and 143
  dim beside the code: `not executable`, `command not found`, `interrupted` and `stopped`.
  (handily-d75xdi)

## handily-board 0.27.0 - 2026-11-16

### Added

- **The board marks a session that waits on background work.** When a turn ends while a
  background shell, a monitor, a background subagent or a scheduled wakeup still runs, the board
  shows `◷ waiting 3m` with the oldest item, such as `shell Watch the CI run`, on the band, on
  the status line, in the Session head and on the this machine card. The next turn start clears
  it, and a turn you interrupt with Esc keeps it. A Stop with both lists empty and a new session
  show `○ idle`; after `/clear`, a resume or a Stop without the lists, the board shows
  `○ no turn` until the next Stop, never idle. After 30 minutes with no turn the age reads
  `40m?` with `not seen since 40m`. The glyph sets of every mod gain the role `waiting`: `◷` plain
  and nf-cod-watch in the nerd set, and `/handily glyphs` lists it. (handily-uht4tq)

## handily 0.12.0 - 2026-11-16

### Added

- **`/handily glyphs` lists the role `waiting`.** It shows `◷` in the plain set and nf-cod-watch
  in the nerd set, which handily-board 0.27.0 uses for a session that waits on background work.
  (handily-uht4tq)

## handily-board 0.26.0 - 2026-11-16

### Added

- **The board lists the findings that Claude records, and you file, fix or dismiss each one.** A
  fifth model tool, `finding_add`, records a finding outside the task: one line of at most 200
  characters. The `this session` tab shows it under `Findings`, after `For you`, with three
  buttons. `[ file ]` creates a tracker record with the finding text as its title, through the new
  `$.workitems.create` of `workitems`, which runs `basicly tracker write -- create` in a basicly
  repo after an approved read. The create runs the repo code of the tracker kit, so the first
  press asks its own workitems approval, which covers every kit file, and files nothing. It runs
  the tracker CLI only on a press, and the toast names the new id or the reason why nothing was
  filed. `[ fix ]` puts `Fix this finding: <text>` in the prompt box and sends nothing.
  `[ dismiss ]` removes the row. No button calls a model. (handily-dyf7t)

## handily-workitems 0.9.0 - 2026-11-16

### Added

- **workitems can create a tracker record on a press of the person.** The contract gains
  `$.workitems.create({ title })`. In a basicly repo it runs `basicly tracker write -- create`
  with the title, `--type task` and `--json`, only after an approved read and its own create
  approval, which covers every file of the tracker kit. It refuses by name and runs nothing while
  paused, on desktop, for another tracker and for a bad title. handily-board 0.26.0 uses it for
  its `[ file ]` button. (handily-dyf7t)

## handily-filetree 0.15.0 - 2026-11-16

### Added

- **The files tab follows the repository where the agents work.** When Claude or a subagent
  edits a file in another git repository than the session folder, the files tab shows the tree of
  that repository and names it in the header, with its branch and git status. The newest edit
  picks the repository. An edit in the session folder, or a prompt that names a file of it after
  an `@`, brings the tree back. Reads, Bash calls and edits outside any git repository do not move
  the tree, and the mod never runs `/cd`. (handily-outrnk)

## handily-reply-view 0.26.0 - 2026-11-16

### Added

- **handily-reply-view: an ER relationship from an entity to itself draws as a loop.** Before,
  the block drew as the source under the note
  `a relationship from an entity to itself does not draw yet`. Now the loop stands on the right
  of the box. Its upper end shows the first cardinality and the label, and its lower end shows
  the second cardinality, such as `1 manages` and `0..n`. A second loop on the same entity draws
  around the first. (handily-a9qm1r)

### Fixed

- **handily-reply-view: a flowchart line with a semicolon between two statements draws.**
  Mermaid accepts `A --> B; B --> C` and `graph LR; A --> B`, and the reply view refused them
  with `line 2 does not parse`. Now a semicolon outside a label ends a statement, as a new line
  does. A semicolon inside a quoted label, a bracket label, a pipe label or a text link such as
  `-- a; b -->` stays in the label. (handily-09otse)
- **The reply view passes validation on Claude Code 2.1.323 and draws a minimized prompts pane.**
  Claude Code 2.1.323 adds the `widget` placement, the small form of a minimized pane on the
  desktop app. `claude plugin validate --strict` refused the reply view, because the prompts
  pane took only `dock` and `inline`. Now a prompts pane in the `widget` placement draws its
  header line only, such as `Prompts 12 · at 9`, with no buttons, because a click may not reach
  a widget. Any other new placement draws as `dock`. The board test of the band that yields to
  a drawing beneath it passes again on 2.1.323. The board code did not change. (handily-fuqm8v)

## handily-board 0.25.0 - 2026-11-16

### Added

- **handily-board: an Inbox on the this machine tab lists what waits for you in the other
  sessions.** Each row names the session, the kind (`permission`, `question`, `waits`, `decide`,
  `answer` or `do`), the detail and the age. A permission ask with no decision after 3 seconds
  goes into the store key of its session, with the agent, the tool and the masked target. A
  question of `AskUserQuestion` reads `question` with the first question, and a plan approval of
  `ExitPlanMode` reads `waits`. A session that publishes no wait shows the `waitingFor` text of
  `claude agents`, where a plan approval and a tool permission both read `permission prompt`.
  The Inbox shows at most 5 rows and a fold that counts the rest by kind. No row answers a
  prompt. Sessions that load the board from different sources share no store.
  (handily-fwkt.8.28)

### Fixed

- **handily-board: the status line and the desktop notice no longer say permission for a
  question or a plan approval.** They take the kind from `askWait`, the same rule as the Inbox.
  An `AskUserQuestion` ask reads `asks a question` with the first question, such as
  `app needs you: Claude asks a question: Which region?`. An `ExitPlanMode` ask reads `waits`,
  such as `app needs you: Claude waits: ExitPlanMode`. Two or more waiting agents that are not
  all tool permissions read `2 agents wait for you`. (handily-6u0cq5)
- **handily-board: no Inbox row of a failed poll reads as a live wait.** From the first failed
  poll of `claude agents`, each Inbox row reads the age of the last good report, such as
  `last report 27s`, in place of its own age. The mark, the kind and the wait count of the head
  draw dim, not in the colour of needs you. Before, the rows kept their own ages for the first
  30 seconds of the failure, and the rows of a session that ended drew as a live permission wait.
  (handily-7sx9q6)
- **handily-board, handily-filetree and handily-tests draw no button in the widget placement.**
  Claude Code 2.1.323 adds the `widget` placement, the small form of a minimized pane on the
  desktop app, and its types say that a click may not reach it. The three mods drew the docked
  form with its buttons there. Now a widget draws the head line alone: `Tasks` for the
  `this session` tab, the `Inbox` and `Sessions` heads for the `this machine` tab, the `Files`
  head line, and the `Tests` head line of the docked form. (handily-5ahlbn)

## handily-simple-view 0.12.0 - 2026-11-16

### Added

- **simple-view names a call that a permission rule or you denied in one short row.** A denied
  `Bash`, `Edit`, `Read`, `Grep` or `Glob` call shows the tool, the path, the pattern or the
  command, `denied` and `by a rule`. The row has no buttons, and at 40 columns the path or the
  command is cut first. The rule text was captured on Claude Code 2.1.322. A text in another
  shape keeps the row of today. The README and section 6 of the mocks now describe both denial
  rows, the one of the auto mode classifier included. When you answer No to the permission
  prompt of such a call, one short line `denied  by you` shows under its row. The mod reads the
  text `User rejected tool use`, captured on Claude Code 2.1.323. (handily-ee3l12)

## handily-filetree 0.14.1 - 2026-11-16

### Fixed

- **handily-board, handily-filetree and handily-tests draw no button in the widget placement.**
  Claude Code 2.1.323 adds the `widget` placement, the small form of a minimized pane on the
  desktop app, and its types say that a click may not reach it. The three mods drew the docked
  form with its buttons there. Now a widget draws the head line alone: `Tasks` for the
  `this session` tab, the `Inbox` and `Sessions` heads for the `this machine` tab, the `Files`
  head line, and the `Tests` head line of the docked form. (handily-5ahlbn)

## handily-tests 0.2.2 - 2026-11-16

### Fixed

- **handily-board, handily-filetree and handily-tests draw no button in the widget placement.**
  Claude Code 2.1.323 adds the `widget` placement, the small form of a minimized pane on the
  desktop app, and its types say that a click may not reach it. The three mods drew the docked
  form with its buttons there. Now a widget draws the head line alone: `Tasks` for the
  `this session` tab, the `Inbox` and `Sessions` heads for the `this machine` tab, the `Files`
  head line, and the `Tests` head line of the docked form. (handily-5ahlbn)

## handily-board 0.24.0 - 2026-11-12

### Added

- **handily-board draws one row for a `task_add` call with several titles.** The call showed
  the generic Claude Code row. Now the row shows the word `Tasks`, the ids, the word `added` and
  the titles joined with a middle dot, such as
  `Tasks 3, 4 added  Write the mocks · Ask the person`. Three or more consecutive ids read as a
  range, such as `Tasks 3-7 added`. A call that names a task to add before shows it, such as
  `Tasks 6, 7 added before 2`. In a narrow terminal the head is never cut. The titles are cut at
  the end, and `+N` counts the titles that are not shown. A refused call keeps the generic error
  row. (handily-lqssg)

### Changed

- **handily-board asks Claude for a decide task before a release, a merge, a cleanup or a
  delete.** The `task_assign` description has one more sentence. When such an action waits for
  you, Claude assigns a decide task with the options `go` and `not now`, and acts only after
  the answer `go`. A permission prompt stays as it is. The sentence costs 59 input tokens for
  each model request, measured on 2026-11-12 with Claude Code 2.1.322 and the model
  `claude-opus-5-5`: `claude -p` used 27946 input tokens without the sentence and 28005 with
  it, three runs each. (handily-aknz1t)

## handily-simple-view 0.11.0 - 2026-11-12

### Added

- **simple-view draws a call that the auto mode classifier denied as one short row.** An `Edit`,
  `Write`, `Read` or `Bash` call that the classifier denied showed the long engine error block.
  Now the row shows the tool, the path or the description, the word `denied` and `auto mode`
  with the reason, such as `auto mode: Self-Modification`, in the error colour. When the
  classifier gave no explanation, the row shows `auto mode` with no reason. In a narrow terminal
  the path is cut first and then the reason. A hook refusal keeps the word `refused`. An error
  text of another shape keeps the row of before. (handily-qtykh)

### Fixed

- **simple-view keeps the row of a file call when the session root cannot be read.** A successful
  `Edit`, `Write` or `Read` call fell back to the engine row, and its diff or result block stayed
  hidden. Now the simple-view row draws with the full path of the file, and a running `Read` row
  does the same. (handily-gv64u)

## handily-filetree 0.14.0 - 2026-11-12

### Added

- **handily-filetree shows a file that your prompt names with an `@`.** When you send a prompt
  such as `Read @docs/design.md`, the files tab opens the folders of that file and opens its row.
  The focus starts on that row when the tab takes the keyboard. The work view also shows the
  file. When a prompt names several files, the tab shows the last one. A name that is not a file
  of the session folder changes nothing: a path with `..` or an absolute path outside the folder,
  a link that leads outside it, a missing name and a folder. Only a prompt that you type or send
  through Remote Control counts. (handily-dxnxc)

## handily-reply-view 0.25.0 - 2026-11-12

### Added

- **reply-view puts tables and diagrams that fit side by side.** A table or a drawn diagram that
  follows another with only blank lines between them shares a row with it when both fit, with
  their button rows and 3 columns between them. The tops align, and a block that does not fit
  starts a new row. A code block and a diagram that does not draw stay stacked. The new
  `sideBySide` setting is `on` by default. A person who uses a terminal screen reader sets it to
  `off`, because a screen reader reads a shared row across both blocks. The desktop app always
  stacks the blocks. A mouse selection across a shared row takes both blocks, while each `copy`
  button, `copy reply` and `/replies copy` give each block alone as its markdown.
  (handily-36bsx.9.1)
- **reply-view puts a chart beside a table or a diagram.** A chart in a shared row draws at the
  width of its title line with its buttons, 52 columns for a bar chart, and joins the row only
  when that width fits. At 80 columns a table and a chart stay stacked. A chart that changes its
  shape at that width, such as a line chart that draws as bars, stays stacked. A chart alone or
  in a stack keeps the whole width. In a shared row, `copy drawing` gives the chart as the row
  draws it, and `copy` and `/replies copy chart` give the chart source. The desktop app always
  stacks the blocks. (handily-36bsx.9.2)

### Fixed

- **reply-view cuts a shared row at the fold.** A folded reply that starts with a shared row
  taller than 30 rows showed only the fold row, and a shared row that crossed row 30 was hidden
  with all that followed it. Now the preview cuts each block of the row at the same row, as it
  cuts a block in a stack. The fold row names a cut diagram and counts the hidden rows from the
  tallest block of the row. `more` shows the whole row. (handily-36bsx.9.3)
- **reply-view says when `/replies hints` turns the hints on but no hint goes out.** The reply said
  that each prompt carries a hint, also while the reply view or the `diagrams` setting was off. In
  these cases no hint goes out. Now the reply says that no hint goes out, names each reason and
  gives the command or the setting that changes it. (handily-aneev)

## handily-board 0.23.0 - 2026-11-12

### Added

- **The board marks a subagent that fails the same command again and again.** When a subagent
  fails the same Bash command 3 times, with an Edit or a Write between the failures, its row in the
  band and in the this session tab shows `retry 3`, and the Agents head counts `1 retry`. A retry
  row comes first among the running agents in the band. A call that a check or the person refuses
  does not count. The mark clears when the command passes or the agent ends. The row shows the
  command through the credential mask, and the board keeps only a hash of the command.
  (handily-y7yzv)
- **The board projects when the usage limits fill.** The Session line shows `full ~1h` after a limit
  when its use rises over at least 15 minutes of readings and reaches 100 percent before its reset.
  The opened details show a `pace` line for each limit. Fewer readings, flat or falling use, or a
  last reading over 30 minutes old show no projection. At 80 and 95 percent of a limit, one session
  of this machine shows one toast for each level and cycle, through the store key
  `limit-warned:<kind>`. Known limit: the store has no compare-and-set, so two sessions that read
  the key back at the same time can both show the toast. (handily-cver9)

## handily-reply-view 0.24.0 - 2026-11-12

### Added

- **reply-view can draw each reply in a frame labelled `● Claude`.** The new `replyStyle`
  setting is `off` by default. With `frame`, each text block of a reply draws in a frame, and the
  first carries `● Claude`. Tables, code blocks and diagrams draw inside it. The frame takes 4
  columns where the bullet takes 2, so a line holds 76 columns at 80 and 36 at 40. Under 40
  columns no frame draws, and the desktop app draws no frame. A mouse selection takes the frame
  characters, but `copy reply`, the `copy` buttons and `/replies copy` copy no frame character
  (handily-36bsx.8).

## handily-board 0.22.0 - 2026-11-12

### Added

- **The this machine card shows the tasks for you of a session.** A session that runs handily
  shares the count of its open tasks for the person. Its card reads `waits for: 2 tasks for you`
  (or `1 task for you`), and the `Sessions` head line counts the session as needs you. A session
  that also waits for permission counts once. (handily-nvtbc)

## handily-reply-view 0.23.0 - 2026-11-12

### Added

- **Markdown and diff blocks draw in their own colours.** On the terminal, reply-view colours a
  block with the tag `md`, `markdown`, `diff` or `patch` itself, because the code element of
  Claude Code draws them with no colour. Headings, list marks, quotes, code spans and links of
  Markdown, and the file lines, hunk lines, added lines and removed lines of a diff take the
  roles of the reply. Other languages still go to the code element (handily-dnjvgf).

## handily-board 0.21.1 - 2026-11-12

### Fixed

- **board: a stalled task time in the this session tab now reads `stalled 16m`, not only a
  warning colour.** A task that has been in progress for more than 15 minutes in its current run
  showed its time only in the warning colour, which a person with red green colour blindness or
  a terminal with no colour cannot see. The task row now puts the word `stalled` before the time,
  as the band already did. A narrow pane cuts the task title, never the time. (handily-y8t3v)

## handily-board 0.21.0 - 2026-11-12

### Added

- **board: the band keeps the answer line of a done agent until your next prompt, and a failed
  row until you open the board.** A done row with its masked first answer line now stays in the
  band after Claude Code stops listing the agent, and leaves at the next prompt you send. A slash
  command or a skill does not count as that prompt. A failed row stays after the next prompt and
  leaves when the `this session` tab shows or you run a bare `/board`. An agent that runs again
  shows its next end. An agent that Claude Code stops listing before it ends shows no row.
  (handily-crupjy.3)

## handily-simple-view 0.10.1 - 2026-11-11

### Fixed

- **simple-view: a control character in a row label no longer loses the simple row.** Claude
  Code refuses a drawing whose text holds a control character other than tab and newline, and
  then draws its own row. A Bash description or command, a program name, a search pattern, a file
  path, the exit meaning and the first error or stderr line now show such a character as its
  code, such as `\u001b`. A failed command with coloured error output keeps its simple row. A
  carriage return, a vertical tab or a form feed inside a command now shows as its code, not as a
  space. (handily-8kyy8t)

## handily-board 0.20.1 - 2026-11-11

### Fixed

- **board: a resumed agent that ends with no turn end now reads ended.** When a resumed agent
  run ended and the engine sent no turn end for it, its row stayed running when the agent list
  showed the same ended status before and after the run. Now a listed ended status ends the row
  when the run started at least 3 s before and no call of the agent runs. The Log gets one end
  line, also when a late turn end comes. A live check on Claude Code 2.1.322 found a turn end
  for every resumed run, so this guards a case that was seen once and not reproduced.
  (handily-ev56ne)

## handily-board 0.20.0 - 2026-11-11

### Added

- **board: the band above the prompt shows an agent strip, exceptions first.** While the
  `this session` tab is not shown, the band shows up to 3 agent rows under its head line: needs
  you first, then failed, then done, then running. Each row has its state word, what it waits
  for, why it failed, its answer or its plan step and tool, and an `open` button. A fold button
  names the rest. With no open task, the head line reads `Agents  N · no open task`. Under a band
  body of 100 columns the `ctx` column drops, and every row fits at 80 and 40 columns. A change
  of state draws at once, and a new tool or a time changes on the 10 second tick. A stalled task
  time now reads `stalled 16m`. (handily-crupjy.2)

## handily-reply-view 0.22.0 - 2026-11-11

### Added

- **reply-view: a prompt that you type can draw with a bar or in a bubble, and its label carries
  its number.** The new `promptStyle` setting is `rule` (the default, as before), `bar` or
  `bubble`. A bar draws at the left of the prompt with the label under it. A bubble draws the
  prompt in a frame at the right edge, at most 3/4 of the width of the terminal, and under 40
  columns it draws as a bar. A bar or a bubble shows at most 6 lines: a longer prompt shows 5
  lines and `… N more lines (ctrl+o shows all)`, or `… N more lines` where the words do not fit.
  In each style the label names `you`, the number of the prompt in the prompts tab and the time,
  such as `you · 9 · 10:51`. (handily-36bsx.5)

## handily-tests 0.2.1 - 2026-11-10

### Fixed

- **tests keeps the count and the age on the status line of a 40 column terminal.** Claude Code
  draws its own prefix before the status text of a mod and cuts the row with `…`. A live check on
  Claude Code 2.1.322 measured the prefix at 20 columns: an indent of 2 columns, the mark `⚠`, the
  name `handily-tests:` and 2 spaces. At 40 columns the row of handily-tests 0.2.0 ended with
  `tests: 1 failed …`, and the age was lost. Now the text has no mark and no `tests:`, because the
  prefix names the mod, and the count and the age are in its first 19 columns for every outcome:
  `1 failed · 59m ago`, `999 failed · 23h`, `4 passed · 2h ago` or
  `23h ago · npm test was interrupted`. A pass shows `4 passed` in place of `4 of 4 passed`. The
  runs list and the toasts do not change. (handily-crupjy.4)

## handily-reply-view 0.21.0 - 2026-11-10

### Added

- **reply-view: shell blocks draw in their own colours, and a long code block folds.** On the
  terminal, a block tagged `sh`, `bash`, `zsh`, `shell` or `console` colours the command word,
  flags, strings, variables, operators and comments, also a comment after code on the same line.
  The word after `|`, `&&`, `||` or `;` is a command again, also in `a|b`. A block with another
  tag still goes to the code element of Claude Code with its language. A block of more than 20
  lines shows its first 15 lines with line numbers, a count of the hidden lines and `[ more ]`,
  and `[ copy ]` still copies the whole block. A block of more than 2,000 lines or 100,000
  characters draws with no colour under one note. On the desktop app every block goes to the code
  element of Claude Code. (handily-36bsx.4)

### Fixed

- **reply-view: the work item state diagram draws on a 40 column terminal.** The state diagram of
  open, in_progress and closed with a loop on in_progress drew as its source under the width note
  on a 40 column terminal, because its edge labels were cut to 12 columns and never wrapped. Now,
  when a state diagram does not fit with cut labels either, its edge labels wrap at spaces into
  lines of 8 columns, as a C4 diagram does, and every line stays within the 38 column body. The
  label of a loop back ends on the row of its line, so it stands beside its own line. A drawing
  that fits with cut labels does not change. (handily-edguj9)

## handily-tests 0.2.0 - 2026-11-10

### Added

- **tests shows the age of the last run and the edits since on the status line.** From one
  minute after the run, the line reads, for example,
  `■ tests: 2 failed · 2d ago · 3 of 5 passed · 2 edits since`. The age comes after the count, in
  the form of the runs list. A run with no count, such as an interrupted run, shows the age
  first. Each Edit, Write and NotebookEdit call of the main loop or of an agent that ends after
  the start of the last result counts as an edit. An interrupted run, a run in the background
  and a run that could not be read keep the count. An old line stays until a new run or the
  `failures` rule hides it. The count and the age are in the first 39 columns, so a cut of the
  line at 40 columns keeps them. (handily-crupjy.4)

## handily-reply-view 0.20.0 - 2026-11-05

### Added

- **reply-view: a transition from a state to itself draws as a loop.** A state diagram with a
  transition such as `in_progress --> in_progress: comment, tick criteria` showed its source under
  the note that the transition does not draw yet. Now the loop leaves the right side of the box,
  comes back into it with `◀`, and its label stands to the right of the loop. A flowchart edge
  from a box to itself, such as `A --> A`, draws in the same way. In a diagram that draws across,
  the loop stands above the box. A loop that does not fit draws as the source under the width
  note. (handily-enj4y4)

## handily-reply-view 0.19.1 - 2026-11-05

### Fixed

- **reply-view: a sequence diagram draws on a narrow screen.** A sequence diagram that was too
  wide drew as its source under the width note, because its boxes kept 8 columns between them.
  Now the boxes move closer, down to 1 column, and the labels wrap at spaces down to their longest
  word. A word never breaks, and every line stays within the screen. So a diagram of Browser, API
  and DB with 4 messages draws at 30 columns, where it needed 40 before. A drawing that fits with
  the roomy gaps does not change. (handily-mj74xq)

## handily-reply-view 0.19.0 - 2026-11-05

### Added

- **A Mermaid user journey draws as score bars.** In reply-view, a `journey` draws its title,
  each section as a dotted row, and each task as a bar of 5 cells with its score, its name and its
  actors. The bars stand in one column, and each section takes one cycle colour. On a narrow
  screen, the actors stand under their task. A task with no score, a score outside 1 to 5 and a
  journey with no task draw as the source under a note that names the reason.
  (handily-2dpxv0.5)
- **A Mermaid quadrant chart draws in a frame of four quadrants.** In reply-view, a
  `quadrantChart` draws each point as `●` with its name beside it, the name of each quadrant on
  its edge, and the axis texts around the frame. A point and the name of its quadrant take one
  cycle colour. When a name does not fit beside its point, the point draws a key and the name
  stands under the chart. A point outside 0 to 1, a point that Mermaid does not read and more
  than 35 points draw as the source under a note that names the reason. (handily-2dpxv0.6)
- **A Mermaid kanban draws as a board of cards.** In reply-view, a `kanban` draws its columns
  side by side, each with its name in a cycle colour and its cards in rounded frames. A card shows
  its text and its priority, ticket and assignee. On a narrow screen, the columns stand one under
  the next. An icon, metadata on more than one line, a card left of the first column and more than
  40 cards draw as the source under a note that names the reason. (handily-2dpxv0.11)
- **A Mermaid packet diagram draws in rows of bits.** In reply-view, a `packet` or `packet-beta`
  draws each field in a frame of 2 columns per bit, 32 bits a row, with the first and the last
  bit of each field on the rule above it. A name too wide for its field draws a key, and the key
  and the name stand under the drawing. On a narrow screen, a row holds 16 or 8 bits, and a note
  says so. A gap between fields, a field that ends before it starts and a name with no quotes
  draw as the source under a note that names the reason. (handily-2dpxv0.13)
- **A Mermaid sankey diagram draws as flows.** In reply-view, a `sankey` or `sankey-beta` block
  draws one row for each node with its total, in the order of the flow. Under each node, one row
  for each link draws a bar to scale and its value, in the colour of its target. A link that
  closes a cycle, a value that is not a number or is below 0, and a line that does not parse draw
  as the source under a note that names the reason. The diagram hint names `sankey`, and its
  first sentences are shorter, so the hint stays under 540 characters. (handily-2dpxv0.12)
- **A Mermaid radar diagram draws as bars.** In reply-view, a `radar-beta` block draws one bar for
  each axis and curve against one scale from `min` to `max`, and each curve takes one cycle
  colour. On a narrow screen, each axis stands on its own row with its curves under it. A curve
  with the wrong count of values, a value below 0 and a line that does not parse draw as the
  source under a note that names the reason. The diagram hint names `radar-beta`.
  (handily-2dpxv0.17)
- **A Mermaid treemap draws as a tree with bars.** In reply-view, a `treemap-beta` or `treemap`
  block draws its items as a tree, the largest first in each level. Each item has a bar for its
  share of the whole and its value with commas between the thousands. A value that is not a
  number, a name with no quotes and a tree too deep for the screen draw as the source under a
  note that names the reason. The diagram hint names `treemap-beta`. (handily-2dpxv0.19)
- **A Mermaid requirement diagram draws in the terminal.** In reply-view, a `requirementDiagram`
  draws its requirements and elements one under the next. Each box shows its type in `«»`, its
  name in bold and its fields, such as `Risk: High`. A relation draws its type, such as
  `«satisfies»`, on a dashed line with an arrow head, and `contains` draws a solid line with `⊕`
  next to the box that contains. A relation to a name that the diagram does not define, a
  relation from a box to itself, a `title` line and a value that Mermaid refuses draw as the
  source under a note that names the reason. The desktop app shows the drawing in a plain code
  block (handily-2dpxv0.7).
- **A Mermaid C4 diagram draws in the terminal.** In reply-view, a `C4Context`, `C4Container`,
  `C4Component`, `C4Dynamic` or `C4Deployment` block draws with the layout of a flowchart. Each
  element is a box with its name in bold, its kind and technology in brackets, such as
  `[Database Container: Postgres]`, and its description. Each boundary and deployment node is a
  dotted frame, and a nested one names its outer boundaries. A relation draws its label and its
  technology, `BiRel` draws `⇄`, and a `C4Dynamic` numbers its relations. A relation to a boundary
  or to an unknown alias, a diagram too wide for the screen and syntax that Mermaid refuses draw
  as the source under a note that names the reason. The diagram hint names `C4Context and the
  other C4 kinds`, and two of its sentences are shorter, so the hint has 518 characters. Its token
  count is not measured yet (handily-2dpxv0.8).
- **A Mermaid architecture diagram draws in the terminal.** In reply-view, an `architecture-beta`
  block draws with the layout of a flowchart. Each service is a box with its title, each group is
  a dotted frame, and a nested group names its outer groups. A junction is a small box with `●`.
  `-->` and `<--` draw an arrow head, `<-->` draws `⇄`, and an edge title stands beside its line.
  The diagram draws left to right when most edges join a left and a right side. An icon cannot
  draw in a terminal, so it does not show. An edge to a group, an unknown id and other syntax that
  Mermaid refuses draw as the source under a note that names the reason. The diagram hint names
  `architecture-beta` and has 537 characters (handily-2dpxv0.9).
- **A Mermaid block diagram draws as a grid of boxes.** In reply-view, a `block` or `block-beta`
  draws its blocks in rows of `columns`, with spans, `space`, groups in dotted frames, block
  arrows and straight links with their labels. The gap between two blocks side by side grows
  to hold the label of their link. On a narrow screen, the columns and the gaps get
  narrower and the labels wrap at their spaces. A link that needs a bend, a link that crosses a
  block and a screen that is too narrow draw the source under a note that names the reason. The
  diagram hint names `block`, and its token cost is not measured again yet. (handily-2dpxv0.10)
- **A wide drawing in a code block keeps its columns.** In reply-view, a code block with no tag
  or a plain-text tag, with at least 2 lines of box-drawing characters, ASCII rules such as
  `+---+`, tree branches or arrows such as `-->`, no longer wraps when it is wider than the reply.
  Each line stays on one row and is cut at the edge with `…`, and one dim note above the block
  names the width and says `Widen the window to see this drawing.` `copy` copies the block as
  written. A code block with the tag of a language, such as `python` or `diff`, and a long shell
  command wrap as before. (handily-2dpxv0.25)

### Changed

- **The diagram hint names the kinds that do not draw.** In reply-view, the hint that
  `diagramHints` adds to a typed prompt now says that each Mermaid kind draws except the few that
  do not, such as `zenuml` and `venn-beta`. Before, it listed every kind that draws. The list
  comes from the kinds that the parser knows, so the hint gets shorter as more kinds draw. It has
  474 characters and costs about 215 tokens, measured with `claude -p` on Claude Code 2.1.318.
  (handily-2dpxv0.11)

### Fixed

- **A wrapped box label keeps every word and every character.** In reply-view, a box label in a
  flowchart or a state diagram that is too wide wraps at spaces and keeps a long word whole while
  its box can widen. A word breaks inside only when the drawing does not fit otherwise, and it
  keeps every character (handily-2dpxv0.8).
- **A frame title uses the width of its frame.** In reply-view, a flowchart `subgraph` title is no
  longer cut to the label width when the labels wrap. It takes the room on the top edge of its
  own frame (handily-2dpxv0.8).

## handily-reply-view 0.18.0 - 2026-11-05

### Added

- **State, class and ER diagrams draw in the terminal.** reply-view draws a mermaid
  `stateDiagram` with the layout of a flowchart, `●` for a start and `◉` for an end. A
  `classDiagram` draws each class with its name and up to 10 members, one class under the next.
  Each relation has its own line, with `△`, `◆` or `◇` next to the parent or the owner, an arrow
  head for an association, and each cardinality as a word beside its own class. An `erDiagram`
  draws its entities top to bottom, with each cardinality as `1`, `0..1`, `0..n` or `1..n`. Nested
  states, a fork, a join, a choice and other syntax that does not draw yet show the source under a
  note that names the reason. The desktop app shows each drawing in a plain code block, as it
  shows a flowchart (handily-36bsx.7).
- **A flowchart subgraph draws as a titled frame.** In reply-view, each `subgraph` of a mermaid
  flowchart draws as a frame with a dotted border around its boxes, with its title on the top
  edge. An edge between two subgraphs runs from a box in one frame to a box in the other, through
  the borders. A box belongs to the first subgraph that names it, as in Mermaid. A subgraph inside
  a subgraph, an edge to a subgraph, an empty subgraph and a frame too wide for the screen draw
  as the source under a note that names the reason. A flowchart with no subgraph draws as before.
  (handily-36bsx.10)
- **Bar, line and pie charts draw in the terminal.** reply-view draws a mermaid `xychart-beta`
  or `xychart` bar chart upright, with each value above its bar, when it has at most 12 bars that
  fit, and across with each value at the right edge when it does not. A line chart draws as steps
  with `●` at each value, and on a screen of 40 columns or less as bars across with a note. A
  second series draws `▒` for bars or `◇` for a line, and a legend names both series by their
  shape. A `pie` draws one bar per slice, largest first, with its share and its value. A chart with
  no values, a value that is not a number, a pie slice below 0 or more than 40 bars shows its
  source under a note that names the reason. `/replies copy chart` copies the source of the last
  chart. The desktop app shows each chart in a plain code block (handily-36bsx.6).
- **Gantt diagrams draw in the terminal.** reply-view draws a mermaid `gantt` as one row per task,
  with a bar across one date axis that all the tasks share, and each `section` as a bold heading.
  The fill tells the kind of a task: `█` a task, `▓` an active task, `░` a done task and `◇` a
  milestone. A crit task draws in the heading colour with a bold label, and a last line names the
  kinds. The view reads the `dateFormat`, the `axisFormat`, `tickInterval`, durations, `after` and
  `until`, and fits the drawing to the screen at 80, 40 and 30 columns. `excludes`, a `vert`
  marker, an unknown task id and a date that does not match the `dateFormat` show the source under
  a note that names the reason. The desktop app shows the drawing in a plain code block
  (handily-2dpxv0.4).
- **A Mermaid git graph draws as lanes.** In reply-view, a `gitGraph` draws top down with one
  lane for each branch, in its cycle colour. A commit draws `●`, a reverse commit `⊗`, a
  highlight commit `▮` and a merge `◉`, with its id, message and tags. A merge and a new branch
  draw as joins between lanes. A cherry-pick names the commit that it copies. A label that does
  not fit wraps under its lanes. `gitGraph BT:` and a graph that Mermaid refuses draw as their
  source under a note that names the reason. (handily-2dpxv0.1)
- **A Mermaid mind map draws as a tree.** In reply-view, a `mindmap` draws its root in a frame
  of its shape and every other node after `├─` or `└─`. Each node of the first level and the
  nodes under it take one cycle colour. A long node wraps under its own text. An icon, a
  markdown string and a second root draw as the source under a note that names the reason.
  (handily-2dpxv0.2)
- **A Mermaid timeline draws down an axis.** In reply-view, a `timeline` draws its title, each
  section as a dotted row, and each period as `●` with its events after `•`. Each section takes
  one cycle colour. On a narrow screen, the events stand under their period. A timeline that
  does not parse or has no period draws as its source under a note that names the reason.
  (handily-2dpxv0.3)

### Changed

- **The diagram hint names every kind of diagram that draws.** In reply-view, the hint that
  `diagramHints` adds to a typed prompt names `flowchart`, `sequenceDiagram`, `stateDiagram-v2`,
  `classDiagram`, `erDiagram`, `pie`, `xychart`, `gantt`, `gitGraph`, `mindmap` and `timeline`.
  Before, it named only
  `flowchart` and `sequenceDiagram`. The names come from the list that the parser checks, and a
  test fails when the hint names a kind that does not draw. The hint now says that a flowchart
  may group boxes in a `subgraph` that does not nest, and no longer forbids `subgraph`. It costs
  about 230 tokens, measured with `claude -p` on Claude Code 2.1.318. When the fold cuts a tall
  diagram, the fold row names the kind in plain words, such as `flowchart` or `ER diagram`.
  (handily-2dpxv0.27)

### Fixed

- **A folded reply never shows the title line of a diagram alone.** In reply-view, when the first
  30 rows of a long reply end inside a drawn diagram, the preview shows the whole diagram when it
  then takes 60 rows or fewer. A taller diagram shows its title line and first rows, and the fold
  row names the kind and the hidden rows, such as `… sequence diagram, 39 more rows`. When fewer
  than 5 rows of the drawing fit, the preview ends before the diagram. Before, a reply with a
  state, a class and an ER diagram showed only `── mermaid · class ──` above its fold row.
  (handily-2dpxv0.26)

## handily-reply-view 0.17.0 - 2026-11-04

### Added

- **The line at the end of a turn shows its duration and end time in colour.** On the terminal
  handily-reply-view draws the line such as `✻ Baked for 6m 20s · done 2:32 PM` again. It keeps
  the word of Claude Code, and the duration and the end time draw in the number colour of the
  palette. The end time has the format of Claude Code: the `Time format` and `timeZone` settings
  and the locale of `LC_ALL`, `LC_TIME` or `LANG`. A line whose end time the mod did not see
  shows no time. When the line is wider than the screen, `done` drops first, then the end time.
  Claude Code still draws the line while an agent of the session runs, in the ctrl+o view, when
  `Show turn duration` is off, when the `Time format` is a pattern, when `/replies` is off and on
  the desktop app. The line of the mod does not show the token budget or the count of hidden
  messages. It does not see a background shell, monitor or workflow, so it can say done while one
  still runs (handily-0noeh).
- **Headings, lists, task lists, quotes, alerts and links in replies draw in their own look.** On
  the terminal handily-reply-view now draws these blocks itself, by `docs/mocks.md` 15.1. A
  heading draws without its `#` marks. The new `headingStyle` setting picks its look: `banner`,
  the default, draws a box around H1 and a `━` rule under H2, and `bold`, `underline` and
  `uppercase` draw no box. A stored value outside the options draws `banner`, and the debug log
  names the value. A list draws the bullets `•`, `◦` and `▪` by its level, and level 4 and
  deeper keep the indent of level 4. A done task draws `[✓]` with its text dim and struck
  through, and a task list of 3 or more tasks ends with a dim line such as `2 of 5 done`. Each
  level of a quote draws its own `▌`. A quote that starts with `[!NOTE]`, `[!TIP]`,
  `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` draws as a box with the kind as a word on its top
  edge, and under 40 columns as a bar with the word on its first line. A link draws as a link,
  and the host of its address follows in dim when the text differs from the address. A
  `javascript:` or `data:` address draws as text. The `highlight` setting `off` leaves these
  looks as they are. With the `catppuccin-mocha` palette on a dark theme, the boxes of a diagram
  cycle 6 colours, and with the theme keys 3. On the desktop app prose keeps the look of Claude
  Code. A block that the view cannot prove simple keeps the look of Claude Code, and copy and
  copy as text copy the same text as before (handily-36bsx.2).
- **Diagrams draw rounded boxes, coloured messages and styled labels.** In reply-view, every box
  of a flowchart and every participant of a sequence diagram has rounded corners. A decision and
  a note keep square corners. A sequence diagram with lifelines longer than 10 rows draws its
  participants again at the bottom in the same colours. The line and the head of a message take
  the colour of the sender. A label with `**bold**`, `_italic_` or `<u>underline</u>` draws in
  that style, and its width counts without the marks. The note of a diagram that is too wide
  ends with "Widen the window or shorten the labels." (handily-36bsx.3)

### Changed

- **Inline code keeps its colour with the highlight off, and addresses and slash commands stay
  plain.** In handily-reply-view the `highlight` setting `off` now leaves out only the colours of
  numbers, durations, versions and paths. Inline code keeps `permission`, as Claude Code draws
  it and as mock P5 shows. An IPv4 address such as `192.168.1.1` and a slash command such as
  `/config` no longer highlight. When a narrow table draws one block for each row on the
  terminal, one blank line now stands between the blocks, made the same way as the blank line
  between the blocks of a reply (handily-8wxdwh).

## handily-board 0.19.1 - 2026-11-04

### Fixed

- **An approved call no longer shows needs you while it runs.** handily-board cleared a
  permission ask only when the whole call ended. So a call that you or the auto mode classifier
  approved in under 3 seconds, and that then ran longer, showed `needs you` on its agent row,
  counted as a wait on the Session line and in the status line, and sent a notice. The board now
  forgets the ask when Claude Code records the decision for the call, the telemetry record
  `tool_decision`. A refusal clears the ask in the same way. An ask with no decision after
  3 seconds still shows `needs you` and sends the notice. The board passes every telemetry
  record on unchanged (handily-bc7hqa).

## handily-reply-view 0.16.0 - 2026-11-01

### Added

- **Tables in replies draw in a full box by default.** The `tableStyle` setting of
  handily-reply-view now has the default `box`. On a screen of 40 columns or more a table draws
  in a box with a double rule under its header and a rule between every row, and the copy
  buttons stand under the box. A stored value other than `rules` or `box` draws the box, and
  the debug log names the value. On the desktop app a table draws in the `rules` style, whatever
  the setting. `/config` › Table style › `rules` restores the earlier look (handily-36bsx.1).
- **Numbers, paths and inline code in replies draw in their own colours.** On the terminal
  reply-view draws every reply. The numbers, durations, versions, paths and inline code in its
  paragraphs, list items and table cells draw in three colours, by the rules of
  `docs/mocks.md` 14.5. Words such as `p95`, `x86_64`, `sha256`, `and/or`, `1/2` and a URL stay
  plain. The new `highlight` setting `off` leaves out only these colours. Copy and copy as text
  copy the same text with the highlight on or off. Headings, quotes, links and HTML keep the
  look of Claude Code (handily-36bsx.1).
- **reply-view follows the Palette setting.** With the `handily` Palette `catppuccin-mocha` and
  a dark theme, or the theme `auto`, the table header, the rules, the numbers, the inline code,
  the paths, the links and the diagram parts draw the Catppuccin Mocha colours (MIT) on the
  terminal. A light or ANSI theme and the desktop app keep the theme keys (handily-36bsx.1).

## handily-board 0.19.0 - 2026-11-01

### Added

- **The board shows a Log, a richer gate, agent cards and more on the main line.** The Session
  frame title ends with the waits and then `▶ working` or `○ idle`. The context row shows the
  tokens over the window, such as `124k/200k`. The model row counts the main loop requests as
  `N req` and shows the latest time to first token as `ttft 1.2s`. From body 56 each limit shows
  when it resets. The gate row shows the total, a counts row shows allowed, asked and denied,
  and three plain buttons with the hotkeys `f`, `s` and `o` show the last 5 checks of the file,
  shell and other families. Agents that fit side by side draw as cards with their state, task,
  type, tokens, steps and a clock that ticks each second while the tab shows. The digits 1 to 5
  open and close an agent. When the cards do not fit, a terminal body of 80 or more draws the
  lanes and a narrower body draws rows. The new Log shows the prompts, spawns, completions,
  edits, errors and denials, newest first, and an open card or a transcript in view filters it
  to that agent. `/board stats` adds the requests, the time to first token, the tokens over the
  window, the resets and the verdicts in words, and `/board log [agent]` prints the kept log
  (handily-ntinw.1).

## handily 0.11.0 - 2026-11-01

### Added

- **A Palette setting and `/handily palette`.** The bundle `handily` declares the setting
  Palette in `/config`, `theme` or `catppuccin-mocha`, with the default `theme`. With
  `catppuccin-mocha` on a dark theme or the theme `auto`, the board frames, the gauge fill and
  the rules draw the Catppuccin Mocha colours (MIT). An ANSI theme keeps the theme keys. States
  keep the theme keys. `/handily palette` names the stored value and the theme and prints each
  role with its theme key and hex (handily-ntinw.1).

## handily-filetree 0.13.1 - 2026-11-01

### Fixed

- **In the nerd set, a wide icon no longer runs into the name.** On the terminal, the files tab
  draws two spaces after each type icon and each folder icon, so a terminal that draws an icon
  two cells wide keeps a gap before the name (handily-ctxju).

## handily-filetree 0.13.0 - 2026-11-01

### Added

- **The files tab colours every folder and adds type icons, chevrons, a right column and a now
  row.** A folder with no git change draws in `planMode`, and the chevrons `▸ ▾` draw dim in both
  glyph sets. In the nerd set on the terminal, a folder row adds the folder icon after the
  chevron, and a file row adds a type icon after the git letter. An open folder draws no agent
  mark and no age, and a zero count `+0` or `-0` draws dim. A path that
  `git status --ignored=matching` reports, and a name that starts with a dot, draw dim, and an
  ignored folder reads `ignored`. Each row is one Button that draws to the body width, so the
  focus inversion covers the row, and the diff of a folder moves to `[ diff docs/ ]` on an opened
  file row in it. The `[ +/- ]` button, or `i`, cycles the right column through `+/-`, `date`,
  `size` and `lines` for the session. While a tool call runs on a file, its row draws on the
  `subtle` background with the age `now` (handily-ntinw.2).

## handily-reply-view 0.15.0 - 2026-10-30

### Added

- **reply-view lists your prompts in a prompts tab and jumps between them.** `/replies prompts`
  opens a `prompts` tab with one row for each prompt that you typed: its number, its time, its
  first line and its count of tool calls. The selected prompt shows `▸`, the whole prompt in up to
  3 lines and the tools by name. A press on a row, the buttons `prev`, `next` and `last`, and the
  commands `/replies next`, `/replies prev` and `/replies prompt 9` move the transcript to that
  prompt in fullscreen. A jump that Claude Code refuses shows `could not jump to prompt` and the
  reason in words. A compaction draws a dim rule in the list (handily-bktw4).

## handily-tests 0.1.0 - 2026-10-30

### Added

- **The new mod `handily-tests` lists each failed test by name.** It reads the output of a Bash
  call that runs vitest, jest, node --test or pytest. The runner comes from the output format,
  so `npm test` that runs vitest counts as vitest. The `tests` tab shows each failure with its
  file, its line and its assertion diff, and a list of the last runs. `/tests` opens the tab,
  `/tests close` closes it, `/tests list` prints the last run as text and `/tests clear` empties
  it. The status line shows `tests: 1 failed · 3 of 4 passed`, and the setting `statusLine` can
  turn it off. A cut, background or interrupted run says so in words and never shows a pass.
  Output in another format changes nothing. The bundle `handily` installs the mod, and
  `/handily` lists it (handily-tm544).

## handily 0.10.0 - 2026-10-30

### Added

- **The bundle `handily` installs `handily-tests`, and `/handily` lists it.** One install of
  `handily` now gets 8 mods (handily-tm544).

## handily 0.9.0 - 2026-10-29

### Added

- **A Glyphs setting and `/handily glyphs` test a terminal for Nerd Font icons.** The bundle
  `handily` declares the setting Glyphs in `/config`, `plain` or `nerd`, with the default
  `plain`. `/handily glyphs` names the setting and prints the plain mark and the Nerd Font icon
  of each of ten roles between bars, with the icon name. When each icon fills one cell, the
  terminal has a Nerd Font Mono font. A stored value other than `plain` or `nerd` is named on
  the first line. `/handily` with another argument names it and the accepted forms
  (handily-5jdtf.1).

## handily-board 0.18.0 - 2026-10-29

### Added

- **The board draws its marks from the Glyphs setting.** With Glyphs `nerd`, the this session
  tab, the this machine tab, the task band, the plan line and the task rows in the transcript of
  `handily-board` draw the Nerd Font icons in a terminal. The agent lanes end in the icon of
  their state. In a session with a terminal, the status line and `/board stats` use the bell
  icon. Each icon takes the place of one plain mark, so every line keeps its width. The running
  call mark `▸`, the progress bar, the gate strip, the lane cells, the rules and the row bullet
  `●` stay the same. The desktop app draws plain, whatever the setting is. An open pane draws
  again after a change of the setting in `/config` (handily-5jdtf.3).
- **Toasts draw their marks from the Glyphs setting.** The toasts of `handily-board`,
  `handily-filetree`, `handily-item-toasts`, `handily-reply-view` and `handily-simple-view`
  draw the Nerd Font icons when Glyphs is `nerd`, and the plain marks otherwise. A toast
  without the bundle `handily`, or with a stored value other than `plain` or `nerd`, draws
  plain. Each mod reads the setting when the session starts and after a change of it in
  `/config`. A blocked toast and a toast that waits for you stay 10 seconds in both sets, and
  every toast stays on screen for the same time in both sets (handily-5jdtf.2).

## handily-filetree 0.12.0 - 2026-10-29

### Added

- **The files tab draws its marks from the Glyphs setting.** With Glyphs `nerd`, the files tab
  in the terminal draws the Nerd Font icons for an edit, a read, a closed folder and an open
  folder. The Files header draws the branch icon in place of the `·` before the branch. The
  task counts line and the title of an edit step draw the same icons. The git letters, the
  arrows, the line counts and the widths of all lines stay the same in both sets. The desktop
  and the other surfaces draw plain. A change of the setting in `/config` draws the open tab
  again (handily-5jdtf.4).
- **Toasts draw their marks from the Glyphs setting.** The toasts of `handily-board`,
  `handily-filetree`, `handily-item-toasts`, `handily-reply-view` and `handily-simple-view`
  draw the Nerd Font icons when Glyphs is `nerd`, and the plain marks otherwise. A toast
  without the bundle `handily`, or with a stored value other than `plain` or `nerd`, draws
  plain. Each mod reads the setting when the session starts and after a change of it in
  `/config`. A blocked toast and a toast that waits for you stay 10 seconds in both sets, and
  every toast stays on screen for the same time in both sets (handily-5jdtf.2).

## handily-item-toasts 0.8.0 - 2026-10-29

### Added

- **Toasts draw their marks from the Glyphs setting.** The toasts of `handily-board`,
  `handily-filetree`, `handily-item-toasts`, `handily-reply-view` and `handily-simple-view`
  draw the Nerd Font icons when Glyphs is `nerd`, and the plain marks otherwise. A toast
  without the bundle `handily`, or with a stored value other than `plain` or `nerd`, draws
  plain. Each mod reads the setting when the session starts and after a change of it in
  `/config`. A blocked toast and a toast that waits for you stay 10 seconds in both sets, and
  every toast stays on screen for the same time in both sets (handily-5jdtf.2).

## handily-reply-view 0.14.0 - 2026-10-29

### Added

- **Toasts draw their marks from the Glyphs setting.** The toasts of `handily-board`,
  `handily-filetree`, `handily-item-toasts`, `handily-reply-view` and `handily-simple-view`
  draw the Nerd Font icons when Glyphs is `nerd`, and the plain marks otherwise. A toast
  without the bundle `handily`, or with a stored value other than `plain` or `nerd`, draws
  plain. Each mod reads the setting when the session starts and after a change of it in
  `/config`. A blocked toast and a toast that waits for you stay 10 seconds in both sets, and
  every toast stays on screen for the same time in both sets (handily-5jdtf.2).

## handily-simple-view 0.10.0 - 2026-10-29

### Added

- **Toasts draw their marks from the Glyphs setting.** The toasts of `handily-board`,
  `handily-filetree`, `handily-item-toasts`, `handily-reply-view` and `handily-simple-view`
  draw the Nerd Font icons when Glyphs is `nerd`, and the plain marks otherwise. A toast
  without the bundle `handily`, or with a stored value other than `plain` or `nerd`, draws
  plain. Each mod reads the setting when the session starts and after a change of it in
  `/config`. A blocked toast and a toast that waits for you stay 10 seconds in both sets, and
  every toast stays on screen for the same time in both sets (handily-5jdtf.2).

## handily-board 0.17.0 - 2026-10-29

### Added

- **The board frames its sections and shows gauges, a gate strip, the model and a turn receipt.**
  On the terminal, from a body of 41 columns, the Session, Tasks and Agents sections of
  handily-board draw in rounded text frames in `claude`, `planMode` and `merged`, with the title
  on the top edge. Below 41 columns, inline above the prompt and on the desktop app, each title
  is bold in its key and no frame draws. The context shows a gauge of 10 cells and the 5 hour and
  7 day limits gauges of 5 cells, each rounded down beside its percent, in `warning` with `high`
  from 80 percent. A gate row shows the last 20 permission checks as cells (`▮` allowed, `▯`
  asked, `■` denied) with the counts of the file, shell and other tools, or `1 denied` when a
  denial is among them. A model row shows the model and the effort of the latest main-loop
  request and the permission mode of the latest classic event. A receipt row shows the turn time,
  the edits, the errors and the cost added, and the last turn dim when idle. An opened agent row
  shows its last 3 tool calls and the first line of its answer, with credentials masked.
  `/board stats` lists the same figures as words (handily-9seiy.2).

## handily-reply-view 0.13.0 - 2026-10-29

### Added

- **Tables and diagrams in a reply draw in colour, and a table can draw in a box.** The header
  cells of a table are bold in the theme colour `claude`, the rules are in `subtle`, and a cell
  that holds only a number is in `planMode`. A cell shows inline code in `permission`, bold text
  bold and a link underlined in `suggestion`, without the markdown marks. The rule under the
  header is now a double rule, `═╪═`. The new setting Table style draws a full box with `box`
  at 40 columns or more. The default `rules` keeps the layout without a box. A stored value that
  is neither option draws `rules`, and the debug log names the value. On the terminal, the boxes
  of a diagram take `suggestion`, `planMode` and `merged` in turn, the arrow heads are in
  `claude`, and the lines and labels are in `inactive`. `copy drawing` copies the plain lines.
  The desktop app draws a diagram in a code block, as before (handily-9seiy.1).

## handily-filetree 0.11.0 - 2026-10-29

### Added

- **The files tab colours folders by their git state and shows line counts and the upstream.**
  A folder name draws in error for `U` or `D` below it, else in warning for `M` or `R`, else in
  success for `A` or `?`. After each git status with a tracked change, one
  `git diff --numstat` gives each changed file and folder `+N` in success and `-N` in error, and
  the header the totals. A binary file shows `bin`, and so does a folder of only binary changes.
  An untracked file shows no count. The count runs after the status call ends, so a Bash call
  does not wait for it. When the count fails or times out, the tree stays and a dim note at the
  foot names the cause, with `[ retry ]`. After two runs over 5 s the count stops, and the note
  says so. The ahead count draws in success and the behind count in warning, and a second header
  line shows the upstream name dim. Below body 41 the counts drop and the colours stay. Inline
  above the prompt the upstream name drops (handily-9seiy.3).

## handily-board 0.16.0 - 2026-10-29

### Added

- **The Session details show a context trend, the turns left before auto-compact and the context
  parts.** The trend has one bar for each main turn and the mean growth of the last 5 turns. A
  compaction starts it again. The auto-compact line names the threshold and the turns left, and
  says `soon` in the warning colour from 2 turns left. `[ context parts ]` lists the parts of the
  context with their tokens and their percent of the compaction window. `/board stats` prints the
  same lines as text. A host that gives no parts shows `no breakdown on this host`
  (handily-u2exd).

## handily-filetree 0.10.0 - 2026-10-29

### Added

- **The files tab steps through the edits of the last turn.** After a main turn ends, the files
  tab shows `[ last turn: 3 edits ]` (key `l`). A press shows `edit 1 of 3` with the patch of
  that Edit or Write call, not the file against HEAD. `[ prev ]` and `[ next ]` (keys `p` and
  `n`) walk the edits in turn order, and `[ back ]` (key `b`) returns to the tree. A subagent edit
  counts for the main turn in which it ended and shows the agent label of the board. An edit held
  for review says `held`. `/tree edits` opens edit 1, and `/tree edits 2` opens edit 2. The tab
  keeps the first 50 edits and 400 lines of each patch (handily-dqmse).

## handily-board 0.15.0 - 2026-10-29

### Added

- **A wide board gives each agent row a ctx column and a lane.** From a body of 80 columns, each
  agent row of `/board` shows the context of its latest model request and a lane on one time
  axis, from the first spawn to now. The lane of an agent that waits for you ends in `◆`, and
  the lane of a failed agent ends in `■`. Below 80 columns the rows stay as they were
  (handily-xsjad.8).
- **A machine card warns of a high context.** On the `this machine` tab, the card of a session
  that runs the board shows `ctx 91% high` and the cost of that session when its context is at
  80 percent or more. Under 80 percent, the card has no context line. Each session keeps the
  figures in its store key (handily-xsjad.11).
- **The files tab shows the files of one board task.** Each touch of a file keeps the board
  tasks that were in progress at that moment. `/tree task 2` narrows the files tab to the files
  read or edited while task 2 ran, with a counts line such as
  `✎ 1 edited · ◦ 2 read while task 2 ran`. `[ clear ]` or the key `c` returns to the work view.
  An opened task on the board gets a `[ files ]` button that runs `/tree task 2` when `/tree`
  is listed (handily-02b2v.8).

## handily-filetree 0.9.0 - 2026-10-29

### Added

- **The files tab shows the files of one board task.** Each touch of a file keeps the board
  tasks that were in progress at that moment. `/tree task 2` narrows the files tab to the files
  read or edited while task 2 ran, with a counts line such as
  `✎ 1 edited · ◦ 2 read while task 2 ran`. `[ clear ]` or the key `c` returns to the work view.
  An opened task on the board gets a `[ files ]` button that runs `/tree task 2` when `/tree`
  is listed (handily-02b2v.8).

## handily-reply-view 0.12.0 - 2026-10-29

### Added

- **reply-view can ask Claude for a mermaid diagram, with a measured cost.** The new
  `diagramHints` setting is `off` by default. When it is `on`, or after `/replies hints`, each
  prompt that you type carries one hint of 350 characters. The hint asks for a flowchart or a
  sequence diagram when a flow or an exchange reads better as a diagram. It costs about 140
  tokens for each prompt, measured on 2026-10-29. A prompt that a plugin or the Remote Control
  bridge sends carries no hint, and neither does a slash command. No hint goes out while the
  reply view is off or the `diagrams` setting is `off` (handily-5zzxk.8).
- **reply-view copies a block of the last reply from the keyboard.** `/replies copy diagram`,
  `/replies copy table` and `/replies copy code` copy the last block of that kind in the last
  reply. Each copies the same text as the button of the block, and its toast names it as the
  button does. `/replies copy reply` copies the whole reply. When the last reply has no block of
  that kind, the command says so and names `/replies copy reply`. A `/clear` forgets the last
  reply (handily-5zzxk.9).

### Fixed

- **reply-view keeps the fold row and the copy button of a code block inside a very narrow
  reply.** When a reply is narrower than `[ more ] [ copy reply ]`, the count of hidden lines
  stands on its own line and each button stands on its own line under it. When a reply is
  narrower than the title of a code block with its `[ copy ]` button, the button moves under the
  title. Both use the rule of the table and diagram buttons (handily-zv540).

## handily-filetree 0.8.0 - 2026-10-29

### Added

- **filetree work view fits a large repo.** A chain of folders with one child folder at each
  level now shows as one row, such as `src/api/`, with the git counts of its top folder. A
  folder that the person closed ends the chain. The work view shows at most 40 rows. A more
  row such as `[ +9 changed in 6 folders ]` counts the hidden files that git shows as changed
  and the folders that hold them. When no hidden file is changed, it reads `[ +21 more ]` and
  counts the hidden rows. A press on it shows them all. The tree stops at 1,000 rows and says
  so: `1,000 rows drawn, the most a pane takes.` with `Close a folder, or [ work only ].` While
  an agent is picked or in view, the folder rows keep their git counts (handily-9nmpi).

## handily-board 0.14.0 - 2026-10-29

### Added

- **board offers the steps of an approved plan as tasks.** When you approve a plan of Claude
  with a numbered list, a button under the plan row, a Plan block on the board and
  `/board plan` add each step as a pending task of `claude`, in order. Nothing is added until
  you press. A full list, a bad step and a later plan are refused by name, and Claude is told
  at your next prompt (handily-9uj3n.7).
- **board lists the tasks that Claude assigns to you.** The new model tool `task_assign`
  assigns something to do, a question or a choice. The tasks show under `For you` above the
  task list, with done, answer, option and reject buttons and with `/board done`,
  `/board answer`, `/board pick`, `/board reject` and `/board undo`. Your next prompt carries
  every result to Claude in one note (handily-9uj3n.8).
- **board shows a task band above the prompt.** While the `this session` tab is not shown, one
  line shows the current task, its time, done of total and a `[ board ]` button that opens the
  tab. Open tasks for you come first, and an approved plan shows its add button. The new
  setting `band` turns the band off. The board yields to another mod that draws the band
  (handily-9uj3n.9).

## handily-filetree 0.7.0 - 2026-10-29

### Added

- **filetree opens on the work view.** The `files` tab now shows only the files that an agent
  read or edited and the files that git shows as changed, under their folders, and ends with
  `work view: touched and changed files`. `[ all files ]`, or `v` while the tab has the keyboard,
  shows the whole tree, and `[ work only ]` goes back. With nothing touched or changed, the tab
  reads `No changed or touched files.` Inline above the prompt, the tab shows the work view as a
  flat list of paths in at most 8 rows, the files in `Now` first. In a narrow dock, the agent
  filter moves below the buttons (handily-02b2v.11).

## handily-board 0.13.0 - 2026-10-29

### Added

- **board gives a task a new title with `/board edit`.** `/board edit <n> <title>` changes the
  title of task `n` in place, and Claude reads the change in the note at your next prompt. An
  empty title, a title of more than 200 characters and a title with a control character are
  refused by name, and the old title stays (handily-9uj3n.4).
- **board lets Claude add several tasks in one call at a chosen place.** `task_add` takes
  `titles`, a list of tasks in the order of the work, and `before`, the id of the task that the
  new tasks go before. The answer names the new ids. A batch that would pass the limit of 100
  tasks, or that holds one bad title, is refused whole and adds nothing (handily-9uj3n.5).
- **board shows progress, a stalled task and a finished plan in the task header.** The header
  draws a bar split into done, in progress and pending tasks, with their counts, for example
  `Tasks  ▰▰▱▱ 1/4 · ▶1 ○2 · 14m`. The time of a task in progress turns to the warning colour
  when its current run passes 15 minutes. When every task is done, the header shows
  `✓ all 4 done` and the time until the last task was done (handily-9uj3n.6).

## handily-simple-view 0.9.0 - 2026-10-29

### Added

- **simple-view draws an Edit, Write or Read call that a hook refused as one row.** The row
  shows the tool, the path, `refused` and the first line of the hook message, and the error
  block of Claude Code is gone. A refused `Grep` or `Glob` call shows its pattern in the same
  way. Another error of these tools keeps the row of Claude Code (handily-fwkt.8.27).

## handily-board 0.12.0 - 2026-10-29

### Changed

- **The board shows its toasts in the shared toast layout and drops the toasts that the pane
  already shows.** An add, a remove or a move from the pane that Claude is told about shows no
  toast. A refusal starts with `■` and names its reason on its own line, such as
  `■ Not added`, then `app-gh78 is closed in beads`, and stays 10 s. A status change from the
  pane reads `✓ Task 3 is now done`, then the quoted title. The board that waits for a wider
  terminal reads `◆ Board waits for a wider terminal`, then `run /board to open it here`. No
  board toast holds a line break or the tracker notice. The replies of `/board` do not change
  (handily-ftx0x.4).

### Fixed

- **board README says how the keyboard reaches the task rows.** `/board` already gives the keyboard
  to the tab it brings forward, so Tab reaches the task rows at once. ctrl+x tab moves the keyboard
  on to the next tab, and from the last tab back to the prompt. Pressed on the this session tab,
  it gave the keyboard to the this machine tab, and Tab seemed to skip the task rows
  (handily-9uj3n.10).

## handily-reply-view 0.11.0 - 2026-10-29

### Fixed

- **reply-view keeps the copy buttons of a table or a diagram inside a narrow reply.** When a
  reply is narrower than the line `[ copy ] [ copy as text ]` or `[ copy ] [ copy drawing ]`,
  each button stands on its own line. When one button is wider than the reply, its label is cut
  with an ellipsis, as in `[ copy dr… ]`, and the button still copies the whole text
  (handily-5zzxk.10).

## handily-reply-view 0.10.0 - 2026-10-28

### Added

- **reply-view draws a mermaid sequence diagram in a reply as a diagram.** A complete reply with
  a `mermaid` block that holds a `sequenceDiagram` shows the drawing in place of the source, under
  the title line `── mermaid · sequence ──`, with the `[ copy ]` and `[ copy drawing ]` buttons.
  Each participant gets a box and a lifeline. A message draws its label above a solid or dashed
  arrow. A message to the same participant draws as a loop. Notes, `autonumber` and the blocks
  `loop`, `alt`, `opt`, `par`, `critical`, `break` and `rect` draw too. A label wraps to fit the
  screen in at most 3 lines. A diagram that is still too wide draws as its source under the note
  `diagram not drawn: it takes 50 columns, the screen has 38.` The note
  `sequenceDiagram does not draw yet` is gone (handily-5zzxk.7).

## handily-board 0.11.0 - 2026-10-28

### Added

- **board marks a slow or a quiet subagent on its row.** A running agent whose tool call has run
  for more than 30 seconds reads `slow 45s`, with the time of that call. A running agent with no
  event for 2 minutes reads `quiet 3m`, with the time since its last event. The word takes the
  warning colour and the mark stays `▶`. The board starts no timer for these states: a shown tab
  reads them when it draws again every 10 seconds (handily-xsjad.6).
- **board prints the session figures and the agents as text with `/board stats`.** The reply
  has the Session line with its waits, context and cost, the details with the context of the
  window, the compactions, the last turn and the limits with their resets, the checks, each
  waiting agent, and each agent with its state and context. The board does not need to be open.
  When the host gives no usage, the reply says `no context or cost on this host` and shows no
  context, cost or limit. `/board frob` now lists `/board stats` (handily-xsjad.10).

## handily-board 0.10.1 - 2026-10-28

### Changed

- **board sets the status line only for a wait, and never for the context.** The Claude Code
  status line already shows the context, so the board line `ctx 91% high · /compact frees it` is
  gone, and a wait no longer ends with `· ctx 91% high`. A subagent that waits for permission
  still shows `◆ scout waits for permission: Bash npm test`, and the Session line of the board
  still says `high` from 80 percent (handily-xsjad.14).

## handily-board 0.10.0 - 2026-10-28

### Added

- **board opens the Session details under the Session line: the context, the compactions, the
  last turn and the rate limits.** Press the Session line. The details show
  `context 124k of 200k · 1 compaction`, the duration and the cost of the last main turn with its
  edits, errors and spawned agents, and `limits 5h 31% · 7d 13%` with the time until each limit
  resets. A plan that reports no rate limits shows `limits: none reported`. From 80 percent, the
  details add that `/compact` or `/clear` frees the context. The permission checks follow
  (handily-xsjad.4).
- **board shows the context and the output tokens of a subagent on its opened row.** The line of
  the tool calls reads `7 tool calls · ctx 48k · out 6.1k`, from the usage of the latest model
  request of the agent that the engine event `turn.step` reports. A request that stopped at its
  output limit shows `stopped at max_tokens · ctx 198k`. The board passes the response of a main
  loop request on as it arrives and reads none of it (handily-xsjad.7).

## handily-filetree 0.6.0 - 2026-10-28

### Added

- **filetree marks the files that a Bash call changed.** At the start of a `Bash` or
  `PowerShell` call the mod takes a fresh git status, and after the call it compares. Each file
  whose git state or time stamp changed while the call ran gets `✎` with the agent that ran it.
  Outside a git repo, the mod lists the open folders at the start and the end of the call, with
  no process. The mod reads no command text and runs no `find`. It never guesses one agent: a
  change that came before the call or after its end gets no mark. When calls of two or more
  agents ran at the same time, the row shows `2 agents`, and the open row says
  `changed while Bash of main and scout ran` (handily-02b2v.6).

## handily-reply-view 0.9.0 - 2026-10-28

### Added

- **reply-view draws a mermaid flowchart in a reply as a diagram.** A complete reply with a
  `mermaid` block that holds a `flowchart` or `graph` shows the drawing in place of the source,
  under the title line `── mermaid · flowchart ──`. `[ copy ]` copies the source and
  `[ copy drawing ]` copies the drawn lines, and each toast names what it copied. A block that
  does not draw keeps the look of a fenced block, under one dim note with the reason, such as
  `diagram not drawn: it takes 59 columns, the screen has 38.` A diagram draws whole or as its
  source. A sequence diagram draws as its source for now, with the note
  `diagram not drawn: sequenceDiagram does not draw yet.` A later version draws it. When a long
  reply folds inside a diagram, only the title line of the diagram shows. The new setting
  `diagrams` is `on` by default, and `off` draws every mermaid block as before (handily-5zzxk.6).

## handily-board 0.9.0 - 2026-10-28

### Added

- **board sends a desktop notice when a session needs you.** When a permission ask of this
  session, of the main loop or of a subagent, is still not settled after 3 seconds and the this
  session tab is not shown, the board sends one notice through `$.ui.notify`, for example
  `app needs you: scout waits for permission: Bash npm test`. Each wait sends at most one notice,
  and an ask that the auto mode classifier settles before 3 seconds sends none. When Claude Code
  reports that it sent nothing, as on the desktop app, the board shows the same text as a toast
  (handily-8jno3).
- **board names a waiting agent and a high context on the status line.** While the this
  session tab is not shown, the status line reads, for example,
  `◆ scout waits for permission: Bash npm test · ctx 91% high`, `◆ 2 agents wait for permission`
  or `ctx 91% high · /compact frees it`. A wait is an ask of a subagent that is not settled after
  3 seconds, the same wait that the agent rows show as `needs you`. The board clears the line
  when nothing waits and the context is under 80 percent, and while the this session tab is
  shown. The new setting `statusLine` takes `attention`, the default, or `off`, which never sets
  a status line (handily-xsjad.9).

## handily-filetree 0.5.0 - 2026-10-28

### Added

- **filetree shows the preview and the diff of a file.** A press on a file row opens it with
  `[ preview ]`, `[ diff ]`, `[ copy path ]` and `[ @ to prompt ]`. The preview shows at most
  2,000 lines in the Code element, or a Markdown file in the Markdown element. A binary file, a
  file over 4 MiB and a file that the mod cannot read each show a one-line note. The diff runs one
  `git diff HEAD` and is cut only at the end of a hunk. An untracked file, or a repo with no
  commit, shows as one added hunk with no process. A press on the counts of a folder shows the
  diff of at most 50 changed files under it (handily-02b2v.7).

## handily-board 0.8.0 - 2026-10-28

### Added

- **board shows a subagent that waits for your permission answer as needs you, and the last 5
  permission checks.** When the verdict of the engine event `tool.check` for a subagent call is
  `ask`, the agent row says `asked`. When the call is still not settled 3 seconds later, the row
  says `needs you` with a `waits for: permission · Bash npm test` line, the Agents header counts
  it, and the Session line starts with `◆ 1 waits`. The mark clears when the call runs, when the
  answer refuses it, and when the turn of the agent ends. An ask that the auto mode classifier
  settles before 3 seconds draws no mark. Claude Code gives no event when the dialog opens or
  closes, so the mark stays while an allowed call runs. After the first check, a press on the
  Session line shows the counts of the checks, and `last 5 checks` shows the newest 5 with the
  verdict word, the tool and the target. The board masks the credentials in each target
  (handily-xsjad.5).

### Security

- **board masks a credential in a call target on every row.** Before, the `▶ Now` row and the
  agent rows drew the target of a call as it came, so a command such as
  `GITHUB_TOKEN=ghp_… gh pr list` showed its token. Every row now masks it by the same rule as
  the checks list: `GITHUB_TOKEN=*** gh pr list` (handily-ygiyf).

## handily-filetree 0.4.0 - 2026-10-28

### Added

- **filetree marks which agent read or edited each file.** A row shows `◦` for a read and `✎`
  for an edit, then the agent label of the board and the age. A folder shows the latest mark
  under it. A `Now` block lists the latest file of each agent. A denied or failed call removes
  its mark. A `Grep` marks its first 12 files, and the `Now` line counts the rest. The agent
  filter `{agent: all}` picks one agent, and it follows the transcript that you open
  (handily-02b2v.5).

## handily-board 0.7.0 - 2026-10-28

### Added

- **board stores the label it draws for each agent.** Each agent in the `agents` state of the
  board now carries `label`, cut and numbered by the rule of the agent rows, such as
  `gene…se 2`. Another mod can name an agent the same way the board does (handily-02b2v.4).

## handily-filetree 0.3.0 - 2026-10-28

### Changed

- **filetree draws the git letter before the file name, and colours the name.** A changed file
  reads `M design.md`. The letter takes the column where a folder draws its arrow, so no name
  moves. The letter and the name draw in the colour of the state: modified and renamed in the
  warning colour, new and untracked in the success colour, deleted and conflicts in the error
  colour. Each folder count draws in the colour of its letter. The inline list above the prompt
  now shows the letters and the folder counts too (handily-02b2v.10).

## handily 0.8.0 - 2026-10-28

### Fixed

- **The `handily` bundle installs `handily-filetree`, and `/handily` lists it.** The bundle
  `plugin.json` names `handily-filetree` in its dependencies, so one install of `handily` gets
  every mod. `handily-filetree` writes the ready value that `/handily` reads, and the summary
  counts 7 mods. The README credits claude-code-filetree by Kurt Buhler as a reference
  (handily-02b2v.9).

## handily-filetree 0.2.1 - 2026-10-28

### Fixed

- **`handily-filetree` writes the ready value that `/handily` reads.** Before, `/handily` could
  not see that the mod had loaded (handily-02b2v.9).

## handily-board 0.6.0 - 2026-10-28

### Added

- **board shows a Session line first on the this session tab: the context percent and the
  cost.** The line reads `Session  ctx 62% · $4.18`, with the figures of the engine event
  `session.measure`. The percent is the one that the Claude Code status line shows. While a main
  turn runs, `turn +$0.31` is the cost that the turn added. After it, `last +$0.62` is the cost of
  the last turn. From 80 percent, the percent shows the word `high` in the warning colour. Before
  the first reply, and after `/clear`, the line reads `ctx — until the first reply`. A host that
  gives no usage shows `no context or cost on this host` and no number. A narrow tab cuts the
  turn cost first, then the cost (handily-xsjad.3).

## handily-filetree 0.2.0 - 2026-10-28

### Added

- **filetree shows the git state of each file and a count on each folder.** A file shows `M`,
  `A`, `?`, `D`, `R` or `U` in its colour, a folder shows counts such as `M2 ?1`, and the header
  shows the branch, the commits ahead and behind and the count of changed entries. A deleted file
  shows in its folder, and a renamed file names the file it came from. The mod reads the branch
  from `HEAD` and polls the stamps of the git `index` and `HEAD` every 2 s while the tab is shown.
  It runs one `git status --porcelain=v2` for each change, after a Bash, PowerShell, Edit or Write
  call, on a prompt and on focus, one at a time and at least 2 s apart. No process runs while
  nothing changes, and none outside a git repo. A failed, slow or missing git shows a line, and
  the tree stays (handily-02b2v.3).

## handily-reply-view 0.8.0 - 2026-10-27

### Changed

- **reply-view and simple-view show copy toasts in the shared toast layout.** A copy toast
  reads `✓ Copied the plan block` or `✓ Copied the output`, then the line count, such as
  `2 lines`, on its own line, and stays 6 s. A failed copy reads `■ Not copied`, then the
  reason, and stays 10 s. When the copy throws, the reason is `the transcript shows why`, and
  the transcript holds the error. Both mods use the same reason texts (handily-ftx0x.3).

## handily-simple-view 0.8.0 - 2026-10-27

### Changed

- **reply-view and simple-view show copy toasts in the shared toast layout.** A copy toast
  reads `✓ Copied the plan block` or `✓ Copied the output`, then the line count, such as
  `2 lines`, on its own line, and stays 6 s. A failed copy reads `■ Not copied`, then the
  reason, and stays 10 s. When the copy throws, the reason is `the transcript shows why`, and
  the transcript holds the error. Both mods use the same reason texts (handily-ftx0x.3).

## handily-filetree 0.1.0 - 2026-10-27

### Added

- **filetree is a new mod: `/tree` opens a `files` tab that lists the working folder.** Folders
  come first, and the mod lists a folder only when you open it. `.git`, `node_modules`, `target`,
  `.venv`, `__pycache__`, `dist` and `.next` show `not listed`. A file whose name starts with a
  dot is dim. A folder draws 200 entries and a more button for the rest. Inline above the prompt,
  the tab draws a flat list of at most 8 rows. A scroll or another redraw lists no folder again.
  `[ refresh ]` and opening a folder list again. `/tree` on a shown tab and `/tree close` close it.
  This release shows no git state and no agent marks. The mod depends on `handily-board`
  (handily-02b2v.2).

## handily-item-toasts 0.7.0 - 2026-10-27

### Changed

- **item-toasts shows each part of a toast on its own line and keeps it long enough to read.**
  Line 1 is the signal mark, the id and the change, such as `✓ handily-ab12 closed` or
  `▶ handily-cd34 open → in_progress`. Line 2 is the tracker title in double quotes, cut with
  `…` to fit the 40-column box. A merged toast reads `3 items changed`, then the counts with
  their marks, then the ids. A failure toast puts its hint on line 3. A toast stays 2000 ms plus
  80 ms for each visible cell, at least 6 s and at most 15 s, and at least 10 s for `■`. A new
  gate, `scripts/toast.test.mjs`, keeps every toast of a mod in its `hooks/toast.ts`
  (handily-ftx0x.2).

## handily-reply-view 0.7.0 - 2026-10-27

### Changed

- **handily-reply-view keeps each word of a table cell whole when the room allows.** When a
  table is wider than the screen, each long column now gets at least the width of its longest
  word, if the longest words of all long columns fit together and each long column keeps at
  least 6 cells. So a name such as `handily-simple-view` no longer splits inside the word.
  Otherwise, a long word splits at the column width as before. Below 40 columns, or when a long
  column gets fewer than 6 cells, the table still draws one block for each row
  (handily-5zzxk.3).

## handily-board 0.5.0 - 2026-10-27

### Added

- **board lets you mark a task done, started or open.** `/board done <n>`, `/board start <n>`
  and `/board open <n>` set the status of task `n`, and an opened task row has the same
  buttons. A number that does not exist is refused with the numbers that exist. Each change of
  yours, a status, an add, a removal or a move, now waits for your next prompt. That prompt
  carries one note for Claude with every change since the last prompt, so three changes in one
  turn reach Claude as one note. The replies say `Claude is told at your next prompt.`
  (handily-9uj3n.1).
- **board clears the done tasks in one action.** `/board clear` removes every done task and
  names how many it removed, and `[ clear done ]` under the unfolded done tasks does the same.
  With no done task, it says that there is nothing to clear. When the list is full at 100 tasks
  and some are done, the refusal of a new task counts the done tasks and names `/board clear`.
  The refusal to Claude names `task_update` with the status `removed` instead. An add never
  removes a task (handily-9uj3n.2).
- **board removes a task in one press and moves a task to any place.** Every task row now ends
  with `[ rm ]`, also a pending or a done task, so one press removes it. `/board mv <n> before
  <m>`, `/board mv <n> top` and `/board mv <n> bottom` place a task anywhere in the list. After
  `up` or `down` on the board, the mod asks Claude Code to keep the keyboard focus on the moved
  task. Only the request is tested. No live check has confirmed the focus (handily-9uj3n.3).

### Fixed

- **handily-board measures an emoji sequence as 2 columns.** Before, the board counted each code
  point of a sequence. The technologist emoji took 4 columns, a family of three 6, a family of
  four 8, a flag 4 and a thumbs up with a skin tone 4. The warning sign with VS16 and the keycap
  one took 1. So a task title with such an emoji was cut at the wrong column. The board now
  measures one grapheme at a time, the same way as handily-reply-view and handily-simple-view.
  An emoji sequence, a flag, a keycap and an emoji with VS16 take 2 columns. A pictograph with
  no emoji presentation, such as the thermometer without VS16, took 2 columns and now takes 1.
  Every character that Unicode 16 East Asian Width marks wide or fullwidth now takes 2 columns,
  such as Tangut, the Kana supplements, the small form variants and the Yijing hexagrams. The
  circled numbers on a black square, U+3248 to U+324F, are ambiguous width and now take 1
  column. A long agent name that ends in an emoji sequence is now cut between graphemes, so the
  cut never leaves half of a keycap. `scripts/width.test.mjs` runs one table of cases against
  the width file of each mod (handily-5zzxk.1).

## handily-reply-view 0.6.1 - 2026-10-27

### Fixed

- **handily-reply-view measures the keycap one emoji as 2 columns.** Before, it took 1 column,
  so the border of a table after it was one column off. The reply view also counted every
  character from U+8C48 to U+FAFF as 2 columns, because its wide range started at the wrong
  ideograph. So a Latin Extended-D letter, a Vai letter or a private use character, such as a
  Nerd Font icon, took 2 columns, and now takes 1. A pictograph with no emoji presentation, such
  as the thermometer without VS16, took 2 columns and now takes 1. Every character that Unicode
  16 East Asian Width marks wide or fullwidth now takes 2 columns, such as Tangut, the Kana
  supplements and the Yijing hexagrams. The circled numbers on a black square, U+3248 to U+324F,
  are ambiguous width and now take 1 column. The reply view now measures a grapheme the same way
  as handily-board and handily-simple-view. `scripts/width.test.mjs` runs one table of cases
  against the width file of each mod (handily-5zzxk.1).

## handily-simple-view 0.7.2 - 2026-10-27

### Fixed

- **handily-simple-view measures every wide character as 2 columns.** Before, some characters
  that Unicode 16 East Asian Width marks wide took 1 column, such as the trigrams, the Yijing
  hexagrams, the Tai Xuan Jing symbols, the counting rod numerals, Kana Extended-B and the
  Tangut supplement. They now take 2. The circled numbers on a black square, U+3248 to U+324F,
  are ambiguous width, so they now take 1 column, not 2. The simple view measures a grapheme the
  same way as handily-board and handily-reply-view. `scripts/width.test.mjs` runs one table of
  cases against the width file of each mod (handily-5zzxk.1).

## handily-simple-view 0.7.1 - 2026-10-27

### Fixed

- **simple-view draws a tool call that a hook refused as one short row.** Before, a `Bash`
  call that a `PreToolUse` hook refused drew the full multi-line error block of Claude Code. The
  row now shows the description, the program, `refused` in the error colour and the first line
  of the hook message. `more` opens the whole message under the row, and `copy` copies it. Any
  other errored `Bash` text that starts with `Error:`, such as a permission denial, shows
  `error` and its first line in the same way. A generic row of a call that a hook refused shows
  `error`, and the error block of Claude Code under it is gone (handily-fwkt.8.26).

## handily-simple-view 0.7.0 - 2026-10-14

### Added

- **simple-view draws one short row for every tool call, not only for a fixed list of tools.**
  `Bash`, `Edit`, `Write`, `Read`, `Grep` and `Glob` keep their rich rows. Every other tool,
  built-in or MCP, draws one row with the tool name (`server · tool` for an MCP tool), a short
  summary of the input, the state (`running`, `done` or `error`), and the line count of the
  result and the time. A tool that a new Claude Code release adds gets the row with no change to
  the mod. A tool that asks you or shows you a plan keeps the row of Claude Code, such as
  `AskUserQuestion`, `EnterPlanMode` and `ExitPlanMode`. The mod README lists each such tool and
  the reason. simple-view now draws a row only where the plugins beneath it give the engine row,
  so the row of another mod stays, such as a `handily-board` task row. A folded group of MCP
  calls, such as `Called claude-in-chrome`, now unfolds into its rows. `/simple show N` prints
  `File diff: not reported by the engine.` for a call of another tool. A live check on Claude
  Code 2.1.300 drew the rows for `WebSearch`, `WebFetch`, `Skill`, an MCP tool and a failed
  `handily-board` task call, and kept the rows of the board (handily-fwkt.8.23).

## handily-board 0.4.0 - 2026-10-14

### Added

- **handily-board documents and tests keyboard use of the board.** Tab and Shift+Tab reach
  every button of the `this session` and `this machine` tabs in reading order, Enter presses the
  button, and Esc gives the keyboard back to the prompt. The keyboard alone unfolds and folds
  the plan of an agent. The mod code did not change. New tests hold this on the terminal and
  desktop surfaces, and a live check on Claude Code 2.1.300 confirmed it in a terminal. The
  README names one limit: after `up`, `down` or a fold of more rows, the focus stays at the
  same place in the order of the buttons, not on the same button (handily-fwkt.8.15).

### Changed

- **handily-board draws the this session tab with the same work for 1 agent and for 30
  agents.** Before, each draw read the task list of every subagent, one state read for each
  agent. Now the board keeps a copy of the subagent lists in one state value, so the number
  of state reads in a draw does not grow with the agents. A new test pins 5 reads for 1 and
  for 30 agents of 20 tasks. The board draws the same rows as before. A session that reloads
  into this version from an older one reads the list of each agent once, draws it, and keeps
  it, so no plan goes missing after the update. Measured live on Claude
  Code 2.1.300 with 30 agents of 20 tasks, the draw hook of the tab took a median of 10.05 ms
  before the change and 3.98 ms after it (handily-fwkt.8.17).

## handily 0.7.0 - 2026-10-14

### Added

- **`/handily` shows the `mode` setting of a mod beside its session mode when the two differ**,
  such as `off (default on)`. It reads the setting from the rows of the `/config` menu
  (handily-fwkt.8.13).

## handily-item-toasts 0.6.0 - 2026-10-14

### Added

- **A `mode` setting sets the mode of the toasts when a session starts.** The new `userConfig`
  field `mode` takes `on`, the default, or `off`. Each session starts from it, and `/item-toasts`
  toggles from there. The reply to an unknown argument now names the setting (handily-fwkt.8.13).

## handily-reply-view 0.6.0 - 2026-10-14

### Added

- **A `mode` setting sets the mode of the reply view when a session starts.** The new
  `userConfig` field `mode` takes `on`, the default, or `off`. Each session starts from it, and
  `/replies` toggles from there. The reply to an argument now names the setting
  (handily-fwkt.8.13).

## handily-simple-view 0.6.0 - 2026-10-14

### Added

- **A `mode` setting sets the mode of the one-row view when a session starts.** The new
  `userConfig` field `mode` takes `on`, the default, or `off`. Each session starts from it, and
  `/simple` toggles from there. The reply to an unknown argument now names the setting
  (handily-fwkt.8.13).

## handily-workitems 0.8.0 - 2026-10-14

### Changed

- **handily-workitems no longer publishes the whole snapshot at a poll that finds no change.**
  It publishes only the new small `checked` state value, with the snapshot `version` and the
  time of the check. `snapshot.checkedAt` is now the time of the check that made the snapshot,
  and `$.workitems.lines` takes the header age from the newer of the two. A poll also sends its
  checks at once. Measured in a live session on a 26 MB beads file with 5902 open items, an
  unchanged poll fell from 48-69 ms to 2-6 ms (handily-fwkt.2.5).

## handily-workitems 0.7.0 - 2026-10-13

### Added

handily-workitems reads a `.beads/issues.jsonl` over 4 MiB by streaming it through `/bin/cat`,
or `cmd.exe type` on Windows, with no approval and no `br` run. It keeps only the open items and
reads the file again only when its size or modification time changes.

## handily 0.6.0 - 2026-10-13

### Added

- **handily 0.6.0 `/handily` shows the version, the state, the mode and the purpose of each
  mod.** Each mod gets one line that fits in 80 columns: its name, its version, `loaded` or why it
  did not load, its mode (`on`, `off`, `polling`, `paused`, `-` for none, or `?` when the read
  fails), and the first sentence of its description. A mod that did not load gets a second line
  with the command that fixes it. The last line counts the loaded mods and the mods that are off
  or paused. handily-item-toasts 0.5.1, handily-simple-view 0.5.1 and handily-reply-view 0.5.4
  now store their `on` mode when a session starts, so `/handily` can show it (handily-fwkt.22).

### Changed

- **Breaking change: the marketplace is now named `niksavis`, so the install id is
  `handily@niksavis`.** `/plugin marketplace add niksavis/handily` still works and now adds the
  marketplace `niksavis`. To move from the old marketplace `handily`, run
  `claude plugin marketplace remove handily`, which also uninstalls each plugin you installed
  from it, then `claude plugin marketplace add niksavis/handily` and
  `claude plugin install handily@niksavis`, and type `/reload-plugins`. handily 0.6.0 `/handily`
  names each plugin still installed from the marketplace `handily` as an old id, with the line
  that uninstalls it and the line that removes the marketplace (handily-fwkt.21).

## handily-item-toasts 0.5.1 - 2026-10-13

### Changed

- **handily 0.6.0 `/handily` shows the version, the state, the mode and the purpose of each
  mod.** Each mod gets one line that fits in 80 columns: its name, its version, `loaded` or why it
  did not load, its mode (`on`, `off`, `polling`, `paused`, `-` for none, or `?` when the read
  fails), and the first sentence of its description. A mod that did not load gets a second line
  with the command that fixes it. The last line counts the loaded mods and the mods that are off
  or paused. handily-item-toasts 0.5.1, handily-simple-view 0.5.1 and handily-reply-view 0.5.4
  now store their `on` mode when a session starts, so `/handily` can show it (handily-fwkt.22).

## handily-simple-view 0.5.1 - 2026-10-13

### Changed

- **handily 0.6.0 `/handily` shows the version, the state, the mode and the purpose of each
  mod.** Each mod gets one line that fits in 80 columns: its name, its version, `loaded` or why it
  did not load, its mode (`on`, `off`, `polling`, `paused`, `-` for none, or `?` when the read
  fails), and the first sentence of its description. A mod that did not load gets a second line
  with the command that fixes it. The last line counts the loaded mods and the mods that are off
  or paused. handily-item-toasts 0.5.1, handily-simple-view 0.5.1 and handily-reply-view 0.5.4
  now store their `on` mode when a session starts, so `/handily` can show it (handily-fwkt.22).

## handily-reply-view 0.5.4 - 2026-10-13

### Changed

- **handily 0.6.0 `/handily` shows the version, the state, the mode and the purpose of each
  mod.** Each mod gets one line that fits in 80 columns: its name, its version, `loaded` or why it
  did not load, its mode (`on`, `off`, `polling`, `paused`, `-` for none, or `?` when the read
  fails), and the first sentence of its description. A mod that did not load gets a second line
  with the command that fixes it. The last line counts the loaded mods and the mods that are off
  or paused. handily-item-toasts 0.5.1, handily-simple-view 0.5.1 and handily-reply-view 0.5.4
  now store their `on` mode when a session starts, so `/handily` can show it (handily-fwkt.22).

## handily-board 0.3.2 - 2026-10-13

### Fixed

- **handily-board: an agent name on a "this machine" card stays readable.** The name keeps up to
  12 characters, so `general-purpose` shows as `gene…purpose` and no longer as `gene…pose`. The
  task text is cut first (handily-fwkt.8.21).

## handily-workitems 0.6.0 - 2026-10-13

### Added

- **handily-workitems 0.6.0 pauses and resumes every tracker read with `/workitems pause` and
  `/workitems resume`.** A pause stops the poll and every tracker read, and the snapshot state
  becomes `paused`. A refresh that another mod asks for then reads nothing and answers with the
  state `paused`. A resume polls again and reads the tracker once. A bare `/workitems` says if
  the reads run or are paused, and an unknown argument gets a reply that names the valid forms.
  quiet-items draws tracker commands in full, item-toasts shows no toast, and handily-board
  0.3.1 shows a dim paused line in place of the items. None of them shows an error for the
  pause (handily-fwkt.8.5.3).

## handily-item-toasts 0.5.0 - 2026-10-13

### Added

- **handily-item-toasts 0.5.0 adds `/item-toasts on` and `/item-toasts off`.** Off stores the
  mode in the mod's `mode` state key, and no work item change draws a toast until
  `/item-toasts on`. The reply names the new mode. **handily-simple-view 0.5.0 and
  handily-quiet-items 0.5.0 take `on` and `off` too:** `/simple on`, `/simple off`,
  `/quiet-items on` and `/quiet-items off` set the mode and reply with it, and the bare command
  still toggles. An unknown argument changes nothing, and the reply names the valid forms
  (handily-fwkt.8.5.2).

### Changed

- **A bare `/item-toasts` now toggles the mode between on and off**, as `/quiet-items` and
  `/simple` do. It stores the new mode and replies as `/item-toasts on` and `/item-toasts off`
  do. An unknown argument still changes nothing, and its reply now names the bare form too
  (handily-fwkt.8.5.4).

## handily-simple-view 0.5.0 - 2026-10-13

### Added

- **handily-item-toasts 0.5.0 adds `/item-toasts on` and `/item-toasts off`.** Off stores the
  mode in the mod's `mode` state key, and no work item change draws a toast until
  `/item-toasts on`. The reply names the new mode. **handily-simple-view 0.5.0 and
  handily-quiet-items 0.5.0 take `on` and `off` too:** `/simple on`, `/simple off`,
  `/quiet-items on` and `/quiet-items off` set the mode and reply with it, and the bare command
  still toggles. An unknown argument changes nothing, and the reply names the valid forms
  (handily-fwkt.8.5.2).

## handily-quiet-items 0.5.0 - 2026-10-13

### Added

- **handily-item-toasts 0.5.0 adds `/item-toasts on` and `/item-toasts off`.** Off stores the
  mode in the mod's `mode` state key, and no work item change draws a toast until
  `/item-toasts on`. The reply names the new mode. **handily-simple-view 0.5.0 and
  handily-quiet-items 0.5.0 take `on` and `off` too:** `/simple on`, `/simple off`,
  `/quiet-items on` and `/quiet-items off` set the mode and reply with it, and the bare command
  still toggles. An unknown argument changes nothing, and the reply names the valid forms
  (handily-fwkt.8.5.2).

## handily-board 0.3.1 - 2026-10-13

### Added

- **handily-workitems 0.6.0 pauses and resumes every tracker read with `/workitems pause` and
  `/workitems resume`.** A pause stops the poll and every tracker read, and the snapshot state
  becomes `paused`. A refresh that another mod asks for then reads nothing and answers with the
  state `paused`. A resume polls again and reads the tracker once. A bare `/workitems` says if
  the reads run or are paused, and an unknown argument gets a reply that names the valid forms.
  quiet-items draws tracker commands in full, item-toasts shows no toast, and handily-board
  0.3.1 shows a dim paused line in place of the items. None of them shows an error for the
  pause (handily-fwkt.8.5.3).

## handily-board 0.3.0 - 2026-10-13

### Added

- **handily-board 0.3.0 opens a running agent from its row.** Each running agent row on the
  this session tab gets an `open` button. A press runs `/tasks`, which opens Claude Code's view
  of the background agents: with one running agent its detail view, with more the list. Claude
  Code picks the agent, not the board. An agent that is on hold, pending, idle, failed or ended
  has no button. A refused run is logged and named in a toast (handily-fwkt.8.22).

## handily 0.5.1 - 2026-10-13

### Changed

- **handily 0.5.0 lists `handily-board` in place of `handily-task-pane`,
  `handily-session-board` and `handily-agent-board`.** `/handily` now reports 6 mods, such as
  `handily: 6 of 6 mods loaded`. It names `handily-task-pane@handily`,
  `handily-session-board@handily` and `handily-agent-board@handily` as old ids of
  `handily-board`, in the same way as the ids from before handily 0.4.0, and prints
  `claude plugin uninstall <old id> --scope <scope>` for each (handily-fwkt.8.19.4).

### Removed

- **Breaking change: `handily-task-pane`, `handily-agent-board` and `handily-session-board`
  are removed, with no alias and no deprecation version.** `/task`, `/agent-board` and
  `/session-board` are gone. `/board` replaces them, and `/board machine` shows the board of
  every local session. An update does not remove an old plugin. With an old plugin and
  `handily-board` both installed, Claude gets two sets of task tools. To move, run this line
  in a shell, then type `/reload-plugins` in each open session. The line updates the
  marketplace, installs `handily-board`, uninstalls the three old plugins and updates the
  bundle. A command for a plugin that you did not install fails for that plugin only
  (handily-fwkt.8.19.4).

  ```sh
  claude plugin marketplace update handily; claude plugin install handily-board@handily; for p in handily-task-pane handily-agent-board handily-session-board; do claude plugin uninstall "$p@handily"; done; claude plugin update handily@handily
  ```

### Fixed

- **After the move from an old plugin name, type `/reload-plugins` in each open session. A
  restart is not needed.** `/reload-plugins` unloads an uninstalled plugin from an open session.
  The README move sections and the removal note said that a restart was needed. When `/handily`
  names an old plugin id, its summary line now ends with
  `Run each uninstall command above, then type /reload-plugins` (handily-fwkt.12).

## handily-board 0.2.0 - 2026-10-13

### Added

- **handily-board 0.1.0 is a board with two tabs that replaces handily-task-pane,
  handily-session-board and handily-agent-board.** `/board` opens it. The `this session` tab
  shows the task list that Claude and you share, and the subagents of this session: a failed
  agent with a second line, an agent on hold, and at most 6 rows before a fold. The
  `this machine` tab shows every local Claude Code session, the ones that wait for you first,
  with a `waits for:` line. The tab polls `claude agents --json` only while it is shown.
  `/board add`, `/board rm`, `/board list` and `/board close` replace the `/task` forms. The
  model tools are `mcp__handily-board__task_add`, `task_update`, `task_move` and `task_list`
  (handily-fwkt.8.19).

- **handily-board 0.2.0 shows the agents of other sessions on the this machine tab.** Each
  session that runs the board now shares the name, the current task and the done and total
  counts of its active subagents in its store key, at most 4096 bytes. A card of another session
  shows at most 4 agent rows, an agent with no task list as `no tasks`, then a
  `+N more agents` button. Inline, the agents fold into one `N agents` button under the row.
  This session's card keeps its counts only (handily-fwkt.8.11).

### Fixed

- **handily-board 0.1.1 polls the sessions at once when the this machine tab becomes
  shown.** The 15 second poll skips its turn while the tab is hidden. Before this fix,
  a switch back to the tab showed old data, such as `Sessions 4 · 38s ago`, until the
  next turn. Now the tab polls `claude agents --json` at once when its data is 15
  seconds old or older, and polls nothing extra when the data is newer
  (handily-fwkt.8.20).

## handily-reply-view 0.5.3 - 2026-10-13

### Changed

- **handily-reply-view 0.5.3 and handily-simple-view 0.4.2 draw divider lines around the text
  that `more` opens.** A dim line now stands above and below an opened long reply and above and
  below the opened output of a tool call row, so the person sees where the opened text starts
  and ends and what copy takes. `less` removes both lines (handily-fwkt.16).

### Fixed

- **handily-reply-view 0.5.2 names the reply on its copy button.** The button that copies a
  whole long reply now reads `copy reply`, so under a reply that ends with a code block it no
  longer looks like the `copy` button of that block. Each copy toast names the copied part and
  its line count, such as `Copied the sh block (2 lines).` or
  `Copied the reply as markdown (61 lines).`. On a narrow screen the count of hidden lines is
  cut at its end, so the buttons stay on its line (handily-fwkt.15).

## handily-simple-view 0.4.2 - 2026-10-13

### Changed

- **handily-reply-view 0.5.3 and handily-simple-view 0.4.2 draw divider lines around the text
  that `more` opens.** A dim line now stands above and below an opened long reply and above and
  below the opened output of a tool call row, so the person sees where the opened text starts
  and ends and what copy takes. `less` removes both lines (handily-fwkt.16).

## handily-item-toasts 0.4.1 - 2026-10-13

### Fixed

- **handily-item-toasts 0.4.1 shows no error after `/reload-plugins`.** A reload
  restarts the version of `handily-workitems` at 0. Before this fix, item-toasts
  then asked for changes since a newer version and logged
  `HooksError: workitems refresh: since 64 is newer than the current version 1`
  once. Now item-toasts takes the restarted snapshot as its new baseline, with no
  error and no toast, and toasts the next change against it (handily-fwkt.11).

## handily-reply-view 0.5.1 - 2026-10-09

### Fixed

- **handily-reply-view 0.5.1 keeps the prompt row of Claude Code, with its grey background
  band, and frames it with a coloured rule.** In 0.5.0 the mod drew its own prompt row without
  the band, so a prompt was hard to find when you scrolled. Now a prompt that you type draws a
  blank line, a rule labelled `you` and the time in the `suggestion` colour of your theme, and
  then the prompt row as Claude Code draws it. The rule spans the width of the transcript. A
  prompt that you type while Claude works now shows its time too: 0.5.0 kept the time only for
  a prompt typed while the session was idle. A prompt longer than 60000 characters now also
  gets the rule (handily-bm2jt).

## handily-reply-view 0.5.0 - 2026-10-09

### Added

- **handily-reply-view 0.5.0 opens each prompt that you type with a dim rule labelled `you`, so
  you find your own prompts when you scroll the terminal.** The rule spans the width of the
  transcript and shows the time when the prompt entered the session, such as
  `── you · 21:37 ───`. A prompt from before a resume shows `you` without a time, because the
  mod knows no time for it. The prompt text under the rule is bold, keeps the `❯` marker and
  wraps as before. A task notification, a message from another agent, teammate, session or
  channel, a prompt that a plugin sent, a slash command and its output draw as Claude Code draws
  them. The ctrl+o view and the desktop app draw the prompt as Claude Code draws it, without the
  rule. `/replies` turns the rule off and on together with the reply view (handily-u76rw).

## handily-simple-view 0.4.1 - 2026-10-09

### Fixed

- **handily-simple-view 0.4.1 draws its own row while the input of a call streams, so the raw
  engine row no longer shows first.** Before a `Bash`, `Read`, `Grep` or `Glob` call runs, its
  row shows the bullet, the tool name or the description when it arrives, the parts of the input
  that are readable, and a dim `…`. The full row follows as soon as the call ends. A running
  `Read`, `Grep` or `Glob` call also shows this row. A tool group that holds only calls of these
  tools unfolds as soon as the tool names are known, so the `Running 1 shell command…` line no
  longer shows. Another tool, an errored call, an interrupted call and an input field of the
  wrong type still draw as the engine draws them (handily-vt4ku).

## handily-reply-view 0.4.0 - 2026-10-09

### Changed

- **handily-reply-view 0.4.0 draws dim rules between the columns of a table and under its
  header.** A dim `│` stands between the columns on every line, and a dim `─` line with `┼`
  crossings stands under the header. The header text is bold and no longer underlined. When a
  cell of a table wraps, a dim dotted `┄` line separates the rows in place of the blank line. A
  table that fits draws no row rules. The rules span the width of the table, not the screen,
  and the widths of the columns do not change. `copy` and `copy as text` hold no rule
  characters. A table now takes one line more, for the rule under its header. A table drawn as
  blocks below 40 columns keeps its look (handily-ucz8v).

## handily-reply-view 0.3.1 - 2026-10-09

### Changed

- **handily-reply-view 0.3.1 separates the rows of a wrapped table, underlines the headings and
  gives the width of a wrapped table to its long columns.** When a cell of a table wraps, one
  blank line separates the rows, so you can see where each row ends. A table where no cell wraps
  has no blank lines. Each heading stays bold and is now underlined. The underline covers the
  text of the heading, not the space between the columns, and it adds no line. In a table that
  does not fit, only a column whose widest cell is 12 cells or less keeps its width. Every wider
  column wraps and shares the rest of the width by the width of its widest cell, so a column of
  short phrases such as `Buttons on the header row` takes 13 cells at 120 columns, not 25. A
  blank line counts as a line when a long reply folds (handily-1zos4).

## handily-task-pane 0.6.0 - 2026-10-09

### Changed

- **handily-task-pane 0.6.0, handily-agent-board 0.4.0 and handily-session-board 0.4.0 draw
  each state with the same mark and theme colour.** Doing is `▶` in `claude`, Done is `✓` in
  `success`, To do is `○` in `subtle`, Blocked is `■` in `error`, and Waits for you is `◆` in
  `warning`. Each of the three mods keeps the table in `hooks/signals.ts`, and
  `scripts/signals.test.mjs` fails when two tables differ or when a mark is not one column wide.
  A finished session now shows `✓`, not `○`. A failed agent or session shows `■`. A running or
  waiting subagent shows `▶`. session-board writes `interactive` and `background`, shows the
  task count as `2 of 4` with no bar, and draws no task line for a session with no task data.
  task-pane shows the author only for `you` and `tracker`, in the theme colour `suggestion`, so
  a title cannot imitate it. It shows the `rm` button only on the task in progress and on a
  task that you opened. It counts an emoji such as `⚡` as two columns when it cuts a title
  (handily-fwkt.8.14).

## handily-agent-board 0.4.0 - 2026-10-09

### Changed

- **handily-task-pane 0.6.0, handily-agent-board 0.4.0 and handily-session-board 0.4.0 draw
  each state with the same mark and theme colour.** Doing is `▶` in `claude`, Done is `✓` in
  `success`, To do is `○` in `subtle`, Blocked is `■` in `error`, and Waits for you is `◆` in
  `warning`. Each of the three mods keeps the table in `hooks/signals.ts`, and
  `scripts/signals.test.mjs` fails when two tables differ or when a mark is not one column wide.
  A finished session now shows `✓`, not `○`. A failed agent or session shows `■`. A running or
  waiting subagent shows `▶`. session-board writes `interactive` and `background`, shows the
  task count as `2 of 4` with no bar, and draws no task line for a session with no task data.
  task-pane shows the author only for `you` and `tracker`, in the theme colour `suggestion`, so
  a title cannot imitate it. It shows the `rm` button only on the task in progress and on a
  task that you opened. It counts an emoji such as `⚡` as two columns when it cuts a title
  (handily-fwkt.8.14).

## handily-session-board 0.4.0 - 2026-10-09

### Changed

- **handily-task-pane 0.6.0, handily-agent-board 0.4.0 and handily-session-board 0.4.0 draw
  each state with the same mark and theme colour.** Doing is `▶` in `claude`, Done is `✓` in
  `success`, To do is `○` in `subtle`, Blocked is `■` in `error`, and Waits for you is `◆` in
  `warning`. Each of the three mods keeps the table in `hooks/signals.ts`, and
  `scripts/signals.test.mjs` fails when two tables differ or when a mark is not one column wide.
  A finished session now shows `✓`, not `○`. A failed agent or session shows `■`. A running or
  waiting subagent shows `▶`. session-board writes `interactive` and `background`, shows the
  task count as `2 of 4` with no bar, and draws no task line for a session with no task data.
  task-pane shows the author only for `you` and `tracker`, in the theme colour `suggestion`, so
  a title cannot imitate it. It shows the `rm` button only on the task in progress and on a
  task that you opened. It counts an emoji such as `⚡` as two columns when it cuts a title
  (handily-fwkt.8.14).

## handily-reply-view 0.3.0 - 2026-10-09

### Changed

- **handily-reply-view 0.3.0 draws a wide table in wrapped columns, and a reply folds only after
  30 lines.** A table that does not fit the screen wraps its long cells inside their columns, and
  the rows stay aligned. Only a screen narrower than 40 columns draws one block for each row. The
  `copy` and `copy as text` buttons stand on the header line when they fit after the headings,
  else at the end of the last row, and only else on a line of their own under the table. A
  heading or a cell never moves and is never cut for the buttons.
  `copy as text` drops markdown marks, backslash escapes and entities, and keeps the address of a
  link. A reply folds only when it is longer than 30 lines, not 12. While a reply streams, Claude
  Code still draws it itself, so the look of the reply changes once when it is complete
  (handily-cvqn7).

## handily-simple-view 0.4.0 - 2026-10-09

### Changed

- **handily-simple-view 0.4.0 draws one row for each `Read`, `Grep` and `Glob` call, and
  unfolds a group of calls that each draw as one row.** A `Read` row shows the path relative to
  the session root and the line count, or the range of a partial read, such as
  `Read  docs/design.md  lines 160-239 of 674`. A `Grep` or `Glob` row shows the pattern, the
  folder and the count. Claude Code 2.1.295 offered no `Grep` or `Glob` tool in a live check, so
  only tests cover those two rows. While the mode is on, a group of foreground `Bash`, `Read`,
  `Grep` and `Glob` calls draws as rows in place of the line of the engine, such as
  `Read 2 files, listed 1 directory, ran 1 shell command`. A `Bash` row no longer shows a time
  under 1 second. When an error line follows the description, the description keeps up to 40
  cells and the terminal cuts the error line first (handily-vxxvq).

## handily 0.4.0 - 2026-10-09

### Changed

- **Every mod has a new plugin name that starts with `handily-`, and an update does not move
  you to it.** Claude Code keeps each old plugin installed and does not install the new one. When
  both are installed, the two copies collide: Claude Code refuses the commands of one copy, and
  `handily-workitems` does not load beside `workitems` (measured on Claude Code 2.1.295). The
  bundle keeps the name `handily`. The slash commands keep their short names, and each command
  description now starts with `handily ·`. The new versions are handily 0.4.0,
  handily-workitems 0.5.0, handily-quiet-items 0.4.0, handily-task-pane 0.5.0,
  handily-session-board 0.3.0, handily-item-toasts 0.4.0, handily-agent-board 0.3.0,
  handily-simple-view 0.3.0 and handily-reply-view 0.2.0. New release tags are
  `handily-<mod>--v<version>`. The old tags stay (handily-wltuw).

  | Old plugin id | New plugin id |
  | --- | --- |
  | `workitems@handily` | `handily-workitems@handily` |
  | `quiet-items@handily` | `handily-quiet-items@handily` |
  | `task-pane@handily` | `handily-task-pane@handily` |
  | `session-board@handily` | `handily-session-board@handily` |
  | `item-toasts@handily` | `handily-item-toasts@handily` |
  | `agent-board@handily` | `handily-agent-board@handily` |
  | `simple-view@handily` | `handily-simple-view@handily` |
  | `reply-view@handily` | `handily-reply-view@handily` |

  To move, run these lines in a shell. The first line updates the marketplace and the bundle.
  The second line installs each new id. The third line uninstalls each old id, each mod before
  the mod that it depends on. A command for a plugin that you did not install fails for that
  plugin only. Then restart Claude Code.

  ```sh
  claude plugin marketplace update handily; claude plugin update handily@handily
  for p in workitems quiet-items task-pane session-board item-toasts agent-board simple-view reply-view; do claude plugin install "handily-$p@handily"; done
  for p in reply-view simple-view agent-board item-toasts session-board task-pane quiet-items workitems; do claude plugin uninstall "$p@handily"; done
  ```

  To move one mod only, install its new id and uninstall its old id, for example
  `claude plugin install handily-task-pane@handily` and
  `claude plugin uninstall task-pane@handily`. `claude plugin uninstall` works on the user scope
  when you give no `--scope`. For an old id in the project or local settings, type `/handily`
  after the restart. It names each old id that is still installed, with its scope, and prints the
  exact command, such as `claude plugin uninstall workitems@handily --scope project`.

  The new ids start with their own settings and store. Set the `mode` and `titleLength` of
  handily-quiet-items and the `mode` of handily-task-pane again in `/config` if you changed them.
  Expect handily-workitems to ask once again before it runs `basicly` or `br`. A permission rule
  for the task-pane tools names `mcp__handily-task-pane__<name>` now.

  In a clone of this repository, a `git pull` leaves the old `mods/<name>` folders with
  generated type files, and `npm run check` refuses them as mods without a `plugin.json`. Move
  them out of `mods/` (handily-wltuw).

## handily-workitems 0.5.0 - 2026-10-09

### Changed

- **`workitems@handily` is now `handily-workitems@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## handily-quiet-items 0.4.0 - 2026-10-09

### Changed

- **`quiet-items@handily` is now `handily-quiet-items@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## handily-task-pane 0.5.0 - 2026-10-09

### Changed

- **`task-pane@handily` is now `handily-task-pane@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).
- **task-pane draws each task tool call as one row in the transcript.** A `task_add`,
  `task_update`, `task_move` or `task_list` call took about 6 lines: the call, the result line
  and the whole task list. Now it is one row that names the action, the task number and the
  title, such as `● Task 2 ▶ in progress  Draw the mocks`, and the result block is empty. The
  model still receives the whole answer with the list. A long title is cut with `…` to the
  terminal width. A refused or failed call, and a row that the mod cannot read, draw as Claude
  Code draws them (handily-trnjp).

## handily-session-board 0.3.0 - 2026-10-09

### Changed

- **`session-board@handily` is now `handily-session-board@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## handily-item-toasts 0.4.0 - 2026-10-09

### Changed

- **`item-toasts@handily` is now `handily-item-toasts@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## handily-agent-board 0.3.0 - 2026-10-09

### Changed

- **`agent-board@handily` is now `handily-agent-board@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## handily-simple-view 0.3.0 - 2026-10-09

### Changed

- **`simple-view@handily` is now `handily-simple-view@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## handily-reply-view 0.2.0 - 2026-10-09

### Changed

- **`reply-view@handily` is now `handily-reply-view@handily`.** Install the new id and
  uninstall the old one.
  The steps and the reasons are in the handily 0.4.0 section (handily-wltuw).

## workitems 0.4.1 - 2026-10-09

### Fixed

- **workitems reads a beads tracker file over 4 MiB.** The engine reads no file over 4 MiB, so
  a long-lived beads project showed "Work items unavailable". When `.beads/issues.jsonl` is over
  4 MiB, workitems now lists the open items through `br list --json --limit 0`, after you approve
  the run once for the repo. A missing `br`, a cut output, a non-zero exit, output that is not
  JSON or a list that says it is incomplete fails with the cause and the fix, and shows no item.
  A file of 4 MiB or less is read directly as before. A `bd` tracker on Dolt over 4 MiB fails by
  name (handily-vli6x).
- **A poll failure that repeats shows once.** workitems wrote one transcript line on every failed
  poll, every 2 seconds. Now a failure shows once, and again only after a refresh succeeds or the
  failure text changes (handily-8mjdz).
- **A basicly tracker no longer starts up to six basicly processes on each read.** workitems
  ran `basicly tracker list` once for each open status, and checked the approval before each
  run. Each check could run `basicly --version`. On Windows one read then took longer than the
  hook limit of 10 seconds. workitems now runs one `basicly tracker items --json` call for every
  open status, checks the approval once per read, and keeps the verdict of `basicly --version`
  in memory. A change of a kit file, of the program path or a reinstall of basicly runs the
  version check again. A basicly below 0.21.1 has no `tracker items` command, so it fails the read
  by name and runs no kit code. The approved
  command changed, so workitems asks you once again to allow basicly. A basicly without
  `tracker items` fails the read by name (handily-8mjdz).

## task-pane 0.4.2 - 2026-10-09

### Changed

- **task-pane shows what a call does, not its raw command.** The tool line of
  the task in progress shows the description that Claude gave a call, such
  as `Bash Run the tests`. A call without a description still shows the first line of its
  command. task-pane is now version 0.4.2 (handily-urqjc).

## agent-board 0.2.1 - 2026-10-09

### Changed

- **agent-board shows what a call does, not its raw command.** The tool line of
  each subagent shows the description that Claude gave a call, such
  as `Bash Run the tests`. A call without a description still shows the first line of its
  command. agent-board is now version 0.2.1 (handily-urqjc).

## simple-view 0.2.0 - 2026-10-09

### Added

- **simple-view opens and copies the output of a Bash call by a click.** A finished `Bash` row
  with output ends with `more` and `copy`. `more` opens at most 20 lines of the output under the
  row, then `all N lines` opens every line, and `less` folds it again. `copy` copies the output
  exactly as the engine gave it, also an output that the engine saved to a file, and a toast says
  how many lines it copied. A running call draws one row with a dim `running` state and its time,
  and `more` opens its full command. While the live group of the engine holds a running `Bash`
  call, simple-view unfolds the group, so the engine no longer draws the full command over many
  lines. A tab moves to the next stop by the width of the text on the screen, so wide characters
  and emoji keep the columns in place (handily-t899o).

## reply-view 0.1.0 - 2026-10-09

### Added

- **reply-view folds long replies and structures tables and code blocks.** A reply longer than
  12 lines draws its first 12 lines, a count of the hidden lines, `more` and `copy`. `copy`
  copies the whole reply as markdown. A table draws without box lines, with aligned columns and
  a bold header, and as one block per row when the columns do not fit the width. `copy` copies
  the table as markdown, and `copy as text` copies `label: value` lines. Text between backticks
  keeps its marks, and an emoji counts as two columns. A fenced block gets a title line from its
  tag and a `copy` button that copies its content only, without the indent of a list item.
  `/replies` turns the view off and on for the session. The model still reads the full reply
  (handily-t899o).

## handily 0.3.0 - 2026-10-09

### Added

- **The handily bundle installs reply-view.** The bundle now installs 8 mods, and `/handily`
  lists reply-view with the others (handily-t899o).

## task-pane 0.4.1 - 2026-10-09

### Fixed

- **An opened task no longer repeats its title.** A click on a task whose title fits the row
  shows only its start time and tool count. A cut title still shows in full (handily-huxqo).
- **The release carries task-pane 0.4.0.** The 0.4.0 tag has no release page, because the release
  check failed on an older Claude Code. The mods now require the latest Claude Code.

## task-pane 0.4.0 - 2026-10-09

### Added

- **task-pane shows the work in progress, not only the list.** The task in progress comes
  first, in bold, with its time. The line under it shows the last tool and target of the main
  loop and the count of tool calls since the task started. Open tasks follow in list order, and
  done tasks fold into a `+N done` button. A press on a task title shows its full title, its
  start time and its tool count. With no task list, a `Now` line shows the last tool, the count
  per tool and the time since the first call. An `Agents` section lists each running subagent
  with its plan count and its last tool. After 20 tool calls of the main loop with no task list,
  or with no change of the list by Claude, the pane shows a warning and an
  `Ask Claude for a plan` button, which puts a request into the prompt box without sending it.
  At the next prompt that the person types, the mod adds one note for Claude, at most once per
  20 tool calls. task-pane is now version 0.4.0 (handily-eq6pk).

### Fixed

- **The empty task pane reaches every open tracker item.** The pane listed at most 10 open
  items, and a tracker with more had no way to show the rest. The pane now shows the first 10
  and an `all N open` button that shows every open item. `first 10` folds the list again, and
  `Add N as tasks` adds the items that the pane shows (handily-yxie3).

## agent-board 0.2.0 - 2026-10-09

### Added

- **agent-board draws the task list of each subagent on its card.** When a subagent keeps a
  list in `task-pane`, its card shows `plan N/M done` and one line per task in list order,
  with `✓` for done, `▶` for in progress and `○` for open. A list of more than 5 tasks folds to
  the task in progress, the 2 tasks before it and the 2 tasks after it. On a folded list,
  `plan N/M done` is a button: a click on it unfolds the whole list, and a second click folds
  it. The pane does not take the keyboard focus. Titles show hidden characters as escapes.
  The board reads the `task-pane` state with no plugin dependency, so a card without a list,
  or a session without `task-pane`, draws as before. agent-board is now version 0.2.0
  (handily-fwkt.8.3).

### Fixed

- **agent-board shows the last real tool on a done row.** A subagent ends with a
  `SubagentHandback` call, and the done row read `last SubagentHandback`, an internal tool name.
  The row now keeps the tool and target of the last other call, and the count still includes
  the hand-back. A subagent whose one call was the hand-back still shows it (handily-yxfev).

## task-pane 0.3.0 - 2026-10-09

### Added

- **Each subagent keeps a task list of its own.** The task tools of a subagent act only on the
  list of that subagent, and `task_list` returns the list of the agent that calls it. The main
  loop keeps its list at `{ plugin: 'task-pane', key: 'list' }`, so `/task`, the pane and
  `session-board` work as before. Another mod reads the agent ids at `agentIds` and each list
  at `agentList` by its agent id. The session keeps the lists of at most 100 agents, and
  `/clear` resets all of them (handily-fwkt.8.2).
- **The `task_move` tool puts a task before another.** It takes `id` and `before`, and the task
  ids do not change. A move that names an unknown id, or the same id twice, is refused with the
  ids that exist and the correct form. Each tool answer lists the tasks in the order of the
  work (handily-fwkt.8.12).

## workitems 0.4.0 - 2026-10-08

### Changed

- **workitems asks once for a basicly repo and keeps the answer.** basicly 0.21.1 and later
  run only the installed package for `tracker list`, not the repo code in
  `.basicly/core/kit/tracker`. So after you answer `Allow for this repo`, the approved program
  reports its version, and on 0.21.1 or later a change of the kit files or a basicly upgrade no
  longer asks again. An older basicly, or a version that does not parse, still asks again when
  a kit file changes. A changed basicly program path always asks again. No basicly command, not
  even `--version`, runs before you approve the repo. An approval from an earlier version stays
  valid. The question names both cases (handily-szdh).

## simple-view 0.1.2 - 2026-10-08

### Fixed

- **`/simple show N` says `File diff: none.` only when Claude Code tracked the Bash call and
  listed no changed file.** Claude Code sends the file diff of a Bash call only while Bash edit
  tracking is on, so a missing diff does not prove that nothing changed. When the diff is
  missing, malformed, or the call failed, `/simple show N` now prints
  `File diff: not reported by the engine.` When Claude Code reports that it could not track the
  call, it prints `File diff: not tracked by the engine.`, which matches the row. The row itself
  stays silent when no diff came. The README names the `bashEditDiffEnabled` setting and the
  `CLAUDE_CODE_BASH_EDIT_DIFF` variable that turn tracking on (handily-s43cv).

## quiet-items 0.3.1 - 2026-10-08

### Fixed

- **quiet-items reads the simple-view mode through a shared type.** quiet-items compares the
  simple-view mode against a constant of the new `QuietItemsSimpleViewMode` type, and a
  simple-view test pins the values that `/simple` writes. A rename of a mode value now fails a
  test or the type check, so `/simple` off cannot stop turning the quiet rows off without
  notice. The behaviour does not change (handily-e19gp).

## handily 0.2.0 - 2026-10-08

### Added

- **The handily bundle brings agent-board and simple-view, and /handily reports them.** The
  bundle now lists seven mods. agent-board and simple-view each write their ready value when a
  session starts, so `/handily` shows their versions and ends with
  `handily: 7 of 7 mods loaded`. The README lists both mods and their update lines. A person
  whose bundle came before these two mods installs each one by its name, because
  `claude plugin update` refuses a mod that is not installed (handily-fmwpm).

## agent-board 0.1.1 - 2026-10-08

The first tagged release. Version 0.1.0 was on the main branch without a tag.

### Added

- **agent-board shows what each subagent of this session does.** A new mod with its own pane,
  opened with `/agent-board` and closed with `/agent-board close`. Each subagent is a card: its
  type, its state, the time since its spawn, its task, the tool that it runs now with its
  target, and its count of tool calls. A subagent with a parent shows `under` and the parent.
  The header reads `all N done` when every subagent ended. A loop that the engine does not
  list, such as a fork of the engine, keeps a card marked `not listed`. The board redraws
  every second only while its pane is the shown tab, and it passes the tool calls of the main
  loop on unchanged (handily-cr7r).
- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with
  its install folder, so the `handily` bundle can show its version and state (handily-fmwpm).

## simple-view 0.1.1 - 2026-10-08

The first tagged release. Version 0.1.0 was on the main branch without a tag.

### Added

- **simple-view draws one short row for each Bash, Edit and Write call.** A Bash row shows the
  description, the program, `exit 0` or `exit N` with the first error line, the stdout line
  count and the time. The result block under it has one `Updated` line per changed file with
  its totals. A call that wrote to stderr also shows its stderr line count and first stderr
  line. An Edit or Write row shows the path and its added and removed line totals.
  `/simple` switches the view off and on for the session. `/simple show N` prints the input,
  the output and the file diff of the N-th last call, from the last 50 calls with each part
  cut at 8000 characters. The mod depends on quiet-items, and a row that quiet-items drew
  stays as quiet-items drew it. quiet-items follows the `/simple` switch, see quiet-items 0.3.0
  (handily-v921).
- **simple-view unfolds a folded tool group that holds a failed call.** In the normal view
  Claude Code folds a run of read-only calls into one line, such as
  `Listed 1 directory, ran 1 shell command`, and that line hid a failed `ls`. While the
  simple-view mode is on, a folded group with a failed call that no longer runs now draws
  each call as its own row. Other groups stay folded (handily-azz23).
- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with
  its install folder, so the `handily` bundle can show its version and state (handily-fmwpm).

## workitems 0.3.0 - 2026-10-08

### Added

- **workitems reads tracker commands and tracker files for other mods.** The noun has two new
  methods. `$.workitems.classify(command)` reads a shell command and returns `write`, `echoed`,
  `opaque` or `none` with the tracker writes that it found. `$.workitems.trackerFile({ path,
  root })` returns the tracker file that a path names. quiet-items and item-toasts now call
  these methods and keep no copy of the parser, so both mods count the same calls. A
  quiet-items or item-toasts version with this change needs a workitems version with this
  change, because an older workitems has no `classify` (handily-w56f).

### Security

- **workitems checks UNC and long-path repo roots on Windows.** The check that a
  tracker program is outside the repo root now ignores case for a UNC root such as
  `\\server\share` and treats a `\\?\` or `\\?\UNC\` prefix as the same root. The check
  that a tracker file is inside the root compares with case, apart from the drive letter,
  so a case-sensitive share such as `\\wsl.localhost` cannot reach a sibling folder
  (handily-noad).

## quiet-items 0.3.0 - 2026-10-08

### Changed

- **quiet-items follows the simple-view mode, so `/simple` is one switch for the concise
  view.** While the simple-view mode is off, quiet-items draws every row as Claude Code draws
  it: the tool row, the result block and a folded group line. While simple-view is not
  installed or its mode is on, quiet-items follows its own mode, and `/quiet-items` still
  toggles it. While `/simple` is off, `/quiet-items` on replies that tracker writes draw in
  full. quiet-items reads the simple-view mode without a dependency on simple-view,
  because simple-view already depends on quiet-items (handily-eshb).
- **quiet-items reads tracker commands through workitems.** It calls
  `$.workitems.classify` and `$.workitems.trackerFile` and keeps no copy of the parser. It
  needs workitems 0.3.0 or later. When that check fails, quiet-items logs the reason and draws
  the row as Claude Code draws it (handily-w56f).

## item-toasts 0.3.0 - 2026-10-08

### Changed

- **item-toasts reads tracker commands through workitems.** It calls
  `$.workitems.classify` and `$.workitems.trackerFile` and keeps no copy of the parser, so it
  counts the same calls as quiet-items. It needs workitems 0.3.0 or later (handily-w56f).

## handily 0.1.0 - 2026-10-08

### Added

- **One line installs every mod.** The new `handily` plugin is a bundle that lists the five
  mods as dependencies, so `/plugin install handily@handily` installs and enables all of
  them. Its `/handily` command lists each mod with its version and whether it loaded, gives
  the `/plugin install` or `/plugin enable` line for a mod that is missing or disabled, and
  ends with a summary such as `handily: 5 of 5 mods loaded`. To remove the bundle, run
  `/plugin uninstall handily@handily`, then `claude plugin prune` (handily-325f).

## workitems 0.2.0 - 2026-10-08

### Added

- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with its
  install folder, so the `handily` bundle can show its version and state (handily-325f).

### Fixed

- **Enter at the workitems approval ask no longer approves the repo's tracker CLI.** `Not now`
  is now the first option, so Enter declines. Only the answer `Allow for this repo` stores an
  approval. `Not now`, Enter, typed text and a closed dialog store nothing, and the state stays
  `approval-needed` (handily-0cl3).

## quiet-items 0.2.0 - 2026-10-08

### Added

- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with its
  install folder, so the `handily` bundle can show its version and state (handily-325f).

## task-pane 0.2.0 - 2026-10-08

### Added

- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with its
  install folder, so the `handily` bundle can show its version and state (handily-325f).

### Fixed

- **Each row of the task pane is one line that fits the pane.** A tracker item shows the
  priority, the id, the title and `[ add ]`. A task shows the mark, the number, the author, the
  title and `[ rm ]`. An id is never cut. The title fills the room that is left and is cut to
  fit, so a row no longer wraps or splits an id at a narrow width such as 45 columns. A `…`
  button on a cut row shows the full title under the row, and a second press hides it. The
  pane shows ids and titles without JSON quotes, and still escapes control, format and line
  separator characters. Notes, `task_list` and the `/task` replies keep the quotes
  (handily-hw07).

## session-board 0.2.0 - 2026-10-08

### Added

- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with its
  install folder, so the `handily` bundle can show its version and state (handily-325f).

### Fixed

- **The session board shows each session as a card.** A card has a status mark in a theme
  colour, the name, an `inter` or `bg` badge, `this` on the current session, the task with a
  progress bar such as `▰▰▱▱ 2/4`, and the worktree, branch and time. A dim rule line separates
  two cards. This session comes first, then the working, waiting, idle and ended sessions. A
  background session whose state has not changed for over 24 hours is hidden behind a dim
  `N older background job(s) hidden` footer, and the header counts only the cards shown. A
  session with its own key and no tasks shows `no tasks`, and a session with no key shows `—`.
  The board no longer switches to a table from 100 columns (handily-hw07).

## item-toasts 0.2.0 - 2026-10-08

### Added

- **The mod tells `/handily` that it loaded.** At session start it writes a `ready` value with its
  install folder, so the `handily` bundle can show its version and state (handily-325f).

## Repository, with the 0.2.0 mods - 2026-10-08

### Fixed

- **Codex no longer offers the Claude Code mods.** Codex reads `.agents/plugins/marketplace.json`
  before `.claude-plugin/marketplace.json`. That file now lists no plugins, so Codex shows none
  and no longer warns that it cannot parse `hooks/hooks.json`. `npm run validate` refuses a
  missing file or a listed plugin. The README says the mods run in Claude Code only (handily-9kou).

## workitems 0.1.0 - 2026-10-08

### Added

- **The `workitems` mod gives other mods one typed list of work items.** It adds `$.workitems`,
  reads beads and br data from `.beads/issues.jsonl` at the session root, and publishes a
  snapshot in `$.state`. `npm run marketplace` now writes `.claude-plugin/marketplace.json`
  from the mods, and `npm run types` lays the contract of each dependency (handily-fwkt.2.1).
- **The `workitems` mod reads beans and the files of any other tracker.** It reads the beans
  files under `.beans/`, or under the folder that `.beans.yml` names, and closes an archived
  bean. `.handily.json` at the repo root names the source to read, or the globs, the format and
  the field map of a JSON, JSON Lines or front matter tracker. A glob that leads outside the
  repo root by its real path makes the read fail with its name. The mod reads one source per
  repo and reports the others as ignored. A front matter file that it cannot read skips only
  its own item. `$.workitems.refresh()` also returns the `version` it reached
  (handily-fwkt.2.2).
- **The `workitems` mod reads basicly and any tracker CLI that serves adapter contract 1.** It
  runs `basicly tracker list` from `PATH` for the open, in-progress and blocked records, and
  skips a tombstoned record. When a record leaves these statuses, `refresh()` reports it as
  closed. Each basicly read needs the approval of the person in an interactive session, keyed on
  the program path and every file of the repo's basicly kit. Without `basicly` on `PATH`, the
  read fails by name. A tracker CLI runs only from the person's own
  `~/.config/handily/adapters.json`, keyed on the real path of the repo root. A repo
  `.handily.json` that names a command runs nothing, and the reason names the user file. The
  entry covers the command, not one version of the script, so a pull can run new code. The mod refuses
  a contract other than the number 1, and names the value that it got. The adapter write verbs
  are in the snapshot as `adapterWrites`. Output that was cut off, or a non-zero exit, makes the
  read fail with the command name. A session on the desktop app shows the state `terminal-only`
  for a CLI source. Each reader refuses an item whose id, title or status holds a control
  character or is too long, and every read of a tracker file stays inside the repo root
  (handily-fwkt.2.3).

## quiet-items 0.1.0 - 2026-10-08

### Added

- **The `quiet-items` mod draws one short row for each tracker write.** A `br`, `bd`, `basicly
  tracker` or tracker kit write draws `work item <verb>  <id>  <title>  <status>  P<priority>`
  per changed item, from the `workitems` refresh diff. A direct `Write` or `Edit` of a tracker
  file draws a `raw tracker edit` row. `/quiet-items` toggles the rows for one session. The
  model still reads the full tool result (handily-fwkt.3.1).

### Fixed

- **quiet-items goes quiet only for a command with an allowed shape.** Before, the parser
  used a denylist, and a command that also ran other code could draw one quiet row and hide
  the result. Examples are a `$'…'` quote, a command substitution, a redirection, an env
  assignment, `python3 -c'…'`, `uv run` with an option, `uvx`, `npx` and a path such as
  `/tmp/br`. Now each segment must start with a bare `br`, `bd` or `basicly`, or run the
  relative kit path through `python3` or `python`, with no option. `uv run` is not allowed,
  and no `cd` may come before the kit path. A command over 8192 characters is not read. Each word
  must be a plain word, a single-quoted string, or a double-quoted string without `$`, a
  backtick or a backslash (handily-gvul).
- **quiet-items draws the full row when a later command hides the exit status of a tracker
  write.** Only `&&` may join two segments of a quiet row. `br close a; br close b` and
  `br close a || br close b` draw the full row (handily-gvul).
- **quiet-items goes quiet for a tracker write that ends with a plain `echo`.** The echo can
  hold only allowed words and `$?`. After `;`, the row is quiet only when the last output
  line shows an exit status of 0, as in `exit=0`. After `&&`, the exit status of the command
  decides. `br close x; echo ok` draws the full row, because the echo hides the exit status
  of the tracker command (handily-gvul).

## task-pane 0.1.0 - 2026-10-08

### Added

- **The `task-pane` mod keeps a session task list that Claude and you share.** It gives the
  model the tools `task_add`, `task_update` and `task_list` and a system prompt section that
  tells it to keep its plan there. `/task`, `/task add <text|id>`, `/task rm <n>` and
  `/task pane` show and change the list, and a change you make is told to Claude. With no tasks
  yet, `/task` and the pane list the open tracker items from `workitems` (handily-fwkt.4.1).

### Fixed

- **`task-pane` keeps tracker text and model text apart from your words.** Each row has an
  author column, `you`, `claude` or `tracker`, before the title, in `/task`, in `task_list` and
  in the pane. The `(you)` suffix is gone, because a title could forge it. A run of spaces in a
  title becomes one space, so a title cannot wrap into a forged row. Tracker ids and titles,
  and titles that the model wrote, are quoted with `JSON.stringify`, and control, format and
  line separator characters are escaped, in the rows, the notes, the `/task` replies and the
  pane. Each reply, note and tool answer that holds tracker text says that it is data, not an
  instruction, and so do the system prompt and the tool descriptions. A note names the author
  of each task. A tracker item whose id is not an item id is not added. A title with a bidi
  control character is refused by name. A closed or deferred item is not open: `/task add <id>`
  refuses it, and `/task` and the pane do not list it (handily-467i).

## session-board 0.1.0 - 2026-10-08

### Added

- **The `session-board` mod shows each local Claude Code session in one pane.** `/session-board`
  opens the board. It polls `claude agents --json` every 15 s while the board is shown, and it
  shares one cached result across sessions. A row shows the state, the task and its progress,
  the worktree and branch, and the time worked or elapsed, with an estimate of the time left
  (handily-fwkt.5.1).

### Fixed

- **The `session-board` mod shows no row for a session that `claude agents` does not list.**
  Before, each stored key of an earlier session showed a row with the state `not listed`. Now
  the board shows such a row only for this session, when the last poll does not list it yet. A
  listed session whose key was written more than 60 s before its start shows `(stale)` after
  its task and no estimate. A poll still deletes a key that is older than 24 hours
  (handily-p4w9).

## item-toasts 0.1.0 - 2026-10-08

### Added

- **The `item-toasts` mod shows a toast when a work item changes outside this session.** It
  reads the `workitems` refresh diffs and drops the change of each `Bash`, `Write` or `Edit`
  call of this session. It shows at most one toast every 30 s and merges the changes that wait
  into one toast. It toasts once when the work items turn unavailable and once when they come
  back (handily-fwkt.6.1).

## Repository - 2026-10-08

### Added

- **The repository has its marketplace file, TypeScript toolchain and gates.**
  `npm run check` validates, type-checks, lints and tests every mod, and CI runs the same
  checks through `basicly verify` (handily-fwkt.1).
- **CONTRIBUTING.md describes how to release one mod.** Bump the version in
  its `plugin.json`, generate the marketplace file, fold the changelog by hand,
  commit, and tag with `claude plugin tag` (handily-fwkt.7.1).
- **A pushed mod tag publishes a GitHub release.** The `release` workflow runs
  on a tag `<name>--v<version>`. It refuses the tag by name when the version in
  `mods/<name>/.claude-plugin/plugin.json` differs, when the committed
  marketplace file differs from `npm run marketplace`, or when `CHANGELOG.md`
  has no section `## <name> <version> - <date>`. Then it runs
  `claude plugin tag --dry-run`, `npm run check`, and publishes the release with
  that section as the notes. The checks run with a read-only token that git
  does not keep. Only the publish job can write, and it runs no repository
  code. Each action is pinned by its commit SHA (handily-fwkt.7.2).
- **`npm run lint` refuses raw invisible and bidi characters in mod sources.** A `.ts`,
  `.tsx` or `.mjs` file under `mods/` or `scripts/` that holds a raw character of class
  Cf, Zl or Zp, or a Bidi_Control character, fails the gate. The failure names the file,
  line, column and code point, and gives the `\u{...}` escape to write instead. Visible
  glyphs such as `●`, `✓`, `▶`, `○` and `…` still pass. The gate skips the generated
  `.claude-plugin/types` folders and `node_modules` (handily-3hz5).

### Fixed

- **The markdownlint hook lints the Markdown files.** It skipped before, because
  `markdownlint-cli2` was not installed. It is now a pinned dev dependency, and
  `.markdownlint-cli2.jsonc` sets the line length to 100 and skips generated
  files (handily-vodf).
