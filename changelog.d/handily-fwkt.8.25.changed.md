- **The simple-view README names the calls that are not kept.** `/simple show N` misses a call
  that a plugin running before simple-view answers without passing it on: a `prepend` plugin,
  managed by an administrator, or a `user` plugin listed before simple-view. A live check kept
  the `handily-board` task calls. (handily-fwkt.8.25)
