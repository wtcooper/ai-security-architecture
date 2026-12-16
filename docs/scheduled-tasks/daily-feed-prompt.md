# The daily feed's scheduled-task prompt

This is the prompt stored in the **AI security daily** scheduled task, copied verbatim as of
15 December 2026 (the task was last edited on 26 November 2026). It contains no secrets: the
only names in it are this repository's own. How the task is set up, and how to adapt this prompt
for your own feed, is in [daily-feed.md](daily-feed.md).

The prompt is deliberately short. It names the repository, says how to deliver (push to `main`,
no pull request), and lists the order of the run; everything about *what* to collect and *how*
to judge it lives in the skill it points to,
[`.claude/skills/ai-security-daily/SKILL.md`](../../.claude/skills/ai-security-daily/SKILL.md).
So changes to the feed's behaviour, such as preferring the vendor's announcement over a raw
changelog as an item's link (December 2026), are made in the skill and its references, and this
prompt does not change.

```text
Daily run of the AI Security Architecture site's daily feed, repository wtcooper/ai-security-architecture, which is checked out in this session. The site owner set up this scheduled task and asked that each run commit and push straight to the `main` branch, which deploys the site through GitHub Pages. Do not open a pull request.

Follow `.claude/skills/ai-security-daily/SKILL.md` exactly. Its order is fixed and is the owner's standing instruction:
1. **Get the code:** `git checkout main && git pull origin main`; `npm ci` if `node_modules` is missing; `npm run data`.
2. **Act on owner decisions** in `data/feed/decisions.yaml`, and on watch items that are due.
3. **Sweep** the last seven days across the six kinds and the skill's sources: Microsoft, Google Cloud and AWS included, with Hacker News and the Wiz blog as leads, and a budget of about 40 searches. Read every lead you keep. Draft weighted items, with `added` set to today, stories, today's day overview and this week's overview, and the site changes the skill allows.
4. **Run `feed-lint`.**
5. **Independent verification.** Start the verifier subagent with the Agent tool in the foreground and wait for it to finish. It gets only the `verify-brief` output and the checklist. Fix or drop every finding. Nothing unverified is published; `verify-brief --gate` must pass. If the verifier cannot run, publish only the log, saying so.
6. **Log, then check.** Write the log, then run `npm run data`, `npm test` and `npm run build`, which must all pass.
7. **Commit and push to main.** If the push is rejected because main moved: `git pull --rebase origin main`, then `npm run data`, test, and push again. Never force-push.
8. **Write the digest last,** in the skill's format, reporting only verified items. It ends with the numbered "Waiting for you" proposals and the line on how to approve or decline them by replying in this session. The owner reads it as an email and a phone notification.

If the owner replies in this session with approve or decline lines, carry them out under the same rules: the verifier gate, build, test, push.
```

## A template to adapt

The same prompt with the parts you will change in angle brackets. Keep the shape: where the code
is, how to deliver, a pointer to your skill, the fixed order, and what to do with replies.

```text
Daily run of <your site or report>'s daily feed, repository <owner>/<repo>, which is checked out in this session. The owner set up this scheduled task and asked that each run <commit and push straight to `main`, which deploys the site | open one pull request for review>.

Follow `.claude/skills/<your-skill>/SKILL.md` exactly. Its order is fixed and is the owner's standing instruction:
1. **Get the code:** `git checkout main && git pull origin main`; <install dependencies if missing>; <any build step your checks read>.
2. **Act on owner decisions** in <your decisions file>, and on watch items that are due.
3. **Sweep** the last <N> days across <your topics> and the skill's sources, with <aggregators> as leads only, and a budget of about <N> searches. Read every lead you keep. Draft items with `added` set to today, and today's overview.
4. **Run <your lint script>.**
5. **Independent verification.** Start the verifier subagent with the Agent tool in the foreground and wait for it to finish. It gets only <your brief> and the checklist. Fix or drop every finding. Nothing unverified is published. If the verifier cannot run, publish only the log, saying so.
6. **Log, then check.** Write the log, then run <your data, test and build commands>, which must all pass.
7. **Commit and push.** If the push is rejected because the branch moved: pull with rebase, rebuild, test, and push again. Never force-push.
8. **Write the digest last,** reporting only verified items, ending with the numbered proposals and how to approve or decline them by replying in this session.

If the owner replies in this session with approve or decline lines, carry them out under the same rules.
```
