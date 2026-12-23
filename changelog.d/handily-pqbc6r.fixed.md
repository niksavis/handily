- **A long session no longer grows with the buttons of its old replies.** Each reply button and each
  `[ more ]` and `[ copy ]` of a tool call held its whole text for the life of the session. Now all
  buttons of a mod share one function that holds nothing. A press asks the row to draw again and
  takes the text from it, so an old reply still copies its own text. When the row is gone, a toast
  says so and nothing is copied. (handily-pqbc6r)
