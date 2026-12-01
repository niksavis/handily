- **CI runs the mod tests in 8 shards.** `basicly-gates.yml` splits the mod tests into 8
  parallel jobs, not 6. The stored test times add up to about 1346 s, so 6 shards planned 143 to
  146 s each and a slow runner took 170 s. 8 shards plan about 115 s each. (handily-9xroxc)
