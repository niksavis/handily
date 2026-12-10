- **board: each session keeps its shared board file fresh while it lives.** The board writes the
  file every 60 seconds even with no open task, with the state of the session (working, waiting or
  idle), the kind of background work it waits on, and the kind and times of its failures. No
  command text enters the file. (handily-h409bl)
