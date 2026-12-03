import { useCallback, useEffect, useState } from "react";
import { Eye, Search, X } from "lucide-react";
import { ordersApi } from "../../api";
import { useStore } from "../../context/StoreContext";
import { ORDER_STATUS_META, PAYMENT_STATUS_META, formatDateTime, inr } from "../../utils";

const STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

export default function AdminOrdersPage() {
  const { notify, confirm } = useStore();
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [trackingInput, setTrackingInput] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      const data = await ordersApi.list({
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setOrders(data);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, notify]);

  useEffect(() => {
    let active = true;
    ordersApi
      .list({
        status: statusFilter,
        search: search.trim() || undefined,
      })
      .then((data) => {
        if (active) setOrders(data);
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
  }, [statusFilter, search, notify]);

  async function openDetails(orderId) {
    try {
      const full = await ordersApi.get(orderId);
      setSelectedOrder(full);
      setTrackingInput(full.tracking_number || "");
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function handleStatusUpdate(order, nextStatus) {
    if (nextStatus === "cancelled" && order.status !== "cancelled") {
      const ok = await confirm({
        title: "Cancel Order",
        message: `Cancel ${order.order_number}? Stock for all items in this order will be restored automatically.`,
        confirmText: "Cancel Order",
        danger: true,
      });
      if (!ok) return;
    }

    try {
      const updated = await ordersApi.updateStatus(order.id, { status: nextStatus });
      notify(`Order ${order.order_number} marked ${nextStatus}`);
      if (selectedOrder?.id === order.id) setSelectedOrder(updated);
      await loadOrders();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function saveTracking() {
    if (!selectedOrder) return;
    try {
      const updated = await ordersApi.updateStatus(selectedOrder.id, {
        tracking_number: trackingInput,
      });
      setSelectedOrder(updated);
      notify("Tracking number updated");
      await loadOrders();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Order Management</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Process customer orders, update fulfillment stages, and handle cancellations with stock restoration
          </p>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 18, display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div className="search-input-wrap" style={{ flex: 1, minWidth: 220 }}>
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Search order number, customer name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input"
          style={{ width: 200 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_META[s].label}
            </option>
          ))}
        </select>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-box">Loading orders...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Update Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      No orders found.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const st = ORDER_STATUS_META[o.status] || { label: o.status, tone: "neutral" };
                    const pm = PAYMENT_STATUS_META[o.payment_status] || {
                      label: o.payment_status,
                      tone: "neutral",
                    };
                    return (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.order_number}</strong>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {formatDateTime(o.created_at)}
                          </div>
                        </td>
                        <td>
                          <div>{o.shipping_name}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{o.customer_email}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: 12 }}>
                            {o.payment_method === "simulated_online" ? "Simulated Online" : "COD"}
                          </div>
                          <span className={`badge ${pm.tone}`}>{pm.label}</span>
                        </td>
                        <td><strong>{inr(o.total_amount)}</strong></td>
                        <td><span className={`badge ${st.tone}`}>{st.label}</span></td>
                        <td>
                          <select
                            className="input"
                            style={{ padding: "6px 10px", minWidth: 135 }}
                            value={o.status}
                            disabled={o.status === "cancelled"}
                            onChange={(e) => handleStatusUpdate(o, e.target.value)}
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {ORDER_STATUS_META[s].label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openDetails(o.id)}
                          >
                            <Eye size={14} />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedOrder && (
        <div className="modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="modal-card" style={{ width: "min(100%, 680px)" }} onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0 }}>{selectedOrder.order_number}</h2>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {formatDateTime(selectedOrder.created_at)}
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setSelectedOrder(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="grid-2" style={{ marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)" }}>CUSTOMER & SHIPPING</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{selectedOrder.shipping_name}</div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{selectedOrder.shipping_address}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {selectedOrder.shipping_phone} · {selectedOrder.customer_email}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)" }}>TRACKING NUMBER</div>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  <input
                    className="input"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value)}
                    placeholder="TRK-..."
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={saveTracking}>
                    Save
                  </button>
                </div>
              </div>
            </div>

            <div className="table-wrap" style={{ marginBottom: 16 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>SKU</th>
                    <th>Price</th>
                    <th>Qty</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.product_name}</strong></td>
                      <td>{item.product_sku}</td>
                      <td>{inr(item.unit_price)}</td>
                      <td>{item.quantity}</td>
                      <td><strong>{inr(item.line_total)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
              <div className="summary-line">
                <span>Subtotal</span>
                <span>{inr(selectedOrder.subtotal)}</span>
              </div>
              <div className="summary-line">
                <span>GST ({Math.round(Number(selectedOrder.gst_rate) * 100)}%)</span>
                <span>{inr(selectedOrder.gst_amount)}</span>
              </div>
              <div className="summary-line">
                <span>Shipping</span>
                <span>{inr(selectedOrder.shipping_charge)}</span>
              </div>
              <div className="summary-line total">
                <span>Total Amount</span>
                <span>{inr(selectedOrder.total_amount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
