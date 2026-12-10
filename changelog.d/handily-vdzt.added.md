- **quiet-items draws a short row for a write of your CLI adapter.** `$.workitems.classify`
  reads the `adapterWrites` of the snapshot, so a command that runs the adapter command with one
  of its write verbs is a write with the tracker `adapter`. The parser refusals hold for it, and
  item-toasts uses the same rule. (handily-vdzt)
