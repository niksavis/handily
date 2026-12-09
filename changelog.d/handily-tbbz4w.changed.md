- **A refused task close names the way out.** When the person answered a task in their own words,
  such as "yes, i approve", `task_close` still refuses to close it, for every task kind. The
  refusal now tells Claude not to try again with other words, to ask the person for
  `/board pick N K`, `/board answer N` or `/board done N`, or to close it with `not_needed`.
  (handily-tbbz4w)
