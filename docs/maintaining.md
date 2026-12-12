# Maintain handily

This page is for the maintainer. It gives the release steps, the CI workflows and the pinned
versions. [CONTRIBUTING.md](../CONTRIBUTING.md) gives the setup and the gates for a change.

## Supported Claude Code version

The mods support only the latest Claude Code. CI pins one Claude Code version. When a new Claude
Code version comes out, move the pin to it and fix each mod that breaks. Do not keep a
fallback for an older version.

## Versions

Each mod has its own version, in `mods/<name>/.claude-plugin/plugin.json`. The marketplace file
pins each mod at its latest release tag. Its entry has a `git-subdir` source that names the tag
as `ref` and the commit of the tag as `sha`. So a fresh install gets each mod at the commit of
its release tag. A merge into `main` reaches no user until the mod is released and pinned.
Claude Code offers users an update only when the `version` of a mod changes. Release only a mod
that changed, and do not change the version of another mod.

A pinned entry has no `version` field. `claude plugin tag` refuses a release with
`Version mismatch` when the entry has a version that differs from `plugin.json`. A new mod has
no entry until its first release. `npm run marketplace` leaves it out and prints a note.
At the commit of its first release tag, `npm run marketplace` and `npm run validate` also leave
it out and print a note that names the pin command, so the release workflow passes on that tag.
On a later commit, or when the mod has an earlier release tag, a released mod with no entry
fails validate by name.

The `handily` mod is the bundle. Its `plugin.json` lists every other mod under `dependencies`,
and `/handily` reads that list. When you add a mod to the bundle or remove one, change that list
and release a new version of `handily`. A release of another mod alone does not change the
version of the bundle.

This repository does not use `basicly release`, because it writes a basicly version file and
one tag for the whole repository.

## Release a mod

The release takes two commits: the release commit, then the pin commit. The pin cannot go in
the release commit, because the pin names the commit of the tag, and the tag points at the
release commit.

