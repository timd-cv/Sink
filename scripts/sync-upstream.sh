#!/usr/bin/env bash
# Sync this fork with upstream (miantiao-me/Sink).
# Creates a backup branch, fetches upstream, attempts merge. Prints next steps
# for conflict resolution. Never force-pushes, never touches master destructively.

set -euo pipefail

UPSTREAM_REPO="https://github.com/miantiao-me/Sink.git"
UPSTREAM_BRANCH="master"
TARGET_BRANCH="master"
DATE=$(date -u +%Y-%m-%d)

if [ -n "$(git status --porcelain)" ]; then
  echo "error: working tree is dirty. Commit or stash changes first." >&2
  exit 1
fi

if ! git remote | grep -q '^upstream$'; then
  echo "==> Adding upstream remote"
  git remote add upstream "$UPSTREAM_REPO"
fi

echo "==> Fetching upstream"
git fetch upstream "$UPSTREAM_BRANCH"

BEHIND=$(git rev-list --count "${TARGET_BRANCH}..upstream/${UPSTREAM_BRANCH}")
if [ "$BEHIND" -eq 0 ]; then
  echo "==> Already up to date with upstream."
  exit 0
fi

echo "==> ${BEHIND} new upstream commits"

BACKUP="pre-upstream-merge-${DATE}"
if ! git rev-parse --verify --quiet "$BACKUP" >/dev/null; then
  echo "==> Creating backup branch $BACKUP at current $TARGET_BRANCH"
  git branch "$BACKUP" "$TARGET_BRANCH"
fi

SYNC_BRANCH="sync/upstream-${DATE}"
echo "==> Checking out sync branch $SYNC_BRANCH"
git checkout -B "$SYNC_BRANCH" "$TARGET_BRANCH"

echo "==> Merging upstream/${UPSTREAM_BRANCH}"
if git merge --no-ff --no-edit "upstream/${UPSTREAM_BRANCH}"; then
  echo ""
  echo "Clean merge. Next steps:"
  echo "  1. pnpm install && pnpm build   # verify it builds"
  echo "  2. git push -u origin $SYNC_BRANCH"
  echo "  3. gh pr create --base $TARGET_BRANCH --head $SYNC_BRANCH"
else
  echo ""
  echo "Merge conflicts. Conflicted files:"
  git diff --name-only --diff-filter=U | sed 's/^/  /'
  echo ""
  echo "Resolve, then:"
  echo "  git add <files> && git commit"
  echo "  pnpm install && pnpm build   # verify it builds"
  echo "  git push -u origin $SYNC_BRANCH"
  echo "  gh pr create --base $TARGET_BRANCH --head $SYNC_BRANCH"
  echo ""
  echo "To abort: git merge --abort && git checkout $TARGET_BRANCH && git branch -D $SYNC_BRANCH"
fi
