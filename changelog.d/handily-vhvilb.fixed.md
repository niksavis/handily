- **An answer to another session leaves after the board shows `received`.** Before, the board sent
  the answer at the press and drew the row later, so on a slow machine the press looked lost. Now it
  waits for the draw, at most 2 seconds, as it does for a task of its own session. This holds in
  the session tab and in the machine tab. (handily-vhvilb)