1. Choose the new version with [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Set
   it as `version` in `mods/<name>/.claude-plugin/plugin.json`. Do not change the marketplace
   file. Its entry still pins the previous tag, and `npm run marketplace` keeps that pin.
2. Fold the changelog by hand. In `CHANGELOG.md`, add a dated section below
   `## [Unreleased]`:

   ```markdown
   ## <name> <version> - <YYYY-MM-DD>
   ```

3. Move the text of each `changelog.d/<id>.<category>.md` file of the mod into that section.
   Put it under the `###` heading of its category: `Added`, `Changed`, `Deprecated`, `Removed`,
   `Fixed` or `Security`. Then delete those fragment files.
   [changelog.d/README.md](../changelog.d/README.md) gives the fragment format.
4. Commit the version, the changelog and the deleted fragments in one release commit, in a
   lane of its own. The subject starts with `chore(release)`, because the changelog gate refuses
   an edit of `CHANGELOG.md` in any other commit. The subject names a record id. Put the version
   in the body, because the hook refuses a dot in the subject.
5. Push the lane and open a pull request with the release commit as its head. Wait until
   `basicly-gates` is green on that exact commit. This run replaces a local `npm run check`.
   Then fast-forward `main` to the release commit and push `main`.
6. Create the tag on the release commit, after it is on `origin/main`. The command validates the
   mod first. It refuses a dirty tree, an existing tag, and a marketplace entry with a version
   that differs from `plugin.json`.

   ```sh
   claude plugin tag mods/<name> --dry-run
   claude plugin tag mods/<name>
   ```

7. Push the tag alone. The tag has the format `<name>--v<version>`, such as
   `handily-board--v0.2.0`. Push each tag in its own `git push`. GitHub starts no workflow when
   one push carries more than three tags. The push starts `release.yml`.

   ```sh
   git push origin refs/tags/<name>--v<version>
   ```

8. Pin the mod at the new tag in a second lane, and commit `.claude-plugin/marketplace.json`
   alone in the pin commit. The command writes the tag and the commit of the tag into the entry
   of the mod. At the first release of a mod, the command adds its entry. The subject names the
   record id of the release. Deliver the pin commit through its own pull request with a green
   `basicly-gates` run, then fast-forward and push `main`.

   ```sh
   npm run marketplace -- --pin <name>
   ```

## Measure the diagram hint

When the diagram hint of reply-view changes, measure its token cost again:

```sh
npm run hint-cost
```

It runs `claude -p` three times with a scratch mod that passes the prompt on and three times with
one that adds the hint, and prints the input tokens of each run, both medians and the difference.
Record the new count and its date in the reply-view README.

## Live checks

A live check runs one prompt in a real Claude Code session with a mod and keeps the screen:

```sh
npm run live -- --mods DIR --columns 40 --prompt TEXT --out FILE [--settings JSON] [--timeout-s N] [--turn-timeout-s N]
```

1. The script makes a new scratch folder and starts `claude --plugin-dir DIR` in a work folder
   inside it. The session runs on a private tmux server with the given columns and 50 rows.
2. It answers Yes to the folder trust prompt only when the prompt names its own work folder.
3. It waits for the input line, types the prompt and waits for the line that reports the end of
   the turn.
4. It writes the screen with colour to `--out` and prints the plain text.
5. It kills its own tmux server and removes its scratch folder on every exit, also on Ctrl+C.

The script sends no key to any other prompt, such as a permission prompt, a question or the
trust prompt of another folder. It writes the screen, names the prompt and exits with status 1.
When a wait passes its limit, it writes the last screen, names the wait and exits with status 1.
`--timeout-s` is the limit of the wait for the input line (180 seconds by default).
`--turn-timeout-s` is the limit of the wait for the end of the turn (the `--timeout-s` value by
default). Give the mods as a copy made with `git archive`, so that the
session writes nothing into the repository.

Live check results:

- 2026-12-12, Claude Code 2.1.346, the released mods installed from the marketplace (handily 0.12.0,
  handily-board 0.73.0, handily-filetree 0.16.1, handily-item-toasts 0.8.0, handily-quiet-items
  0.5.0, handily-reply-view 0.39.1, handily-simple-view 0.18.0, handily-tests 0.2.2,
  handily-workitems 0.9.3), at 120 and 40 columns: the board pane, a Bash row and a reply table
  drew. The grep for skipped or failed hook lines counted 0 in both screens and in the debug log.
  No defect. (handily-mhbab4)

## Test time gate on a developer machine

The "Test time limit" section of [CONTRIBUTING.md](../CONTRIBUTING.md) gives the rule of the test
time gate: the run alone of a test over a third, the `NOTE`, the `WARN` and the count file in the
git common directory.

## CI

| Workflow | Starts on | What it does |
| --- | --- | --- |
| `.github/workflows/basicly-gates.yml` | A push or a pull request to `main` that changes more than the tracker ledger | Checks the commit messages and runs the basicly drift checks. One job runs the checks of `basicly verify --mode full` step by step on a checkout with the full history and all tags, so that validate can read each release tag, with the mod tests split out: `node scripts/mods.mjs test --shard <n>/<count>` runs a share of the mod test files in each of 8 parallel jobs on the pinned Claude Code for a pull request or a push, and in 8 more jobs on the newest Claude Code for the 4-hourly schedule and a manual run, balanced by the test file times in `scripts/test-times.json` that `node scripts/mods.mjs test-times <log>...` writes from the job logs, and `node scripts/mods.mjs test-scripts` runs the scripts tests |
| `.github/workflows/release.yml` | A pushed tag that matches `*--v*` | Checks that the tag and `plugin.json` agree and that the marketplace file is generated, checks the tag with `claude plugin tag`, runs the tasks of `npm run check` on a checkout with all tags, with the mod tests in 4 parallel shard jobs, then publishes a GitHub release with the notes of the `CHANGELOG.md` section of the version |

A schedule, cron `17 */4 * * *`, asks GitHub to start `basicly-gates` every 4 hours with only
the newest Claude Code jobs. GitHub runs a schedule best effort: from 2026-11-21 to 2026-11-25 it
started about 2.5 scheduled runs a day (measured with `gh run list --event schedule`). When a
scheduled run fails, the job `report-break` opens the issue `Claude Code VERSION breaks handily`,
or comments on it when it is open, with the failed jobs and the run link.
`scripts/workflows.test.mjs` runs the script of that job with a stub `gh` and checks the search
and the create or comment arguments.

## Pinned versions

| Tool | Version | Where it is pinned |
| --- | --- | --- |
| Claude Code CLI | See the workflow files | `.github/workflows/basicly-gates.yml` and `.github/workflows/release.yml` |
| basicly | v0.23.1 | `.github/workflows/basicly-gates.yml`, `.vscode/tasks.json` and the setup command in [CONTRIBUTING.md](../CONTRIBUTING.md) |
| Node.js | 24 | `node-version` in both workflows |
| npm dev dependencies | exact versions | `package.json` and `package-lock.json` |
