
import { useEffect, useMemo, useReducer, useState } from "react";
import "./App.css";

import { reducer, initialState } from "./reducer";
import { CATEGORIES } from "./utils";

import Stats from "./components/Stats";
import ProductCard from "./components/ProductCard";
import ProductTable from "./components/ProductTable";
import CartDrawer from "./components/CartDrawer";
import AddProductModal from "./components/AddProductModal";

export default function App() {
  const [{ products, cart }, dispatch] = useReducer(
    reducer,
    initialState
  );

  const [view, setView] = useState("grid");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [cartOpen, setCartOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [toast, setToast] = useState("");

  const cartCount = Object.values(cart).reduce(
    (total, quantity) => total + quantity,
    0
  );

  const visible = useMemo(() => {
    const searchText = query.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        category === "All" || product.cat === category;

      const matchesSearch =
        !searchText ||
        `${product.name} ${product.sku}`
          .toLowerCase()
          .includes(searchText);

      return matchesCategory && matchesSearch;
    });
  }, [products, query, category]);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => {
      setToast("");
    }, 2600);

    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function handleKeyboard(event) {
      if (event.key === "Escape") {
        setCartOpen(false);
        setAddOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyboard);

    return () => {
      window.removeEventListener("keydown", handleKeyboard);
    };
  }, []);

  function checkout() {
    const productCount = Object.keys(cart).length;

    dispatch({ type: "CHECKOUT" });

    setCartOpen(false);

    setToast(
      `Order placed. Stock updated for ${productCount} ${
        productCount === 1 ? "product" : "products"
      }.`
    );
  }

  function saveProduct(product) {
    dispatch({
      type: "ADD_PRODUCT",
      product,
    });

    setAddOpen(false);
    setToast("Product added successfully.");
  }

  return (
    <div className="app-layout">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">S</div>

          <div className="brand-details">
            <h2>StockPilot</h2>
            <span>Inventory Platform</span>
          </div>
        </div>

        <div className="nav-heading">
          WORKSPACE
        </div>

        <nav className="navigation" aria-label="Main navigation">

          <button className="nav-item active">
            <span className="nav-icon">▦</span>
            <span>Inventory</span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">▤</span>
            <span>Orders</span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">⇄</span>
            <span>Suppliers</span>
          </button>

          <button className="nav-item">
            <span className="nav-icon">▥</span>
            <span>Reports</span>
          </button>

        </nav>

        <div className="sidebar-bottom">

          <div className="profile">

            <div className="avatar">
              A
            </div>

            <div className="profile-details">
              <strong>Administrator</strong>
              <span>Chennai FC-01</span>
            </div>

          </div>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* TOP HEADER */}

        <header className="topbar">

          <div className="header-title">

            <p className="breadcrumb">
              Workspace <span>/</span> Inventory
            </p>

            <h1>Inventory Management</h1>

          </div>

          <div className="topbar-actions">

            <div className="system-status">
              <span className="status-dot"></span>
              System active
            </div>

            <button
              className="header-cart-button"
              onClick={() => setCartOpen(true)}
            >
              Cart
              <span className="badge-count">
                {cartCount}
              </span>
            </button>

          </div>

        </header>

        {/* WELCOME SECTION */}

        <section className="welcome-section">

          <div className="welcome-content">

            <span className="section-label">
              INVENTORY OVERVIEW
            </span>

            <h2>
              Manage your inventory efficiently
            </h2>

            <p>
              Monitor stock levels, manage products and process
              inventory orders from one central workspace.
            </p>

          </div>

          <div className="actions">

            <button
              className="secondary-button"
              onClick={() => setAddOpen(true)}
            >
              + Add product
            </button>

            <button
              className="primary-button"
              onClick={() => setCartOpen(true)}
            >
              View cart
              <span className="badge-count">
                {cartCount}
              </span>
            </button>

          </div>

        </section>

        {/* STATISTICS */}

        <section className="dashboard-stats">
          <Stats products={products} />
        </section>

        {/* PRODUCT MANAGEMENT */}

        <section className="content-panel">

          <div className="panel-header">

            <div className="panel-title">

              <h2>Product Inventory</h2>

              <p>
                Manage and monitor your available products
              </p>

            </div>

            <div className="inventory-count">
              {visible.length} products displayed
            </div>

          </div>

          {/* SEARCH AND FILTER */}

          <div className="table-toolbar">

            <label className="search-box">

              <span aria-hidden="true">
                ⌕
              </span>

              <input
                type="search"
                value={query}
                onChange={(event) =>
                  setQuery(event.target.value)
                }
                placeholder="Search products or SKU..."
                aria-label="Search products"
              />

            </label>

            <div className="toolbar-actions">

              <select
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value)
                }
                aria-label="Filter by category"
              >

                <option value="All">
                  All categories
                </option>

                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}

              </select>

              <div
                className="seg"
                role="group"
                aria-label="Product display mode"
              >

                <button
                  className={view === "grid" ? "selected" : ""}
                  aria-pressed={view === "grid"}
                  onClick={() => setView("grid")}
                >
                  Grid
                </button>

                <button
                  className={view === "table" ? "selected" : ""}
                  aria-pressed={view === "table"}
                  onClick={() => setView("table")}
                >
                  Table
                </button>

              </div>

            </div>

          </div>

          {/* PRODUCT DISPLAY */}

          {visible.length === 0 ? (

            <div className="empty-state">

              <div className="empty-icon">
                ◇
              </div>

              <h3>No products found</h3>

              <p>
                Try another search term or select a different category.
              </p>

              <button
                className="secondary-button"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
              >
                Clear filters
              </button>

            </div>

          ) : view === "grid" ? (

            <div className="product-grid">

              {visible.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  qty={cart[product.id] || 0}
                  dispatch={dispatch}
                />
              ))}

            </div>

          ) : (

            <ProductTable
              products={visible}
              cart={cart}
              dispatch={dispatch}
            />

          )}

        </section>

      </main>

      {/* CART */}

      {cartOpen && (
        <CartDrawer
          products={products}
          cart={cart}
          dispatch={dispatch}
          onClose={() => setCartOpen(false)}
          onCheckout={checkout}
        />
      )}

      {/* ADD PRODUCT */}

      {addOpen && (
        <AddProductModal
          onSave={saveProduct}
          onClose={() => setAddOpen(false)}
        />
      )}

      {/* NOTIFICATION */}

      {toast && (
        <div
          className="toast"
          role="status"
          aria-live="polite"
        >
          {toast}
        </div>
      )}

    </div>
  );
}
