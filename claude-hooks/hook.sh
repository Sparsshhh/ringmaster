#!/bin/sh
# THE DON — Claude Code hook relay.
#
# Claude Code runs this for each hook event and pipes the event JSON to stdin.
# We keep ONLY small metadata (event name, session id, project folder name,
# tool name, notification type, ...) and pass it to The Don over a local Unix
# socket. Prompts, file contents, shell commands and tool output never leave
# this script.
#
# Safety contract (do not break):
#   * prints NOTHING (stdout of some hooks is fed back to Claude)
#   * ALWAYS exits 0 (non-zero exits can block or alter Claude Code)
#   * returns in ~1 ms when The Don isn't running; never waits more than ~1 s

SOCK="${THE_DON_SOCK:-$HOME/.the-don/don.sock}"

if [ ! -S "$SOCK" ]; then
  cat >/dev/null 2>&1
  exit 0
fi

# The Claude Code process id lets The Don notice a session that dies without
# SessionEnd. Hooks run via `sh -c`, which may or may not exec us.
CPID=$PPID
set -- $(ps -o ppid= -o comm= -p "$CPID" 2>/dev/null)
case "${2##*/}" in
  sh|bash|dash|zsh|-sh|-bash|-zsh) [ -n "$1" ] && CPID=$1 ;;
esac

FILTER='{hook_event_name, session_id,
  project: ((.cwd // "") | tostring | split("/") | last),
  transcript_path, tool_name, tool_use_id, notification_type, source, reason, trigger,
  is_interrupt, has_error: (if .error == null then null else true end)}
  | with_entries(select(.value != null and .value != ""))'

if command -v jq >/dev/null 2>&1; then
  BODY=$(jq -c "$FILTER" 2>/dev/null)
elif command -v node >/dev/null 2>&1 && [ -f "$HOME/.the-don/filter.cjs" ]; then
  BODY=$(node "$HOME/.the-don/filter.cjs" 2>/dev/null)
else
  # No safe way to filter: send nothing rather than the raw payload.
  cat >/dev/null 2>&1
  exit 0
fi

[ -n "$BODY" ] || exit 0

printf '%s' "$BODY" | curl -s -o /dev/null --max-time 1 --connect-timeout 0.3 \
  --unix-socket "$SOCK" \
  -H "Content-Type: application/json" \
  -H "X-Don-Pid: $CPID" \
  --data-binary @- \
  http://don/event >/dev/null 2>&1

exit 0
