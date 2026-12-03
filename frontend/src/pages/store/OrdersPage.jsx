import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Package, Truck, XCircle } from "lucide-react";
import { ordersApi, resolveAssetUrl } from "../../api";
import { useStore } from "../../context/StoreContext";
import {
  ORDER_STATUS_META,
  ORDER_STEPS,
  PAYMENT_STATUS_META,
  formatDateTime,
  inr,
} from "../../utils";

export function OrderHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    ordersApi
      .list()
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>My Orders</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Track active shipments and view historical invoices
          </p>
        </div>
      </div>

      {error && (
        <div className="card card-pad" style={{ color: "var(--danger)", marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="card loading-box">Loading your orders...</div>
      ) : orders.length === 0 ? (
        <div className="card empty-box">
          <Package size={36} />
          <h3>No orders placed yet</h3>
          <p>Explore our catalogue and place your first order.</p>
          <Link to="/shop" className="btn btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const st = ORDER_STATUS_META[order.status] || { label: order.status, tone: "neutral" };
                  const pm = PAYMENT_STATUS_META[order.payment_status] || {
                    label: order.payment_status,
                    tone: "neutral",
                  };
                  return (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.order_number}</strong>
                      </td>
                      <td>{formatDateTime(order.created_at)}</td>
                      <td>{order.total_units || order.item_count} units</td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          <span style={{ fontSize: 12 }}>
                            {order.payment_method === "simulated_online" ? "Simulated Online" : "COD"}
                          </span>
                          <span className={`badge ${pm.tone}`}>{pm.label}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${st.tone}`}>{st.label}</span>
                      </td>
                      <td>
                        <strong>{inr(order.total_amount)}</strong>
                      </td>
                      <td>
                        <Link to={`/orders/${order.id}`} className="btn btn-secondary btn-sm">
                          Track & View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const { notify, confirm } = useStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    ordersApi
      .get(id)
      .then((data) => {
        if (active) {
          setOrder(data);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleCancel() {
    const ok = await confirm({
      title: "Cancel Order",
      message: `Are you sure you want to cancel order ${order.order_number}? Inventory stock will be automatically restored.`,
      confirmText: "Yes, Cancel Order",
      danger: true,
    });
    if (!ok) return;
    try {
      const updated = await ordersApi.updateStatus(order.id, { status: "cancelled" });
      setOrder(updated);
      notify("Order cancelled and stock restored");
    } catch (err) {
      notify(err.message, "error");
    }
  }

  if (loading) return <div className="card loading-box">Loading order tracking...</div>;
  if (error || !order) {
    return (
      <div className="card empty-box">
        <h3>{error || "Order not found"}</h3>
        <Link to="/orders" className="btn btn-secondary">
          Back to Orders
        </Link>
      </div>
    );
  }

  const st = ORDER_STATUS_META[order.status] || { label: order.status, tone: "neutral" };
  const pm = PAYMENT_STATUS_META[order.payment_status] || { label: order.payment_status, tone: "neutral" };
  const activeIndex = ORDER_STEPS.indexOf(order.status);

  return (
    <div>
      <Link to="/orders" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} />
        <span>Back to My Orders</span>
      </Link>

      <div className="card card-pad" style={{ marginBottom: 20 }}>
        <div className="section-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0 }}>Order {order.order_number}</h2>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--text-muted)" }}>
              Placed on {formatDateTime(order.created_at)} · Tracking ID:{" "}
              <strong>{order.tracking_number || "Pending dispatch"}</strong>
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className={`badge ${st.tone}`}>{st.label}</span>
            {["pending", "confirmed"].includes(order.status) && (
              <button type="button" className="btn btn-danger btn-sm" onClick={handleCancel}>
                <XCircle size={14} />
                <span>Cancel Order</span>
              </button>
            )}
          </div>
        </div>

        {order.status === "cancelled" ? (
          <div
            style={{
              padding: 12,
              borderRadius: 8,
              background: "var(--danger-bg)",
              color: "var(--danger)",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            This order was cancelled and its item quantities were restored to inventory.
          </div>
        ) : (
          <div className="track-steps" aria-label="Order tracking timeline">
            {ORDER_STEPS.map((step, idx) => (
              <div key={step} className={`track-step ${idx <= activeIndex ? "done" : ""}`}>
                <Truck size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />
                {ORDER_STATUS_META[step].label}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="checkout-grid">
        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Order Items</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Unit Price</th>
                  <th>Qty</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div className="drawer-item-thumb" style={{ width: 40, height: 40, fontSize: 20 }}>
                          {item.image_url ? (
                            <img src={resolveAssetUrl(item.image_url)} alt={item.product_name} />
                          ) : (
                            <span>{item.icon || "📦"}</span>
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600 }}>{item.product_name}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{item.product_sku}</div>
                        </div>
                      </div>
                    </td>
                    <td>{inr(item.unit_price)}</td>
                    <td>{item.quantity}</td>
                    <td>
                      <strong>{inr(item.line_total)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="card card-pad">
            <h3 style={{ marginTop: 0 }}>Shipping & Payment</h3>
            <div style={{ fontSize: 13, marginBottom: 12 }}>
              <div style={{ fontWeight: 700 }}>{order.shipping_name}</div>
              <div style={{ color: "var(--text-secondary)" }}>{order.shipping_address}</div>
              <div style={{ color: "var(--text-muted)" }}>Phone: {order.shipping_phone}</div>
            </div>
            <div style={{ paddingTop: 12, borderTop: "1px solid var(--border)", fontSize: 13 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span>Method</span>
                <strong>
                  {order.payment_method === "simulated_online" ? "Simulated Online Payment" : "Cash on Delivery"}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span>Payment Status</span>
                <span className={`badge ${pm.tone}`}>{pm.label}</span>
              </div>
              {order.payment?.transaction_ref && (
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  Ref: {order.payment.transaction_ref} ({order.payment.provider_label})
                </div>
              )}
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ marginTop: 0 }}>Invoice Summary</h3>
            <div className="summary-line">
              <span>Subtotal</span>
              <span>{inr(order.subtotal)}</span>
            </div>
            <div className="summary-line">
              <span>GST ({Math.round(Number(order.gst_rate) * 100)}%)</span>
              <span>{inr(order.gst_amount)}</span>
            </div>
            <div className="summary-line">
              <span>Shipping</span>
              <span>{order.shipping_charge === 0 ? "FREE" : inr(order.shipping_charge)}</span>
            </div>
            <div className="summary-line total">
              <span>Total Paid / Payable</span>
              <span>{inr(order.total_amount)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
