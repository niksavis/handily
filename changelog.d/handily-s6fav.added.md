- **The board shows when the prompt cache has probably expired.** The Session section adds a row
  such as `cache likely cold 12m · next send writes ~301k` once the lifetime of the last main-loop
  cache write has passed: one hour or five minutes, as the reply reported it. A session that wrote
  no cache shows no row. (handily-s6fav)
