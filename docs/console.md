# Restaurant console

Run `./scripts/start.sh` from the repository root. Open [KitchenPulse](http://127.0.0.1:8080) and [Grafana](http://127.0.0.1:3000/d/pulse) side by side. Docker builds Node.js and React. The console refreshes every five seconds, and Grafana refreshes every ten seconds. Allow for streaming delay.

## Staff sign-in

The first console build creates three random passwords in the ignored local file `.stream.env`. Keep this file private. From a Terminal in the project directory, run the command for the account you want. On macOS this copies the password to the clipboard. Other platforms print it in the terminal.

| Account | Command | Access |
|---|---|---|
| Manager | `./scripts/staff-password manager` | Full sidebar, reports, stock, purchasing and all station actions |
| POS | `./scripts/staff-password pos` | Enter orders, monitor active tickets and the last 24 hours of closed tickets, confirm, cancel before prep, serve and complete |
| Kitchen | `./scripts/staff-password kitchen` | See incoming orders, start prep, mark ready, check stock and record waste |

Open separate fresh tabs at [KitchenPulse](http://127.0.0.1:8080) to try the three roles together. Choose an account and paste its password. A tab stores a session identifier. The corresponding secret is in an HttpOnly cookie. Express checks the session, filters reads and authorizes each action. Sessions expire after 12 hours or on server restart. Use **Sign out** when handing over a station. To rotate a password, replace the appropriate STAFF_ value in `.stream.env` with a fresh random hex string of at least 18 characters and run `./scripts/console.sh`.

**Live tracking** preserves the cashier's draft cart while checking progress. Switching between tabs does not submit an order. Kitchen staff can use **Log waste** from the ticket board or **Stock**. The amount cannot exceed unreserved stock. Use synthetic data for this demo.

## Preferred suppliers

In **Inventory → Add ingredient** or **Menu management → Add dish**, choose a preferred supplier or **+ Custom supplier** and enter a name and optional phone. Saving creates both records in the same transaction. **Inventory → Edit** changes a preference. **Buy** preselects the ingredient's supplier. A **New purchase** can use a different supplier. Only receiving stock changes physical quantities.

## Follow one dish

1. In **Recipes**, check the Margherita ingredients. One portion uses 250 g dough, 60 g sauce, 100 g mozzarella and 5 g basil.
2. Look up the four quantities in **Inventory**. For a shortage, add a supplier or pick the demo supplier. Under **Purchases**, enter the ordered amount in the displayed unit and the total price for that line in NPR. Choose **Receive** when stock arrives. Partial deliveries leave the remainder open.
3. Under **Live orders**, choose **New order**, select Margherita and place one order. The browser sends the displayed price for validation. PostgreSQL records the current menu price. A rejected line rolls back the entire order. Unlike the Python simulator, the console leaves restocking to you.
4. In **Inventory**, check that reserved dough increased by 250 g and available dough decreased by 250 g. Try cancelling once in **Live orders** to release the reservation. Place a second order. In **Kitchen display** choose **Start prep**, then **Mark ready**. Finish with **Mark served** and **Complete** in **Live orders**. Open **Movements** and find the four negative movements. Check the latest movements panel in Grafana. Run `python3 tests/stream.py` after the stream catches up.
5. Use **Food preparation** to record actual input quantities and measured output in one transaction. Yield shortfalls are already reflected in the output. Log waste only for items still on hand.
6. **Food waste** records a discarded quantity with a reason, optional notes and the posting time. **Stock counts** records the operator and physical quantity. If another sale changed the expected balance, reopen the form and count again.

## Code tour

See the [folder guide](project-structure.md) to trace an order from the browser to the ledger.

- [React](../frontend/src/App.jsx) renders the sidebar, overview, record tables and forms. Each form holds a stable reference for retries.
- [Express](../backend/src/app.js) serves the built React app and handles JSON requests. The browser never connects directly to the database. The read endpoint uses a single PostgreSQL snapshot.
- [Queries](../backend/src/repositories/restaurantQueries.js) feed the screens. [Transaction handlers](../backend/src/services/transactions.js) validate quantities and issue parameterized SQL using one connection per transaction. The existing PostgreSQL triggers post ledger entries.
- [Dockerfile](../backend/Dockerfile) builds React with Vite and runs Express as a non-root user. [Setup](../database/console/setup.sql) grants the demo console role access to the required tables. The generated password stays in the ignored local environment file.
- After editing the app, run `scripts/console.sh` against the running demo to rebuild just the console. Run `tests/run_console_tests.sh` for isolated transaction tests. Use `scripts/stop.sh` to stop the demo with Flink savepoints.

## Reading the numbers

- PostgreSQL serializes stock changes with the existing inventory lock. Each POS line snapshots the recipe in [allocations](../database/console/tickets.sql). Editing a recipe affects future tickets. New and Confirmed tickets hold stock. Available equals on hand minus held. A count or waste entry cannot consume stock reserved for another ticket.
- Cancellation is available until preparation starts. Starting prep releases the hold and records actual consumption in one transaction. Later stages never deduct twice. The simulator still creates already fulfilled orders. Flink CDC captures committed ledger movements. Grafana therefore shows physical stock while the console can warn earlier about availability.
- Sales include completed tickets and simulator sales grouped by Kathmandu order date. The order count includes incoming tickets. The sample assumes tax-inclusive NPR prices and no service fee. Paid extras are separate recipe-backed lines. Preparation choices apply to all portions on a line.
- Ingredient costs use total received purchase value divided by received quantity. Recipes, waste and historical consumption use today's average. Missing costs are flagged. A kitchen batch does not calculate a new weighted cost for its output. Use g, ml and pieces for stock. The recipe form converts kg and L to base units.
- The console computes short-range reports from its PostgreSQL snapshot. Grafana reads ClickHouse. After adding ingredients or changing warning levels, run `scripts/analytics` to refresh the ClickHouse catalog. Table count and delay settings are per browser.

## Demo data and deployment limits

[Menu setup](../database/console/menu.sql) extends the original four dishes with 14 sample items and posts opening deliveries once under KP-MENU-01. Selected dish names, prices and ingredient descriptions reference [Sicily by T’s menu](https://www.sicily.com.np/menus). Portions, preparation, suppliers and costs are illustrative. The Unsplash images in `frontend/public/food` are examples. Each filename stem is the photo ID at `https://images.unsplash.com/photo-{id}`. Replace them with restaurant photos before deployment.

Keep this local single-restaurant demo on loopback. Accounts are shared per role and sessions live in one Express process. Anyone with local access to the secrets file can access all accounts. Grafana has separate access settings. There is no payment processing, refund or post-preparation void workflow. Completing a ticket records the sale value without verifying payment. Before sharing access, implement individual staff identities, TLS, audit logs, payment reconciliation, backups and paginated queries. Use synthetic guest names.
