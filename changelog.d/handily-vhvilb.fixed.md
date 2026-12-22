- **An answer leaves after the board shows `received`, also on a slow machine.** Before, the board
  sent an answer to another session at the press and drew the row later, so the press looked lost.
  An answer to a task of its own session waited at most 2 seconds. Now both wait until the row is
  drawn. The wait ends early when you close the board or open another tab over it, and after 10
  seconds in any case. When you press the same task of another session in both tabs, only the
  first answer is sent. (handily-vhvilb)
