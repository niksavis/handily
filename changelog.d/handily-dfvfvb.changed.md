- **CI tests the mods on Claude Code 2.1.346.** `basicly-gates.yml` pins Claude Code 2.1.346
  in place of 2.1.332, and the committed types of every mod are laid again with 2.1.346, so
  `npm run types` passes. A board test no longer sets the time of a record that a plugin logs,
  because the engine now sets that time itself. (handily-dfvfvb)
