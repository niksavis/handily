- **A press on a task that just moved answers nothing.** When Claude closed a task, the tasks under
  it moved up, and a click on its way could answer the wrong task. For 700 ms after a move, or after
  a change of the digit key, the board now sends nothing. The row says
  `moved, not sent, press again`. On a machine under heavy load the row can say it some seconds
  later, and a toast says it first. (handily-6p5bcy)
- **A second press on the same place does not answer another task.** For 30 seconds after a press,
  another task that comes into that place or digit key refuses its first press and says so. Your
  next typed prompt ends this. The tasks of this session also keep their rows and digit keys. A
  pressed task of another session keeps its place until your next typed prompt, at most 5 minutes.
  (handily-6p5bcy)
- **A failed send keeps the height of its row and says `not sent`.** In a narrow pane the reason
  made the row grow, and the machine pane said `answered`. (handily-6p5bcy)
- **`+N more for you` works again after a press on a task of another session.** (handily-6p5bcy)
