- **The buttons of old replies no longer keep the text of those replies in memory.** Each reply
  button and each `[ more ]` and `[ copy ]` of a tool call held its whole text for the life of the
  session. Now all buttons of a mod share one function that holds no text. A press asks the row to
  draw again and takes the text from it, so an old reply still copies its own text. When the row is
  gone, a toast says so and nothing is copied. This does not solve all of the memory. In a test
  with 960 answers all handily mods together still needed about 80 MB more than Claude Code with no
  mod, and about 66 MB of that were there after 10 answers. (handily-pqbc6r)
