- **Validate names a test file with no stored time.** `npm run validate` and `npm run check`
  refuse a test file of a mod that has no time in `scripts/test-times.json`, name the file and
  the command `node scripts/mods.mjs test-times`. Before, such a file was weighed by its bytes, and
  one CI shard ran 207 s against 65 to 134 s for the others. The times are written again from the
  6 mod test jobs of main run 46672612426. (handily-kdyr93)
