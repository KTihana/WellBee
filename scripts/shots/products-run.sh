#!/bin/sh
# Runs scripts/shots/products.mjs, retrying when another worker's edits make Vite reload the page mid-run (HEADLESS ONLY).
for i in 1 2 3 4; do
  if node "$(dirname "$0")/products.mjs" "$@" > /tmp/products-run.$$ 2>&1; then grep -v '^NAV\|^CONSOLE' /tmp/products-run.$$ | grep -c PASS | sed 's/^/PASS count: /'; grep '^shot' /tmp/products-run.$$ | tail -1; rm -f /tmp/products-run.$$; exit 0; fi
done
grep -v '^NAV' /tmp/products-run.$$ | tail -12; rm -f /tmp/products-run.$$; exit 1
