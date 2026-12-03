import { useCallback, useEffect, useState } from "react";
import { ArrowDownUp } from "lucide-react";
import { inventoryApi, productsApi } from "../../api";
import { useStore } from "../../context/StoreContext";
import { formatDateTime, stockState } from "../../utils";

export default function AdminInventoryPage() {
  const { notify } = useStore();
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    product_id: "",
    type: "in",
    quantity: "",
    note: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [prods, txs] = await Promise.all([
        productsApi.list({ sort: "stock_asc" }),
        inventoryApi.transactions(),
      ]);
      setProducts(prods);
      setMovements(txs);
      if (prods.length > 0 && !form.product_id) {
        setForm((prev) => ({ ...prev, product_id: String(prods[0].id) }));
      }
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify, form.product_id]);

  useEffect(() => {
    let active = true;
    Promise.all([
      productsApi.list({ sort: "stock_asc" }),
      inventoryApi.transactions(),
    ])
      .then(([prods, txs]) => {
        if (!active) return;
        setProducts(prods);
        setMovements(txs);
        if (prods.length > 0) {
          setForm((prev) => (prev.product_id ? prev : { ...prev, product_id: String(prods[0].id) }));
        }
      })
      .catch((err) => {
        if (active) notify(err.message, "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  async function handleAdjust(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await inventoryApi.adjust({
        product_id: Number(form.product_id),
        type: form.type,
        quantity: parseInt(form.quantity, 10),
        note: form.note,
      });
      notify("Stock movement recorded");
      setForm((prev) => ({ ...prev, quantity: "", note: "" }));
      await load();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Inventory & Stock Movements</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Record stock-in, stock-out, and physical count adjustments with full audit trail
          </p>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
          <ArrowDownUp size={18} color="var(--primary)" />
          <h3 style={{ margin: 0 }}>Record Stock Movement</h3>
        </div>
        <form onSubmit={handleAdjust} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 2fr auto", gap: 12, alignItems: "end" }}>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-prod">Product</label>
            <select
              id="inv-prod"
              value={form.product_id}
              onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              required
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — Current: {p.stock}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-type">Movement Type</label>
            <select
              id="inv-type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option value="in">Stock In (+)</option>
              <option value="out">Stock Out (−)</option>
              <option value="adjustment">Set Exact Count</option>
            </select>
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-qty">{form.type === "adjustment" ? "New Stock" : "Quantity"}</label>
            <input
              id="inv-qty"
              type="number"
              min={form.type === "adjustment" ? 0 : 1}
              step="1"
              required
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-note">Reason / Note</label>
            <input
              id="inv-note"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g., Damaged write-off, cycle count..."
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Saving..." : "Apply"}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="card loading-box">Loading inventory data...</div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div className="card-pad" style={{ borderBottom: "1px solid var(--border)" }}>
              <h3 style={{ margin: 0 }}>Current Stock Levels</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Stock</th>
                    <th>Threshold</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const [kind, label] = stockState(p);
                    return (
                      <tr key={p.id}>
                        <td><strong>{p.name}</strong></td>
                        <td>{p.sku}</td>
                        <td>{p.stock}</td>
                        <td>{p.low_stock_threshold ?? 10}</td>
                        <td><span className={`stock-badge ${kind}`}>{label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-pad" style={{ borderBottom: "1px solid var(--border)" }}>
              <h3 style={{ margin: 0 }}>Stock Movement History</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Delta</th>
                    <th>New Stock</th>
                    <th>Note</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <strong>{tx.product_name}</strong>
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{tx.product_sku}</div>
                      </td>
                      <td>
                        <span className={`badge ${tx.quantity_change >= 0 ? "success" : "warning"}`}>
                          {tx.type}
                        </span>
                      </td>
                      <td>
                        <strong style={{ color: tx.quantity_change >= 0 ? "var(--success)" : "var(--danger)" }}>
                          {tx.quantity_change >= 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                        </strong>
                      </td>
                      <td>{tx.new_stock}</td>
                      <td style={{ maxWidth: 180, whiteSpace: "normal", fontSize: 12 }}>{tx.note}</td>
                      <td style={{ fontSize: 11 }}>{formatDateTime(tx.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
