- **The CI shards are planned by the measured cost.** The shard plan counts 2 test files of one
  mod at once, as CI measured, not 3. With 3, one shard held 14 handily-reply-view files and took
  190 s, and the workflow took 4m44s. The plan moved to `scripts/shards.mjs`. (handily-9xroxc)
