- **simple-view counts every call that runs at the same time.** Several tool calls of one REPL
  script no longer race on the kept count, so `/simple show` numbers each of them, and the miss
  note goes to the debug log, not to the transcript. (handily-l9r2un)
