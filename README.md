# StockPilot — E-Commerce Storefront & Inventory Management

StockPilot is a full-stack e-commerce storefront and inventory management prototype built with **React 19 + Vite**, **Node.js + Express 5**, and **SQLite (`better-sqlite3`)**.

It combines a customer-facing online store with a role-protected Admin & Staff operations dashboard, backed by transactional order processing, automatic stock updates, supplier purchase orders, and configurable GST/shipping rules.

---

## Tech Stack

- **Frontend**: React 19, Vite 8, React Router DOM, Axios, Lucide React, Recharts
- **Backend**: Node.js, Express 5, `bcryptjs`, `jsonwebtoken`, `multer`, `dotenv`, `express-rate-limit`, `cors`
- **Database**: SQLite via `better-sqlite3` (WAL mode + foreign key enforcement)

---

## Key Features

### Customer Storefront
- **Home & Catalogue** (`/`, `/shop`): Featured products, category navigation, live search (name, SKU, description), category filter, min/max price filter, stock availability filter, and sorting.
- **Product Details & Reviews** (`/products/:id`): Product specifications, stock status badges, quantity selector, wishlist toggle, and authenticated customer ratings & reviews.
- **Persistent Cart & Wishlist** (`/wishlist`): Guest cart persists in `localStorage` and merges into the authenticated SQLite cart upon sign-in. Subtotals, configurable GST, and shipping charges are calculated on the backend.
- **Checkout & Order Tracking** (`/checkout`, `/orders`, `/orders/:id`, `/profile`): Saved delivery address book, **Cash on Delivery (COD)** and clearly labelled **Simulated Online Payment** (*demo prototype only — no real money processed*), atomic stock deduction on order placement, 5-stage tracking timeline, and customer cancellation for `pending`/`confirmed` orders with automatic stock restoration.

### Admin & Staff Dashboard
- **Dashboard Analytics** (`/admin`): KPIs (total products, total orders, total customers, inventory value, completed revenue, low-stock alerts), low-stock products table, recent orders, and Recharts sales & category valuation charts.
- **Product & Category Management** (`/admin/products`, `/admin/categories`): Full CRUD, SKU and low-stock threshold management, Multer image upload (`/uploads/products`), and soft archiving when products appear in historical orders.
- **Inventory Management** (`/admin/inventory`): Stock-In, Stock-Out, exact stock count adjustments, and `stock_transactions` audit log.
- **Order Management** (`/admin/orders`): Filter by status/search, inspect order invoices, update fulfillment status & tracking numbers, and cancel orders with transactional stock restoration.
- **Customer Directory** (`/admin/customers`): View registered customers, order counts, total spend, saved addresses, and order history.
- **Suppliers & Purchase Orders** (`/admin/suppliers`): Supplier CRUD, purchase order creation, and one-click PO receiving that adds stock and logs inventory movements.
- **Reports & Store Settings** (`/admin/reports`, `/admin/settings`): Sales & stock valuation reports with CSV export, plus admin-configurable GST rate, shipping fee, free-shipping threshold, and store metadata.

---

## Project Structure

```text
stockpilot-inventory-management/
├── backend/
│   ├── .env.example
│   ├── db.js                  # SQLite schema, non-destructive migrations, seeding
│   ├── server.js              # Express app entry point
│   ├── middleware/
│   │   └── auth.js            # JWT auth, role checks, rate limiter, error handler
│   ├── utils/
│   │   └── settings.js        # Store settings & server-side GST/shipping totals
│   ├── routes/
│   │   ├── addresses.js
│   │   ├── analytics.js
│   │   ├── auth.js
│   │   ├── cart.js
│   │   ├── categories.js
│   │   ├── customers.js
│   │   ├── inventory.js
│   │   ├── orders.js
│   │   ├── products.js
│   │   ├── purchaseOrders.js
│   │   ├── suppliers.js
│   │   └── wishlist.js
│   └── tests/
│       └── api.test.js        # End-to-end API & transaction integration suite
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── api.js             # Centralized Axios client & asset URL resolver
        ├── App.jsx            # Storefront & protected Admin routes
        ├── App.css
        ├── index.css
        ├── utils.js           # INR formatting, stock badges, status maps, CSV export
        ├── context/
        │   ├── AuthContext.jsx
        │   └── StoreContext.jsx
        ├── components/
        │   ├── AdminLayout.jsx
        │   ├── CartDrawer.jsx
        │   ├── ProductCard.jsx
        │   └── StoreLayout.jsx
        └── pages/
            ├── store/         # HomePage, CataloguePage, ProductDetailPage, WishlistPage, CheckoutPage, ProfilePage, AuthPages, OrdersPage
            └── admin/         # AdminOverviewPage, AdminProductsPage, AdminCategoriesPage, AdminInventoryPage, AdminOrdersPage, AdminCustomersPage, AdminSuppliersPage, AdminReportsPage, AdminSettingsPage
```

