- **The reply view shows each finished part of a reply while Claude still writes it.** A heading,
  a paragraph, a list, a table, a code block or a diagram shows once, at its end, in its final
  layout. With all handily mods the first text of an answer of 62 lines now shows after about 80
  ms, before after about 660 ms (medians of 12 answers on one machine). A line on the screen does
  not change later. Only the fold row after 30 lines counts on. No raw text shows, with one
  exception: a link by reference, such as `[docs][d]`, stays as written when its definition is not
  above it. On the terminal a definition shows as its own line. Two rare forms still lose their
  address: a definition right after a task box, and a label over two lines. The buttons work while
  the reply grows, and a reply that you open stays open at its end. `/replies less` folds it. The
  new value `parts` of the `streaming` setting is the default. To get the old way back, set
  `streaming` to `held`: the reply then shows once, at its end, and a link by reference draws as a
  link again, also with its definition below it. The value `live` streams the reply as Claude
  Code draws it. A reply over 60,000 characters shows its parts, and at its end Claude Code draws
  it. (handily-pqbc6r)
