import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Truck, RefreshCw } from "lucide-react";
import { categoriesApi, productsApi } from "../../api";
import { useStore } from "../../context/StoreContext";
import ProductCard from "../../components/ProductCard";
import { inr } from "../../utils";

export default function HomePage() {
  const { settings } = useStore();
  const [featured, setFeatured] = useState([]);
  const [categories, setCategories] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [allProds, cats] = await Promise.all([
          productsApi.list(),
          categoriesApi.list(),
        ]);
        if (!active) return;
        setTotalProducts(allProds.length);
        const feat = allProds.filter((p) => p.is_featured);
        setFeatured((feat.length ? feat : allProds).slice(0, 8));
        setCategories(cats.filter((c) => c.is_active));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <section className="hero-banner">
        <div>
          <span className="hero-eyebrow">Live Warehouse Inventory</span>
          <h1>Fast, reliable fulfillment from StockPilot Storefront</h1>
          <p>
            Browse real-time verified stock, transparent GST billing, and instant order tracking backed
            by our integrated inventory system.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link to="/shop" className="btn btn-primary">
              <span>Explore Catalogue</span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/orders" className="btn btn-secondary">
              Track My Orders
            </Link>
          </div>
        </div>

        <div className="hero-stats">
          <div className="hero-stat-box">
            <strong>{totalProducts}</strong>
            <span>Active SKUs in stock</span>
          </div>
          <div className="hero-stat-box">
            <strong>{categories.length}</strong>
            <span>Curated categories</span>
          </div>
          <div className="hero-stat-box">
            <strong>{Math.round(Number(settings.gst_rate ?? 0.18) * 100)}% GST</strong>
            <span>Transparent tax invoicing</span>
          </div>
          <div className="hero-stat-box">
            <strong>Free &gt; {inr(settings.free_shipping_threshold ?? 999)}</strong>
            <span>Standard shipping {inr(settings.shipping_fee ?? 99)}</span>
          </div>
        </div>
      </section>

      <section style={{ marginBottom: 32 }}>
        <div className="section-header">
          <h2>Shop by Category</h2>
          <Link to="/shop" className="btn btn-ghost btn-sm">
            View all products <ArrowRight size={14} />
          </Link>
        </div>
        <div className="category-strip">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${encodeURIComponent(cat.name)}`}
              className="cat-chip"
            >
              <span>{cat.icon || "📦"}</span>
              <span>{cat.name}</span>
              <span style={{ fontSize: 11, opacity: 0.7 }}>({cat.product_count})</span>
            </Link>
          ))}
        </div>
      </section>

      <section style={{ marginBottom: 36 }}>
        <div className="section-header">
          <div>
            <h2>Featured Products</h2>
            <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 13 }}>
              Real-time stock levels synced directly with warehouse inventory
            </p>
          </div>
          <Link to="/shop" className="btn btn-secondary btn-sm">
            Browse Catalogue
          </Link>
        </div>

        {loading ? (
          <div className="card loading-box">Loading featured products...</div>
        ) : featured.length === 0 ? (
          <div className="card empty-box">
            <h3>No products available</h3>
            <p>Ask an administrator to add products from the Admin Panel.</p>
          </div>
        ) : (
          <div className="product-grid">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="kpi-grid">
        <div className="card card-pad" style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <div className="kpi-icon indigo">
            <Truck size={20} />
          </div>
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Fast Dispatch</h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Orders reserve stock immediately via database transactions to prevent overselling.
            </p>
          </div>
        </div>
        <div className="card card-pad" style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <div className="kpi-icon green">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Verified Pricing & GST</h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              All subtotals, taxes, and shipping charges are securely calculated server-side.
            </p>
          </div>
        </div>
        <div className="card card-pad" style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <div className="kpi-icon amber">
            <RefreshCw size={20} />
          </div>
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Instant Order Tracking</h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Follow fulfillment milestones and cancel pending orders with automatic stock restoration.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
