#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if ! grep -q '^CONSOLE_PASSWORD=' .stream.env; then
    printf 'CONSOLE_PASSWORD=%s\n' "$(openssl rand -hex 24)" >> .stream.env
fi
chmod 600 .stream.env
for role in MANAGER POS KITCHEN; do
    if ! grep -q "^STAFF_${role}=" .stream.env; then
        printf 'STAFF_%s=%s\n' "$role" "$(openssl rand -hex 9)" >> .stream.env
    fi
done
scripts/pg -v secret="$(sed -n 's/^CONSOLE_PASSWORD=//p' .stream.env)" < database/console/setup.sql
scripts/pg < database/console/tickets.sql
scripts/pg < database/console/menu.sql
scripts/analytics
scripts/demo up -d --build --no-deps console
for attempt in {1..45}; do
    if curl -fsS http://127.0.0.1:8080/ >/dev/null 2>&1; then
        echo 'KitchenPulse http://127.0.0.1:8080'
        exit 0
    fi
    sleep 1
done
scripts/demo logs --tail 30 console
exit 1
