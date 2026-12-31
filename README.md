# KitchenPulse

[![Verify KitchenPulse](https://github.com/mahecharya/KitchenPulse/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/mahecharya/KitchenPulse/actions/workflows/verify.yml)

**Real-time ingredient inventory and waste tracking for a Kathmandu pizza restaurant.** A Margherita sale creates four stock movements. Follow each one from PostgreSQL through Kafka and Flink to a live Grafana dashboard.

[Read the 28-page KitchenPulse rebuild guide (PDF)](output/pdf/KitchenPulse-Rebuild-Guide.pdf)

[Download the short demo](https://raw.githubusercontent.com/mahecharya/KitchenPulse/main/docs/media/demo.mp4) · [Dashboard screenshot](docs/media/dashboard.png) · [Flink jobs](docs/media/flink.png) · [Step-by-step walkthrough](docs/learn.md)

![A delivery clears the mozzarella alert as the eighteenth sale reaches Grafana](docs/media/demo.gif)

In the recording, only 65 g of mozzarella remain. A 1,200 g delivery arrives and a pizza uses 100 g. The balance reaches **1,165 g**, the reorder alert clears, and the dashboard shows **18 sale lines**. All data is synthetic.

## Find your way around the repository

Start with the [folder guide and order walkthrough](docs/project-structure.md).

| Area | Entry point |
|---|---|
| [Frontend](frontend/) | [React screens](frontend/src/App.jsx) |
| [Backend](backend/) | [Express server](backend/src/server.js) |
| [Database](database/) | [PostgreSQL schema](database/init/) |
| [Streaming](src/main/java/np/kitchenpulse/) | [Flink CDC](src/main/java/np/kitchenpulse/Capture.java) |

## Restaurant console

Start the stack with `./scripts/start.sh` and open [KitchenPulse](http://127.0.0.1:8080). React and Express run in one local Docker service. The kitchen writes to the demo PostgreSQL database. Java continues to run stream processing.

Choose **Manager**, **POS** or **Kitchen**. On macOS, run `./scripts/staff-password manager` in Terminal to copy the password. Substitute `pos` or `kitchen` for the other accounts. See [station permissions](docs/console.md#staff-sign-in).

![KitchenPulse cashier view with menu and cart](docs/media/point-of-sale.png)

Choose [Point of sale](http://127.0.0.1:8080/#pos), select a dish and table, then **Place order**. This reserves ingredients. In [Kitchen display](http://127.0.0.1:8080/#kitchen), choose **Start prep** to consume them and **Mark ready** when done. Use [Live orders](http://127.0.0.1:8080/#orders) to serve and complete the ticket. For shortages, open **Purchases**, place a purchase and choose **Receive** on the relevant line. Use [the console guide](docs/console.md) for the remaining operations and backend walkthrough.

## Watch a sale on your machine

With the stack running, open [Grafana](http://127.0.0.1:3000/d/pulse) and run this command in the project folder.

```bash
python3 data-generator/demo.py --sales 1
```

Within one or two ten-second refreshes, look for one more sale line and scroll down to **Latest movements**. Look for deductions of 250 g dough, 60 g sauce, 100 g mozzarella and 5 g basil. If an ingredient is short, the simulator posts a delivery first. The local links work on the computer running Docker. GitHub hosts the code and recording.

## System architecture

```mermaid
flowchart LR
    React --> Express[Node.js and Express]
    Express --> PG[PostgreSQL 16]
    Python --> PG
    PG -->|pgoutput| CDC[Flink Capture]
    CDC --> Kafka
    Kafka --> DS[Flink Analytics]
    DS --> CH[ClickHouse]
    CH --> Grafana
    CH --> Exporter
    DS --> Exporter
    Exporter --> Prometheus
    Airflow -. daily checks .-> CH
```

## Run the isolated demo

Use Docker Compose v2 with about 8 GB assigned to Docker, Java 17, Maven, Python 3.10+, Bash, curl, unzip and OpenSSL. First start downloads dependencies and a signed Grafana plugin. If you already have the repository, run only the last command from the project root.

```bash
# On a new machine, clone once and enter the project folder
git clone https://github.com/mahecharya/KitchenPulse.git
cd KitchenPulse
./scripts/start.sh
```

This builds both jobs, configures a dedicated CDC login and publication, creates the Kafka topic, submits the jobs, seeds one week of synthetic activity once, and waits for end-to-end checks. The generator exits when done. The dashboard refreshes every ten seconds. Start with [the guided walkthrough](docs/learn.md).

| Service | Local address | What to inspect |
|---|---|---|
| React and Express | [Restaurant console](http://127.0.0.1:8080) | Post orders, receive supplies and manage stock |
| Grafana | [KitchenPulse](http://127.0.0.1:3000/d/pulse) | Current balances, reorder alerts, sales, waste and forecast |
| Flink | [Jobs](http://127.0.0.1:8081) | Two running jobs and checkpoint history |
| Prometheus | [Alerts](http://127.0.0.1:9090/alerts) | Low stock and job health |
| Demo PostgreSQL | 127.0.0.1 port 55433 | Use `scripts/pg` |
| Airflow, optional | [Scheduler health](http://127.0.0.1:8082/api/v2/monitor/health) | Daily quality check at 01:15 in Kathmandu |

The original development database stays on port 5433 under the original Compose project. The demo uses project `kp-demo`, separate volumes and credentials in ignored `.stream.env`. Keep that file with the volumes. Grafana allows anonymous local viewing. Keep all ports on loopback. Use only synthetic data. The Kafka broker and ClickHouse are internal to Compose.

```bash
# Watch three new sales, spaced ten seconds apart
python3 data-generator/demo.py --sales 3 --interval 10

# Inspect services and run read-only verification after the stream catches up
scripts/demo ps
python3 tests/stream.py

# Start the optional local scheduler
scripts/demo --profile schedule up -d airflow

# Save both jobs, stop demo services, then resume when ready
./scripts/stop.sh
./scripts/start.sh
```

## Verification and recovery

GitHub Actions runs the Java tests, database suite, Compose validation and Python compilation on pull requests and pushes to main. Successful main builds publish the Flink JAR and connectors as a seven-day workflow artifact. Local services are started explicitly.

- `mvn verify` builds both jobs and tests the movement decoder.

- `tests/run_console_tests.sh` builds the Node.js image and runs the Express workflow tests against a disposable database.
- `tests/run_database_tests.sh` runs the transactional suite, including simultaneous sales, in a disposable database.
- `tests/replay.sh` intentionally duplicates one retained demo Kafka message, then checks every movement and balance. Run while the generator is idle.
- `python3 tests/stream.py` compares PostgreSQL and ClickHouse, verifies the forecast, active slot, checkpoints, Prometheus job count and every dashboard query. Run Python without optimization so assertions are enabled.
- `scripts/demo run --rm --no-deps airflow bash -c 'airflow db migrate && airflow dags test kitchen_quality 2026-12-30'` tests the optional DAG when the scheduler is stopped.
- Inspect failures with `scripts/demo logs --tail 100 jobmanager taskmanager`. Check the slot with `scripts/pg -c "SELECT slot_name, active, pg_wal_lsn_diff(pg_current_wal_lsn(),restart_lsn) AS retained_bytes FROM pg_replication_slots"`. An inactive slot can retain WAL. Stop the whole demo together.
- Flink checkpoints every 10 seconds. Planned stops save state in a named Docker volume and local markers under `.resume/`. Keep both. Use the stop script before rebuilding Java. Running start against healthy jobs leaves their code running. After abrupt session loss, check active jobs before restarting. Without savepoints a new submission can reread the ledger and retained Kafka history. Always reconcile afterward. Never delete volumes as a restart procedure.

## Project boundaries

This is a single-node learning deployment. Kafka has one partition and replica. Inventory writes serialize within PostgreSQL. ClickHouse receives synchronous inserts per movement, and dashboard queries deduplicate by movement ID. Large workloads would require batching, retention planning, authenticated endpoints, backups and failover tests. A dashboard may briefly show part of a multi-ingredient transaction during catch-up.

The forecast is a seven-day sales-consumption baseline. It excludes preparation inputs and cannot estimate missed sales during stockouts. Thresholds are sample business rules in [database/console/levels.sql](database/console/levels.sql). Zero disables alerts. Run `scripts/analytics` after threshold or catalog changes. Alerts stay local in Prometheus and Grafana. No external notifications are configured.

See [inventory workflow](docs/inventory.md) for the transactional model, example SQL and supported operations.
