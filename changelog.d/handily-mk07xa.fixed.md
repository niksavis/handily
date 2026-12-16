- **One `go` for two open decisions never counts later.** When you typed `go` while two decide tasks
  were open and Claude then closed one of them, the old `go` could still approve the other one. Now
  a short reply counts only for a task that was your one open decision when you sent it. To answer
  one of several, press its option or type `task 1 go`. After `/board reopen`, an old `go` also
  no longer counts. (handily-mk07xa)
- **`task 1 go` chooses an option such as `go: land this key`.** The short word before the first colon
  now counts after a task number too. `task 1 go...` chooses nothing. (handily-mk07xa)
- **The board no longer offers `[ close as go ]` for `do not go`.** The question `answered in chat?`
  shows only when your whole prompt is an option. (handily-mk07xa)
