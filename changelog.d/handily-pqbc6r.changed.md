- **The lists of the reply view no longer grow with the session.** The `prompts` tab keeps the newest
  1000 prompts and compactions and always the newest prompt. It keeps the number of each prompt and
  says how many prompts are not listed. `/replies more` and
  `/replies less` know the newest 500 long replies. The view keeps the newest 500 replies that you
  opened while they streamed (handily-pqbc6r).
- **The board no longer gets slower with each agent of a long session.** It keeps the agents that
  Claude Code still lists or that run a call, and the newest 100 others. The `+N ended` line counts
  only these. The board also keeps the 500 agent plans that changed last (handily-pqbc6r).
