- **board: the machine tab shows the failures of this session in a Fix block.** A shell call
  that runs a commit, a push, a CI watch or a test run and fails shows as one row with its kind
  and age, at the top of the machine tab. A later call of the same kind that passes marks it
  passed again for 1 hour. Failures of other sessions come later. (handily-4rcc91)
