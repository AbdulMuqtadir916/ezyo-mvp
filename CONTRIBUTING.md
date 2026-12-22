# Contributing

## Branches

- `main` is production. Never push to it directly.
- Branch per issue: `<type>/<issue-number>-<short-slug>`, for example `feat/12-tree-api` or `fix/30-push-ios`.
- Types: `feat`, `fix`, `setup`, `docs`.

## Pull requests

- One issue per pull request where possible.
- Every pull request body contains `Closes #N` for the issue it finishes.
- Keep the Vercel preview link in the PR and test on a 390px phone screen.
- Database changes come as a new SQL migration file; never edit an applied one.
- abdul (@AbdulMuqtadir916) reviews and approves every pull request.

## AI coding agents

- Claude Code and Codex both follow [AGENTS.md](AGENTS.md). Codex reads it directly; Claude Code loads it through `CLAUDE.md`.
- Start the agent in the root of the repo, on the latest `main`, and give it one issue, for example: "Work on issue #10. Read AGENTS.md first and show me your plan."
- Read the whole diff before you open the pull request. You own the code your agent writes.
- To change a rule for everyone, change `AGENTS.md` in a pull request. Keep it under 200 lines, and do not add rules to `CLAUDE.md`.

## Issues

- Each issue has one assignee, one `area:` label, one `type:` label and a milestone.
- Bugs found in testing: `type:bug`, with steps, phone model and the expected result.
- Move the issue forward by opening a PR; it closes when the PR merges.

## Source of truth

The two specs in `docs/source/` decide catalogue, variants, orders, delivery and staff permissions. Decisions on top of them are in `docs/decisions/`. If code and docs disagree, raise it in the issue before changing either.