---

## Environment Setup

Copy the example environment files before running in a new environment:

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

### Backend `.env` variables
- `PORT=5000`
- `NODE_ENV=development`
- `JWT_SECRET=<your-random-secret>`
- `JWT_EXPIRES_IN=7d`
- `CORS_ORIGIN=http://localhost:5173`
- `DB_PATH=./inventory.db`
- `DEFAULT_GST_RATE=0.18`

### Frontend `.env` variables
- `VITE_API_URL=http://localhost:5000/api`

---

## Getting Started

### 1. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Start Backend & Frontend

Run in two separate terminals from `stockpilot-inventory-management/`:

```bash
# Terminal 1: Express API + SQLite initialization/migration (http://localhost:5000)
npm --prefix backend start

# Terminal 2: Vite React dev server (http://localhost:5173)
npm --prefix frontend run dev
```

For backend auto-reload during development:
```bash
npm --prefix backend run dev
```

---

## Demo Accounts (Seeded on First Run)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@stockpilot.local` | `Admin@123` |
| **Staff** | `staff@stockpilot.local` | `Staff@123` |
| **Customer** | `customer@stockpilot.local` | `Customer@123` |

Quick-fill buttons for these demo credentials are available on `/login`.

---

## Database Schema

`backend/db.js` automatically initializes and migrates `backend/inventory.db` while preserving existing inventory records:

- `users`, `addresses`
- `categories`, `suppliers`
- `products`, `product_images`
- `purchase_orders`, `purchase_order_items`
- `carts`, `cart_items`, `wishlists`
- `orders`, `order_items`, `payments`
- `stock_transactions`, `reviews`
- `store_settings`

---

## API Overview

| Module | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile` |
| **Products** | `GET /api/products`, `GET /api/products/:id`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`, `POST /api/products/:id/image`, `POST /api/products/:id/reviews` |
| **Categories** | `GET /api/categories`, `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` |
| **Cart** | `GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:id`, `DELETE /api/cart/:id`, `DELETE /api/cart` |
| **Wishlist & Addresses** | `GET/POST/DELETE /api/wishlist`, `GET/POST/PUT/DELETE /api/addresses` |
| **Orders** | `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, `PUT /api/orders/:id/status` |
| **Customers & Suppliers** | `GET /api/customers`, `GET /api/customers/:id`, `GET/POST/PUT/DELETE /api/suppliers` |
| **Purchase Orders & Inventory** | `GET/POST /api/purchase-orders`, `PUT /api/purchase-orders/:id/receive`, `PUT /api/purchase-orders/:id/cancel`, `GET /api/inventory/transactions`, `POST /api/inventory/adjust` |
| **Analytics & Settings** | `GET /api/dashboard/stats`, `GET /api/reports/sales`, `GET /api/reports/inventory`, `GET/PUT /api/settings` |

---

## Testing & Verification

From `stockpilot-inventory-management/`:

```bash
# Backend API & SQLite transaction integration tests
npm --prefix backend test

# Frontend ESLint check
npm --prefix frontend run lint

# Frontend production build
npm --prefix frontend run build
```

---

## Notes & Prototype Limitations

- **Simulated Payments**: Online payments (`simulated_online`) are strictly simulated for prototype testing; no real payment gateway or financial transaction is executed.
- **Environment Security**: Never commit real `.env` files or secrets to version control; use `.env.example` as a template.
