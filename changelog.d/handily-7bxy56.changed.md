- **A task tool answers with one short line.** `task_add`, `task_update`, `task_move`,
  `task_assign`, `task_close` and `task_keep_open` returned the whole board on each call. Now they
  return the changed task and the count of open tasks for you. `task_list` still returns the whole
  board. (handily-7bxy56)
