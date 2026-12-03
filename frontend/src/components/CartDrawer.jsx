import { useNavigate } from "react-router-dom";
import { X, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { useAuth } from "../context/AuthContext";
import { inr } from "../utils";
import { resolveAssetUrl } from "../api";

export default function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateCartQuantity, removeFromCart } = useStore();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (!cartOpen) return null;

  const gstPercent = Math.round((Number(cart.gst_rate ?? 0.18)) * 100);

  function goToCheckout() {
    setCartOpen(false);
    if (!isAuthenticated) {
      navigate("/login?redirect=/checkout");
      return;
    }
    navigate("/checkout");
  }

  return (
    <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShoppingBag size={18} color="var(--primary)" />
            <h3 style={{ margin: 0 }}>Your Cart ({cart.item_count || 0})</h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close cart"
            onClick={() => setCartOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {cart.items.length === 0 ? (
            <div className="empty-box">
              <ShoppingBag size={36} />
              <h3>Your cart is empty</h3>
              <p>Add products from the catalogue to start an order.</p>
            </div>
          ) : (
            cart.items.map((item) => (
              <div className="drawer-item" key={item.product_id}>
                <div className="drawer-item-thumb">
                  {item.image_url ? (
                    <img src={resolveAssetUrl(item.image_url)} alt={item.name} />
                  ) : (
                    <span>{item.icon || "📦"}</span>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{item.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
                    {inr(item.price)} each · Stock: {item.stock}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div className="qty-stepper">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name}`}
                        onClick={() => updateCartQuantity(item.product_id, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name}`}
                        disabled={item.quantity >= item.stock}
                        onClick={() => updateCartQuantity(item.product_id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <strong>{inr(item.price * item.quantity)}</strong>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeFromCart(item.product_id)}
                    >
                      <Trash2 size={14} color="var(--danger)" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="drawer-footer">
            <div className="summary-line">
              <span>Subtotal ({cart.item_count} items)</span>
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
            {cart.shipping_charge > 0 && cart.free_shipping_threshold > 0 && (
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 6 }}>
                Add {inr(cart.free_shipping_threshold - cart.subtotal)} more for free shipping.
              </div>
            )}
            <div className="summary-line total">
              <span>Payable Total</span>
              <span>{inr(cart.total_amount)}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: "100%", marginTop: 12 }}
              onClick={goToCheckout}
            >
              <span>{isAuthenticated ? "Proceed to Checkout" : "Sign In to Checkout"}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
