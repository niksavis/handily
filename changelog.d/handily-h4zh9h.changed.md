- **A history row holds the cost and the tokens spent while the task ran.** Each `/cost`
  reading adds its rise to the tasks in progress, and each model step adds its four token
  counts, split equally when two tasks run at once. The row marks a split share, and a cost
  with an unknown price. A task done from pending has no cost and no tokens. (handily-h4zh9h)
