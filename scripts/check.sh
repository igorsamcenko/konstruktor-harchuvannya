#!/usr/bin/env bash
# Усі перевірки, які мають пройти, перш ніж зміна потрапить на сайт.
# Запуск: bash scripts/check.sh   (Node.js 22 або 24)
# Браузерний тест (tests/client-flow.test.cjs) потребує Chrome і Playwright,
# тому він іде окремим кроком у GitHub Actions. Увімкнути його тут: CHECK_BROWSER=1.
set -u
cd "$(dirname "$0")/.." || exit 1

failed=()
run() {
  local name="$1"; shift
  echo "== $name"
  if ! "$@"; then failed+=("$name"); fi
}

run "safety"    node tests/safety.test.cjs
run "nutrisnap" node tests/snap.test.cjs
run "plan"      node tests/plan.test.cjs
run "scenarios" node tests/scenarios.test.cjs
run "audit"     node tests/audit.test.cjs
run "dish"      node tests/dish.test.cjs
if [ "${CHECK_BROWSER:-0}" = "1" ]; then
  run "client-flow" node tests/client-flow.test.cjs
fi

if [ ${#failed[@]} -gt 0 ]; then
  echo "Не пройшли: ${failed[*]}" >&2
  exit 1
fi
echo "Усі перевірки пройшли"
