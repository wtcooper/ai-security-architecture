# How the daily feed runs: a scheduled Claude Code task

The site's [daily feed](https://wtcooper.github.io/ai-security-architecture/feed/) is written
every morning by a **scheduled task** in Claude Code on the web: a cloud session that starts on a
cron schedule, checks out this repository, runs the `ai-security-daily` skill, pushes to `main`
and sends the owner a digest. This page records how it was set up so you can build the same thing
for your own feed. The prompt it runs is copied, with a fill-in template, in
[daily-feed-prompt.md](daily-feed-prompt.md).

## The pieces

| Piece | Where | What it does |
| --- | --- | --- |
| Scheduled task | Claude Code on the web, named **AI security daily** | Starts a fresh cloud session at 5:30 AM New York time every day and gives it the prompt |
| Prompt | [daily-feed-prompt.md](daily-feed-prompt.md) | Short: names the repository, says to push to `main`, and lists the run's fixed order, pointing at the skill for everything else |
| Skill | [`.claude/skills/ai-security-daily/`](../../.claude/skills/ai-security-daily/SKILL.md) | The real instructions: what to look for, the bar an item must meet, how to write it, the gate, the log and the digest |
| Skill references | `.claude/skills/ai-security-daily/references/` | `sources.md` (where to look), `bar.md` and `feed-kinds.md` (what qualifies and how it is written), `gate.md` and `verification.md` (the verifier), `site-updates.md` (what a run may change), `digest.md` (the message format) |
| Skill scripts | `.claude/skills/ai-security-daily/scripts/` | `daily-index.mjs` (date, window, what is already filed, the digest skeleton), `feed-lint.mjs` (deterministic checks), `verify-brief.mjs` (the verifier's brief and the publish gate) |
| Incident lane | [`.claude/skills/incident-research/`](../../.claude/skills/incident-research/SKILL.md) | Its "Daily run" section is the incidents half of the sweep, sharing the run's log and gate |
| Data | `data/feed/` | `<YYYY-MM>.yaml` items, `stories.yaml`, `overviews.yaml`, `decisions.yaml` (the owner's approvals and declines) |
| Log | `docs/research/daily/<Monday>.md` | One file a week, one section per run: searches, what was added, applied, proposed, turned down and the verifier's findings |
| Deploy | [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) | Every push to `main` builds and publishes the site to GitHub Pages, so the run's push is the release |

## The schedule and settings

| Setting | Value |
| --- | --- |
| Name | AI security daily |
| Schedule | `CRON_TZ=America/New_York 30 5 * * *`: every day at 5:30 AM Eastern, so the feed and the digest are ready before the working day |
| Repository | `wtcooper/ai-security-architecture`, checked out fresh each run |
| Branch it pushes | `main`, directly, with no pull request. The verifier gate, lint, tests and build stand in for review |
| Environment | A personal cloud environment with unrestricted network access, so the run can read any vendor's, agency's or researcher's page. No setup script and no environment variables are needed: the run installs with `npm ci` itself |
| Permission mode | Auto, so the run proceeds without approval prompts |
| Model | The default (it ran on Claude Opus 5.5 in December 2026) |
| Notifications | Push and email, so the digest (the run's last message) arrives as an email and a phone notification |
| Session | A new session each run; the owner can reply in that session to act on the digest's proposals |

## How it was created

The task was made from a Claude Code session on the web, by asking Claude to create a scheduled
task with this prompt, repository and schedule. You can do the same, or create it yourself in
Claude Code on the web: pick the repository and the environment, paste the prompt and set the
schedule. See the [Claude Code on the web docs](https://code.claude.com/docs/en/claude-code-on-the-web)
for the current steps.

It was built in this order, and the order is worth copying:

1. **Write the skill first and run it by hand.** The early runs failed in specific ways (two
   events merged into one item, wrong versions, a tool that was not new, inferences stated as
   facts, leads never read). Each failure became a rule in the skill, a check in `feed-lint`, or
   a question for the verifier. The skill's opening section lists them.
2. **Make the checks deterministic where you can.** `feed-lint.mjs` catches what a script can:
   duplicates, length limits, missing fields, raw-file links, too many headlines, a missing
   overview. The run must be lint-clean before verification starts.
3. **Add an independent verifier.** The run starts a fresh subagent that sees only a brief of
   the diff (`verify-brief.mjs`) and the checklist, never the drafter's notes, opens every
   source and returns findings as JSON. `verify-brief --gate` refuses to pass while any finding
   is unresolved, so nothing unverified is committed.
4. **Only then schedule it,** with a short prompt that points at the skill. Changing the feed's
   behaviour later means editing the skill, which is versioned and reviewed in this repository,
   not the stored prompt. For example, the December 2026 change to link the vendor's readable
   announcement rather than a raw changelog
   ([commit `0f55fa7`](https://github.com/wtcooper/ai-security-architecture/commit/0f55fa7))
   touched only the skill, its sources reference and `feed-lint`.

## What a run does

1. Pulls `main`, installs if needed, compiles the data, and prints the date, the seven-day window
   and what is already on file (`daily-index.mjs`). The base commit is noted for the digest.
2. Carries out the owner's decisions from `data/feed/decisions.yaml` and rechecks watch items.
3. Sweeps about 40 searches across six kinds (incidents, product updates, security tools,
   launches, guidance, research), with dates in every query. Aggregators such as Hacker News are
   leads only; every item cites the primary source, which the run reads that day.
4. Drafts weighted items, stories, today's and this week's overviews, and the small site changes
   the skill allows (settings rows, up to three security tools). Bigger changes are proposed.
5. Lints, verifies with the subagent, fixes or drops every finding, and passes the gate.
6. Writes its section of the week's log, runs `npm run data`, `npm test` and the build.
7. Commits and pushes to `main`, which deploys. If `main` moved, it rebases and tests again;
   it never force-pushes.
8. Ends with the digest: the day's overview, headlines and notables with links, what changed on
   the site, numbered proposals and any problems.

The owner replies in that session ("approve 2, decline 3") and the session carries the replies
out under the same gate, recording each decision in `data/feed/decisions.yaml`.

## Adapting it for your own feed

- **Start from the template** in [daily-feed-prompt.md](daily-feed-prompt.md). Keep the prompt
  short and put the judgement in a skill in your repository, so it is versioned and reviewable.
- **Pick your topics and sources.** Replace the six kinds and `references/sources.md` with your
  own. Keep the rule that aggregators are leads and the cited source is primary.
- **Set a search budget** that fits your subject and the time you want a run to take.
- **Decide how it delivers.** Pushing to `main` suits a site whose own checks are strong. If you
  want a person in the loop, have the prompt open one pull request instead, and drop the reply
  handling.
- **Keep the gate.** A lint script and an independent verifier that sees only the diff are what
  keep a daily, unattended writer honest. If your session has no subagent tool, the skill's
  fallback is a separate self-check pass, reported as not independent.
- **Write a log in the repository.** It is how the next run knows what was turned down or could
  not be loaded, and how you audit the feed later.
- **Choose a time zone in the cron.** `CRON_TZ=<zone>` before the five fields keeps the run at
  the same local time across daylight-saving changes.
- **Turn on notifications** if the run's last message is meant to be read: it is the digest.
- **Keep secrets out of the prompt.** Put tokens in the environment's settings, never in the
  stored prompt or the skill.
