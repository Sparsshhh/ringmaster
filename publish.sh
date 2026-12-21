#!/usr/bin/env bash
# Publish The Ringmaster to your GitHub repo.
#
#   ./publish.sh                      commit everything and push to main
#   ./publish.sh "my commit message"  same, with your own message
#
# Safe by design: it never force-pushes, never rewrites history, and stops with
# a clear message if anything looks wrong. Run it from the project folder.
#
# Optional environment overrides:
#   REPO_URL   remote to push to   (default below)
#   BRANCH     branch name         (default: main)
#   GIT_NAME / GIT_EMAIL           identity for the commits (asked once if unset)

set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/Sparsshhh/Claude-Productivity-Whip.git}"
BRANCH="${BRANCH:-main}"
MESSAGE="${1:-The Ringmaster: a desktop companion that whips Claude Code}"

say()  { printf '\n\033[1m▶ %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

cd "$(dirname "$0")"
[ -f package.json ] && grep -q '"name": "the-don"' package.json || fail "Run this from the project folder (the one containing package.json)."
command -v git >/dev/null || fail "git is not installed. On a Mac run: xcode-select --install"

# ---------------------------------------------------------------- safety scan
say "Checking for secrets and personal files"
PATTERN='(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
if grep -rIlE "$PATTERN" --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=release --exclude-dir=.git . 2>/dev/null | grep -q .; then
  grep -rIlE "$PATTERN" --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=release --exclude-dir=.git . | sed 's/^/   /'
  fail "These files look like they contain a secret. Remove it and run again."
fi
for f in .env .env.local settings.json; do
  [ -e "$f" ] && fail "Found $f in the project folder. Move it out first; it should not be published."
done
echo "   clean"

# ---------------------------------------------------------------- repository
if [ ! -d .git ]; then
  say "Creating the git repository"
  git init -q -b "$BRANCH"
fi
git checkout -q -B "$BRANCH" 2>/dev/null || true

# Commit identity: use what's configured, else ask once (so your work email isn't used by accident).
NAME="${GIT_NAME:-$(git config user.name || true)}"
EMAIL="${GIT_EMAIL:-$(git config user.email || true)}"
if [ -z "$NAME" ]; then read -r -p "Your name for the commits: " NAME; fi
if [ -z "$EMAIL" ]; then read -r -p "Your PERSONAL email for the commits: " EMAIL; fi
[ -n "$NAME" ] && [ -n "$EMAIL" ] || fail "A name and email are required."
git config user.name "$NAME"
git config user.email "$EMAIL"
echo "   committing as: $NAME <$EMAIL>"
case "$EMAIL" in
  *@osfin.ai) printf '\033[33m   ⚠ That looks like a work address. Press Ctrl+C to stop, or Enter to continue: \033[0m'; read -r _ ;;
esac

say "Committing"
git add -A
if git diff --cached --quiet; then
  echo "   nothing new to commit"
else
  git commit -q -m "$MESSAGE"
  echo "   committed: $(git log -1 --format='%h %s')"
fi
git rev-parse HEAD >/dev/null 2>&1 || fail "There is nothing to commit."

# ---------------------------------------------------------------- remote
say "Connecting to $REPO_URL"
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

say "Checking what's already in the repo"
if REMOTE_HEAD="$(git ls-remote --heads origin "$BRANCH" 2>/dev/null)"; then
  :
else
  fail "Couldn't reach $REPO_URL. Check the address and that you're signed in to the right GitHub account (run 'gh auth login' or use a personal access token as the password)."
fi

if [ -n "$REMOTE_HEAD" ]; then
  echo "   the repo already has commits on '$BRANCH'; merging them in first (nothing is overwritten)"
  git fetch -q origin "$BRANCH"
  if ! git merge -q --allow-unrelated-histories --no-edit "origin/$BRANCH" 2>/dev/null; then
    # Typical case: GitHub created a README/LICENSE. Keep OUR versions of those and finish the merge.
    CONFLICTS="$(git diff --name-only --diff-filter=U)"
    OTHER="$(printf '%s\n' "$CONFLICTS" | grep -vE '^(README\.md|LICENSE|\.gitignore)$' || true)"
    if [ -n "$OTHER" ]; then
      git merge --abort || true
      fail "The repo has different content that conflicts with this project:
$OTHER
Nothing was pushed. Tell me what's in the repo and I'll help merge it."
    fi
    for f in $CONFLICTS; do git checkout --ours -- "$f"; git add "$f"; done
    git commit -q --no-edit
    echo "   kept this project's $(echo $CONFLICTS | tr '\n' ' ')"
  fi
fi

# ---------------------------------------------------------------- push
say "Pushing"
git push -u origin "$BRANCH" || fail "The push was rejected. If it asked for a password, use a personal access token (GitHub → Settings → Developer settings → Tokens, scope: repo), or run 'gh auth login' first."

URL="${REPO_URL%.git}"
printf '\n\033[32m✔ Done. Your code is at %s\033[0m\n' "$URL"
