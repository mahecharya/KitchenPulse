#!/usr/bin/env bash
# Duplicate one real envelope in demo Kafka. Never insert new business transactions here.
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/demo exec -T kafka /opt/kafka/bin/kafka-console-consumer.sh \
    --bootstrap-server kafka:9092 --topic inventory.movements.v1 --from-beginning \
    --timeout-ms 12000 --max-messages 1 |
scripts/demo exec -T kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server kafka:9092 --topic inventory.movements.v1
sleep 4
python3 tests/stream.py
