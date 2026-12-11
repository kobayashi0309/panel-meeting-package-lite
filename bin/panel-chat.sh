#!/bin/bash
# Web-AI panel chat via a dedicated Chrome profile on your PC.
# Ensures the dedicated Chrome + SSH tunnel, then delegates to
# panel-chat-cdp.mjs. Tabs are never closed by the driver.
#
# Before use, replace the placeholders below with your own values:
#   [PLACEHOLDER_SSH_KEY]   path to your SSH private key
#   [PLACEHOLDER_TASK_NAME] scheduled-task name that launches your dedicated Chrome
#   [PLACEHOLDER_SSH_USER]  SSH user on the PC
#   [PLACEHOLDER_PC_HOST]   host / address of the PC (e.g. its tailnet name or IP)
# If your SSH route needs a proxy, add your own ProxyCommand option.
#
# Usage: panel-chat.sh --list
#        panel-chat.sh <service> --check
#        panel-chat.sh <service> --message "text" [--url <conversationUrl>] [--timeout sec]
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"
BUN="$(command -v bun || command -v node)"

SSH_KEY="[PLACEHOLDER_SSH_KEY]"
SSH_TARGET="[PLACEHOLDER_SSH_USER]@[PLACEHOLDER_PC_HOST]"
TASK_NAME="[PLACEHOLDER_TASK_NAME]"

tunnel_up() { curl -s -m 3 http://127.0.0.1:9223/json/version >/dev/null 2>&1; }

if ! tunnel_up; then
  ssh -i "$SSH_KEY" "$SSH_TARGET" "powershell -NoProfile -Command \"if (-not (Get-NetTCPConnection -LocalPort 9223 -State Listen -ErrorAction SilentlyContinue)) { Start-ScheduledTask -TaskName '$TASK_NAME' }\"" >/dev/null 2>&1
  nohup ssh -N -L 9223:127.0.0.1:9223 \
    -i "$SSH_KEY" \
    -o ExitOnForwardFailure=yes -o ServerAliveInterval=60 \
    "$SSH_TARGET" >/dev/null 2>&1 &
  for _ in $(seq 1 30); do tunnel_up && break; sleep 2; done
fi
exec "$BUN" "$TOOLS/panel-chat-cdp.mjs" "$@"
