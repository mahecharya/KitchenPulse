#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

wait_for() {
    for attempt in {1..45}; do
        if "$@" >/dev/null 2>&1; then return; fi
        sleep 2
    done
    echo "Readiness timeout for $1. Inspect scripts/demo ps -a and scripts/demo logs." >&2
    return 1
}

mvn -q package
case "$(docker info --format '{{.Architecture}}')" in
    arm64|aarch64) arch=arm64 ;;
    amd64|x86_64) arch=amd64 ;;
    *) echo "Unsupported architecture" >&2; exit 1 ;;
esac
if [[ ! -x "target/plugins/grafana-clickhouse-datasource/gpx_clickhouse_linux_$arch" ]]; then
    curl -fsSL --retry 3 "https://grafana.com/api/plugins/grafana-clickhouse-datasource/versions/4.26.0/download?os=linux&arch=$arch" -o target/plugin.zip
    unzip -oq target/plugin.zip -d target/plugins
fi
scripts/demo up -d postgres kafka clickhouse jobmanager taskmanager
wait_for scripts/demo exec -T postgres pg_isready -h 127.0.0.1 -U kitchen_admin -d kitchenpulse
wait_for scripts/ch -q 'SELECT 1'
wait_for scripts/demo exec -T kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:9092 --list
scripts/prepare
scripts/analytics
scripts/demo up -d grafana prometheus
wait_for curl -fsS http://127.0.0.1:8081/overview
python3 scripts/jobs.py start
python3 data-generator/demo.py
scripts/console.sh
wait_for python3 tests/stream.py
python3 tests/stream.py
echo 'Dashboard http://127.0.0.1:3000/d/pulse'
