- **The board file moved and has a published format.** Each board now writes its board file to
  `handily/boards` in the state folder, not `handily-board/boards`. The file names its `writer`,
  `vendor`, `heartbeat_s` and `ended_at`. The README of handily-board lists each field and the
  liveness rule: live, stale or ended. The new tool `board_read` returns the own board from memory,
  or every board file with its liveness, and names each refused file. An older board reads no file
  of this version, so update every session. (handily-zepp39)
