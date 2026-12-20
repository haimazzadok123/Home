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
1. **[2026-12-01] Cloud sessions are ephemeral: anything outside the repo (~/.claude, ~/.config) is lost**
   Do instead: install skills into `.agents/skills/<name>` with a symlink in `.claude/skills/`, and commit them.

## Domain Behavior Guardrails
1. **[2026-12-20] Full-screen touch games: a global `touchmove` preventDefault also kills scrolling in menus**
   Do instead: skip preventDefault when the target is inside the overlay, give overlays `touch-action:pan-y`, and check the menu at iPhone SE height.

## User Directives
