import { CartAction } from "./QuantityStepper";
import { inr, stockState } from "../utils";

export default function ProductCard({ product, qty, dispatch }) {
  const [kind, label] = stockState(product);
  return (
    <article className="product-card">
      <div className="thumb" aria-hidden="true">{product.icon}</div>
      <div className="card-body">
        <h3>{product.name}</h3>
        <div className="meta">{product.sku} · {product.cat}</div>
        <div className="price">{inr(product.price)}</div>
        <span className={`stock-badge ${kind}`}>{label}</span>
        <div className="card-action">
          <CartAction product={product} qty={qty} dispatch={dispatch} />
        </div>
      </div>
    </article>
  );
}
