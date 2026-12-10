- **board: the usage snapshot takes a manual weekly reset.** A seven_day reading at most 10
  percent that is at least 50 points below the stored one starts a new window with `reset_at`. A
  later reading 50 points or more higher in that cycle is dropped as a lagging session. The rule
  matches the orch writer. (handily-33msdz)
