#!/bin/sh
# Claude Code status line script
input=$(cat)

# Extract fields
model=$(echo "$input" | jq -r '.model.display_name // "Claude"')
cwd=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // ""')
dir=$(basename "$cwd")
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty')
session_name=$(echo "$input" | jq -r '.session_name // empty')

# Build status line with ANSI colors
# Format: model | dir [session] ctx:XX%
printf '\033[36m%s\033[0m' "$model"
printf ' \033[90m|\033[0m \033[33m%s\033[0m' "$dir"

if [ -n "$session_name" ]; then
  printf ' \033[35m[%s]\033[0m' "$session_name"
fi

if [ -n "$used" ]; then
  used_int=$(printf '%.0f' "$used")
  if [ "$used_int" -ge 80 ]; then
    printf ' \033[31mctx:%d%%\033[0m' "$used_int"
  elif [ "$used_int" -ge 50 ]; then
    printf ' \033[33mctx:%d%%\033[0m' "$used_int"
  else
    printf ' \033[32mctx:%d%%\033[0m' "$used_int"
  fi
fi

# Rate limits (Claude.ai subscribers only - shown when available)
five=$(echo "$input" | jq -r '.rate_limits.five_hour.used_percentage // empty')
week=$(echo "$input" | jq -r '.rate_limits.seven_day.used_percentage // empty')
if [ -n "$five" ] || [ -n "$week" ]; then
  printf ' \033[90m|\033[0m'
  [ -n "$five" ] && printf ' \033[90m5h:%s%%\033[0m' "$(printf '%.0f' "$five")"
  [ -n "$week" ] && printf ' \033[90m7d:%s%%\033[0m' "$(printf '%.0f' "$week")"
fi
