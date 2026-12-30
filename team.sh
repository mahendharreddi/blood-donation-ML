#!/bin/bash
# Run in a second terminal on the Pulse host. No persistent forwarding rule.
set -eu
cd "$(dirname "$0")"
if command -v tailscale >/dev/null; then
  ts=$(command -v tailscale)
elif test -x /Applications/Tailscale.app/Contents/MacOS/Tailscale; then
  ts=/Applications/Tailscale.app/Contents/MacOS/Tailscale
else
  echo "Install and sign in to Tailscale on both computers first. See GUIDE.md."
  exit 1
fi
if ! test -f .local/db/postmaster.pid || ! curl --noproxy '*' --max-time 5 -fsS http://127.0.0.1:8000/openapi.json | grep -q '"/api/organizations"'; then
  echo "Run bash local.sh in this project's first terminal and wait for startup."
  exit 1
fi
"$ts" status >/dev/null || { echo 'Open Tailscale and connect first.'; exit 1; }
echo "Use the private HTTPS address below. Press Ctrl+C here before stopping Pulse."
exec "$ts" serve http://127.0.0.1:8000
