#!/bin/sh
set -eu
cp /build/dependency/*.jar /opt/flink/lib/
mkdir -p /state/checkpoints
chown flink:flink /state/checkpoints
exec /docker-entrypoint.sh "$@"
