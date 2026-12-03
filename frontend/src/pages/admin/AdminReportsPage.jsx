import { useEffect, useState } from "react";
import { Download } from "lucide-react";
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
import { exportCsv, inr } from "../../utils";

export default function AdminReportsPage() {
  const [sales, setSales] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([analyticsApi.salesReport(), analyticsApi.inventoryReport()])
      .then(([s, inv]) => {
        setSales(s);
        setInventory(inv);
      })
      .finally(() => setLoading(false));
  }, []);

  function exportSalesCsv() {
    if (!sales) return;
    exportCsv(
      "stockpilot-sales-report.csv",
      ["SKU", "Product", "Units Sold", "Revenue (INR)"],
      sales.top_products.map((p) => [p.product_sku, p.product_name, p.units_sold, p.total_revenue])
    );
  }

  function exportInventoryCsv() {
    if (!inventory) return;
    exportCsv(
      "stockpilot-inventory-report.csv",
      ["SKU", "Product", "Category", "Supplier", "Stock", "Price (INR)", "Retail Value (INR)", "Status"],
      inventory.products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.supplier,
        p.stock,
        p.price,
        p.retail_value,
        p.stock_status,
      ])
    );
  }

  if (loading) return <div className="card loading-box">Generating reports...</div>;

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Sales & Inventory Reports</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Product performance, tax summaries, stock valuation, and CSV exports
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportSalesCsv}>
            <Download size={14} />
            <span>Export Sales CSV</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={exportInventoryCsv}>
            <Download size={14} />
            <span>Export Inventory CSV</span>
          </button>
        </div>
      </div>

      {sales && (
        <div className="kpi-grid">
          <div className="card kpi-card">
            <div>
              <div className="kpi-label">Gross Order Revenue</div>
              <div className="kpi-value">{inr(sales.summary.gross_revenue)}</div>
              <div className="kpi-note">{sales.summary.total_orders} total orders</div>
            </div>
          </div>
          <div className="card kpi-card">
            <div>
              <div className="kpi-label">Delivered Revenue</div>
              <div className="kpi-value">{inr(sales.summary.delivered_revenue)}</div>
              <div className="kpi-note">Completed fulfillments</div>
            </div>
          </div>
          <div className="card kpi-card">
            <div>
              <div className="kpi-label">Total GST Collected</div>
              <div className="kpi-value">{inr(sales.summary.total_gst)}</div>
              <div className="kpi-note">Net subtotal: {inr(sales.summary.net_subtotal)}</div>
            </div>
          </div>
          <div className="card kpi-card">
            <div>
              <div className="kpi-label">Cancelled Orders</div>
              <div className="kpi-value">{sales.summary.cancelled_orders}</div>
              <div className="kpi-note">Stock restored automatically</div>
            </div>
          </div>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Top Performing Products (Revenue)</h3>
          {!sales?.top_products?.length ? (
            <div className="empty-box">No sales data yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Units Sold</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.top_products.map((p) => (
                    <tr key={p.product_id}>
                      <td><strong>{p.product_name}</strong></td>
                      <td>{p.product_sku}</td>
                      <td>{p.units_sold}</td>
                      <td><strong>{inr(p.total_revenue)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Stock Valuation by Category</h3>
          {!inventory?.by_category?.length ? (
            <div className="empty-box">No inventory data.</div>
          ) : (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={inventory.by_category}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Bar dataKey="retail_value" name="Retail Value" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {inventory && (
        <div className="card">
          <div className="card-pad" style={{ borderBottom: "1px solid var(--border)" }}>
            <h3 style={{ margin: 0 }}>Complete Stock Valuation Report</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th>Unit Price</th>
                  <th>Retail Value</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {inventory.products.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.sku}</td>
                    <td>{p.category}</td>
                    <td>{p.stock}</td>
                    <td>{inr(p.price)}</td>
                    <td><strong>{inr(p.retail_value)}</strong></td>
                    <td>
                      <span
                        className={`badge ${
                          p.stock_status === "out_of_stock"
                            ? "danger"
                            : p.stock_status === "low_stock"
                            ? "warning"
                            : "success"
                        }`}
                      >
                        {p.stock_status.replace("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
