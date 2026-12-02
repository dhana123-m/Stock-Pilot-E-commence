import { QuantityStepper } from "./QuantityStepper";
import { inr } from "../utils";

const GST_RATE = 0.18;

export default function CartDrawer({ products, cart, dispatch, onClose, onCheckout }) {
  const items = products.filter((p) => cart[p.id]).map((p) => ({ p, qty: cart[p.id] }));
  const count = items.reduce((a, i) => a + i.qty, 0);
  const subtotal = items.reduce((a, i) => a + i.p.price * i.qty, 0);
  const gst = Math.round(subtotal * GST_RATE);

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Cart" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>Your cart</h2>
          <button className="close-button" onClick={onClose} aria-label="Close cart">×</button>
        </div>

        <ul className="cart-list">
          {items.length === 0 && (
            <li className="empty-state">Your cart is empty. Add products from the inventory to start an order.</li>
          )}
          {items.map(({ p, qty }) => (
            <li className="cart-item" key={p.id}>
              <div className="product-avatar" aria-hidden="true">{p.icon}</div>
              <div>
                <h4>{p.name}</h4>
                <div className="meta">{inr(p.price)} each</div>
                <div className="cart-row">
                  <QuantityStepper product={p} qty={qty} dispatch={dispatch} />
                  <strong>{inr(p.price * qty)}</strong>
                </div>
                <button className="link-btn" onClick={() => dispatch({ type: "REMOVE", id: p.id })}>Remove</button>
              </div>
            </li>
          ))}
        </ul>

        {items.length > 0 && (
          <div className="drawer-foot">
            <div className="sum"><span>Subtotal ({count} items)</span><span>{inr(subtotal)}</span></div>
            <div className="sum"><span>GST (18%)</span><span>{inr(gst)}</span></div>
            <div className="sum total"><span>Total</span><span>{inr(subtotal + gst)}</span></div>
            <button className="primary-button" onClick={onCheckout}>Check out</button>
          </div>
        )}
      </aside>
    </div>
  );
}
