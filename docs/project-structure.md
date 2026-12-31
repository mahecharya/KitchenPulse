# Where to find the code

Open the repository root in VS Code. Start with [frontend/src/App.jsx](../frontend/src/App.jsx) for the restaurant screens or [backend/src/server.js](../backend/src/server.js) for the HTTP server.

```text
kitchenpulse/
├── frontend/                  React application
│   ├── index.html             Loads src/main.jsx
│   ├── package.json           Frontend dependencies and scripts
│   ├── vite.config.js         Development proxy for /api
│   └── src/
│       ├── main.jsx           Mounts React into the page
│       ├── App.jsx            Layout, navigation and active form
│       ├── navigation.js      Screen names, URL fragments and actions
│       ├── pages/             Overview, Orders, Suppliers and other screens
│       ├── components/        Tables, panels, chart and dish illustration
│       ├── forms/             Transaction dialog, line items and button labels
│       ├── hooks/             Data refresh, search and tabs
│       ├── api/               Browser requests to Express
│       ├── styles/            Layout, colors and responsive rules
│       └── utils/             Reusable formatting and stock calculations
├── backend/                   Node.js and Express
│   ├── Dockerfile             Builds React and runs the Express server
│   ├── package.json           Backend dependencies and scripts
│   └── src/
│       ├── server.js          Starts the HTTP listener
│       ├── app.js             Serves the UI and mounts /api
│       ├── routes/            Matches HTTP methods and paths
│       ├── controllers/       Reads requests and returns JSON responses
│       ├── services/          Validates and performs each business operation
│       ├── repositories/      SQL queries for reading restaurant data
│       ├── config/            PostgreSQL pool and transaction boundaries
│       └── middleware/        Converts errors to safe responses
├── database/
│   ├── init/                  PostgreSQL tables, seeds and triggers
│   ├── console/               Console login permissions and reorder levels
│   └── analytics/             ClickHouse tables and views
├── src/main/java/             Java Flink jobs built with Maven
├── src/test/java/             Java unit tests
├── pom.xml                    Maven dependencies and build
├── data-generator/            Simulated restaurant transactions
├── monitoring/                Grafana, Prometheus and metrics exporter
├── airflow/                   Scheduled data quality checks
├── scripts/                   Start, stop, setup and database commands
├── tests/                     SQL, console and streaming integration tests
├── docs/                      Guides, demo and screenshots
├── docker-compose.yml         Original development PostgreSQL
└── compose.stream.yml         Additional demo services
```

The root `src/` belongs to Maven. Each JavaScript application has its own `src/` and package lock. Ignore generated `node_modules/`, `dist/` and `target/` when studying the code.

## Follow one order

1. [navigation.js](../frontend/src/navigation.js) maps `#orders` to [Orders.jsx](../frontend/src/pages/Orders.jsx). [App.jsx](../frontend/src/App.jsx) opens the shared form when you click **New order**.
2. [Editor.jsx](../frontend/src/forms/Editor.jsx) keeps the transaction reference and form state. [LineItems.jsx](../frontend/src/forms/LineItems.jsx) captures each dish and quantity.
3. [restaurant.js](../frontend/src/api/restaurant.js) sends the command to `POST /api/order`.
4. [restaurantRoutes.js](../backend/src/routes/restaurantRoutes.js) matches `/:action` under `/api`. [restaurantController.js](../backend/src/controllers/restaurantController.js) opens one database transaction for the request.
5. [transactions.js](../backend/src/services/transactions.js) selects [placeOrder.js](../backend/src/services/placeOrder.js). The service checks prices and inserts the order and its lines.
6. [08_inventory_ledger.sql](../database/init/08_inventory_ledger.sql) posts ingredient deductions. If any deduction fails, [database.js](../backend/src/config/database.js) rolls the transaction back.
7. [useRestaurant.js](../frontend/src/hooks/useRestaurant.js) refreshes the console from `GET /api/restaurant`. Its data comes from [restaurantQueries.js](../backend/src/repositories/restaurantQueries.js). Separately, Flink captures committed ledger changes for analytics. Continue with [the streaming walkthrough](learn.md).

## Choose a file by task

| What you want to change | Start here |
|---|---|
| Sales cards and dashboard | [Overview.jsx](../frontend/src/pages/Overview.jsx) |
| Ingredient list and low stock screen | [Inventory.jsx](../frontend/src/pages/Inventory.jsx) |
| Supplier details | [Suppliers.jsx](../frontend/src/pages/Suppliers.jsx) and [saveSupplier.js](../backend/src/services/saveSupplier.js) |
| Purchase orders and receipts | [Purchases.jsx](../frontend/src/pages/Purchases.jsx), [placePurchase.js](../backend/src/services/placePurchase.js) and [receiveDelivery.js](../backend/src/services/receiveDelivery.js) |
| Menu and recipes | [MenuRecipes.jsx](../frontend/src/pages/MenuRecipes.jsx) and [saveRecipe.js](../backend/src/services/saveRecipe.js) |
| Food preparation | [Preparation.jsx](../frontend/src/pages/Preparation.jsx) and [completeBatch.js](../backend/src/services/completeBatch.js) |
| Waste | [Waste.jsx](../frontend/src/pages/Waste.jsx) and [recordWaste.js](../backend/src/services/recordWaste.js) |
| Physical counts | [StockCounts.jsx](../frontend/src/pages/StockCounts.jsx) and [countStock.js](../backend/src/services/countStock.js) |
| Report tables | [Reports.jsx](../frontend/src/pages/Reports.jsx) |
| Colors, spacing and mobile layout | [global.css](../frontend/src/styles/global.css) |

## Run and edit

Use `./scripts/start.sh` from the root to start the demo and open [the console](http://127.0.0.1:8080). Docker builds both JavaScript projects into one service. After changing the backend or frontend, run `./scripts/console.sh` from the root to rebuild just that service. Run `./tests/run_console_tests.sh` to verify it with a disposable PostgreSQL database.

For faster UI editing, leave Docker running and use Node.js 24 in a second terminal from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open the URL Vite prints. It forwards API requests to the demo on port 8080. Both screens write to the same demo database. Use Ctrl+C to stop Vite.
