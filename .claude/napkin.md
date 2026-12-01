# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-01] Default branch is `claude/travel-route-planner-poi-xs399b`, not `main`; pushing it redeploys the live Pages site**
   Do instead: open PRs against that branch, and confirm with the user before merging.
2. **[2026-12-01] Force-push is blocked after a squash-merged PR**
   Do instead: commit on the work branch, `git merge` the default branch in, push normally.

## Shell & Command Reliability
1. **[2026-12-01] Merging does not update the push server; it lives on Cloudflare**
   Do instead: compare live bindings/cron (API `workers/scripts/home-flash-push/settings`, `/schedules`) with `push-worker/wrangler.toml`, then from `push-worker/` run `CLOUDFLARE_API_TOKEN=dummy CLOUDFLARE_ACCOUNT_ID=<from /accounts> npx wrangler@4 deploy` (the proxy injects the real token).
2. **[2026-12-01] Cloud sessions are ephemeral: anything outside the repo (~/.claude, ~/.config) is lost**
   Do instead: install skills into `.agents/skills/<name>` with a symlink in `.claude/skills/`, and commit them.

## Domain Behavior Guardrails
1. **[2026-12-01] parks.org.il is blocked from cloud sessions; the Achziv agent (branch `claude/achziv-availability-agent-962ine`, PR #1 closed) was never calibrated**
   Do instead: calibrate its selectors from a real page (a manual Actions run's debug/ artifacts, kept 14 days, or the user's machine) before reopening.

## User Directives
