# Live check: the board pace projection and the limit toast

Record: handily-eh6mbu. Checked on 2026-12-10 with Claude Code 2.1.341 and the installed
handily-board 0.64.1.

## The pace projection, live

A fresh session in a private tmux server opened the board with `/board`. A loop sent one short
prompt every 5 minutes and read the Session line with `tmux capture-pane`. The 7 day usage rose
from 82 to 83 percent inside the readings of the session. After 15 minutes of readings, the line
showed `full ~4h` for the 7 day limit.

```text
13:22:34Z  $0.15 · 5h ▱▱▱▱▱ 6% resets 3h · 7d ▰▰▰▰▱ 82% high resets 4d
13:27:25Z  $0.28 · 5h ▱▱▱▱▱ 7% resets 3h · 7d ▰▰▰▰▱ 82% high resets 4d
13:32:16Z  $0.28 · 5h ▱▱▱▱▱ 8% resets 3h · 7d ▰▰▰▰▱ 83% high resets 4d
13:37:07Z  $0.29 · 5h ▱▱▱▱▱ 9% resets 3h · 7d ▰▰▰▰▱ 83% high full ~4h resets 4d
```

The 5 hour limit rose from 6 to 9 percent. At that pace it fills after its reset, so its gauge
shows no time, as designed.

## The limit toast, on recorded usage

The 7 day usage was already over 80 percent before the check, so the toast of this cycle could
not be crossed live. `mods/handily-board/limit-proof.test.ts` runs the shipped `warnLimits`
with an empty store on the 7 day readings that the board recorded on the same day: 67 percent
at 2026-12-09 18:58Z and 82 percent at 2026-12-10 13:16Z. It shows one
toast, and the second call shows none:

```text
◆ 7d limit at 80%
full ~21h at this pace · resets in 4d
```

## The 5 hour case, live

Passed on 2026-12-10 with Claude Code 2.1.341 and the installed handily-board 0.64.1. A fresh
session in a private tmux server opened the board. A loop sent a short prompt every 2 minutes,
and `tmux capture-pane` read the screen every second.

At 15:28:31Z the session first read the 5 hour usage over 80 percent and showed one toast:

```text
5h limit at 80%
no pace yet · resets in 1h
```

At 15:44:42Z, after 16 minutes of readings while the 5 hour usage rose from 80 to 85 percent,
the Session line showed:

```text
$0.32 · 5h ▰▰▰▰▱ 85% high full ~48m resets 1h · 7d ▰▰▰▰▱ 88% high resets 4d
```
