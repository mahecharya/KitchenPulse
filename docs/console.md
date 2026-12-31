# Restaurant console

Run `./scripts/start.sh` from the repository root. Open [KitchenPulse](http://127.0.0.1:8080) and [Grafana](http://127.0.0.1:3000/d/pulse) side by side. Docker builds Node.js and React. The console refreshes every five seconds, and Grafana refreshes every ten seconds. Allow for streaming delay.

## Follow one dish

1. In **Menu & recipes**, check the Margherita ingredients. One portion uses 250 g dough, 60 g sauce, 100 g mozzarella and 5 g basil.
2. Look up the four quantities in **Inventory**. For a shortage, add a supplier or pick the demo supplier. Under **Purchases**, enter the ordered amount in the displayed unit and the total price for that line in NPR. Choose **Receive** when stock arrives. Partial deliveries leave the remainder open.
3. Under **Orders**, choose **New order**, select Margherita and place one order. The browser sends the displayed price for validation. PostgreSQL records the current menu price. A rejected line rolls back the entire order. Unlike the Python simulator, the console leaves restocking to you.
4. Open **Reports** and find the four negative movements. Check the latest movements panel in Grafana. Run `python3 tests/stream.py` after the stream catches up.
5. Use **Food preparation** to record actual input quantities and measured output in one transaction. Yield shortfalls are already reflected in the output. Log waste only for items still on hand.
6. **Waste log** records a discarded quantity with a reason, optional notes and the posting time. **Stock counts** records the operator and physical quantity. If another sale changed the expected balance, reopen the form and count again.

## Code tour

See the [folder guide](project-structure.md) to trace an order from the browser to the ledger.

- [React](../frontend/src/App.jsx) renders the sidebar, overview, record tables and forms. Each form holds a stable reference for retries.
- [Express](../backend/src/app.js) serves the built React app and handles JSON requests. The browser never connects directly to the database. The read endpoint uses a single PostgreSQL snapshot.
- [Queries](../backend/src/repositories/restaurantQueries.js) feed the screens. [Transaction handlers](../backend/src/services/transactions.js) validate quantities and issue parameterized SQL using one connection per transaction. The existing PostgreSQL triggers post ledger entries.
- [Dockerfile](../backend/Dockerfile) builds React with Vite and runs Express as a non-root user. [Setup](../database/console/setup.sql) grants the demo console role access to the required tables. The generated password stays in the ignored local environment file.
- After editing the app, run `scripts/console.sh` against the running demo to rebuild just the console. Run `tests/run_console_tests.sh` for isolated transaction tests. Use `scripts/stop.sh` to stop the demo with Flink savepoints.

## Scope

This is a loopback-only, single-restaurant demo with synthetic data and no staff authentication. Use the 33 existing ingredients. Menu prices, recipes and supplier details can be edited. Posted transactions remain in the ledger. The order total records the sale value in NPR. There is no payment gateway, customer profile, refund or open ticket workflow. The overview uses Kathmandu business days. Reports show all-time sales and waste, and the latest 250 movements. The single snapshot endpoint suits this small data set. Add pagination, access controls and audit identities before considering a shared deployment.
