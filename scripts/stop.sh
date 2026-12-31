#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/jobs.py stop
scripts/demo --profile schedule stop
