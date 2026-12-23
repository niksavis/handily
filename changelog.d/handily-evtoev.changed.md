- **The board is calmer and has less to press.** A task row no longer ends with `[ rm ]`, and the
  `Add a task` field is gone. To add or remove a task, ask Claude in the chat, type `/board add` or
  `/board rm`, or open the row: `[ rm ]` is there. To bring both back, set `taskButtons` to `row`
  in `/config`. With more than six open tasks, the board shows five and a button such as
  `+4 more`. Tasks in progress and questions for you do not go behind it. (handily-evtoev)
- **A session at rest draws its board about once a minute, not every 10 seconds.** While Claude or
  an agent works, the board draws as often as before. (handily-evtoev)
