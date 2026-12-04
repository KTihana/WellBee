#!/bin/zsh
# WellBee launchd jobs (docs/stable.md). Phase 2 / cutover only.
#   ops/launchd/install.sh stable      install + start com.wellbee.stable (needs 3000/3443 free: stop the old dev server first)
#   ops/launchd/install.sh dev         install com.wellbee.dev (optional; not started at login)
#   ops/launchd/install.sh remove stable|dev   stop + uninstall (the files in the repo stay)
#   ops/launchd/install.sh status
set -eu
HERE=${0:A:h}
SUPPORT="$HOME/Library/Application Support/WellBee"
AGENTS="$HOME/Library/LaunchAgents"
DOMAIN="gui/$(id -u)"
cmd=${1:-status}
case "$cmd" in
  stable|dev)
    mkdir -p "$SUPPORT" "$AGENTS"
    cp "$HERE/launch.cjs" "$SUPPORT/launch.cjs"
    cp "$HERE/com.wellbee.$cmd.plist" "$AGENTS/com.wellbee.$cmd.plist"
    plutil -lint "$AGENTS/com.wellbee.$cmd.plist" >/dev/null
    launchctl bootout "$DOMAIN/com.wellbee.$cmd" 2>/dev/null || true
    launchctl bootstrap "$DOMAIN" "$AGENTS/com.wellbee.$cmd.plist"
    echo "installed com.wellbee.$cmd (launcher log: ~/Library/Logs/wellbee-$cmd.log, server log: logs/$cmd.log)"
    ;;
  remove)
    job=${2:?stable or dev}
    launchctl bootout "$DOMAIN/com.wellbee.$job" 2>/dev/null || true
    rm -f "$AGENTS/com.wellbee.$job.plist"
    echo "removed com.wellbee.$job"
    ;;
  status)
    for j in stable dev; do
      if launchctl print "$DOMAIN/com.wellbee.$j" >/dev/null 2>&1; then
        echo "com.wellbee.$j: loaded, $(launchctl print "$DOMAIN/com.wellbee.$j" | grep -E '^\s*(state|pid|last exit code) =' | tr -s ' \t' ' ' | tr '\n' ';')"
      else echo "com.wellbee.$j: not loaded"; fi
    done
    ;;
  *) echo "usage: $0 stable|dev|remove <job>|status"; exit 2 ;;
esac
