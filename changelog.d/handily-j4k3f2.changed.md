- **The approve wildcard check reads URLs.** A `*`, a glob bracket or a percent-encoded `*` in
  the path or the fragment of a URL now makes `task_assign` refuse the approve command. Only the
  query of a URL, from `?` to `#`, is still left out of the check. (handily-j4k3f2)
