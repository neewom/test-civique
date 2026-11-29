#!/bin/sh
# Netlify "ignore" command (netlify.toml): exit 0 skips the build, any other code builds.
# Skips the deploy (preview or production) when the change since the last build only touches
# documentation and agent files, which are not part of the site.
# Always builds when there is nothing to compare (first build, retry of the same commit) or when
# git cannot compare (commit missing from the clone: git exits with 128).
if [ -z "$CACHED_COMMIT_REF" ] || [ "$CACHED_COMMIT_REF" = "$COMMIT_REF" ]; then
  exit 1
fi
git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- . \
  ':(exclude)docs' \
  ':(exclude)AGENTS.md' \
  ':(exclude)CLAUDE.md' \
  ':(exclude).claude' \
  ':(exclude)graphify-out'
