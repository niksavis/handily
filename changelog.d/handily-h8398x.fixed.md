- **simple-view no longer writes state while a row is drawn.** Claude Code refused that write
  with `state.set: denied: it was made while ui.render is being dispatched`, and simple-view
  printed `no time for` in the transcript, for example after a long Poll call in Code Mode.
  simple-view now keeps a call that it does not hear in `tool.call` from the conversation: the
  response with its tool use starts the call, and its tool result ends it. Such a call is also kept
  in a headless session now, and `/simple show` prints its output as the text of its tool result.
  (handily-h8398x)
