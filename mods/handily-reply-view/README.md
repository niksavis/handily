# handily-reply-view

`reply-view` makes long replies of Claude short and structured on the screen. On the terminal it
draws every reply, with its own look for headings, lists, task lists, quotes and alerts. A reply
longer than 30 lines folds to its first lines. A markdown table draws in a full box, with a
double rule under its header and a rule between its rows. The `tableStyle` setting `rules` draws
rules between its columns only. Numbers, durations, versions and paths in the prose and the cells
of a reply draw in their own colours, and inline code draws in the code colour of Claude Code.
The `highlight` setting `off` draws the numbers, durations, versions and paths as plain text. Each
table and each fenced code block gets a `copy` button. A shell, Markdown or diff block draws in its
own colours, and a code block of more than 20 lines folds to its first 15 lines. A mermaid
flowchart, sequence diagram, state diagram, class diagram, ER diagram, git graph, mind map,
timeline, user journey, quadrant chart, kanban, packet diagram, sankey diagram, radar diagram,
treemap, block diagram, requirement diagram, C4 diagram or architecture diagram draws as a
diagram, with a `copy` button for its source and a `copy drawing` button for the drawing. Each
table, code block, diagram and chart opens with a head: a rule with its kind word in the colour
of its kind, and its buttons at the right edge. A pressed copy button reads `✓ copied` until you
copy another block, and the fold row of a long reply names the blocks that it hides. Each
prompt that you type opens under a coloured rule labelled `you`, so you find it when you scroll.
The `promptStyle` setting draws it with a bar at its left or in a frame at the right instead.
The `replyStyle` setting `frame` draws each reply in a frame labelled `● Claude`. It is off by
default. Tables, diagrams and charts that follow each other share a row when they fit side by
side. The `sideBySide` setting `off` stacks them. `/replies` switches the view off and on for the session.
The model still reads the full reply and the prompt as you typed it. Only the screen changes.

The approved mock is in `docs/mocks.md`, section 7.2, with the decisions in section 7.3. Box
tables by default, highlighting and the palette follow sections 14.3 to 14.5.

[docs/install.md](../../docs/install.md) gives the install, update and uninstall steps.

## A long reply

A reply longer than 30 lines draws its first 30 lines, a dim count of the hidden lines, and two
buttons at the right edge:

```text
● The release is done. task-pane 0.3.0 and agent-board 0.2.0 are published, and every gate passed.

  - Step 1 of the release ran without a warning.
  …
  - Step 27 of the release ran without a warning.
  ▸ 15 more lines · 1 table · 1 sh block · 1 flowchart            [ more ] [ copy reply ]
```

- The count starts with `▸`, the glyph of a closed folder. After the count the fold row names the
  blocks that the fold hides, each kind in the colour of its head: `table`, the tag of a code
  block and `block`, such as `sh block`, the kind of a diagram, such as `flowchart`, or the kind
  of a chart. A block that the preview shows in part is not named. When the row is too narrow,
  the list of kinds is cut at its end, never the count. Under 60 columns the kinds stand on their
  own line under the count, and the buttons under them:

```text
  ▸ 15 more lines
    1 table · 1 sh block · 1 flowchart
                     [ more ] [ copy reply ]
```

- `more` keeps the view in place: the transcript does not scroll, and the rest of the reply opens
  below the button. The preview stays as it was, no rule is added above it, and the fold row keeps
  `less` where `more` was. The fold row turns `▸` into `▾`, and the rest of the reply draws under
  it. A block that the preview cut
  goes on under the fold row from the line where the preview cut it: a paragraph from the next
  word, a table from the next row, a code block from the next line with its line numbers, a
  diagram from its next row. No title and no button repeats. `less` folds the rest again:

```text
● The release is done. task-pane 0.3.0 and agent-board 0.2.0 are published, and every gate passed.

  - Step 1 of the release ran without a warning.
  …
  - Step 27 of the release ran without a warning.
  ▾ 15 more lines · 1 table · 1 sh block · 1 flowchart            [ less ] [ copy reply ]
  - Step 28 of the release ran without a warning.
  …
```

- From the keyboard, `/replies more` opens the last long reply as `more` does, and `/replies less`
  folds the last opened reply as `less` does. Claude Code gives the buttons no key, and ctrl+o
  shows the same folded reply (handily-npe1u7). `/replies copy reply` copies the whole reply.
- `copy reply` copies the whole reply as markdown, as Claude wrote it. Its label differs from the
  `copy` button of a code block, so a reply that ends with a code block shows which button takes
  the block and which takes the reply.
- A toast names what a copy button copied on its first line and the line count on the next
  line, such as `✓ Copied the sh block` and `2 lines`. It stays 6 seconds.
