import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, CreditCard, MapPin, Plus, Truck } from "lucide-react";
import { addressesApi, ordersApi } from "../../api";
import { useStore } from "../../context/StoreContext";
import { useAuth } from "../../context/AuthContext";
import { inr } from "../../utils";

export default function CheckoutPage() {
  const { user } = useAuth();
  const { cart, refreshCart, notify } = useStore();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);

  const [addrForm, setAddrForm] = useState({
    label: "Home",
    full_name: user?.name || "",
    phone: user?.phone || "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "India",
    is_default: true,
  });

  useEffect(() => {
    addressesApi
      .list()
      .then((rows) => {
        setAddresses(rows);
        if (rows.length > 0) {
          const def = rows.find((r) => r.is_default) || rows[0];
          setSelectedAddressId(def.id);
        } else {
          setAddingAddress(true);
        }
      })
      .catch(() => {});
  }, []);

  async function handleSaveAddress(e) {
    e.preventDefault();
    try {
      const saved = await addressesApi.create(addrForm);
      const updated = [saved, ...addresses];
      setAddresses(updated);
      setSelectedAddressId(saved.id);
      setAddingAddress(false);
      notify("Delivery address saved");
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (!selectedAddressId) {
      notify("Please select or save a delivery address", "error");
      return;
    }
    setPlacing(true);
    try {
      const order = await ordersApi.create({
        address_id: selectedAddressId,
        payment_method: paymentMethod,
        notes,
      });
      await refreshCart();
      notify(`Order ${order.order_number} placed successfully`);
      navigate(`/orders/${order.id}`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setPlacing(false);
    }
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="card empty-box">
        <h3>Your cart is empty</h3>
        <p>Add items to your cart before proceeding to checkout.</p>
        <Link to="/shop" className="btn btn-primary">
          Browse Catalogue
        </Link>
      </div>
    );
  }

  const gstPercent = Math.round(Number(cart.gst_rate ?? 0.18) * 100);

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Checkout</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Review delivery address, payment method, and order totals
          </p>
        </div>
      </div>

      <div className="checkout-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Delivery Address */}
          <div className="card card-pad">
            <div className="section-header" style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <MapPin size={18} color="var(--primary)" />
                <h3>1. Delivery Address</h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAddingAddress((v) => !v)}
              >
                <Plus size={14} />
                <span>{addingAddress ? "Cancel" : "Add New Address"}</span>
              </button>
            </div>

            {addresses.length > 0 && (
              <div style={{ display: "grid", gap: 10, marginBottom: addingAddress ? 18 : 0 }}>
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: 14,
                      borderRadius: 10,
                      border:
                        selectedAddressId === addr.id
                          ? "2px solid var(--primary)"
                          : "1px solid var(--border)",
                      background: selectedAddressId === addr.id ? "var(--primary-soft)" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="delivery_address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      style={{ marginTop: 3 }}
                    />
                    <div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <strong>{addr.full_name}</strong>
                        <span className="badge neutral">{addr.label}</span>
                        {addr.is_default ? <span className="badge indigo">Default</span> : null}
                      </div>
                      <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city}, {addr.state} — {addr.postal_code}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                        Phone: {addr.phone}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {addingAddress && (
              <form onSubmit={handleSaveAddress} style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label htmlFor="addr-label">Address Label</label>
                    <input
                      id="addr-label"
                      value={addrForm.label}
                      onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-name">Recipient Full Name</label>
                    <input
                      id="addr-name"
                      value={addrForm.full_name}
                      onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label htmlFor="addr-phone">Phone Number</label>
                    <input
                      id="addr-phone"
                      value={addrForm.phone}
                      onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-pin">Postal Code</label>
                    <input
                      id="addr-pin"
                      value={addrForm.postal_code}
                      onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="addr-line1">Address Line 1</label>
                  <input
                    id="addr-line1"
                    value={addrForm.line1}
                    onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="addr-line2">Address Line 2 (Optional)</label>
                  <input
                    id="addr-line2"
                    value={addrForm.line2}
                    onChange={(e) => setAddrForm({ ...addrForm, line2: e.target.value })}
                  />
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label htmlFor="addr-city">City</label>
                    <input
                      id="addr-city"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-state">State</label>
                    <input
                      id="addr-state"
                      value={addrForm.state}
                      onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save & Use Address
                </button>
              </form>
            )}
          </div>

          {/* Payment Method */}
          <form id="checkout-form" onSubmit={handlePlaceOrder} className="card card-pad">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <CreditCard size={18} color="var(--primary)" />
              <h3 style={{ margin: 0 }}>2. Payment Method</h3>
            </div>

            <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
              <label
                style={{
                  display: "flex",
                  gap: 10,
                  padding: 14,
                  borderRadius: 10,
                  border: paymentMethod === "cod" ? "2px solid var(--primary)" : "1px solid var(--border)",
                  background: paymentMethod === "cod" ? "var(--primary-soft)" : "#fff",
                  cursor: "pointer",
                }}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="cod"
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                />
                <div>
                  <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                    <Truck size={15} /> Cash on Delivery (COD)
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    Pay with cash or UPI upon delivery. Payment remains pending until delivered.
                  </div>
                </div>
              </label>

              <label
                style={{
                  display: "flex",
                  gap: 10,
                  padding: 14,
                  borderRadius: 10,
                  border:
                    paymentMethod === "simulated_online"
                      ? "2px solid var(--primary)"
                      : "1px solid var(--border)",
                  background: paymentMethod === "simulated_online" ? "var(--primary-soft)" : "#fff",
                  cursor: "pointer",
                }}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="simulated_online"
                  checked={paymentMethod === "simulated_online"}
                  onChange={() => setPaymentMethod("simulated_online")}
                />
                <div>
                  <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                    <span>Simulated Online Payment</span>
                    <span className="badge warning">SIMULATION ONLY</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                    Demo prototype gateway — marks the order as paid & confirmed immediately. No real
                    card or bank money is processed.
                  </div>
                </div>
              </label>
            </div>

            <div className="form-field">
              <label htmlFor="order-notes">Delivery Instructions (Optional)</label>
              <input
                id="order-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Call before delivery, leave with security..."
              />
            </div>
          </form>
        </div>

        {/* Summary */}
        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Order Summary</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
            {cart.items.map((item) => (
              <div
                key={item.product_id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  fontSize: 13,
                  paddingBottom: 8,
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{item.name}</div>
                  <div style={{ color: "var(--text-muted)", fontSize: 12 }}>
                    Qty {item.quantity} × {inr(item.price)}
                  </div>
                </div>
                <strong>{inr(item.price * item.quantity)}</strong>
              </div>
            ))}
          </div>

          <div className="summary-line">
            <span>Subtotal</span>
            <span>{inr(cart.subtotal)}</span>
          </div>
          <div className="summary-line">
            <span>GST ({gstPercent}%)</span>
            <span>{inr(cart.gst_amount)}</span>
          </div>
          <div className="summary-line">
            <span>Shipping</span>
            <span>
              {cart.shipping_charge === 0 ? (
                <strong style={{ color: "var(--success)" }}>FREE</strong>
              ) : (
                inr(cart.shipping_charge)
              )}
            </span>
          </div>
          <div className="summary-line total">
            <span>Final Payable</span>
            <span>{inr(cart.total_amount)}</span>
          </div>

          <button
            type="submit"
            form="checkout-form"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 14 }}
            disabled={placing}
          >
            <CheckCircle2 size={16} />
            <span>
              {placing
                ? "Placing Order..."
                : paymentMethod === "simulated_online"
                ? `Simulate Payment & Place Order (${inr(cart.total_amount)})`
                : `Place COD Order (${inr(cart.total_amount)})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
