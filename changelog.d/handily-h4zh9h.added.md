- **The board keeps one row for each finished task in a history file outside the repository.**
  The file is `$XDG_STATE_HOME/handily-board/history/<session id>.jsonl`, or
  `~/.local/state/handily-board/history/` when `XDG_STATE_HOME` is not set, and
  `%LOCALAPPDATA%\handily-board\history\` on Windows. `HANDILY_HISTORY_DIR` sets another
  absolute folder. A row holds the project, the session, the task, the start time, the time it
  took and the tool calls. Test counts stay empty for now. A write
  drops rows older than 30 days and keeps at most 1000 rows. `/board history text` prints
  the rows of all sessions of the last 30 days, newest first; the history pane comes in a later
  release. (handily-h4zh9h)
