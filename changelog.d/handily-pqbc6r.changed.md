- **The reply view shows each finished part of a reply while Claude still writes it.** A heading,
  a paragraph, a list, a table, a code block or a diagram shows once, at its end, in its final
  layout. With all handily mods the first text of an answer of 62 lines now shows after about 80
  ms, before after about 660 ms (medians of 12 answers on one machine). No raw text shows, and a
  line on the screen does not change later. Only the fold row after 30 lines counts on. A link by
  reference, such as `[docs][d]`, shows its words at once and gets its address when the definition
  arrives. The buttons work while the reply grows, and a reply that you open stays open at its
  end. The new value `parts` of the `streaming` setting is the default. `held` shows the reply at
  its end as before, and `live` streams it as Claude Code draws it. A reply over 60,000 characters
  shows its parts, and at its end Claude Code draws it.
  A table cell shows the words of such a link too. Single brackets such as `[docs]` stay as
  written when their definition comes later. The line of a definition stays in the reply unless a
  link above it has its address, so a list of sources keeps its addresses. `/replies less` folds a
  reply that you opened while it grew. (handily-pqbc6r)
