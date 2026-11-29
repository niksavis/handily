- **For you takes a command that you ran as evidence for a do task.** The board keeps the slash
  commands and the `!` lines that you run, at most 20, in memory only. When one equals a command
  line of an open do task, or names a slash command that stands in its title or why, the task asks
  `ran in chat? you ran` with `[ close as done ]` and `[ keep open ]`, and the hint names
  `/board done N · /board keep N`. Your next prompt tells Claude the commands, and `task_close`
  takes `ran`, checked against the kept commands. The new close `person_rejected` shows
  `Claude: you rejected`. (handily-enm803)
