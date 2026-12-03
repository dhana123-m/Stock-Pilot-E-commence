import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  IndianRupee,
  Package,
  ShoppingBag,
  Users,
  Warehouse,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "../../api";
import { ORDER_STATUS_META, formatDateTime, inr } from "../../utils";

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    analyticsApi
      .dashboard()
      .then(setStats)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card loading-box">Loading dashboard analytics...</div>;
  if (error) return <div className="card card-pad" style={{ color: "var(--danger)" }}>{error}</div>;

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Dashboard Overview</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Real-time storefront sales, inventory valuation, and stock alerts
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link to="/admin/products" className="btn btn-primary btn-sm">
            Manage Products
          </Link>
          <Link to="/admin/orders" className="btn btn-secondary btn-sm">
            View Orders
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Total Products</div>
            <div className="kpi-value">{stats.total_products}</div>
            <div className="kpi-note">{stats.total_units.toLocaleString("en-IN")} units in stock</div>
          </div>
          <div className="kpi-icon indigo">
            <Package size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Total Orders</div>
            <div className="kpi-value">{stats.total_orders}</div>
            <div className="kpi-note">{stats.active_orders} active awaiting fulfillment</div>
          </div>
          <div className="kpi-icon blue">
            <ShoppingBag size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Total Customers</div>
            <div className="kpi-value">{stats.total_customers}</div>
            <div className="kpi-note">Registered storefront accounts</div>
          </div>
          <div className="kpi-icon green">
            <Users size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Inventory Value</div>
            <div className="kpi-value">{inr(stats.total_inventory_value)}</div>
            <div className="kpi-note">Retail value of active stock</div>
          </div>
          <div className="kpi-icon indigo">
            <Warehouse size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Completed Revenue</div>
            <div className="kpi-value">{inr(stats.completed_revenue)}</div>
            <div className="kpi-note">Gross non-cancelled: {inr(stats.gross_revenue)}</div>
          </div>
          <div className="kpi-icon green">
            <IndianRupee size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Low Stock Alerts</div>
            <div className="kpi-value">{stats.low_stock_count}</div>
            <div className="kpi-note">{stats.out_of_stock_count} out of stock</div>
          </div>
          <div className="kpi-icon amber">
            <AlertTriangle size={20} />
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Daily Sales Revenue (₹)</h3>
          {stats.sales_series.length === 0 ? (
            <div className="empty-box">No order activity recorded yet.</div>
          ) : (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={stats.sales_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Bar dataKey="revenue" name="Revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Inventory Value by Category (₹)</h3>
          {stats.category_breakdown.length === 0 ? (
            <div className="empty-box">No categories available.</div>
          ) : (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={stats.category_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Bar dataKey="stock_value" name="Stock Value" fill="#1e293b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-pad" style={{ borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>Low-Stock Products</h3>
            <Link to="/admin/inventory" className="btn btn-ghost btn-sm">
              Restock
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>Threshold</th>
                </tr>
              </thead>
              <tbody>
                {stats.low_stock_products.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      All products are well stocked.
                    </td>
                  </tr>
                ) : (
                  stats.low_stock_products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.name}</strong>
                      </td>
                      <td>{p.sku}</td>
                      <td>
                        <span className={`stock-badge ${p.stock === 0 ? "out" : "low"}`}>
                          {p.stock} left
                        </span>
                      </td>
                      <td>{p.low_stock_threshold ?? 10}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-pad" style={{ borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>Recent Orders</h3>
            <Link to="/admin/orders" className="btn btn-ghost btn-sm">
              Manage All
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent_orders.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  stats.recent_orders.map((o) => {
                    const st = ORDER_STATUS_META[o.status] || { label: o.status, tone: "neutral" };
                    return (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.order_number}</strong>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {formatDateTime(o.created_at)}
                          </div>
                        </td>
                        <td>{o.shipping_name}</td>
                        <td>
                          <span className={`badge ${st.tone}`}>{st.label}</span>
                        </td>
                        <td>
                          <strong>{inr(o.total_amount)}</strong>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