- The pressed button shows the outcome: `✓ copied reply` in the success colour, or
  `■ not copied` in the error colour. [The copy state](#the-copy-state) gives the rule.
- A copy that fails draws `■ Not copied`, then the reason, such as
  `no screen is attached to this session`. It stays 10 seconds. When the copy throws, the reason
  is `the transcript shows why`, and the transcript holds the error.
- The count of hidden lines is never cut. Under 60 columns, or when the count and the buttons do
  not fit on one line, the count stands on its own line and the buttons stand under it. When the
  two buttons do not fit on one
  line, each button stands on its own line. A label wider than the reply is cut with `…`, and
  the button still works:

```text
● Line 1
  …
  Line 30
  ▸ 24 more lines
            [ more ]
      [ copy reply ]
```

- A line counts as the rows that it takes on the screen. A long paragraph counts as several
  rows. When the 30 rows end inside a line, that line is cut at a word and ends with `…`.
- On the terminal, a reply of 30 lines or fewer draws whole, with no fold row. On the desktop
  app, such a reply draws as Claude Code draws it, unless it holds a table or a fenced block.
- The fold never shows the title line of a diagram alone.
  [A folded diagram](#a-folded-diagram) gives the rule.
- On the terminal, the view shows a reply part by part while Claude writes it. Each part shows once,
  when it is finished, in its final layout: a paragraph, a list or a table at its
  end, a code block or a diagram at its closing fence. Tables and diagrams that can share a row
  show together. A line that is on the screen does not change later. Only the fold row changes: it
  shows after 30 lines, and its count grows until the reply ends. Below the parts, the spinner line
  shows the progress, such as `writing reply · 12 lines · 1 table`. No raw text shows, except a link
  by reference such as `[docs][d]` whose definition does not stand above it. Esc shows the text that
  has arrived, and the transcript keeps it. A reply over 60,000 characters shows its parts, and at
  its end Claude Code draws it.
- The `streaming` setting `held` keeps the text back and draws the reply once, at its end. Text that
  streams longer than 8 seconds then shows one whole markdown block at a time, as Claude Code draws
  it, and a block that stays open past 6,000 characters streams as it comes. The setting `live`
  streams replies as Claude Code draws them.
  The replies of a subagent, and every reply on the desktop app, stream as Claude Code draws them.

## A table

By default a table on a screen of 40 columns or more draws in a full box. A double rule stands
under the header, and a rule stands between each two rows. The table opens with its head:
`table` bold in `claude`, the count of its data rows, and the `copy` and `copy as text` buttons.
The head ends at the right edge of the table, or after the buttons when the table is narrower.
At 80 columns the box looks like this:

```text
  ── table · 2 rows ────────  [ copy ] [ copy as text ]
  ┌───────────────┬───────┬──────┬────────────────────┐
  │ Mod           │ Tests │ Gate │ Next               │
  ╞═══════════════╪═══════╪══════╪════════════════════╡
  │ handily-board │   212 │ pass │ frames, see design │
  ├───────────────┼───────┼──────┼────────────────────┤
  │ reply-view    │    98 │ fail │ npm test exits 1   │
  └───────────────┴───────┴──────┴────────────────────┘
```

- When the head and the buttons do not fit on one line, the buttons stand under the head at its
  right edge, and each button on its own line when the two do not fit together.

- A table with no data rows draws its header in the box, with no double rule.
- The box takes 4 columns more than the `rules` style, so a wide table draws one block for each
  row sooner.
- Under 40 columns no box draws. A table that fits draws in the `rules` style, and a table that
  does not fit draws one block for each row.
- On the desktop app a table draws in the `rules` style, whatever the setting. The box waits for
  a check of how the desktop app draws it.
- A stored `tableStyle` value other than `rules` or `box` draws the box, and the debug log names
  the value: `handily-reply-view: userConfig tableStyle is "grid"; set it to rules or box in
/config. Drawing box.`

The `tableStyle` setting `rules` draws a table without a box. The columns stay aligned, the
header is bold, and a column that the table aligns to the right stays right-aligned. A `│` stands
between the columns on every line, and a double `═` line with a `╪` at each column stands under
the header. The rules span the width of the table, not the width of the screen. Each rule
character takes one column, so the rules do not change the widths of the columns. The head with
the `copy` and `copy as text` buttons stands above the header:

```text
  ── table · 2 rows ──────  [ copy ] [ copy as text ]
  Mod         │ State    │ Next
  ════════════╪══════════╪═════════════════
  task-pane   │ released │ follows the work
  simple-view │ released │ click to expand
```

The table has these colours, by the theme keys of Claude Code:

- The header cells are bold, in `claude`.
- The rules and the box are in `subtle`.
- Numbers, durations, versions and paths in a cell draw by the rules of
  [Highlighting](#highlighting), such as `212`, `1,024`, `v0.13.0` and `3m 12s`.
- Inline code is in `permission`, as Claude Code draws inline code. Bold text is bold. A link
  shows its text, underlined, in `suggestion`.

When the table does not fit the width of the screen, a long cell wraps at the spaces inside its
column, and the rows stay aligned. A column whose widest cell is 12 cells or less is short and
keeps its width. Every other column is long. The long columns share the rest of the width by the
width of their widest cell, and each long column gets at least 12 cells when the screen has room
for that. In the `rules` style, when a cell wraps, a dotted `┄` line separates the rows, so you
can see where each row ends. A `rules` table where no cell wraps has no row rules.

At 120 columns, a column of short phrases such as `Buttons on the header row` is long, so it
wraps and gives its width to the other long columns:

```text
  ── table · 2 rows ─────────────────────────────────────────────────────────────────────────  [ copy ] [ copy as text ]
  Change        │ Why                                                    │ Effect
  ══════════════╪════════════════════════════════════════════════════════╪══════════════════════════════════════════════
  Buttons on    │ The buttons took a line of their own under every       │ A table that fits draws its buttons after the
  the header    │ table, so a short table took one line more than it     │ headings, and the reply is one line shorter
  row           │ needed                                                 │
  ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┼┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  Wrapped cells │ A wide table drew one block for each row, so the       │ Long cells wrap inside their columns and the
                │ reader lost the columns                                │ rows stay aligned on a normal screen
```

On a screen narrower than 40 columns, a table that does not fit draws each row as a block. The
view also draws blocks when a column of the table would get fewer than 6 cells. The first cell is
the bold title of the block, and each other cell is a `label: value` line. One blank line stands
between two blocks. The head and its buttons stand above the first block:

```text
  ── table · 2 rows ─────────────────
              [ copy ] [ copy as text ]
  task-pane
    State: released
    Next:  follows the work
```

- `copy` copies the table as markdown, as Claude wrote it.
- `copy as text` copies one block of `label: value` lines for each row, with an empty line
  between the blocks. The text has no markdown marks, no table pipes and no backslash escapes, so
  it pastes into an email or a chat as it is. A link copies as its text and its address in
  parentheses. An entity such as `&amp;` copies as its character.
- `copy as text` does not copy an aligned table. Spaces line up only in a font where each
  character has the same width, and most emails and chats use another font.
- A table with no data rows has no `copy as text` button.
- A cell shows inline code, bold, italic and struck text and links in their looks, without the
  markdown marks: no `**`, no `_`, no `~~`, no backticks, no backslash escapes, a link as its
  text. The text between two
  backticks keeps its marks, such as `**/*.ts`. The width of a column counts only the text that
  the cell shows.
- A table without data rows that does not fit the width shows its headings, one on each line.
- An empty cell draws no line in a block, and `copy as text` leaves it out.
- In a block, a label wider than half the reply is cut with `…`, so the value keeps room.

## Highlighting

With the `highlight` setting `on`, the default, the view draws the numbers, durations, versions,
paths and inline code of a reply in three colours. The rules apply where the view draws the text:
paragraphs, list items and table cells. At 80 columns a reply looks like this:

```text
● The gate ran npm run check over 9 mods in 3m 12s. handily-board 0.19.0
  passed 1,204 tests; docs/mocks.md gained section 14 at 14:05. p95 fell from
  46 ms to 2 s, and the x86_64 build kept utf8 and sha256 in ./scripts/mods.mjs.
```

| What                         | Colour       | Examples                                     |
| ---------------------------- | ------------ | -------------------------------------------- |
| Numbers, durations, versions | `planMode`   | `9`, `1,204`, `3m`, `12s`, `14:05`, `0.19.0` |
| Paths                        | `merged`     | `docs/mocks.md`, `./scripts/mods.mjs`        |
| Inline code                  | `permission` | `npm run check`                              |

- A token starts at the start of the text, after a space, or after `(`, `[`, `"` or `'`. It ends
  before a space, the end of the text, or the closing marks `, ; : . ) ] " ' ! ?` before a space
  or the end. So the full stop at the end of a sentence is not part of a token.
- A number has digits, optional thousands commas and one decimal part. A sign at the start and a
  `%` or `x` at the end belong to it. A digit after a letter, `_`, `-`, `#` or `.`, or before a
  letter or `_`, is no number: `p95`, `x86_64`, `utf8`, `sha256`, `opus-5-5`, `695ce64` and
  `#123` stay plain.
- A duration is a number with `ms`, `s`, `m`, `h`, `d` or `min` attached, such as `46ms` or
  `1h30m`, or a clock time such as `14:05`. In `46 ms` only the number is coloured.
- A version is `v` and digits with one or more dot parts, such as `v2.1`, or digits with two or
  more dots, such as `0.14.0`. A part such as `-rc.1` belongs to it.
- Digits joined by `-` or `–`, such as `1-5` or `2026-10-29`, are one token.
- A path has a `/`, a letter, no `://`, and a leading `/`, `./`, `../` or `~/`, a trailing `/` or
  an extension of 1 to 6 letters or digits. `and/or`, `I/O`, `TCP/IP`, `24/7`, `1/2`, `src/gen`,
  a bare `README.md` and `https://x.y/z` stay plain.
- An IPv4 address, such as `192.168.1.1`, stays plain. So does a slash and one word, such as
  `/config` or `/tmp`, because it reads as a slash command. `/usr/bin`, `/tmp/` and `/a.md` are
  paths.
- Inline code draws in `permission`, with no other colour inside it.
- A token never starts inside a word: the `3` in `f(3)` stays plain.

The `highlight` setting `off` leaves out only the colours of numbers, durations, versions and
paths. Inline code keeps `permission`, as Claude Code draws it, and the view still draws every
reply. The highlight changes no width and no copied text.

On the terminal the view draws paragraphs, headings, lists, task lists, quotes and alerts itself.
[Headings, lists, quotes and alerts](#headings-lists-quotes-and-alerts) shows how. The token
colours apply in paragraphs, list items and table cells, and not in headings, quotes or alerts.
These keep the Markdown element of Claude Code, with no highlight:

- HTML, indented code, a rule such as `---`, and a heading underlined with `===` or `---`;
- a line that holds a bracket that is not a simple link, an image, an HTML tag or an entity such
  as `&copy;`;
- a line with a `*`, `_`, `~` or a backtick that the view cannot prove simple, such as `**/*.md`,
  `** foo**`, `_snake_case_`, emphasis or a code span across two lines, or a backslash at the end
  of a line;
- a list with a paragraph or indented code after a blank line inside an item, a heading or a
  quote inside an item, a nested numbered list that does not start at 1, or a numbered task;
- a quote with a line that has no `>`, with a list, a heading or code inside it, or with a
  shallower line right after a deeper one;
- a block that follows one of these with no blank line between them.

A link by reference, such as `[docs][d]`, becomes a link when its definition, such as
`[d]: https://example.com`, stands above it in the reply. In each other case it stays as written,
with its brackets, because the view reads only the text above it. So no row moves when a definition
comes later. With `streaming` set to `held` or `live`, a definition below it counts too, and the
link draws as a link. When such a definition has its address on the next line, the link stays as
written. On the terminal the line of a definition shows as written with each value, so a list of
sources such as `[1]: https://example.com` keeps its addresses. Two rare forms still lose their
address: a definition right after a task box, such as `- [ ] [1]: https://example.com`, and a
definition whose label stands on two lines.

The view draws a line itself only when its text is the same as CommonMark gives: `**bold**`,
`*italic*`, `~~struck~~` and `_italic_` between spaces or punctuation, `snake_case` words, a `*`
between spaces, escapes, code spans on one line and simple links.

On the desktop app the prose of a reply draws in the Markdown element of Claude Code, so only the
cells of a table highlight there.

## Headings, lists, quotes and alerts

On the terminal a heading draws without its `#` marks, and a blank line follows it. The
`headingStyle` setting picks the look. With `banner`, the default, a box hugs H1 and a `━` rule
stands under H2. At 80 columns a reply looks like this:

```text
● ╭──────────────────────────────╮
  │ Ingest timeouts after v2.3.1 │
  ╰──────────────────────────────╯

  Impact
  ━━━━━━

  p95 rose to 2 s.

  Why 4 is too few
```

- H1 and H2 are bold in `claude`, H3 is bold in `merged`, and H4 to H6 are bold.
- `bold` draws no box and no rule. `underline` also underlines H1 and H2. `uppercase` draws H1 in
  capitals.
- Under 40 columns the box gives way, and H1 draws as H2. A long heading wraps inside its box.
- A stored `headingStyle` value outside the options draws `banner`, and the debug log names the
  value.

A list draws the bullets `•`, `◦` and `▪` by its level, and a numbered list keeps its numbers.
Each level indents to the text of its parent, 2 columns for a bullet. Level 4 and deeper keep
the indent of level 4. The bullets and numbers are in `inactive`. An empty item keeps its bullet.

```text
● • Level 1
    ◦ Level 2
      ▪ Level 3
        ▪ Level 4 and deeper keep ▪ and stop indenting here
        ▪ Level 5
```

A task draws `[✓]` in `success` when it is done, with its text dim and struck through, and
`[ ]` in `inactive` when it is open. The `✓` is the Done glyph of the `glyphs` setting, so the
nerd set draws nf-cod-check. Under a task list of 3 or more tasks, nested ones counted, a
dim line counts the done tasks. A change of the bullet character, such as `-` to `+`, starts a
new list with its own count:

```text
● [✓] Restore pool_size to 32
  [✓] Confirm p95 returns to 45 ms
  [ ] Check that tanks-db can take 32 connections
      [ ] Ask the DB owner for max_connections
  [ ] Add an alert on acquire timeouts
  2 of 5 done
```

Each level of a quote draws its own `▌` in `inactive`, and the quote text is italic. A long line
wraps with a bar on each row.

```text
● ▌ Rolling ingest back to v2.3.0: v2.3.1 cut the DB pool from 32 to 4, and
  ▌ writes time out (pool 4/4 busy, up to 87 waiting).
  ▌
  ▌ ▌ A nested quote keeps its own bar.
  ▌ ▌ ▌ And a third level.
```

A quote whose first line is `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` is
an alert. It draws as a box across the reply, with the kind as a word on its top edge. The edge
and the word are in `suggestion`, `success`, `merged`, `warning` or `error`, and the body is
plain. Under 40 columns the alert draws as a bar with the word on its first line. An alert of
another kind, such as `[!TODO]`, keeps the Markdown element.

```text
● ╭─ Warning ──────────────────────────╮
  │ Do not raise pool_size above       │
  │ max_connections on tanks-db.       │
  ╰────────────────────────────────────╯
```

A link draws its text in `suggestion`, underlined, as a link that you can open. When the text
differs from the address, the host follows in dim, such as `the deploy run (ci.example.com)`. The
host leaves out a user name and a password. Only `https:`, `http:` and `mailto:` addresses become
a link. Any other address, such as `javascript:` or `data:`, draws as text, then the address in
dim.

## The palette

The `palette` setting of the `handily` bundle picks the colours. With `catppuccin-mocha` and a
dark theme, or the theme `auto`, the view draws fixed hex colours on the terminal. A light theme,
an ANSI theme and the desktop app keep the theme keys. `/handily palette` shows both.

| Part                        | Theme key                          | catppuccin-mocha                                                 |
| --------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| Table header                | `claude`                           | `#f9e2af`                                                        |
| Rules and box               | `subtle`                           | `#585b70`                                                        |
| Numbers                     | `planMode`                         | `#a6e3a1`                                                        |
| Inline code                 | `permission`                       | `#89dceb`                                                        |
| Paths                       | `merged`                           | `#cba6f7`                                                        |
| Links                       | `suggestion`                       | `#89b4fa`                                                        |
| Diagram lines and labels    | `inactive`                         | `#9399b2`                                                        |
| Diagram heads               | `claude`                           | `#cba6f7`                                                        |
| Diagram boxes, in turn      | `suggestion`, `planMode`, `merged` | `#89b4fa`, `#a6e3a1`, `#f5c2e7`, `#fab387`, `#94e2d5`, `#f9e2af` |
| H1 and H2                   | `claude`                           | `#f9e2af`                                                        |
| H3                          | `merged`                           | `#cba6f7`                                                        |
| Bullets, numbers, quote bar | `inactive`                         | `#cba6f7`                                                        |
| Open task `[ ]`             | `inactive`                         | `#9399b2`                                                        |
| Quote text                  | no colour                          | `#a6adc8`                                                        |
| Reply frame and its label   | `claude`                           | `#fab387`                                                        |

The mod reads the `handily` row and the `theme` row of `/config` when the session starts and when
either changes, and draws its replies again. A mod installed without the `handily` bundle draws
the theme keys.

## A fenced block

A fenced block gets a head from its tag: a dim rule with the tag bold in `merged`, and a `copy`
button at the right edge. The content draws with the highlighting of Claude Code for that
language:

```text
  ── plan ──────────────────────────────────────────────────────────  [ copy ]
  1. Write the mocks
  2. Ask the person
```

`copy` copies the content of the block only, without the fences. A block without a tag draws a
rule with no title.

### Shell colours

On the terminal, the view colours a block with the tag `sh`, `bash`, `zsh`, `shell` or `console`
itself, like a prompt. It also colours a Markdown block and a diff block itself, as the next
section shows. A block with another tag, such as `ts`, `python`, `json`, `rust` or `fish`, goes
to the code element of Claude Code with its language, as before, and Claude Code colours it:

```text
  ── sh ────────────────────────────────────────────────────────────  [ copy ]
  # Check that the tag exists, then restore the pool size
  git fetch --tags && git show v2.3.0:config/prod.yaml | grep pool_size
  sed -i 's/pool_size: 4/pool_size: 32/' config/prod.yaml
  NODE_ENV=production npm run deploy -- --service "ingest" > deploy.log
  echo "deployed $(git rev-parse --short HEAD)" ; exit $?
```

| Part                                                      | Theme key           | catppuccin-mocha |
| --------------------------------------------------------- | ------------------- | ---------------- |
| The command word, such as `git`, `grep` or `echo`         | `suggestion` + bold | `#89b4fa`        |
| A keyword at the place of a command, such as `do`, `done` | `merged`            | `#cba6f7`        |
| A flag, such as `--tags` or `-i`                          | `permission`        | `#89dceb`        |
| A string in `'` or `"`                                    | `planMode`          | `#a6e3a1`        |
| A variable, `$(…)` or a backtick command                  | `merged`            | `#cba6f7`        |
| An operator, such as `&&`, `\|`, `;` or `>`               | `inactive`          | `#9399b2`        |
| A comment, also after code on the same line               | dim + italic        | `#9399b2`        |

- The word after `|`, `&&`, `||`, `;`, `&` or `(` is a command again, also with no space
  around the operator, as in `a|b`. So is the first word of each line.
- `NODE_ENV=production` before a command stays plain, and the word after it is the command.
- A word such as `done` after a command is an argument, and stays plain.
- The file after a redirect, such as `deploy.log` after `>`, is not a command.
- A line that ends in `\` continues the command on the next line. A quote that stays open
  at the end of a line goes on to the next line.
- The body of a here-doc, such as the lines after `cat <<EOF` up to `EOF`, draws plain.
- `#` starts a comment only at the start of a word, so `a#b` is not a comment.
- A tab draws as 4 spaces. `copy` keeps the tab.
- The `highlight` setting `off` draws the block with no token colours.
- No `$` prompt mark is added, so a mouse selection pastes as a command.

### Markdown and diff colours

The code element of Claude Code draws a Markdown block and a diff block with no colour. On the
terminal, the view colours a block with the tag `md` or `markdown`, and a block with the tag
`diff` or `patch`, itself:

```text
  ── md ────────────────────────────────────────────────────────────  [ copy ]
  ## Rollback
  - Restore `pool_size` to **32**; see [the run](https://ci.example.com).

  ── diff ──────────────────────────────────────────────────────────  [ copy ]
  --- a/config/prod.yaml
  +++ b/config/prod.yaml
  @@ -3,3 +3,3 @@ ingest:
  -  pool_size: 4
  +  pool_size: 32
     acquire_timeout_ms: 2000
```

| Part of a Markdown block                    | Theme key                | catppuccin-mocha |
| ------------------------------------------- | ------------------------ | ---------------- |
| A heading line `#` or `##`                  | `claude` + bold          | `#f9e2af`        |
| A heading line `###`                        | `merged` + bold          | `#cba6f7`        |
| A heading line `####` or deeper             | bold                     | bold             |
| A list mark, such as `-` or `1.`, and `>`   | `inactive`               | `#cba6f7`        |
| The text of a quote                         | italic                   | `#a6adc8`        |
| `**bold**`                                  | bold                     | bold             |
| `*italic*` or `_italic_`                    | italic                   | italic           |
| A code span, and the lines of a fence in it | `permission`             | `#89dceb`        |
| The text of a link                          | `suggestion` + underline | `#89b4fa`        |

| Part of a diff block                              | Theme key  | catppuccin-mocha |
| ------------------------------------------------- | ---------- | ---------------- |
| A `diff --git` line, and a `---` and `+++` pair   | bold       | bold             |
| `@@ … @@`                                         | `inactive` | `#9399b2`        |
| A line that starts with `+`                       | `success`  | `success`        |
| A line that starts with `-`                       | `error`    | `error`          |
| A context line and the text after the second `@@` | plain      | plain            |

- The marks stay in the text, so `copy` and a mouse selection keep the source.
- `#include`, `**/*.md`, `snake_case` and `2 * 3` stay plain.
- A `---` line is a file line only when a `+++` line follows it. Else it is a removed line.
- A tab draws as 4 spaces. `copy` keeps the tab.
- The `highlight` setting `off` draws the block with no colours.

### A long block folds

A block of more than 20 lines shows its first 15 lines with line numbers and a dim count of the
hidden lines. The head counts the lines and holds a `more` button before `copy`:

```text
  ── ts · 45 lines ─────────────────────────────────────  [ more ] [ copy ]
   1  export function rollupHourly(
   2    readings: Reading[],
  …
  15      continue
  ▸ 30 more lines
```

- `more` shows the whole block, and the head holds `less` in its place. `copy` copies the whole
  block, without the line numbers.
- Under 40 columns the block shows no line numbers.
- A folded block counts as its title, 15 lines and the count line in the fold of a long reply.
  So a reply of one block of 45 lines does not fold. An opened block draws whole in the fold
  of the reply.
- The view keeps the state of each block for the reply, by the content of the block. A block
  keeps its state when the reply draws again with the block at another place.
- The rows draw only for the lines that show.

### A block too long to colour

A block of more than 2,000 lines or more than 100,000 characters draws with no colour, under one
dim note. It folds as each long block does:

```text
  ── json · 3,120 lines ────────────────────────────────────────────  [ copy ]
  too long to colour: over 2,000 lines, so it draws plain.
   1  {
   2    "readings": [
```

- A shell, Markdown or diff block with a word of more than 1,000 characters draws with no
  colour, under the note `too long to colour: a word over 1,000 characters, so it draws plain.`
- The shell, Markdown and diff blocks of one reply share a budget of 10,000 drawn parts. A block
  that the budget does not cover draws with no colour, under the note
  `too long to colour: over 10,000 drawn parts, so it draws plain.`
- The view draws a reply of at most 60,000 characters, so a longer reply, and with it a block of
  100,000 characters, draws as Claude Code draws it.

### A code block on the desktop app

On the desktop app every block goes to the code element of Claude Code with its language,
also a shell, Markdown or diff block. A long block folds there too, and the line numbers are
those of the code element.

When the title line and its `copy` button do not fit the reply, the button stands under the
title line, as the buttons of a diagram do:

```text
● Here is the plan:

  ── plan ──────────
            [ copy ]
  1. Write the mocks
  2. Ask the person
```

### A drawing wider than the reply

A code block that holds a drawing keeps each line on one row when its widest line is wider than
the reply. The row is cut at the right edge with `…`, and one dim note above the block names the
width:

```text
● Here it is:

  drawing cut: it takes 87 columns, the screen has 78. Widen the window to see
  this drawing.
  ── text ────────────────────────────────────────────────────────────  [ copy ]
  ┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐     ┌─────…
  │ Claude Code  │────▶│ handily-reply-   │────▶│ handily-board    │────▶│ git …
  │ the engine   │     │ view draws       │     │ shows the tasks  │     │ enfo…
  └──────────────┘     └──────────────────┘     └──────────────────┘     └─────…
```

- A block is cut as a drawing only when all of these are true:
  1. It has no tag, or the tag `text`, `txt`, `plaintext`, `ascii` or `none`. A block with the tag
     of a language, such as `python`, `sh` or `diff`, always wraps.
  2. At least 2 of its lines are drawing lines.
  3. Each line wider than the reply is a drawing line, or stands between two drawing lines.
- A drawing line holds one of these:
  - a box-drawing character, such as `┌`, `│` or `├──`;
  - a rule between two `+`, such as `+---+` or `+-+`;
  - a tree branch at the start of the line, such as `|--` or `` `-- ``, and then a space;
  - an arrow of 2 or more dashes with a head, such as `-->` or `<---`;
  - a `|` at the start and a `|` at the end.
- A tree drawn with `/` and `\` only is not found, and wraps.
- The view cuts a row and does not wrap it. A wrapped row starts again at the left edge, so the
  boxes, the tree and the table lose their columns. Then the person cannot see where a line
  ends, or whether the drawing is broken.
- The view cuts a row and does not scroll it. A row of a reply cannot scroll sideways, because
  a box has only the overflow `visible` and `hidden`.
- A code block with no drawing, such as a long shell command, wraps as before and has no note. A
  wrapped command shows each character, and a cut command hides its end.
- A drawing that fits the reply draws as before, with no note.
- `copy` copies the block as written, with the whole lines.
- On the desktop app, the same rule applies, with the width of the reply there.

## The copy state

A copy button shows what its last press did. After a copy that worked, `[ copy ]` reads
`[ ✓ copied ]` in `success`, and `[ copy drawing ]` reads `[ ✓ copied drawing ]`. After a copy
that failed, the button reads `[ ■ not copied ]` in `error`. The toast stays as before and gives
the reason. The mark stays on that one button until you copy another block, also with
`/replies copy`, which marks the button of the block that it copied.

```text
  ── sh ────────────────────────────────────────────────────────  [ copy ]
  ── sh ────────────────────────────────────────────────────  [ ✓ copied ]
  ── mermaid · flowchart ──────────────────────  [ copy ] [ copy drawing ]
  ── mermaid · flowchart ──────────────────  [ copy ] [ ✓ copied drawing ]
  ── mermaid · flowchart ──────────────────  [ ✓ copied ] [ copy drawing ]
```

- One space stands between two buttons, at rest and after a press. The head keeps room for the
  widest pressed label as extra rule to the left of the buttons, so a press shortens the rule,
  never the gaps, and the right edge of the buttons stays. The head text never shortens for a
  press: when the head, the room and the buttons do not fit on one line, the buttons stand under
  the head.
- The check and the square are the `done` and `blocked` glyphs, so the `glyphs` setting of
  handily draws them as Nerd Font icons.
- The view keeps the mark for the session in its state, by the label of the button and the text
  that it copied. So the same block in another reply shows the mark too.

## A diagram

A fenced block with the tag `mermaid` that holds a flowchart, a sequence diagram, a state
diagram, a class diagram, an ER diagram, a gantt diagram, a git graph, a mind map, a timeline, a
user journey, a quadrant chart, a kanban, a packet diagram, a sankey diagram, a radar diagram, a
treemap, a block diagram, a requirement diagram, a C4 diagram or an architecture diagram draws as
a diagram. The diagram has a head with `mermaid` bold in `suggestion` (a chart in `planMode`), the
kind of the diagram, and two buttons at the right edge. The drawing replaces the source:

```text
● The view decides per block:

  ── mermaid · flowchart ────────────────────────────  [ copy ] [ copy drawing ]
  ╭────────╮   ╭───────╮   ┌──────────┐ yes  ╭─────────╮
  │ Prompt │──▶│ Reply │──▶│ ◇ Table? │──┬──▶│ Columns │
  ╰────────╯   ╰───────╯   └──────────┘  │   ╰─────────╯
                                         │no ╭────────╮
                                         └──▶│ Engine │
                                             ╰────────╯
```

- `copy` copies the mermaid source, without the fences. The toast names it, such as
  `✓ Copied the flowchart source`.
- `copy drawing` copies the drawn lines. The toast names it, such as
  `✓ Copied the flowchart drawing`.
- The view draws `flowchart` and `graph` with the directions `TD`, `TB` and `LR`. A flowchart `LR`
  that is too wide for the screen draws top down.
- A semicolon between two statements of a flowchart ends the first one, as a new line does. So
  `A --> B; B --> C` and `graph LR; A --> B` draw as on separate lines. A semicolon inside a quoted
  label, a bracket label such as `B[three; four]`, a pipe label or a text link such as
  `-- seven; eight -->` stays in the label.
- A dotted link with a label, such as `A -. dissent .-> B`, draws as `A -.->|dissent| B` does: a
  dashed line with the label.
- An entity code in a label draws as its character: `#quot;` as `"`, `#amp;` as `&`, `#lt;` as
  `<`, `#gt;` as `>`, `#apos;` as `'`, `#nbsp;` as a space, and a number such as `#35;` as the
  character with that code.
- When the labels of the boxes must fit, they wrap at spaces at 16 columns, then at 12 columns. A
  longer word stays whole, and its box widens. Only when the drawing still does not fit, a long
  word breaks inside, at the room that its level leaves for each box. A box alone in its level
  keeps the word whole. A label never loses a character, and text with no spaces, such as Chinese,
  breaks between characters.
- When the title line and the buttons do not fit on one line, the buttons stand on a line of
  their own under the title line.
  When the two buttons do not fit on one line, each button stands on its own line.
- Every box has rounded corners `╭╮╰╯`. A decision `{…}` keeps square corners and the mark `◇`,
  and a note of a sequence diagram keeps square corners. So the shapes differ also with no colour.
- An edge from a box to itself, such as `A -->|retry| A`, draws as a loop of 2 rows on the right
  side of the box, with its label to the right of the loop. The box grows to hold the loop. A
  label of 3 lines makes the loop 3 rows high, and a second edge from the box to itself adds its
  label to the same loop. In a flowchart `LR`, the loop stands above the box and enters it with
  `▼`. The loop and its label never cross another box or line. A loop on a box does not count in
  the limit of 3 loops back.
- On the terminal, the boxes take the colours `suggestion`, `planMode` and `merged` in turn, in
  the order of their first mention in the source. A box keeps its colour when the flowchart turns
  top down. The arrow heads of a flowchart are in `claude`. The line and the head of a message in
  a sequence diagram take the colour of the participant that sends it. The other lines, the
  lifelines, the edge labels and the `alt` rows are in `inactive`. The text of a message and of a
  note is plain.
- A label that holds `**bold**`, `_italic_` or `<u>underline</u>` draws in that style, without the
  marks. The width of the label counts without the marks. A `_` inside a word, as in
  `snake_case_name`, stays as written.
- `copy drawing` copies the plain lines, with no colour codes and no marks. `copy` copies the
  source with its marks.
- On the desktop app, the drawing draws in a code block with no colour, so its lines keep their
  columns.
- A diagram draws whole or as its source. Only the preview of a folded reply shows a part of a
  tall diagram.
- The view keeps the last 32 drawings for this session, one for each source, width and surface.
  So a reply that draws again at the same width does not lay out its diagram again.

A block that does not draw keeps the look of a fenced block. Its head says `not drawn` in
`warning`, and one dim note under the head names the reason:

```text
● Here is the flow:

  ── mermaid · not drawn ─────────────────────────────────────────────  [ copy ]
  diagram not drawn: line 3 does not parse.
  flowchart TD
    A[Start] --> B[Parse]
    B => C[Draw]
```

Other reasons that the note names:

- `zenuml does not draw yet.`, and the same for each other kind of diagram that this part does
  not name.
- `direction does not draw yet.`, for a `direction` line outside a `subgraph`.
- The reasons of a `subgraph` that does not draw, in the part on groups in a flowchart.
- `box does not draw yet.`, and the same for `create` and `destroy` in a sequence diagram.
- `it takes 59 columns, the screen has 38. Widen the window or shorten the labels.`
- `52 boxes, at most 40 draw.` The limits of one diagram are 80 source lines, 8000 source
  characters, 40 boxes, 60 edges, 12 participants, 60 messages and notes, and 120 drawn rows.
- `the block is empty.`
- `%%{init}%% does not draw yet.` A directive can change the settings of any kind of diagram, such
  as the name of the main branch. So a block with a directive draws as its source.

A mermaid block with no closing fence draws as a fenced block, with no note. So a block
that Claude has not finished never draws in part.

The `diagrams` setting `off` draws every mermaid block as a fenced block, with no note.

### A folded diagram

When the first 30 rows of a long reply end inside a drawn diagram, the fold follows these rules
in order:

1. When the preview with the whole diagram takes 60 rows or fewer, the preview shows the whole
   diagram and ends after it. When nothing follows the diagram, the reply draws whole, with no
   fold row.
2. When at least 5 rows of the drawing fit above row 30, the preview shows the title line and the
   first rows of the drawing. The fold row names the kind of diagram and its hidden rows. When
   more of the reply follows the diagram, the fold row also counts those lines.
3. Else the preview ends before the title line of the diagram.

A sequence diagram of 30 messages takes 66 rows. Under one line of prose it folds like this at 80
columns:

```text
● Here are the pings:

  ── mermaid · sequence ─────────────────────────────  [ copy ] [ copy drawing ]
  ╭───╮        ╭───╮
  │ A │        │ B │
  ╰─┬─╯        ╰─┬─╯
    │  ping 0    │
    │───────────▶│
    │  pong 1    │
    │◀───────────│
    │  ping 2    │
    │───────────▶│
    │  pong 3    │
    │◀───────────│
    │  ping 4    │
    │───────────▶│
    │  pong 5    │
    │◀───────────│
    │  ping 6    │
    │───────────▶│
    │  pong 7    │
    │◀───────────│
    │  ping 8    │
    │───────────▶│
    │  pong 9    │
    │◀───────────│
    │  ping 10   │
    │───────────▶│
    │  pong 11   │
    │◀───────────│
  ▸ sequence diagram, 39 more rows                     [ more ] [ copy reply ]
```

`copy drawing` copies the whole drawing, also when the preview shows a part of it. The fold of
prose, tables and fenced blocks does not change.

## Groups in a flowchart

A `subgraph` in a flowchart draws as a frame around its boxes. The frame has a dotted border
`┄ ┆` and square corners, so it does not look like a box. The title of the subgraph stands on the
top edge of the frame. An edge between two groups runs from a box in one frame to a box in the
other frame, through the borders. This source is a component diagram:

```text
flowchart LR
  subgraph Engine
    H[Hooks]
    T[Telemetry]
  end
  subgraph Mods
    W[workitems] --> BD[board]
    W --> Q[quiet-items]
    R[reply-view]
    F[filetree]
  end
  H --> BD
  H --> R
  H --> F
  T --> BD
```

It draws at 80 columns and more, under the title line and its buttons:

```text
  ┌┄ Engine ┄┄┄┄┄┄┐
  ┆ ╭───────╮     ┆
  ┆ │ Hooks │────────────┐
  ┆ ╰───────╯     ┆      │
  ┆ ╭───────────╮ ┆      │
  ┆ │ Telemetry │────┐   │
  ┆ ╰───────────╯ ┆  │   │
  └┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┘  │   │
  ┌┄ Mods ┄┄┄┄┄┄┄┄┄┄┄│┄┄┄│┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┐
  ┆ ╭───────────╮    │   │   ╭────────────╮  ┆
  ┆ │ workitems │────│─┐ ├──▶│ reply-view │  ┆
  ┆ ╰───────────╯    │ │ │   ╰────────────╯  ┆
  ┆                  │ │ │   ╭──────────╮    ┆
  ┆                  │ │ ├──▶│ filetree │    ┆
  ┆                  │ │ │   ╰──────────╯    ┆
  ┆                  │ │ │   ╭───────╮       ┆
  ┆                  │ │ │   │ board │       ┆
  ┆                  │ │ └──▶│       │       ┆
  ┆                  └─│────▶│       │       ┆
  ┆                    ├────▶│       │       ┆
  ┆                    │     ╰───────╯       ┆
  ┆                    │     ╭─────────────╮ ┆
  ┆                    └────▶│ quiet-items │ ┆
  ┆                          ╰─────────────╯ ┆
  └┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┘
```

- `subgraph id [Title]`, `subgraph "Title"`, `subgraph Title words` and `subgraph id` give the
  title. A `subgraph` with no title draws a frame with no title.
- A box belongs to the first subgraph that names it, as in Mermaid. A line outside every
  subgraph can name the box before the subgraph does.
- Two subgraphs with the same id draw as one frame, with the title of the first.
- A `direction` line inside a subgraph draws in the direction of the flowchart. Mermaid does the
  same when an edge links the subgraph to a box outside it. A subgraph with no such edge must
  name the direction of the flowchart.
- A frame keeps one column of space beside its boxes, and it is only as wide as its boxes and
  its title need. A box outside the frame stays out of it. When a line crosses the border, the
  line draws through it.
- The title moves to the right of a line that enters the frame through the top edge. A frame
  grows to hold its whole title. When the labels must fit, the frame does not grow for its
  title. The title then takes the room on the top edge of its own frame, and only the part past
  that room is cut with `…`.
- On the terminal, the border is in `inactive` and the title is bold. The boxes keep their
  colours.
- When the frames are too wide for the screen, a flowchart `LR` draws top down. When it is still
  too wide, the diagram draws as its source under the width note. The component diagram above
  takes 44 columns, so at 40 columns it draws as its source.

These reasons are in the note of a `subgraph` that does not draw:

- `a subgraph inside a subgraph does not draw yet.`
- `an edge to the subgraph Mods does not draw yet.` An edge must name a box in the subgraph.
- `an empty subgraph does not draw yet.`
- `line 2 opens a subgraph with no end.`
- `direction LR inside a subgraph does not draw yet.`
- `its loops and its subgraphs cannot keep one order.` A box at the end of a loop must be the
  last box of its level, and the frames keep one order in every level. When two loops need two
  frames in opposite orders, the diagram draws as its source.

## Diagram hints

The `diagramHints` setting is `off` by default. When it is `on`, each prompt that you type
carries one hint for Claude. The hint asks for a mermaid diagram when a flow, an exchange or a
structure reads better as a diagram. You do not see the hint. Claude reads it after your prompt.
`/replies hints` turns the hints on or off for this session, and keeps the choice in the `hints`
key of `$.state`.

The hint names each Mermaid kind that the view does not draw, by the keyword that starts its
block, and says that every other kind draws. The list is `MERMAID_KINDS` less
`DRAWN_DIAGRAM_KINDS`, both in `hooks/mermaid.ts`, so the hint gets shorter as more kinds draw.
While no C4 kind draws, the hint names the C4 family once as `C4`. A test fails when the hint
names a kind that draws, or leaves out a kind that does not draw.

The hint names the width of the reply body. The view keeps the body width of the last reply that
it drew, and the hint ends with one sentence that names this width. Before the first reply of a
session draws, the hint has no width sentence. At a body width of 78 columns, the hint has 536
characters.

The hint costs about 215 tokens for each prompt that you type. This count was measured on
2026-11-05 with Claude Code 2.1.318 and the model `claude-opus-5-5`, for the hint of 474
characters. Two `claude -p` runs of the same prompt differ only in a mod that adds the hint as the
context of the prompt. The run without the hint used 22445 input tokens three times. The run with
the hint used 22660 input tokens twice and 22970 once, so the hint costs 215 tokens. Input tokens
are the sum of `input_tokens`, `cache_creation_input_tokens` and `cache_read_input_tokens` in the
`usage` of `--output-format json`. The same method measured the hint of 516 characters that
listed the drawn kinds at 229 tokens. A test fails when the hint grows past 540 characters, which
keeps it under 250 tokens. When the hint text changes, measure again and record the new count and
its date here. `npm run hint-cost` makes the measurement in one command. It runs `claude -p` three
times with a scratch mod that passes each prompt on and three times with one that adds the hint,
and prints the input tokens of each run, both medians and the difference. `--runs`, `--prompt`,
`--model` and `--width` change the count, the prompt, the model and the body width, 78 by
default. On 2026-11-21 with Claude Code 2.1.330, it printed medians of 29768 and 29983 input
tokens, so the hint still costs 215 tokens. On 2026-12-02 with Claude Code 2.1.334, it measured
the hint of 536 characters at a body width of 78 columns. It printed medians of 30991 and 31229
input tokens, so the hint with the width costs 238 tokens. `/replies hints` names about 240
tokens.

The hint text at a body width of 78 columns:

```text
The terminal draws a mermaid block in a reply as a diagram. Add one when a diagram reads better than text. Each Mermaid kind draws except zenuml, cynefin-beta, eventmodeling, ishikawa-beta, swimlane-beta, treeView-beta, usecase-beta, venn-beta, wardley-beta. A flowchart is TD or LR and has no subgraph in a subgraph. Keep each label short. Use at most 40 boxes and 12 participants. Do not use direction, box, create or destroy. The reply must read well without the diagram. The reply body is 78 columns wide, so fit each diagram in it.
```

No hint goes out in these cases:

- A plugin, another session, a channel or the Remote Control bridge sends the prompt.
- You type a slash command.
- `/replies` turned the reply view off for this session, or the `mode` setting is `off`.
- The `diagrams` setting is `off`, so a mermaid block draws as its source.

## The capability file

At each session start, the reply view writes `handily-reply-view.json` by capability file v1. basicly
owns this format (record basicly-604lr63). A basicly skill draws a Mermaid diagram only when a
fresh capability file lists the kind of the diagram. Without the file, the skill prints plain text,
so a terminal without the reply view shows no diagram source. The mod does not need basicly. It
reads no file of basicly, only its own file, to decide whether to write.

- **The folder.** `BASICLY_CAPABILITIES_DIR` when it is absolute. The mod ignores a relative value
  and uses the default folder. On Windows the default folder is
  `LOCALAPPDATA/basicly/capabilities`, or `HOME/AppData/Local/basicly/capabilities` when
  `LOCALAPPDATA` is empty or not absolute. On other systems it is
  `XDG_STATE_HOME/basicly/capabilities` when `XDG_STATE_HOME` is absolute, else
  `HOME/.local/state/basicly/capabilities`. A path that starts with `/` is absolute. A drive path
  such as `C:\` and a network path such as `\\server\share` are absolute only on Windows. The mod
  reads each variable with `$.env.get`, and asks `$.session.info()` for the platform only when
  `BASICLY_CAPABILITIES_DIR` does not start with `/`.
- **The content.** One JSON object on one line:

  | Key              | Value                                                       |
  | ---------------- | ----------------------------------------------------------- |
  | `format`         | `basicly.capabilities`                                      |
  | `version`        | `1`                                                         |
  | `writer`         | `handily-reply-view`                                        |
  | `writer_version` | the `version` of the mod's `plugin.json`, read at the start |
  | `written_at`     | whole epoch seconds of `$.clock`                            |
  | `renders`        | `{"mermaid": [KIND, ...]}`                                  |

- **The kinds.** Each kind is a header word that the parser of the reply view draws:
  `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`, `pie`,
  `xychart`, `gantt`, `gitGraph`, `mindmap`, `timeline`, `journey`, `quadrantChart`, `kanban`,
  `packet`, `sankey`, `radar-beta`, `treemap-beta`, `block`, `requirementDiagram`, `C4Context`,
  `C4Container`, `C4Component`, `C4Dynamic`, `C4Deployment`, `architecture-beta`, `graph`,
  `stateDiagram`, `classDiagram-v2`, `xychart-beta`, `packet-beta`, `sankey-beta`, `treemap` and
  `block-beta`. The list is `DRAWN_HEADER_WORDS` in `hooks/mermaid.ts`: the words of
  `DRAWN_DIAGRAM_KINDS`, then `DRAWN_HEADER_ALIASES`. A test in `hint.test.ts` draws the sample of
  each Mermaid kind under each spelling with and without `-beta` and `-v2`, and under `graph`. It
  fails when a word that draws is not in the list, or when a word in the list does not draw. When
  the `diagrams` setting or the `mode` setting is `off`, the list is empty, because the view
  then draws no diagram when the session starts.
- **The write.** In place with `$.fs.write`, with no rename and no child process. The mod reads
  its file back first. It writes only when the content other than `written_at` changed or when
  `written_at` is more than 12 hours old.
- **Failures.** A refused write, a folder with no absolute path, or a `plugin.json` with no
  `version` writes nothing and logs one debug line: `reply-view: the capability file was not
written:` and the reason. The session starts as before.
- **Known limits.** `/replies` turns the view off or on for one session and does not write the
  file again. Two sessions that start at the same moment can write at the same time. A reader that
  reads a half-written file skips it.

## A sequence diagram

A `sequenceDiagram` draws under the title line `── mermaid · sequence ──`:

```text
● The reply takes three steps:

  ── mermaid · sequence ─────────────────────────────  [ copy ] [ copy drawing ]
  ╭─────╮        ╭────────╮        ╭────────────╮
  │ You │        │ Claude │        │ reply-view │
  ╰──┬──╯        ╰────┬───╯        ╰──────┬─────╯
     │    prompt      │                   │
     │───────────────▶│                   │
     │                │    reply text     │
     │                │──────────────────▶│
     │  drawn reply   │                   │
     │◀╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌│
     │                │                   │──┐ cache by width
     │                │                   │◀─┘
     │                │       ┌───────────┴───────────┐
     │                │       │ layout once per width │
     │                │       └───────────┬───────────┘
  ╭──┴──╮        ╭────┴───╮        ╭──────┴─────╮
  │ You │        │ Claude │        │ reply-view │
  ╰─────╯        ╰────────╯        ╰────────────╯
```

- Each participant and actor gets a box and a lifeline `│`, in the order of its first mention.
  When the lifelines are longer than 10 rows, the boxes draw again under the last row, in the same
  colours. These 3 rows count in the limit of 120 drawn rows. When the screen has room, the boxes
  keep at least 8 columns between them, and the columns between two lifelines hold the widest
  label between them plus 4.
- A message takes one row for its label and one row for its arrow. The label stands between the
  two lifelines at the left end of the arrow. `->>` draws a solid arrow `─▶`, and `-->>` draws a
  dashed arrow `╌▶`. `-x` ends in `×`, `-)` ends in `▷`, and `->` has no head. An arrow that
  passes a lifeline draws the lifeline through, as `╌│╌`.
- A message from a participant to itself draws as a loop of 2 rows, with its label to the right.
  A label of 3 lines makes the loop 3 rows high.
- A note is a box: `left of` and `right of` a lifeline, or `over` one or two lifelines. A lifeline
  that passes under a note joins it with `┴` and `┬`.
- `autonumber` puts `1.`, `2.` and so on before each message.
- `loop`, `alt`, `else`, `opt`, `par`, `and`, `critical`, `break` and `rect` draw as a dotted row
  across the lifelines, such as `┄┄ alt: hit ┄┄`, and `end` draws as `┄┄ end ┄┄`. A block inside
  a block draws its rows 2 columns in from each side. A block label too wide for the screen is
  cut with `…`.
- When the drawing is too wide, the labels of the messages and the notes wrap at spaces, each in
  at most 3 lines. A word never breaks, and the name of a participant does not wrap.
- When the drawing is still too wide, the boxes move closer, down to 1 column between them. Then
  the columns between two lifelines hold the widest label between them plus 2. At 30 columns on
  the terminal, the orders of a shop draw so:

  ```text
  ╭─────────╮  ╭─────╮  ╭────╮
  │ Browser │  │ API │  │ DB │
  ╰────┬────╯  ╰──┬──╯  ╰──┬─╯
       │ POST     │        │
       │ /orders  │        │
       │─────────▶│        │
       │          │ insert │
       │          │ order  │
       │          │───────▶│
       │          │ id 42  │
       │          │◀╌╌╌╌╌╌╌│
       │ 201      │        │
       │ Created  │        │
       │◀╌╌╌╌╌╌╌╌╌│        │
  ╭────┴────╮  ╭──┴──╮  ╭──┴─╮
  │ Browser │  │ API │  │ DB │
  ╰─────────╯  ╰─────╯  ╰────╯
  ```

- A diagram that does not fit with the closest boxes and the narrowest labels draws as its source
  under the width note.

## A state diagram

A `stateDiagram` or `stateDiagram-v2` draws with the layout of a flowchart, under the title line
`── mermaid · state ──`. A state is a rounded box. `[*]` draws as `●` where a transition leaves it
and as `◉` where a transition ends at it. Each state that ends at `[*]` gets its own `◉`:

```text
● The car moves through three states:

  ── mermaid · state ────────────────────────────────  [ copy ] [ copy drawing ]
      ●
      ▼
  ╭───────╮
  │ Still │◀─────────┐
  ╰───┬───╯          │
  ┌───┴───┐          │
  ▼       ▼          │
  ◉  ╭────────╮      │
     │ Moving │──────┘
     ╰────┬───╯
          ▼
      ╭───────╮
      │ Crash │
      ╰───┬───╯
          ▼
          ◉
```

- `direction LR` draws the states across, as a flowchart `LR` does. A diagram too wide for the
  screen draws top down. When it is also too wide top down, it draws as its source under the note
  `it takes 52 columns, the screen has 38. Widen the window or shorten the labels.`
- A transition draws its label as a flowchart edge does, such as `Queued --> Running : claimed`.
  When the labels do not fit on one line, they wrap at spaces into lines of 8 columns, as the
  labels of a C4 relation do.
- A transition from a state to itself draws as a loop on the box of the state, as an edge from a
  box to itself does in a flowchart. The part after this list shows an example.
- A state shows the text after its colon, such as `Done : All checks passed`, or the text of
  `state "Waits for you" as Waiting`. Without a text it shows its id.
- The states take the colours of the boxes in turn, in the order of their first mention. `●`, `◉`
  and the arrow heads are in `claude`. The lines and the labels are in `inactive`.
- `classDef`, `class`, `style`, `:::name`, `accTitle`, `accDescr` and a `%%` comment at the end of
  a line draw nothing.
- These draw as the source under a note that names the reason: a state with nested states, such
  as `state First {`, a `<<fork>>`, a `<<join>>`, a `<<choice>>`, a note, the `--` of concurrent
  regions, `direction RL` and `direction BT`.

This state diagram of a work item has the transition `in_progress --> in_progress: comment, tick
criteria`. The loop leaves the right side of the box and comes back into it with `◀`, and its
label stands to the right of the loop. The drawing at 80 columns:

```text
      ●
      │ br create
      ▼
  ╭──────╮
  │ open │◀─────────────────────────┐
  ╰───┬──╯                          │
      │ claim                       │
      ▼                             │
╭─────────────╮                     │
│ in_progress │─────────────────────┘ blocked, waits on external
│             │──┐ comment, tick criteria
│             │◀─┘
╰─────┬───────╯
      │ all criteria validated
      ▼
 ╭────────╮
 │ closed │
 ╰────┬───╯
      ▼
      ◉
```

At 40 columns on the desktop app, the labels are cut to 12 columns, such as `comment, ti…`. On the
terminal at 40 columns, the body has 38 columns. A cut label does not fit there, so the labels
wrap at spaces into lines of 8 columns. The label of a loop back ends on the row of its line, so
it stands beside its own line:

```text
      ●
      │ br
      │ create
      ▼
  ╭──────╮
  │ open │◀────────────┐
  ╰───┬──╯             │
      │ claim          │
      ▼                │ blocked,
╭─────────────╮        │ waits on
│ in_progress │────────┘ external
│             │──┐ comment,
│             │  │ tick
│             │◀─┘ criteria
╰─────┬───────╯
      │ all
      │ criteria
      │ validated
      ▼
 ╭────────╮
 │ closed │
 ╰────┬───╯
      ▼
      ◉
```

At 30 columns it draws as its source under the note
`it takes 33 columns, the screen has 28. Widen the window or shorten the labels.`

## A class diagram

A `classDiagram` draws under the title line `── mermaid · class ──`. Each class is a rounded box
with its name, a rule and its members. The classes stand one under the next, as the entities of an
ER diagram do, and each relation has its own route, so no two relations share a line:

```text
● Reply-view parses a reply into blocks:

  ── mermaid · class ────────────────────────────────  [ copy ] [ copy drawing ]
  ╭─────────────────────╮
  │ Reply               │
  ├─────────────────────┤
  │ + text: string      │
  │ + blocks(): Block[] │
  ╰─────────────────────╯
             ◆ 1
             │ holds
             │ 0..n
  ╭──────────┴──────────╮
  │ Block               │◁─┐
  ├─────────────────────┤  │
  │ + rows(): number    │  │
  ╰─────────────────────╯  │
             △             │
             │             │
  ╭──────────┴──────────╮  │
  │ Table               │  │
  ├─────────────────────┤  │
  │ + header: string[]  │  │
  ╰─────────────────────╯  │
                           │
  ╭─────────────────────╮  │
  │ Fence               ├──┘
  ├─────────────────────┤
  │ + tag: string       │
  ╰─────────────────────╯
```

- A parent or an owner stands above its children and parts. Each child follows its parent when it
  can, so the relation runs down the middle. Any other relation runs on its own line at the right
  of the stack. Where two lines cross, the vertical line stays whole.
- The mark of a relation stands next to the box of its parent or owner: in the row under the box
  for a relation down the middle, and in the column right of the box for a relation on the right.
  An arrow head stands next to the box that the arrow points at.

| Source             | Down the middle                  | On the right                     |
| ------------------ | -------------------------------- | -------------------------------- |
| `A <\|-- B`        | `△` under the parent `A`         | `◁` beside the parent `A`        |
| `A ..\|> B`        | `△` under `B`, a dashed line     | `◁` beside `B`, a dashed line    |
| `A *-- B`          | `◆` under the owner `A`          | `◆` beside the owner `A`         |
| `A o-- B`          | `◇` under the owner `A`          | `◇` beside the owner `A`         |
| `A --> B`          | `▼` above `B`                    | `◀` beside `B`                   |
| `A ..> B`          | `▼` above `B`, a dashed line     | `◀` beside `B`, a dashed line    |
| `A -- B`, `A .. B` | a solid or a dashed line, no end | a solid or a dashed line, no end |

- A cardinality draws as a word beside the end of its own class, such as `◆ 1` under `Reply` and
  `0..n` over `Block`. The label stands between them on a line down the middle, and next to the
  first class of the source line on a line at the right, such as `1 shows`.
- A class shows its members as you wrote them, with `+ - # ~`, `$` and `*`. When the stack is too
  wide, a long name or member wraps, and a member that wraps continues 2 columns in. A class with
  more than 10 members draws as the source under the note
  `class Reply has 14 members, at most 10 draw.`
- An annotation such as `<<interface>>` draws as `«interface»` above the name. A class label such
  as `class Animal["Animal with a label"]` replaces the name, and a name in backticks draws without
  them.
- The classes take the colours of the boxes in turn. The members are plain. The marks and the
  arrow heads are in `claude`. The lines and the words are in `inactive`.
- `direction`, `classDef`, `cssClass`, `style`, `:::name`, `click`, `link` and `callback` draw
  nothing.
- These draw as the source under a note that names the reason: a `namespace`, a `note`, a
  lollipop interface such as `A ()-- B`, and a two-way relation such as `A <|--|> B`.

## An ER diagram

An `erDiagram` draws its entities top to bottom, one under the next, in the order of their first
mention. All the entities have the width of the widest one. The title line is
`── mermaid · er ──`:

```text
● The session log keeps three tables:

  ── mermaid · er ───────────────────────────────────  [ copy ] [ copy drawing ]
  ╭────────────────────╮
  │ SESSION            │
  ├────────────────────┤
  │ PK id       string │
  │    started  date   │
  ╰──────────┬─────────╯
             │ 1
             │ has
             │ 0..n
  ╭──────────┴─────────╮
  │ PROMPT             │
  ├────────────────────┤
  │ PK id       string │
  │ FK session  string │
  │    text     string │
  ╰──────────┬─────────╯
             │ 1
             │ runs
             │ 1..n
  ╭──────────┴─────────╮
  │ TOOL_CALL          │
  ├────────────────────┤
  │ PK id       string │
  │ FK prompt   string │
  │    name     string │
  ╰────────────────────╯
```

A cardinality draws as a word, not as a crow's foot:

| Source                                                      | Word   |
| ----------------------------------------------------------- | ------ |
| `\|\|`, `1`, `only one`                                     | `1`    |
| `\|o`, `o\|`, `zero or one`, `one or zero`                  | `0..1` |
| `}o`, `o{`, `zero or more`, `zero or many`, `many(0)`, `0+` | `0..n` |
| `}\|`, `\|{`, `one or more`, `one or many`, `many(1)`, `1+` | `1..n` |

- A relationship from an entity to the entity under it draws down the middle. The cardinality of
  the upper entity, the label and the cardinality of the lower entity follow, one on each line.
- Any other relationship draws beside the stack, on the right. Each cardinality stands next to its
  entity, and the label stands next to the first entity of the source line:

```text
  ╭──────────────────╮
  │ CUSTOMER         ├╌ 1..n uses ╌╌╌╌╌╌┐
  ╰─────────┬────────╯                  ╎
            │ 1                         ╎
            │ places                    ╎
            │ 0..n                      ╎
  ╭─────────┴────────╮                  ╎
  │ ORDER            │                  ╎
  ╰─────────┬────────╯                  ╎
            │ 1                         ╎
            │ contains                  ╎
            │ 1..n                      ╎
  ╭─────────┴────────╮                  ╎
  │ LINE-ITEM        ├─ 0..n ─────────┐ ╎
  ╰──────────────────╯                │ ╎
                                      │ ╎
  ╭──────────────────╮                │ ╎
  │ DELIVERY-ADDRESS ├╌ 1..n ╌╌╌╌╌╌╌╌╌│╌┘
  ╰──────────────────╯                │
                                      │
  ╭──────────────────╮                │
  │ PRODUCT          ├─ 1 appears in ─┘
  ╰──────────────────╯
```

- `--` and `to` draw a solid line. `..` and `optionally to` draw a dashed line.
- An attribute shows its keys, its name, its type and its comment, in columns. An alias such as
  `p[Person]` replaces the name. An entity with more than 12 attributes draws as the source under
  the note `entity A has 13 attributes, at most 12 draw.`
- The entities take the colours of the boxes in turn. The keys `PK`, `FK` and `UK` are bold. The
  types, the comments, the lines and the words are in `inactive`.
- `direction`, `classDef`, `class`, `style` and `:::name` draw nothing.
- A relationship from an entity to itself draws as a loop on the right of its box. The upper end
  of the loop shows the first cardinality and the label, and the lower end shows the second
  cardinality. A second loop on the same entity draws around the first:

```text
  ╭──────╮
  │ USER ├─ 1 manages ─┐
  │      ├─ 0..n ──────┘
  ╰──────╯
```

- These draw as the source under a note that names the reason: a `subgraph` and a cardinality
  that does not parse, such as `line 3: the cardinality }|..|x does not parse.`

## A chart

A fenced `mermaid` block that holds an `xychart-beta` or `xychart` bar chart or line chart, or a
`pie`, draws as a chart. The title line names the kind, such as `── mermaid · bar chart ──`. The
syntax is the one of the Mermaid pages
[XY Chart](https://mermaid.js.org/syntax/xyChart.html) and
[Pie chart](https://mermaid.js.org/syntax/pie.html), Mermaid 12.3.0.

A bar chart with at most 12 bars draws upright when each label is 8 columns or less and the chart
fits the screen. Each value stands above its bar:

```text
● p95 jumped at 14:00 and stayed high:

  ── mermaid · bar chart ────────────────────────────  [ copy ] [ copy drawing ]
  Ingest p95 by hour (ms)

  2500 ┤                      2029   2032
       │                      ▁▁▁▁▁  ▁▁▁▁▁  2007
  2000 ┤                      █████  █████  █████
       │                      █████  █████  █████
  1500 ┤                      █████  █████  █████
       │                      █████  █████  █████
  1000 ┤                      █████  █████  █████
       │                      █████  █████  █████
   500 ┤  45     47     46    █████  █████  █████
       │ ▁▁▁▁▁  ▂▂▂▂▂  ▁▁▁▁▁  █████  █████  █████
     0 └─────────────────────────────────────────
         11:00  12:00  13:00  14:00  15:00  16:00
```

Any other bar chart draws across, with each value at the right edge. This is the same chart at 40
columns:

```text
  Ingest p95 by hour (ms)
  11:00 ▌                             45
  12:00 ▌                             47
  13:00 ▌                             46
  14:00 █████████████████████▉      2029
  15:00 ██████████████████████      2032
  16:00 █████████████████████▋      2007
        0                      2500
```

- The top of a bar uses the eighth blocks `▁` to `█`, and the end of a bar across uses `▏` to
  `█`. So 2029 and 2032 differ.
- The scale starts at 0 and ends at a round number above the largest value. A y-axis range such
  as `y-axis "Latency" 0 --> 3000` sets the scale when it holds every value.
- A bar chart with a value below 0 draws across, around a line `┃` at 0. Each value shows its sign,
  such as `+120` and `-84`.
- A line chart draws steps: `─` along, `╯` or `╮` at a change, `│` up or down, and `●` at each
  value. A row under the labels prints each value. On a screen of 40 columns or less, and when the
  steps do not fit, a line chart draws as bars across with a note under it, such as
  `line chart drawn as bars: the screen has 38 columns.`
- A chart with two series draws the second series as `▒` for bars or `◇` for a line. A legend at
  the right of the title names both series by their shape, such as `█ p95   ▒ p99`. A series with
  no name shows as `series 1` or `series 2`.
- A pie draws one bar per slice, largest first, with its share and its value, such as
  `53% · 212`. On a narrow screen the value goes first. Then the labels cut with `…`.
- On the terminal, the bars take `suggestion` and then `planMode`. The tallest bar of a chart with
  one series is in `claude`. The values and the scale numbers are in `planMode`, and the axis is in
  `inactive`. The title is bold. The slices of a pie take the colours of the boxes in turn, in size
  order.
- The titles of the x-axis and the y-axis follow the chart in one dim line.
- `copy` copies the mermaid source and `copy drawing` copies the drawn lines.
  `/replies copy chart` copies the source of the last chart of the last reply.
- On the desktop app, the chart draws in a code block with no colour, as a diagram does.
- The `diagrams` setting `off` draws a chart as its source, as it draws a diagram.

These draw as the source under a note that starts with `chart not drawn:` and names the reason:

- a chart with no values, such as `bar []`
- a value that is not a number, such as `line 4: "n/a" is not a number.`
- a pie slice below 0, or slices that add up to 0
- more than 40 bars, points or slices, such as `41 bars, at most 40 draw.`
- more than 2 series, or bar and line series in one chart
- an x-axis with a number range, such as `x-axis 1 --> 10`, and a point label, such as
  `line [540 "PaLM"]`
- an x-axis with more or fewer labels than the series has values

## A gantt diagram

A `gantt` block draws each task as one row, with a bar across one date axis that all the tasks
share. The title line is `── mermaid · gantt ──`. The syntax is the one of the Mermaid page
[Gantt diagrams](https://mermaid.js.org/syntax/gantt.html), Mermaid 12.3.0. This is the example of
that page at 80 columns:

```text
● The plan of the gantt work:

  ── mermaid · gantt ────────────────────────────────  [ copy ] [ copy drawing ]
  Adding GANTT diagram functionality to mermaid
  A section
    Completed task                ░░░░░         ┊                ┊
    Active task                          ▓▓▓▓▓▓▓▓                ┊
    Future task                                 █████████████    ┊
    Future task2                                ┊           █████████████
  Critical tasks
    Completed task in the critic… ░░░           ┊                ┊
    Implement parser and jison        ░░░░░░    ┊                ┊
    Create tests for parser                ▓▓▓▓▓▓▓▓              ┊
    Future task in critical line                ┊ ██████████████ ┊
    Create tests for renderer                   ┊              █████
    Add to mermaid                              ┊                ┊ █████████████
    Functionality added                         ┊                ┊             ◇
  Documentation
    Describe gantt syntax             ▓▓▓▓▓▓▓▓▓ ┊                ┊
    Add gantt diagram to demo pa…             ███                ┊
    Add another diagram to demo…              █████              ┊
  Last section
    Describe gantt syntax                       ┊ █████████      ┊
    Add gantt diagram to demo pa…               ┊         ███    ┊
    Add another diagram to demo…                ┊           ██████
                                  ──────────────┴────────────────┴──────────────
                                                01-12            01-19
  █ task   ▓ active   ░ done   ◇ milestone   █ crit
```

- Each `section` is a bold heading in its cycle colour. Its tasks indent by 2 and their bars take
  the same colour.
- The fill tells the kind of a task, also with no colour: `█` a task, `▓` an `active` task, `░` a
  `done` task in `inactive`, and `◇` a `milestone` in the middle of its time. A `crit` task draws
  in `claude` with a bold label. The last line names the kinds that the diagram holds.
- `┊` marks each date of the axis in the rows of the tasks. The view picks the smallest step of
  the axis that keeps its dates apart, or the step of `tickInterval` when its dates fit. `weekday`
  sets the first day of a week step.
- A task starts at a date in the `dateFormat`, after the tasks of `after a1 b2` (the latest end),
  or at the end of the task before it. It ends at a date, after a duration such as `3d`, `20h` or
  `1M`, or at `until a1` (the earliest start). `inclusiveEndDates` adds a day to an end date.
- A part of a duration counts as Mermaid 12.3.0 counts it. A duration in days or weeks rounds to
  whole days, so `0.5d` is 1 day and `0.5w` is 4 days. A duration in months or years drops the
  part, so `1.5M` is 1 month and `0.5y` adds no time. A part of a millisecond drops.
- `dateFormat` reads `YYYY`, `M`, `MM`, `MMM`, `MMMM`, `D`, `DD`, `H`, `HH`, `h`, `hh`, `a`, `A`,
  `m`, `mm`, `s`, `ss`, `S`, `SS`, `SSS`, `X` and `x`. The default is `YYYY-MM-DD`. A format with
  no date, such as `HH:mm`, reads its times on one day.
- `axisFormat` reads the `%` codes of the Mermaid page, except `%U`, `%W` and `%Z`. With no
  `axisFormat`, the axis shows `%m-%d` in one year and `%Y-%m-%d` across years, and the time for
  steps shorter than a day. Mermaid shows `%Y-%m-%d`. The shorter dates fit more steps on a narrow
  screen.
- The view reads every date and time in UTC.
- `click`, `todayMarker`, `topAxis`, `weekend`, `includes`, `accTitle`, `accDescr` and a `%%`
  comment draw nothing.
- `copy` copies the mermaid source and `copy drawing` copies the drawn lines. On the desktop app,
  the diagram draws in a code block with no colour.

These draw as the source under a note that names the reason:

- `excludes` and a `vert` marker
- an id that no task has, such as `line 3: no task has the id zz.`, and `after` or `until`
  references that loop
- a date that does not match the `dateFormat`, an end that is not a date or a duration, a first
  task with no start, and a task that ends before it starts
- a `dateFormat` token such as `YY`, `Q` or `Do`, and an `axisFormat` code such as `%U`
- no task, or more than 60 tasks
- a screen too narrow for a label of 4 columns and 10 columns of bars, such as
  `it takes 15 columns, the screen has 14. Widen the window or shorten the labels.`

## A git graph

A `gitGraph` draws under the title line `── mermaid · gitgraph ──`. The commits run down the
screen, so the newest commit is at the bottom, as in the source:

```text
● The feature lands in two branches:

  ── mermaid · gitgraph ─────────────────────────────  [ copy ] [ copy drawing ]
  ╷ main
  ● 1
  ● 2
  ├─╮ nice_feature
  │ ● 3
  │ ├─╮ very_nice_feature
  ● │ │ 4
  │ │ ● 5
  ● │ │ 6
  │ ● │ 7
  ⊗─╯ │ customID merge nice_feature (tag: customTag)
  │   ● 8
  ● 9
```

At 40 columns, a label that does not fit wraps under its lanes:

```text
● The feature lands in two branches:

  ── mermaid · gitgraph ────────────────
               [ copy ] [ copy drawing ]
  ╷ main
  ● 1
  ● 2
  ├─╮ nice_feature
  │ ● 3
  │ ├─╮ very_nice_feature
  ● │ │ 4
  │ │ ● 5
  ● │ │ 6
  │ ● │ 7
  ⊗─╯ │ customID merge nice_feature
  │   │ (tag: customTag)
  │   ● 8
  ● 9
```

- `gitGraph`, `gitGraph:`, `gitGraph LR:` and `gitGraph TB:` draw top down. `gitGraph BT:` draws
  as its source.
- Each branch is a lane `│`, 2 columns from the next lane. The lanes take the order of Mermaid.
  `main` counts as 0, a branch with `order:` counts as its number, and the branch at place n of
  the source with no `order:` counts as the number `0.n`. Branches with the same number keep the
  order of the source. So `order: 0` comes right after `main`.
- A branch starts on a row with its name, such as `├─╮ develop`, right under the commit that it
  starts from. A branch with no commit to start from starts with `╷`.
- A commit draws `●`. `type: REVERSE` draws `⊗`, `type: HIGHLIGHT` draws `▮`, and a merge draws
  `◉`. The id and the message of a commit stand after the lanes, and its tags follow in bold, such
  as `(tag: v1.0.0)`. A commit with no id shows no id. The view does not make up the random id
  that Mermaid shows.
- A merge draws a join from the lane of the merged branch, such as `◉─╯`, and the words
  `merge develop` in italic. A merged branch with no commits of its own has a lane from the
  commit that it starts from, so the join never reads as a merge of a newer commit. A join
  that passes a lane draws the lane through, as `├─│─╮`.
- `cherry-pick id: "A"` draws a commit with the words `cherry-pick of A` in italic. As in Mermaid,
  no line joins it to commit `A`.
- On the terminal, each lane and its commits take the colours `suggestion`, `planMode` and
  `merged` in turn, in the order of the lanes. A branch name is bold in the colour of its lane.
  The join of a new branch takes the colour of the new branch. The join of a merge takes the
  colour of the merged branch. Ids, messages and tags are plain.
- `title` draws its text in bold above the lanes. `accTitle` and `accDescr` draw nothing, as in
  Mermaid.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- A label that does not fit wraps under its lanes. When the lanes and 10 columns of a label do not
  fit, the graph draws as its source with the note `it takes 36 columns, the screen has 28.`
  The note ends with the remedy.
- A git graph that Mermaid refuses draws as its source. The note names the line and the reason,
  such as `line 3: the branch dev does not exist.`, `line 4: the branch dev exists already.`,
  `line 3: a branch cannot merge itself.`, `line 5: both branches have the same head.`,
  `line 5: the branch main has no commits.`, `line 3: no commit has the id x.`,
  `line 3: the commit a is on this branch.`, `line 9: the branch dev cannot merge into itself.`,
  `line 6: the commit a has no parent x.` or
  `line 9: the merge commit m needs the id of a parent.`
- A commit id that is used twice draws as its source, with the note
  `line 4: the commit id a exists already.` Mermaid keeps only the last commit with that id and
  draws the graph without the first one, so the view does not draw it.

The syntax follows the [gitGraph page](https://mermaid.js.org/syntax/gitgraph.html) of Mermaid
12.3.0.

## A mind map

A `mindmap` draws as a tree from its root, under the title line `── mermaid · mindmap ──`:

```text
● The topics of the talk:

  ── mermaid · mindmap ──────────────────────────────  [ copy ] [ copy drawing ]
   ╭───────╮
  ( mindmap )
   ╰┬──────╯
    ├─ Origins
    │  ├─ Long history
    │  └─ Popularisation
    │     └─ British popular psychology author Tony Buzan
    ├─ Research
    │  ├─ On effectiveness
    │  │  and features
    │  └─ On Automatic creation
    │     └─ Uses
    │        ├─ Creative techniques
    │        ├─ Strategic planning
    │        └─ Argument mapping
    └─ Tools
       ├─ Pen and paper
       └─ Mermaid
```

At 40 columns, a long node wraps under its own text:

```text
● The topics of the talk:

  ── mermaid · mindmap ─────────────────
               [ copy ] [ copy drawing ]
   ╭───────╮
  ( mindmap )
   ╰┬──────╯
    ├─ Origins
    │  ├─ Long history
    │  └─ Popularisation
    │     └─ British popular psychology
    │        author Tony Buzan
    ├─ Research
    │  ├─ On effectiveness
    │  │  and features
    │  └─ On Automatic creation
    │     └─ Uses
    │        ├─ Creative techniques
    │        ├─ Strategic planning
    │        └─ Argument mapping
    └─ Tools
       ├─ Pen and paper
       └─ Mermaid
```

- The indentation of a line sets its level. A node takes the nearest line above it with less
  indentation as its parent, as in Mermaid.
- The root draws in a frame of its shape. `[…]` and `{{…}}` draw square corners. `((…))` draws
  as a circle `( … )`. `(…)`, `)…(`, `))…((` and a root with no shape draw rounded corners.
- Every other node draws its text after `├─` or `└─`, with no shape. Each level stands 3 columns
  to the right of its parent.
- On the terminal, the root is in `claude`. Each node of the first level is bold, in the colours
  `suggestion`, `planMode` and `merged` in turn. Each node under it takes its colour. The lines
  of the tree are in `inactive`.
- `<br>` in a node breaks the line. A node too wide for the screen wraps. When a level and 10
  columns of its text do not fit, the mind map draws as its source with the width note.
- A class line `:::urgent` draws nothing.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: `::icon(…)` (`icons does not draw yet.`), a markdown
  string (`markdown strings does not draw yet.`), a second root
  (`line 3 starts a second root.`) and a mind map with no node (`the mindmap has no nodes.`).

The syntax follows the [mindmap page](https://mermaid.js.org/syntax/mindmap.html) of Mermaid
12.3.0.

## A timeline

A `timeline` draws its periods down an axis, under the title line `── mermaid · timeline ──`:

```text
● Five industrial ages:

  ── mermaid · timeline ─────────────────────────────  [ copy ] [ copy drawing ]
  Timeline of Industrial Revolution
  ┄┄ 17th-20th century ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  ● Industry 1.0  • Machinery, Water power, Steam
  │                 power
  ● Industry 2.0  • Electricity, Internal combustion engine, Mass production
  ● Industry 3.0  • Electronics, Computers, Automation
  ┄┄ 21st century ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  ● Industry 4.0  • Internet, Robotics, Internet of Things
  ● Industry 5.0  • Artificial intelligence, Big data, 3D printing
```

At 40 columns, the events wrap in their column:

```text
● Five industrial ages:

  ── mermaid · timeline ────────────────
               [ copy ] [ copy drawing ]
  Timeline of Industrial Revolution
  ┄┄ 17th-20th century ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  ● Industry 1.0  • Machinery, Water
  │                 power, Steam
  │                 power
  ● Industry 2.0  • Electricity,
  │                 Internal combustion
  │                 engine, Mass
  │                 production
  ● Industry 3.0  • Electronics,
                    Computers,
                    Automation
  ┄┄ 21st century ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  ● Industry 4.0  • Internet, Robotics,
  │                 Internet of Things
  ● Industry 5.0  • Artificial
                    intelligence, Big
                    data, 3D printing
```

- `timeline`, `timeline LR` and `timeline TD` draw top down.
- `title` draws its text in bold on the first line. A `section` draws as a dotted row with its
  name, such as `┄┄ 21st century ┄┄`. A section name too wide for the screen is cut with `…`.
- A period draws `●` and its name in bold. Its events follow, each after `•`. The axis `│` joins a
  period to the next period of its section.
- When the widest period takes more than a third of the screen, or leaves fewer than 20 columns
  for the events, each period stands on its own row and its events stand under it.
- On the terminal, with sections, each section and its periods take the colours `suggestion`,
  `planMode` and `merged` in turn. With no section, each period takes the next colour. The events
  are plain. `•`, `│` and the dotted rows are in `inactive`.
- `<br>` breaks a line. A `#` after a period starts a comment, as in Mermaid. A colon and a space
  start each event. So `C#` and `a:b` in an event draw as written. `accTitle` and `accDescr` draw
  nothing.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: an event before any period or a colon with no space after
  it (`line 2 does not parse.`), a timeline with no period
  (`the timeline has no time periods.`) and a timeline of more than 120 rows
  (`135 rows, at most 120 draw.`).

The syntax follows the [timeline page](https://mermaid.js.org/syntax/timeline.html) of Mermaid
12.3.0.

## A user journey

A `journey` draws a score bar for each task, under the title line `── mermaid · journey ──`:

```text
● A day at work:

  ── mermaid · journey ──────────────────────────────  [ copy ] [ copy drawing ]
  My working day
  ┄┄ Go to work ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  █████ 5  Make tea       Me
  ███░░ 3  Go upstairs    Me
  █░░░░ 1  Do work        Me, Cat
  ┄┄ Go home ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  █████ 5  Go downstairs  Me
  █████ 5  Sit down       Me
```

At 30 columns, the actors stand under their task:

```text
  My working day
  ┄┄ Go to work ┄┄┄┄┄┄┄┄
  █████ 5  Make tea
           Me
  ███░░ 3  Go upstairs
           Me
```

- `title` draws its text in bold on the first line. A `section` draws as a dotted row with its
  name, as in a timeline.
- A task `Make tea: 5: Me, Cat` draws its score as a bar of 5 cells and as a number, then its
  name, then its actors. The bars stand in one column, so the rise and fall of the scores read
  down the column. A score with a fraction, such as `3.5`, draws a part of a cell. A task whose
  name is only `<br>` draws its score with an empty name.
- When the widest task name takes more than half of the room after the bars, or leaves fewer
  than 12 columns for the actors, the actors stand under their task.
- On the terminal, each section, its bars and its scores take the colours `suggestion`,
  `planMode` and `merged` in turn. The task names are plain. The empty cells `░`, the actors and
  the dotted rows are in `inactive`.
- `#` and `%%` start a comment, as in Mermaid. The keywords `title` and `section` may be in any
  case. `accTitle` and `accDescr` draw nothing. Mermaid reads only the score and the actors of a
  task, so a third `:` and the text after it draw nothing.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: a task with no score or a section with a `:`
  (`line 2 does not parse.`), a score that is not a number (`line 2: "high" is not a number.`), a
  score outside 1 to 5, also below 0 (`line 2: the score -1 is not from 1 to 5.`), a journey with
  no task (`the journey has no tasks.`) and a screen narrower than the bars and 10 columns of the
  names.
- Mermaid takes any number as a score and draws its face off the scale. The bar has no room
  outside 1 to 5, so such a score draws as the source.

The syntax follows the [user journey page](https://mermaid.js.org/syntax/userJourney.html) of
Mermaid 12.3.0.

## A quadrant chart

A `quadrantChart` draws its four quadrants in a frame, under the title line
`── mermaid · quadrant ──`:

```text
● Where the campaigns stand:

  ── mermaid · quadrant ─────────────────────────────  [ copy ] [ copy drawing ]
  Reach and engagement of campaigns
  ▲ High Engagement
  ┌────────── Need to promote ──────────┬───────── We should expand ──────────┐
  │                                     │                                     │
  │                                     │                                     │
  │              Campaign F ●           │                                     │
  │                                     │     ● Campaign C                    │
  │                      ● Campaign A   │                                     │
  │                                     │                                     │
  ├──────────── Re-evaluate ────────────┼────────── May be improved ──────────┤
  │                                     │                                     │
  │                  Campaign E ●       │                    ● Campaign D     │
  │                                     │                                     │
  │                      Campaign B ●   │                                     │
  │                                     │                                     │
  │                                     │                                     │
  └─────────────────────────────────────┴─────────────────────────────────────┘
  ▼ Low Engagement
  ◀ Low Reach                                                      High Reach ▶
```

At 40 columns, a point whose name does not fit beside it draws a key against its `●`, and the
name stands under the chart:

```text
  ┌ Need to promote ┬ We should expa… ┐
  │                 │                 │
  │                 │                 │
  │           ●3    │                 │
  │                 │  ● Campaign C   │
  │          ●1     │                 │
  ...
  ◀ Low Reach              High Reach ▶
  1 Campaign A
  2 Campaign D
  3 Campaign F
```

- Each quadrant has 6 rows and half of the width. A point `Campaign A: [0.3, 0.6]` draws `●` in
  the cell of its place. A point at `0.5` draws in the right or the upper quadrant.
- The name of a point stands one space after `●`, or one space before it when the right has no
  room. The name keeps one free cell to a border and to the next name.
- When neither side has room, the point draws a key `1` to `9` or `A` to `Z` against its `●`,
  with no space, such as `●2`. The key and the name stand under the chart. A key never stands
  alone, so a key never reads as a part of a name: a name always has a space after its `●`, and
  a key never has one. The key is bold in the colour of its quadrant. The form alone tells a key
  from a name, so this holds also on the desktop app, which draws no colour.
- Every mark keeps two free cells to the next mark and to any name in its row. Points that fall
  closer together in one row share one mark at the left one, and their names join with a comma.
  So points 0.012 apart draw as a few marks such as `●1  ●2  ●3`, and not as a row of keys.
- With points, the name of each quadrant stands on the top edge of the quadrant, as in Mermaid. A
  name too wide for the edge is cut with `…`. With no point, each name stands in the middle of its
  quadrant.
- The top text of the `y-axis` stands above the frame after `▲`, and the bottom text under the
  frame after `▼`. The left text of the `x-axis` stands under the frame after `◀`, and the right
  text at the right edge before `▶`.
- An `x-axis` that ends with `-->` and no right text draws its text with `→`, as Mermaid adds `⟶`.
  A `y-axis` that ends with `-->` and no top text draws its text above the frame after `▲`.
- On the terminal, each quadrant name and the `●` of each point in the quadrant take one colour:
  `quadrant-2` `suggestion`, `quadrant-1` `planMode`, `quadrant-3` `merged`. `quadrant-4` takes
  `suggestion` again in the `theme` palette, so no two quadrants side by side share a colour. The
  names of the points are plain. The frame and the axes are in `inactive`.
- A style after a point, such as `radius: 12, color: #ff3300`, a class `:::name`, `classDef`,
  `accTitle` and `accDescr` draw nothing.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: a point outside 0 to 1
  (`line 2: 1.5 is not from 0 to 1.`), a point that Mermaid does not read, such as `1.0`, `.5` or
  a name with `(` or `:` outside quotes (`line 2 does not parse.`), a style that Mermaid does not
  know, a markdown string (`markdown strings does not draw yet.`), more than 35 points
  (`36 points, at most 35 draw.`) and a screen narrower than 19 columns.

The syntax follows the [quadrant chart page](https://mermaid.js.org/syntax/quadrantChart.html) of
Mermaid 12.3.0.

## A kanban

A `kanban` draws its columns side by side, each with its cards, under the title line
`── mermaid · kanban ──`:

```text
● The board for this week:

  ── mermaid · kanban ───────────────────────────────  [ copy ] [ copy drawing ]
  Todo                      In progress               Done
  ╭──────────────────────╮  ╭──────────────────────╮  ╭──────────────────────╮
  │ Write the parser     │  │ Pick the glyphs for  │  │ Read the Mermaid     │
  │ High · H-12          │  │ the cards            │  │ page                 │
  ╰──────────────────────╯  │ niksa                │  ╰──────────────────────╯
  ╭──────────────────────╮  ╰──────────────────────╯
  │ Draw the board       │
  ╰──────────────────────╯
```

When a card has less than 16 columns, each column stands under the one before it, as a dotted row
with its cards under it:

```text
  ┄┄ Todo ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  ╭──────────────────────────╮
  │ Write the parser         │
  │ High · H-12              │
  ╰──────────────────────────╯
  ╭──────────────────────────╮
  │ Draw the board           │
  ╰──────────────────────────╯
  ┄┄ In progress ┄┄┄┄┄┄┄┄┄┄┄┄┄
```

- The indentation of the first node sets the level of the columns, as in Mermaid. Each node at
  that level starts a column. Each node with more indentation is a card of the column above it.
- A node draws its text from `id[text]`, `[text]` or `id` alone. `(…)`, `((…))`, `{{…}}`, `)…(`,
  `))…((` and `(-…-)` draw the same card, as Mermaid draws them. A quoted text `["…"]` may hold
  brackets.
- The metadata `@{ … }` of a card draws its `priority`, `ticket` and `assigned` under its text,
  joined by `·`, such as `High · MC-2038 · knsv`. A `label` in the metadata replaces the text.
- On a board, a column name that wraps takes more rows, and the other column names get the same
  rows. So the first cards of all columns start on one row.
- Stacked cards all take the width of the widest card, from 16 columns up to the screen.
- On the terminal, each column name is bold, in the colours `suggestion`, `planMode` and `merged`
  in turn. The text of a card is plain. The frames, the metadata and the dotted rows are in
  `inactive`.
- `%%` starts a comment. A class line `:::urgent` draws nothing.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: a node that Mermaid does not read, such as `a[A (b)]` or
  `[text` with no end (`line 3 does not parse.`), an icon (`icons does not draw yet.`), a markdown
  string, metadata on more than one line, a card left of the first column
  (`line 3 stands left of the first column.`), a kanban with no column
  (`the kanban has no columns.`), more than 40 cards (`41 boxes, at most 40 draw.`) and a screen
  narrower than 14 columns.

The syntax follows the [kanban page](https://mermaid.js.org/syntax/kanban.html) of Mermaid
12.3.0.

## A packet diagram

A `packet` or `packet-beta` draws its fields in rows of 32 bits, under the title line
`── mermaid · packet ──`:

```text
● The TCP header:

  ── mermaid · packet ───────────────────────────────  [ copy ] [ copy drawing ]
  TCP Packet
  ┌0────────────────────────────15┬16───────────────────────────31┐
  │          Source Port          │       Destination Port        │
  ├32─────────────────────────────┴─────────────────────────────63┤
  │                        Sequence Number                        │
  ├64───────────────────────────────────────────────────────────95┤
  │                     Acknowledgment Number                     │
  ├96───99┬100─────105┬─┬─┬─┬─┬─┬─┬112─────────────────────────127┤
  │   1   │ Reserved  │2│3│4│5│6│7│            Window             │
  ├128────┴───────────┴─┴─┴─┴─┴─┴─┼144─────────────────────────159┤
  │           Checksum            │        Urgent Pointer         │
  ├160────────────────────────────┴────────────────────────────191┤
  │                     (Options and Padding)                     │
  ├192─────────────────────────────────────────────────────────223┤
  │                    Data (variable length)                     │
  ├224─────────────────────────────────────────────────────────255┤
  │                    Data (variable length)                     │
  └───────────────────────────────────────────────────────────────┘
  1 Data Offset  bits 96-99
  2 URG  bit 106
  3 ACK  bit 107
  4 PSH  bit 108
  5 RST  bit 109
  6 SYN  bit 110
  7 FIN  bit 111
```

At 40 columns, a row holds 16 bits, and a note under the drawing says so:

```text
  UDP Packet
  ┌0────────────────────────────15┐
  │          Source Port          │
  ├16───────────────────────────31┤
  │       Destination Port        │
  ...
  └───────────────────────────────┘
  16 bits a row: 32 bits take 65
  columns, the screen has 38.
```

- Each bit takes 2 columns. A row holds 32 bits, as in Mermaid. When 32 bits do not fit the
  screen, a row holds 16 bits, then 8 bits, and the note names the width.
- A field that crosses the end of a row continues on the next row, with its name again, as in
  Mermaid. The first and the last bit of each field stand on the rule above it, when they fit
  between the joins of the rule.
- A name that does not fit its field draws a key `1` to `9` or `A` to `Z`. The key, the name and
  the bits of the field stand under the drawing.
- `start-end`, `start` and `+count` set the bits of a field, as in Mermaid. A name is in double or
  single quotes, and `\"` keeps a quote. `title` draws its text in bold on the first line. `%%`
  starts a comment. `accTitle` and `accDescr` draw nothing.
- On the terminal, each field takes the colours `suggestion`, `planMode` and `merged` in turn,
  and a key is bold. The bit numbers are plain. The frame and the note are in `inactive`.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: a field that does not start where the last one ends
  (`line 3: the field starts at bit 9, not at bit 8.`), a field that ends before it starts, a field
  of `+0` bits, a name with no quotes (`line 2 does not parse.`), a packet with no field
  (`the packet has no fields.`), more than 120 rows (`627 rows, at most 120 draw.`) and a screen
  narrower than 17 columns.

The syntax follows the [packet page](https://mermaid.js.org/syntax/packet.html) of Mermaid 12.3.0.

## A sankey diagram

A `sankey` or `sankey-beta` block draws one row for each node, with its total. Under each node
with links out, one row for each link draws a bar to scale and its value:

```text
● Where the power goes:

  ── mermaid · sankey ───────────────────────────────  [ copy ] [ copy drawing ]
  Solar                                                                       60
  └─ Grid            ████████████████████████████████████████████████         60
  Wind                                                                        40
  └─ Grid            ████████████████████████████████                         40
  Grid                                                                       100
  ├─ Homes           ████████████████████████████████████████████████████████ 70
  ├─ Industry, heavy ████████████████████                                     25
  └─ Losses          ████                                                      5
  Homes                                                                       70
  Industry, heavy                                                             25
  Losses                                                                       5
```

A terminal cannot draw the curved bands of a sankey diagram. A band that crosses other bands
cannot be followed in text. So each link draws as a row under its source node, and its bar has
the length of its value. The longest bar is the largest link. The rows name every node, the
total of every node and the value of every link, as the labels of Mermaid do.

- The nodes stand in the order of the flow. A node with no link in comes first. A node with no
  link out comes last, as `justify` places it in Mermaid. Nodes of one step keep the order of
  the source.
- The total of a node is the larger of the sum of its links in and the sum of its links out, as
  in Mermaid. A value draws rounded to 2 decimals, as Mermaid prints it.
- On the terminal, each node takes the next colour of `suggestion`, `planMode` and `merged`. A
  link draws its target name and its bar in the colour of the target, so the colour leads to the
  row of that node. The values are in `planMode`, and `├─` and `└─` are in `inactive`.
- On a narrow screen, a long target name is cut with `…`. The node rows keep the full name when
  it fits.
- Each line holds a source, a target and a value, split by commas, as in Mermaid. A name with a
  comma stands in double quotes, and `""` inside the quotes is one quote. Blank lines and `%%`
  comments draw nothing.
- These draw as the source, with a note: a link that closes a cycle (`line 3 closes a cycle.`), a
  line with more or fewer than 3 fields, a space before or after a quote, a letter outside ASCII
  (`line 2 does not parse.`) and a block with no link. Mermaid refuses each of these too.
- A value that is not a number (`line 2: "many" is not a number.`) and a value below 0 also draw
  as the source. Mermaid reads the value with `parseFloat` and does not check it, so the view
  does not guess a band. A diagram of more than 120 rows draws as the source
  (`210 rows, at most 120 draw.`).

The syntax follows the [sankey page](https://mermaid.js.org/syntax/sankey.html) of Mermaid 12.3.0.

## A radar diagram

A `radar-beta` block draws one bar for each axis and curve. All bars share the scale from `min`
to `max`:

```text
● The four restaurants by three measures:

  ── mermaid · radar ────────────────────────────────  [ copy ] [ copy drawing ]
  Restaurant Comparison
  Food Quality  Restaurant A ███████████████████████████████████████▎          4
                Restaurant B █████████████████████████████▍                    3
  Service       Restaurant A █████████████████████████████▍                    3
                Restaurant B ███████████████████████████████████████▎          4
  Price         Restaurant A ███████████████████▋                              2
                Restaurant B █████████████████████████████▍                    3
                             0                                               5
```

At 30 columns, each axis stands on its own row, with its curves under it:

```text
Restaurant Comparison
Food Quality
  Restaurant A ████████▊   4
  Restaurant B ██████▋     3
Service
  Restaurant A ██████▋     3
  Restaurant B ████████▊   4
Price
  Restaurant A ████▍       2
  Restaurant B ██████▋     3
               0         5
```

A terminal cannot draw a circle with a curve around it. In Mermaid, the distance from the
centre on each axis shows the value. A bar from the same start shows the same distance, and bars
side by side compare the curves on one axis. So the drawing keeps what a reader takes from the
radar: the value of each curve on each axis against one scale.

- The scale runs from `min`, 0 when the block has none, to `max`, the largest value when the
  block has none. A value outside the scale draws its bar at the edge and keeps its number, as
  Mermaid clips it. The row under the bars names both ends of the scale.
- With one curve, a legend under the title names it, unless `showLegend false`. With more curves,
  each row names its curve, so a copy with no colour still reads.
- When a name of an axis or a curve would need a cut beside the other, each axis stands on its
  own row with its curves under it.
- On the terminal, each curve and its bars take the next colour of `suggestion`, `planMode` and
  `merged`. The axes and the title are bold, and the values and the scale are in `planMode`.
- `axis` and `curve` take a list with commas. A label stands in `["…"]` after its name. A curve
  gives its values in the order of the axes, or by axis, such as `{ math: 80, art: 60 }`. A curve
  may go over several lines. `title`, `accTitle`, `accDescr`, `%%` comments, `graticule` and
  `ticks` draw no line of their own. `graticule` and `ticks` change only the look of the circle.
- These draw as the source, with a note: a curve with more or fewer values than axes
  (`the curve x has 2 values for 3 axes.`), a curve with no value for an axis, a value below 0
  (`line 3 does not parse.`), a keyword such as `max` as a name, a block with no axis or no
  curve, a `max` that is not above the `min`, and a diagram of more than 120 rows. Mermaid
  refuses a value below 0 and a keyword as a name. It leaves out a curve with the wrong count of
  values, which the view does not do in silence.

The syntax follows the [radar page](https://mermaid.js.org/syntax/radar.html) of Mermaid 12.3.0.

## A treemap

A `treemap-beta` or `treemap` block draws its items as a tree. Each item has a bar for its share
of the whole and its value:

```text
● Sales by group:

  ── mermaid · treemap ──────────────────────────────  [ copy ] [ copy drawing ]
  Sales
  Products          ████████████████████████████████████████████████████████ 180
  ├─ Electronics    ███████████████████████████████▏                         100
  │  ├─ Phones      ███████████████▌                                          50
  │  ├─ Computers   █████████▍                                                30
  │  └─ Accessories ██████▎                                                   20
  └─ Clothing       ████████████████████████▉                                 80
     ├─ Men's       ████████████▌                                             40
     └─ Women's     ████████████▌                                             40
```

A treemap of nested boxes in text has no room for the names of small items, and two boxes of
near sizes look the same. The tree keeps every name, and a bar in one column compares any two
items. A bar has the length of the share of the item in the whole, as a box of Mermaid has the
area of that share.

- A section draws the sum of its items. In each level, the largest item comes first, as the
  layout of Mermaid places it. Items of the same value keep the order of the source.
- A value draws with the digits as written and commas between the thousands, such as `1,250.5`,
  as Mermaid prints it. A section rounds its sum to the most decimals of its items.
- On the terminal, the colours `suggestion`, `planMode` and `merged` go in turn. An item at the
  top level with no section draws its bar in `suggestion`. Each section takes the next colour,
  level by level, and an item draws its bar in the colour of its section, as in Mermaid. A section
  name is bold. The values are in `planMode`, and the tree lines are in `inactive`.
- On a narrow screen, a long name is cut with `…`.
- An item is a name in double or single quotes. A leaf has a value after `:` or `,`. The indent
  sets the level. An item indented under a leaf joins the section of that leaf, as in Mermaid.
  `classDef`, `:::class`, `title`, `accTitle`, `accDescr` and `%%` comments draw no line of their
  own, and the title draws in bold on the first line.
- These draw as the source, with a note: a value with `_` or two points
  (`line 2: "1_000" is not a number.`), a name with no quotes or a value below 0
  (`line 2 does not parse.`), a block with no item, a treemap whose values add up to 0, a tree
  too deep for the screen, and a block of more than 80 lines (`81 lines, at most 80 draw.`).

The syntax follows the [treemap page](https://mermaid.js.org/syntax/treemap.html) of Mermaid
12.3.0.

## A block diagram

A `block` or `block-beta` draws its blocks in a grid of `columns`, under the title line
`── mermaid · block ──`:

```text
● The system:

  ── mermaid · block ────────────────────────────────  [ copy ] [ copy drawing ]
  ╭──────────╮                ╭──────────╮
  │ Frontend │  ───────────▶  │ Backend  │
  ╰──────────╯                ╰──────────╯

                                   ▼

  ╭──────────╮                ╭──────────╮
  │   Disk   │  ◀───────────  │ Database │
  ╰──────────╯                ╰──────────╯
```

The source of that drawing is the architecture example of the Mermaid page:

```text
block-beta
  columns 3
  Frontend blockArrowId6<[" "]>(right) Backend
  space:2 down<[" "]>(down)
  Disk left<[" "]>(left) Database[("Database")]
```

- `columns 3` puts 3 columns in a row, and the next block starts a new row. With no `columns`,
  all blocks of a group stand in one row. All columns of a group have one width, from the widest
  block. `a:2` spans 2 columns, and `space` or `space:2` leaves 1 or 2 columns
  empty.
- `block:ID` or `block` up to `end` draws a group as a frame with a dotted border around its
  blocks. A group has its own `columns`, and `block:ID:2` spans 2 columns. A group with no block
  draws as the source (`group G has no blocks.`).
- Every box has rounded corners, as in a flowchart. A rhombus `{…}` keeps square corners and the
  mark `◇`. A block arrow such as `<["Yes"]>(right)` draws as an arrow across its cell, with its
  label on the row next to it. `right`, `left`, `x`, `up`, `down` and `y` draw.
- A link `A --> B` draws as a straight line between the two blocks, with its head at `B`. `---`
  draws no head, and `-.->` draws a dashed line. `A-- "X" -->B` and `A -->|X| B` draw `X` on the
  line. When `A` and `B` stand side by side, the gap between them grows to hold the label. A
  label beside a vertical line stays inside the frame of its group.
- `space` and `block` are keywords, and a link to `space` does not parse, as in Mermaid.
- A block takes its place at its first mention, also when the first mention is in a link.
- When the grid is wider than the screen, the columns get narrower, and a label wraps at its
  spaces. Then the gaps get narrower. A word never splits.
- `style`, `classDef` and `class` draw nothing. On the terminal, the boxes take the colours
  `suggestion`, `planMode` and `merged` in turn. The arrow heads are in `claude`, and the lines
  and the frames are in `inactive`.
- On the desktop app, the drawing draws in a code block with no colour, as the other diagrams do.
- These draw as the source, with a note: a link that needs a bend
  (`the link from A to B needs a bend.`), a link that crosses a block or another link
  (`the link from A to C crosses B.`), a link label that does not fit, a block arrow with two
  directions, also from a block arrow named twice, a span wider than its row
  (`block a spans 4 columns, its row has 3.`), a group with no `end`, a diagram with no block
  (`the block diagram has no blocks.`) and a screen that is too narrow
  (`it takes 38 columns, the screen has 28. Widen the window or shorten the labels.`).

The syntax follows the [block page](https://mermaid.js.org/syntax/block.html) of Mermaid 12.3.0.

## A requirement diagram

A `requirementDiagram` draws its requirements and elements one under the next, as a class diagram
does. The title line is `── mermaid · requirement ──`:

```text
● The checkout has two requirements:

  ── mermaid · requirement ──────────────────────────  [ copy ] [ copy drawing ]
  ╭─────────────────────────────────────╮
  │ «Element»                           │
  │ gateway                             │
  ├─────────────────────────────────────┤
  │ Type: payment service               │
  ╰──────────────────┬──────────────────╯
                     ╎
                     ╎ «satisfies»
                     ▼
  ╭─────────────────────────────────────╮
  │ «Requirement»                       │
  │ checkout                            │
  ├─────────────────────────────────────┤
  │ ID: 1                               │
  │ Text: Orders are payable online.    │
  │ Risk: High                          │
  │ Verification: Test                  │
  ╰─────────────────────────────────────╯
                     ⊕
                     │ «contains»
                     │
  ╭──────────────────┴──────────────────╮
  │ «Functional Requirement»            │
  │ card                                │
  ├─────────────────────────────────────┤
  │ ID: 1.1                             │
  │ Text: Card payments are authorised. │
  │ Risk: Medium                        │
  │ Verification: Inspection            │
  ╰─────────────────────────────────────╯
```

- A box shows its type in `«»`, its name in bold, a rule and its fields, as Mermaid shows them. A
  requirement shows `ID`, `Text`, `Risk` and `Verification`. An element shows `Type` and
  `Doc Ref`. A field that the source does not set does not show.
- A relation draws its type in `«»`, such as `«satisfies»`. `contains` draws a solid line with `⊕`
  next to the box that contains. Each other type draws a dashed line with an arrow head next to
  its target, as in Mermaid. `a <- copies - b` reads from `b` to `a`.
- A box stands above the boxes that its relations point at. A relation to the next box runs down
  the middle. Any other relation runs on its own line at the right of the stack.
- When the stack is too wide, the field values wrap at spaces in their column, and a long word
  stays whole while the stack fits. Only then does a word break inside, with no character lost.
  When less than 10 columns are left for a value, the value stands under its field name.
- On the terminal, the boxes take the colours `suggestion`, `planMode` and `merged` in turn. The
  field names, the lines and the relation types are in `inactive`. `⊕` and the arrow heads are in
  `claude`. The values are plain.
- The keywords read in any case, as in Mermaid. A value in quotes keeps its text. A value with no
  quotes cannot hold `:`, `,`, `-`, `<`, `>`, `=` or `{`, and cannot start with a keyword such as
  `test`. Mermaid refuses these, so they draw as the source with a note. When a box sets a field
  twice, or a name has two definitions, the first wins, as in Mermaid.
- `direction`, `style`, `classDef`, `class`, `:::name`, `accTitle`, `accDescr` and a comment draw
  nothing. The boxes always stand top down.
- These draw as the source under a note that names the reason: a relation to a name that the
  diagram does not define (`line 4: no requirement or element has the name ghost.`), a relation
  from a box to itself, one name for a requirement and an element, a box with no closing brace and
  a `title` line, which Mermaid also refuses.
- A relation on the right needs room for its type beside the stack. At 30 columns such a diagram
  draws as the source under the width note.

The syntax follows the
[requirement diagram page](https://mermaid.js.org/syntax/requirementDiagram.html) of Mermaid
12.3.0.

## A C4 diagram

A `C4Context`, `C4Container`, `C4Component`, `C4Dynamic` or `C4Deployment` block draws with the
layout of a flowchart, top down. Each boundary draws as a dotted frame. The title line is
`── mermaid · c4 ──`. This source:

```text
  C4Container
    title Checkout
    Person(shopper, "Shopper", "Buys online")
    Container_Boundary(shop, "Shop") {
      Container(web, "Web App", "TypeScript", "Takes the orders")
      ContainerDb(orders, "Orders", "Postgres")
    }
    System_Ext(cards, "Card Provider")
    Rel(shopper, web, "Orders", "HTTPS")
    Rel(web, orders, "Stores")
    BiRel(web, cards, "Pays")
```

draws as:

```text
● The checkout talks to the card provider:

  ── mermaid · c4 ───────────────────────────────────  [ copy ] [ copy drawing ]
  Checkout
                               ╭─────────────╮
                               │ Shopper     │
                               │ [Person]    │
                               │ Buys online │
                               ╰──────┬──────╯
                        ┌─────────────┘
                        │ Orders
                        │ [HTTPS]
  ┌┄ Shop [CONTAINER] ┄┄│┄┄┄┄┄┄┄┄┄┄┄┄┄┄┐
  ┆                     ▼              ┆
  ┆        ╭─────────────────────────╮ ┆
  ┆        │ Web App                 │ ┆
  ┆        │ [Container: TypeScript] │ ┆
  ┆        │ Takes the orders        │ ┆
  ┆        ╰────────────┬────────────╯ ┆
  ┆                  ┌──┴───────────────────────────────┐
  ┆                  │ Stores          ┆                │ ⇄ Pays
  ┆                  ▼                 ┆                │
  ┆ ╭────────────────────────────────╮ ┆ ╭──────────────┴─────────────╮
  ┆ │ Orders                         │ ┆ │ Card Provider              │
  ┆ │ [Database Container: Postgres] │ ┆ │ [External Software System] │
  ┆ ╰────────────────────────────────╯ ┆ ╰────────────────────────────╯
  └┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┘
```

- `title` draws its text in bold on the first line.
- An element draws as a rounded box with its name in bold, its kind in brackets and its
  description. The kind is `Person`, `Software System`, `Container` or `Component`, with the
  technology after a colon, such as `[Container: TypeScript]`. Mermaid draws a database as a
  cylinder, a queue as a pipe and an external element in grey. The terminal says it in words:
  `[Database Container: Postgres]`, `[Queue Component]` and `[External Software System]`.
- A description wraps at spaces at 32 columns, and a longer word stays whole. The layout of a
  flowchart can wrap the names, the kinds and the descriptions further on a narrow screen, by the
  rules of a flowchart label, so no character is lost.
- A boundary draws as a frame with its name and its type, such as `Shop [CONTAINER]`. `Boundary`
  has the type `system` and `Deployment_Node` the type `node`, unless the source names another
  type, as in Mermaid. The frames do not nest. A boundary inside a boundary draws as its own frame,
  named from the inside out, such as `App Server [node] in Data Centre`. A boundary that holds only
  other boundaries has no frame of its own. The description of a boundary does not show.
- A relation draws as an arrow with its label and its technology in brackets, such as `[HTTPS]`.
  `Rel_U`, `Rel_D`, `Rel_L`, `Rel_R` and the long forms draw as `Rel`, because the layout places
  the boxes itself. `Rel_Back` points at its first element. `BiRel` draws a line with no arrow head
  and `⇄` before its label. In a `C4Dynamic`, each label starts with its number in the order of
  the source, such as `1: Opens`. `RelIndex` ignores its index, as Mermaid does.
- A second relation between the same two elements replaces the first, and a second element with
  the same alias changes the first, as in Mermaid. The description of a relation does not show.
  Mermaid does not draw it either.
- A value in quotes keeps its text. A value with no quotes ends at the next comma, so the last
  value of a call needs quotes, as in Mermaid. `$descr="…"` and `$techn="…"` set a value by its
  name.
- On the terminal, the elements take the colours `suggestion`, `planMode` and `merged` in turn.
  The arrow heads are in `claude`. The lines, the frame borders and the relation words are in
  `inactive`. The frame titles are bold.
- `UpdateElementStyle`, `UpdateRelStyle`, `UpdateLayoutConfig`, `$sprite`, `$tags`, `$link`,
  `accTitle`, `accDescr` and `accDescription` draw nothing.
- When the elements of one level stand side by side and do not fit the screen, they move onto
  more rows. The view tries 2 rows for the widest level, then 3, and so on, until the drawing
  fits. The elements of one boundary stay together. An element with no relation moves to the level
  of its boundary, and a boundary with no relation stands under the rest. The levels of the
  relations keep their order. When that is still too wide, the label of a relation wraps at 8
  columns instead of being cut. Every layout that keeps the words whole comes before one that
  breaks a word.
- So the five examples of the Mermaid page draw at 80 columns. A diagram that is still too wide
  for the screen draws as the source under the width note.
- A frame title takes the room on the top edge of its own frame, as in a flowchart. So the
  Context example of the Mermaid page shows `BankBoundary0 [ENTERPRISE]` in full, and cuts only
  the outer names of a nested boundary with `…`.
- These draw as the source under a note that names the reason: a relation to a boundary
  (`a relation to the boundary b does not draw yet.`), a relation to an alias that the diagram does
  not declare (`line 3: no element has the alias ghost.`), a relation from an element to itself, a
  boundary with no elements, a boundary with no end and one alias for a boundary and an element.
  Mermaid refuses these, and they draw as the source with `line 2 does not parse.`: a `direction`
  line, a space before `(`, text after `)`, an unquoted last value, a `title` with `#`, and a call
  that Mermaid does not know, such as `UpdateBoundaryStyle` or `Lay_D`.

The syntax follows the [C4 diagram page](https://mermaid.js.org/syntax/c4.html) of Mermaid
12.3.0.

## An architecture diagram

An `architecture-beta` block draws with the layout of a flowchart. Each group draws as a dotted
frame. The title line is `── mermaid · architecture ──`. This source:

```text
  architecture-beta
    title Shop
    group cloud(cloud)[Cloud]
    group data(database)[Data] in cloud
    service cdn(internet)[CDN]
    service web(internet)[Web] in cloud
    service api(server)[API] in cloud
    service db(database)[Orders] in data
    cdn:B --> T:web
    web:B -[calls]-> T:api
    api{group}:B <--> T:db{group}
```

draws as:

```text
● The shop runs in one cloud:

  ── mermaid · architecture ─────────────────────────  [ copy ] [ copy drawing ]
  Shop
      ╭─────╮
      │ CDN │
      ╰──┬──╯
    ┌┄┄┄┄│┄ Cloud ┄┐
    ┆    ▼         ┆
    ┆ ╭─────╮      ┆
    ┆ │ Web │      ┆
    ┆ ╰──┬──╯      ┆
    ┆    │ calls   ┆
    ┆    ▼         ┆
    ┆ ╭─────╮      ┆
    ┆ │ API │      ┆
    ┆ ╰──┬──╯      ┆
    └┄┄┄┄│┄┄┄┄┄┄┄┄┄┘
         │ ⇄
  ┌┄┄┄┄┄┄│┄ Data in Cloud ┄┐
  ┆      │                 ┆
  ┆ ╭────┴───╮             ┆
  ┆ │ Orders │             ┆
  ┆ ╰────────╯             ┆
  └┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┘
```

When most edges join a left side to a right side, the diagram draws left to right, and top down
when it does not fit:

```text
  ╭───────╮   ╭─────────╮ jobs ╭───────────╮
  │ Users │──▶│ Gateway │─────▶│ Job queue │
  ╰───────╯   ╰─────────╯      ╰───────────╯
```

- A service draws as a rounded box with its title. A service with no title shows its id.
- The terminal cannot draw an icon, so the icon of a service or a group does not show. Neither
  does the text of a text icon, such as `service a "icon"[A]`.
- A group draws as a frame with its title, or its id when it has no title. The frames do not nest.
  A group inside a group draws as its own frame, named from the inside out, such as
  `Data in Cloud`. A group that holds only other groups has no frame of its own.
- A junction draws as a small box with `●`, so each edge that meets it stays whole.
- `-->` draws an arrow head at the right service, and `<--` at the left service. `--` draws a line
  with no arrow head. `<-->` draws a line with no arrow head and `⇄` before its title. An edge
  title, such as `-[calls]->`, stands beside the line.
- The sides `L`, `R`, `T` and `B` choose the direction of the diagram, and which service of a line
  with no arrow head comes first. The layout places the boxes itself, so `align row` and
  `align column` draw nothing. `{group}` draws the edge to the service inside the frame.
- `title` draws its text in bold on the first line. `accTitle` and `accDescr` draw nothing.
- On the terminal, the services take the colours `suggestion`, `planMode` and `merged` in turn.
  The arrow heads are in `claude`. The lines, the frame borders and the edge titles are in
  `inactive`. The frame titles are bold.
- A diagram too wide for the screen draws as the source under the width note.
- These draw as the source under a note that names the reason, as Mermaid refuses them: an edge
  to a group (`line 5: an edge cannot end at the group api.`), an id that the diagram does not
  declare, a group or a service in a group that the diagram does not declare, a group declared
  after a group inside it, an id used twice, an edge from a service to itself, `{group}` on an
  edge inside one group, and an `align` line with one member or a member twice.

The syntax follows the [architecture page](https://mermaid.js.org/syntax/architecture.html) of
Mermaid 12.3.0.

## A message from another session

A message from another session (`origin.kind` `peer`) draws as one row: the sender, the first
words of the message and its line count, with `more`. A leading `sender:` in the body is left
out, so the name shows once. A message of one line that fits draws whole, with no count and no
button.

```text
120 columns
> from release  lane-a1 is merged.
> from coordinator  the push window ended at 14:00 UTC. Nothing was landed: the lane carries a trac…  3 lines   [ more ]

40 columns
> from a-very-long… · 3 lines   [ more ]
  the push window ended at 14:00 UTC. N…
```

Colours: `>` and `from` dim, the sender bold in `suggestion`, the count and the button dim.

- The sender is cut at 20 cells, and at 12 cells under 60 columns.
- In fullscreen from 110 columns, or while the `message` tab is open, `more` shows the whole
  message in the `message` tab with a `c: copy` button, and reads `shown`. The row keeps
  its height.
- Below 110 columns no pane opens. The row adds one dim line, `ctrl+o shows the whole message.`,
  and a second press removes it.

In the terminal the `message` tab draws the message as a reply draws, with paragraphs, lists,
bold labels, boxes and colours. A message that holds markdown draws as written. Plain text
gets its structure from these rules, in this order:

```text
from Orchestrator · ask                      [ c: copy ]
peer session · 4 lines
─────────────────────────────────────────────────────
**Ask the owner:**

 1. a screenshot of the rows
 2. which session it was.

**Cause:** seven test files had no stored time.

▌ WARNING
▌ **On any red run:** stop and report; never move a pushed tag.

Tag handily-reply-view--v0.30.0 on ba5a82b closes handily-15iquz.
```

- A message whose lines look like a log, such as timestamps or paths at the start of most
  lines, draws its lines as sent.
- The head names the sender, `ask` in the warning colour when the last line asks you something,
  such as `when you say go` or a question, or else `note`, and the count of lines. The `copy`
  button stands at the right of the head.
- A line in a code fence, a heading, a table row or a line with markdown marks stays as written.
  A numbered or bulleted line keeps its number and gets the label and token rules.
- Each line is a paragraph. A sentence that starts a new instruction, such as `Then`, `Next`,
  `Also`, `Report` or a label, starts a new paragraph.
- Inline items `(1) … (2) …` or `1) … 2) …`, numbered from 1, become a numbered list. The text
  before the first item is its bold lead.
- A label of 1 to 4 words and a colon at the start of a sentence draws bold, also inside a
  numbered line and with a comma, such as `Alternative, not recommended:`.
- When the last line asks you something, it draws in a note box.
- A sentence with `never`, `do not`, `stop`, `refuse`, `blocked` or `on any red` draws in a
  warning box, and a sentence that starts with `Recommended` in a note box.
- Record ids such as `handily-15iquz`, release tags, commit ids, file names such as
  `install.json`, paths, names such as `BASICLY_REF` or `build_py` and a pattern such as
  `^\d+$` draw as code, and a URL as a link. A markdown mark in plain text, such as `*` or `#`,
  stays text.
- No word is changed, added or dropped. `copy` copies the message as it was sent.
- On the desktop the tab draws the lines as sent.
- `/replies message` opens the last message from another session in the `message` tab, and
  `/replies message 2` the one before it, for a keyboard with no mouse. The tab keeps the last 20
  messages that the transcript drew in this session. `1` is the last one. A number out of range,
  a word or no kept message gets a reply that names the range and the command.
- ctrl+o still shows the whole message: in the ctrl+o view the engine draws the row
  (`isExpanded` true).
- Every other message row, such as a teammate, a channel or a task notification, draws as Claude
  Code draws it.

## A prompt that you type

The `promptStyle` setting picks how a prompt that you type draws: `rule` (the default), `bar` or
`bubble`. In each style the label names `you`, the number of the prompt in the prompts tab and
the time when the prompt entered the session. The label and the rule, the bar or the frame have
the `suggestion` colour of your theme.

### rule

A prompt keeps the row that Claude Code draws, with its grey background band. The mod adds a blank
line and a rule above it. The rule spans the width of the transcript:

```text
● ok

── you · 9 · 22:47 ─────────────────────────────────────────────────────────────
❯ make the human prompts in the terminal distinguishable from your answers, and
  reply with the single word ok

● ok
```

- A mod cannot set the grey band itself, because no theme key names it. So the mod keeps the
  row of Claude Code and frames it.
- The prompt text, its wrap and its band are those of Claude Code. The mod never changes them.

### bar

The mod draws the prompt text with a bar at its left, and the label under it. The bar costs no row
above the prompt:

```text
▌ summarize ingest p95 and errors per hour from logs/hourly.csv in a table
▌ you · 9 · 10:51
```

### bubble

The mod draws the prompt text in a frame at the right edge, with the label above it. The frame is
as wide as the longest line plus 4 columns, and at most 3/4 of the width of the terminal: 60
columns at 80, and 30 at 40. The text wraps between words in the frame:

```text
                                                                 you · 9 · 10:51
                               ╭───────────────────────────────────────────────╮
                               │ summarize ingest p95 and errors per hour from │
                               │ logs/hourly.csv in a table                    │
                               ╰───────────────────────────────────────────────╯
```

At a terminal of 40 columns or more a bubble draws. Under 40 columns it draws as a bar.

### What every style does

- The number is the number of the prompt in the prompts tab, so the transcript and the tab use
  one number. A prompt from before a resume is not in the tab, and its label shows no number.
- The time comes from the moment the session kept the prompt. A prompt that you type while
  Claude works waits in the queue, and its time is the moment the session takes it from the
  queue. The mod keeps the time for this session only. After a resume, a prompt from before the
  resume shows `you` without a time, because the mod knows no time for it. The mod never guesses
  a time.
- While a prompt waits in the queue, its label shows `you` without a number or a time.
- A bar or a bubble shows at most 6 lines. A longer prompt shows its first 5 lines and a dim line
  such as `… 188 more lines (ctrl+o shows all)`. When that line does not fit, it shows
  `… 188 more lines`. A long line counts as the lines that it wraps to.
- In a bar or a bubble, the mod shows a control character or a bidi character of the prompt as its
  code, such as `\u202e`, so pasted text cannot move the frame or change the direction of the
  text. A tab draws as 4 spaces.
- A jump from the prompts tab moves the transcript to the row of the prompt, as the mod draws it
  in the style that you set.
- `copy prompt` in the prompts tab copies the prompt as you typed it, with no bar or frame
  character. A mouse selection over a bar or a bubble takes the `▌` or the `│` characters with it.
- The next row of the transcript draws the blank line under the prompt. A row that draws no
  blank line above itself, such as a tool row, stands directly under the prompt.
- These rows draw as Claude Code draws them: a task notification, a message from another agent,
  teammate, session or channel, a prompt that a plugin sent, a slash command that you type and
  its output.
- The ctrl+o view and `--verbose` draw each prompt in full as Claude Code draws it, without the
  rule, the bar or the frame, so a copy of that text holds no rule characters.
- The desktop app draws each prompt as it draws it.

## A reply frame

The `replyStyle` setting picks how a reply of Claude draws: with its bullet (`off`, the default)
or in a frame (`frame`). The first text block of a reply carries `● Claude` in the top line of
its frame:

```text
╭─ ● Claude ───────────────────────────────────────────────────────────────────╮
│ Ingest p95 and errors per hour, from logs/hourly.csv:                        │
│                                                                              │
│ p95 jumped from 46 ms to 2 s at 14:00, and the timeouts started in the same  │
│ hour.                                                                        │
╰──────────────────────────────────────────────────────────────────────────────╯
```

- A reply that calls tools between its sentences draws one frame for each text block. Only the
  first frame carries `● Claude`.
- Tables, code blocks, diagrams, charts, the count of hidden lines and the buttons draw inside the
  frame.
- The frame takes 4 columns, and the bullet takes 2. So a line of a framed reply holds 2 columns
  less: 76 columns at a terminal of 80, and 36 at 40.
- At a terminal of 40 columns or more a frame draws. Under 40 columns the reply draws with its
  bullet.
- The frame and the label have the `claude` colour of your theme, or `#fab387` with the
  `catppuccin-mocha` palette.
- `copy reply`, each `copy` button and `/replies copy` copy the text without a frame character. A
  mouse selection over several lines takes the `│` of each side with it.
- The desktop app draws each reply without a frame.

## Side by side

A table, a drawn diagram or a chart that follows another with only blank lines between them
shares a row with it when both fit. The width of each block includes its head and its buttons,
and 3 columns stand between the blocks. At 120 columns:

```text
● The hours, then the flow:

  ── table · 3 rows ──────────  [ copy ] [ copy as text ]   ── mermaid · flowchart ──────────  [ copy ] [ copy drawing ]
  ┌───────┬───────┬──────┐                                  ╭────────╮   ╭───────╮
  │ Hour  │ p95   │ Errs │                                  │ ingest │──▶│ store │
  ╞═══════╪═══════╪══════╡                                  ╰────────╯   ╰───────╯
  │ 11:00 │ 45    │ 0    │
  ├───────┼───────┼──────┤
  │ 14:00 │ 2,029 │ 14   │
  ├───────┼───────┼──────┤
  │ 15:00 │ 2,032 │ 18   │
  └───────┴───────┴──────┘
```

At 80 columns the same reply draws the diagram under the table.

A chart in a shared row draws at the width of its head with its buttons. That is 60 columns for a
bar chart. The chart joins the row only when that width fits. At 120 columns:

```text
● The numbers, then the shape:

  ── table · 3 rows ──────────  [ copy ] [ copy as text ]   ── mermaid · bar chart ──────────  [ copy ] [ copy drawing ]
  ┌───────┬───────┬──────┐                                  p95 by hour (ms)
  │ Hour  │   p95 │ Errs │                                  11:00 ▊                                           45
  ╞═══════╪═══════╪══════╡                                  14:00 █████████████████████████████████▎        2029
  │ 11:00 │    45 │    0 │                                  15:00 █████████████████████████████████▍        2032
  ├───────┼───────┼──────┤                                        0                                    2500
  │ 14:00 │ 2,029 │   14 │
  ├───────┼───────┼──────┤
  │ 15:00 │ 2,032 │   18 │
  └───────┴───────┴──────┘
```

At 80 columns the same reply draws the chart under the table, at the whole width of the reply.

- The tops of the blocks align, and the row is as tall as its tallest block.
- A block that does not fit beside the blocks before it starts a new row. So of three blocks, the
  third draws under the first two when only two fit.
- Prose between two blocks, even one word, stacks them.
- A code block, a diagram that does not draw and a mermaid block with the `diagrams` setting
  `off` always stack.
- A chart that changes its shape at its title width stays stacked. For example, a line chart that
  draws as lines at the whole width and as bars at its title width stays stacked.
- A chart alone or in a stack takes the whole width of the reply as before. In a shared row,
  `copy drawing` gives the chart as the row draws it, and `copy` gives the chart source.
- Each block keeps its own title line and buttons. Each `copy` button, `copy reply` and
  `/replies copy` give each block as its own markdown, in reading order, with no space between
  the columns.
- A mouse selection across a shared row takes the lines of both blocks.
- In a folded reply, a shared row counts as its tallest block. When the first 30 rows end inside
  a shared row, the preview cuts each block of the row at the same row, as it cuts a block in a
  stack. A block that ends above that row shows whole. `more` shows the whole row.
- When a diagram of the row is cut, the fold row names it and counts the hidden rows of the row
  from its tallest block. Of two cut diagrams, the fold row names the first. A diagram in a
  shared row is cut also when the preview with the whole diagram takes 60 rows or fewer.
- When a block of the row cannot be cut that short, the preview ends above the row. A table needs
  its frame and one row, and a diagram needs its title line and 5 rows of the drawing.
- The `sideBySide` setting `off` stacks every block. The desktop app always stacks them.

## The prompts tab

`/replies prompts` opens a `prompts` tab that lists each prompt that you typed in this session.
You move through a long transcript by your own prompts. The tab opens with the focus mark on
`[ n: next ]`. A live check in tmux on Claude Code 2.1.333 found that the tab did not hold the
keyboard: a typed letter went to the prompt, also after ctrl+x Tab and after a click that tmux
sent (handily-npe1u7). `/replies prompts` again, or `/replies prompts close`, closes it.

```text
Prompts  12 · at 9 · since 10:02
[ p: prev ] [ n: next ] [ l: last ]
─────────────────────────────────────────
  1 10:02 Read the design and t…  4 tools
  …
  5 10:30 Run the checks          3 tools
── compacted at 10:40 ──
  6 10:41 Commit it               2 tools
  …
▸ 9 10:51 Draw the mocks for th… 12 tools
    Draw the mocks for the first batch
    and check every width with a script.
    ran 6m · Read 5 · Edit 4 · Bash 3
    [ y: copy prompt ]
 10 10:58 Run the checks          3 tools
```

- Each row shows the number, the time, the first line of the prompt and the count of tool calls
  that ran. A call that you or a hook refused does not count. At a narrow width the row shows the
  count without the word `tools`.
- When the first prompt is from another day, the header names the day, such as
  `since Mon 09:14`.
- `at` is the prompt of the last jump. Before a jump it is the newest prompt. The row of `at` has
  `▸` and bold text. Under it, the tab shows the whole prompt in up to 3 lines, how long its turn
  ran and the tools by name. The prompt that runs now shows `▶` and `runs`.
- A press on a row, or Enter on it, moves the transcript to that prompt. A row from a drawing
  before a `/clear` names the prompt as gone and does not move the transcript.
- Each button shows its key before its label, such as `p: prev`. At a width where the keys do not
  fit, the buttons draw without them. `prev` (hotkey `p`), `next` (`n`) and `last` (`l`) move
  to the previous, the next or the newest prompt. `copy prompt` (`y`) copies the whole prompt.
- A compaction draws a dim rule at its time. A task notification, a message from another agent
  and a turn that continues with no text are not prompts.
- The tab draws the last 100 prompts. A button above them counts the earlier ones, such as
  `[ 40 earlier prompts · at 31 is here ]`, and a press draws them all.
- Above the prompt (not docked), the tab draws at most 8 rows around `at`, with the buttons on the
  header line.

`/replies next`, `/replies prev` and `/replies prompt 9` move the transcript from the keyboard
and reply with the prompt. When the tab is not shown, a toast also shows the prompt. With no
prompt yet, each of these commands replies:

```text
No prompt yet in this session. The prompts tab opens after your first prompt.
```

A number outside the list gets the range, such as `No prompt 99. This session has prompts 1-12.`

A jump works in fullscreen only, because outside fullscreen the scrollback belongs to the
terminal. When Claude Code does not move the transcript, the tab shows
`■ could not jump to prompt 3` and the reason in words, and a command replies with the reason. A
prompt from before a compaction can have no drawn row to jump to. The debug log keeps the answer
of Claude Code.

The mod keeps the list in memory for this session only. The list keeps the newest 1000 prompts and
compactions, and always the newest prompt. After that the oldest prompt leaves the list, the tab
names how many prompts are not listed, and the numbers of the other prompts stay the same. After a
`/clear` the open tab empties at once. After a resume, the list starts again with
the next prompt that you type, and the tab and `/replies prompts` say that the prompts from before
the resume are not listed. The tab draws again only when its list changes, and no other row of the
transcript draws again for it.

## The line at the end of a turn

When a turn ends, Claude Code draws a dim line with a word, the duration and the end time. On
the terminal the mod draws this line again. It keeps the word of Claude Code. The duration and
the end time draw in the number colour of the palette, `planMode`, or `#a6e3a1` with the
`catppuccin-mocha` palette. With `LANG=en_US.UTF-8` the lines read:

```text
✻ Baked for 6m 20s · done 2:32 PM
✻ Cogitated for 1h 4m 12s · done 2:32 PM
✻ Baked for 3s
```

- The line of the mod does not show two parts that Claude Code can add, because a mod cannot read
  them: the token budget, and `N messages hidden (/focus to show)`. `/replies` turns the view off
  and gives the line back to Claude Code.
- The duration has the format of Claude Code: `3s`, `1m 4s`, `1h 4m 12s`.
- The end time has the format of Claude Code. The `Time format` setting of `/config` and the
  `timeZone` setting apply, and `auto` takes the locale from `LC_ALL`, `LC_TIME` or `LANG`, such
  as `2:32 PM` for `en_US` and `14:32` for `de_DE`. A line from an earlier day names the day, such
  as `Tuesday 2:32 PM`. When `Time format` is a pattern with `%`, Claude Code draws the line.
- The end time is the moment the session kept the line. The mod keeps it in `$.state` for this
  session only. A line from before a resume, or a line whose time the mod did not see, shows no
  end time, as in the third line above. The mod never guesses a time.
- When the line is wider than the screen, `done` drops first, as in `✻ Baked for 6m 20s · 2:32 PM`.
  When the line is still too wide, the end time drops. The duration always stays.
- Claude Code draws the line itself in the ctrl+o view and with `--verbose`, when the
  `Show turn duration` setting of `/config` is off, and when the mode is off. The desktop app draws
  its own line.
- The mod does not see a background shell, a monitor or a workflow. While one of them still runs,
  Claude Code says that it still runs, and the line of the mod can say `done`. The only list of
  these tasks reaches the classic `Stop` hooks, and a security plugin of an organization can skip
  the classic hooks of a mod.
- While an agent or a teammate of the session still runs, Claude Code draws every turn line,
  because its line then waits for the agents or says that they still run. An agent counts while
  `$.agent.list()` shows it as `pending`, `running` or `waiting`. The mod checks the agents again
  when an agent ends a turn and when a task notification arrives, and then draws its own line.

## Settings and the command

| Setting        | Default  | Use                                                                                                            |
| -------------- | -------- | -------------------------------------------------------------------------------------------------------------- |
| `mode`         | `on`     | The mode when a session starts: `on` or `off`                                                                  |
| `diagrams`     | `on`     | `on` draws a mermaid diagram of a kind in [A diagram](#a-diagram). `off` draws it as its source                |
| `diagramHints` | `off`    | `on` adds one hint about mermaid diagrams, about 240 tokens, to each prompt that you type                      |
| `tableStyle`   | `box`    | `box` draws a full box at 40 columns or more. `rules` draws rules between the columns                          |
| `highlight`    | `on`     | `on` draws numbers, durations, versions and paths in their own colours. `off` draws them plain                 |
| `headingStyle` | `banner` | `banner` draws a box around H1 and a rule under H2. `bold`, `underline` and `uppercase` draw no box            |
| `promptStyle`  | `rule`   | `rule` draws a rule above a prompt that you type. `bar` draws a bar at its left, `bubble` a frame at the right |
| `replyStyle`   | `off`    | `frame` draws each reply in a frame labelled `● Claude` at 40 columns or more. `off` draws the bullet          |
| `sideBySide`   | `on`     | `on` draws tables and diagrams that follow each other in one row when they fit. `off` stacks them              |
| `streaming`    | `parts`  | `parts` draws each part when it is finished. `held` waits for the whole reply. `live`: as Claude Code draws it |

| Command                  | Effect                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `/replies`               | Turns the reply view off or on for this session, and replies with the new mode     |
| `/replies hints`         | Turns the diagram hints off or on for this session, and replies with the new state |
| `/replies copy diagram`  | Copies the source of the last diagram of the last reply                            |
| `/replies copy chart`    | Copies the source of the last chart of the last reply                              |
| `/replies copy table`    | Copies the last table of the last reply as markdown                                |
| `/replies copy code`     | Copies the content of the last code block of the last reply                        |
| `/replies copy reply`    | Copies the whole last reply as markdown                                            |
| `/replies prompts`       | Opens or closes the prompts tab                                                    |
| `/replies prompts close` | Closes the prompts tab                                                             |
| `/replies next`          | Moves the transcript to the next prompt                                            |
| `/replies prev`          | Moves the transcript to the previous prompt                                        |
| `/replies prompt 9`      | Moves the transcript to prompt 9                                                   |
| `/replies message`       | Opens the last message from another session in the message tab                     |
| `/replies message 2`     | Opens the message before the last one in the message tab                           |

While the view is off, Claude Code draws every reply and every prompt unchanged.

The mod keeps the mode in the `mode` key of its `$.state`, so a change does not reach other
sessions. When the session starts and the key is unset, the mod writes the `mode` setting to it.
So a session starts with the mode of the setting, and `/replies` toggles from there. `/handily`
shows the setting beside the mode when the two differ.

## Copy from the keyboard

A button in the transcript takes a click only. `/replies copy` gives a path from the keyboard. It
reads the last reply of the main session. It copies the same text as the `copy` button of the
block, and its toast names it as that button does, such as `✓ Copied the sequence source`. The
command lays the reply out at the width of the terminal where it runs, as the reply draws there.

- A mermaid block counts as a diagram and not as a code block. A block that holds a `pie`, an
  `xychart` or an `xychart-beta` counts as a chart and not as a diagram.
- A diagram that does not draw copies as its button does: `✓ Copied the mermaid block`.
- With the `diagrams` setting `off`, a mermaid block draws as a code block, so
  `/replies copy code` copies it and `/replies copy diagram` does not.

When the last reply has no block of that kind, the command says so and names the command that
copies the whole reply:

```text
The last reply has no diagram. /replies copy reply copies the whole reply.
```

The mod keeps the last reply in memory for this session only. After a `/clear` or a resume,
`/replies copy` has no reply until Claude answers again. The answer of a subagent does not
count.

## Keyboard and mouse

- A tab draws the key of each button before its label, such as `p: prev` and `c: copy`. A key
  presses its button while the tab holds the keyboard.
- `/replies more` opens the last long reply, and `/replies less` folds the last opened reply. They
  do what the `more` and `less` buttons of a reply do (handily-z8rzek).
- One Ctrl-C while a pane holds the keyboard gives the keyboard back to the prompt, as Esc does,
  and the pane stays open. A live check in tmux on Claude Code 2.1.333 measured this on a board
  pane of handily-board (handily-wch3o5). It was not measured on the `prompts` and `message`
  tabs, because the check could not give these tabs the keyboard (handily-npe1u7).

### Select text

Claude Code captures the mouse in its fullscreen view. A live check in tmux on Claude Code
2.1.333 measured the capture (handily-wch3o5). So a drag goes to Claude Code, not to the selection
of your terminal. The mod cannot change this.

- The Claude Code fullscreen documentation says that a drag selects text in the conversation, and
  that Claude Code copies it to the clipboard when you release the mouse. Copy on select in
  `/config` turns the copy off.
- To use the selection of your terminal, hold a key while you drag. The same documentation names
  `Shift` for most terminals, `Option` in iTerm2 and `Fn` in Terminal.app.
- To stop the capture, start Claude Code with `CLAUDE_CODE_DISABLE_MOUSE=1`. Your terminal then
  selects text itself, and Claude Code gets no clicks, so a click presses no button of the mod.
  `/replies copy`, `/replies more`, `/replies less`, `/replies next`, `/replies prev` and
  `/replies message` work from the keyboard.

## Accessibility

A terminal screen reader reads a shared row line by line, across both blocks. If you use a
screen reader, set the `sideBySide` setting to `off` in `/config`. Then every table, diagram and
chart draws under the block before it.

## When the reply stays as Claude Code draws it

- The mode is off. `/replies` turned it off for this session, or the `mode` setting is `off`.
- On the desktop app, the reply is 30 lines or fewer and holds no table and no fenced block.
- The block is a summary of the text that Claude wrote between two tool calls.
- The reply is longer than 60000 characters.
- Drawing the reply failed. The mod writes the reason to the transcript.

## Known limits

- The count of lines is an estimate from the width of the screen. The renderer of Claude Code
  wraps the text, so the real count can differ by a few lines.
- A hidden character in a reply, such as a zero-width space, shows as an escape such as
  `\u200b`. The joiners inside an emoji, such as the family emoji, stay hidden. `copy` and
  `copy as text` keep the characters as Claude wrote them.
- An emoji counts as two columns. A terminal that draws an emoji in another width moves the
  columns of a table after it.
- The widest cell of each column sets the layout of the table: aligned, wrapped or in blocks.
- A press on `more` or `less` keeps one small value for that reply in `$.state`, so the reply
  stays open or folded when it draws again. A press on `more` of a message row below 110
  columns keeps one small value for that row, and the `message` tab keeps the id of the message
  that it shows.
- A press on `more` or `less` scrolls nothing. The rest of the reply opens below the button, and
  the view stays in place (handily-7vcozj, reply-view 0.36.0).
- With another pane already docked, such as the board, the transcript is narrower, for example 83
  columns at 150. The mod keeps in memory the widest transcript columns that its own renders saw
  in fullscreen, and the rows that came with them. A press counts as docked when the transcript
  has 110 columns or more, or when the widest seen has 110 or more, the transcript is now
  narrower, and the rows are the same. A dock narrows the transcript and keeps the rows. A resize
  of the terminal usually changes the rows, and the next render then starts the widest again.
  So the `message` tab joins the dock as a tab, and after a resize the press takes the ctrl+o line.
  It fails in one case: a terminal made narrower from the side only, with the rows unchanged,
  counts as docked, so the press opens one inline pane above the prompt once. From then on the
  tab is open, and the next press uses it.
- Each prompt that you type keeps its time in `$.state` for this session.
- The view keeps the finished drawings of the last 4 answers that it drew. An older answer is
  calculated again when it draws again.
- `/replies more` and `/replies less` know the newest 500 long replies. In a session with more
  long replies, an older one that draws again counts as the last long reply.
- A reply that you opened while it streamed stays open for the newest 500 such replies. An older one
  folds when it draws again.
- A prompt that left the list of the `prompts` tab has no number when its row draws again.
- A `subgraph` inside a `subgraph`, an edge to a `subgraph`, a sequence diagram with `box`,
  `create` or `destroy`, a state diagram with nested states, a fork, a join, a choice or a note,
  a class diagram with a namespace or a note, and every other kind of diagram draw as their
  source.
- A class diagram and an ER diagram always draw one box under the next, whatever their
  `direction`.
- An actor of a sequence diagram draws as a box.
