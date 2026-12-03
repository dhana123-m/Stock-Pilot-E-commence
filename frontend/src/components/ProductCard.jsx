import { Link } from "react-router-dom";
import { Heart, ShoppingCart, Star } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { resolveAssetUrl } from "../api";
import { inr, stockState } from "../utils";

export default function ProductCard({ product }) {
  const { cart, addToCart, updateCartQuantity, wishlistIds, toggleWishlist, settings } = useStore();
  const [kind, label] = stockState(product, settings.default_low_stock_threshold);
  const cartItem = cart.items.find((i) => i.product_id === product.id);
  const qty = cartItem ? cartItem.quantity : 0;
  const wished = wishlistIds.includes(product.id);

  return (
    <article className="product-card">
      <div className="product-thumb">
        <Link
          to={`/products/${product.id}`}
          style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          {product.image_url ? (
            <img src={resolveAssetUrl(product.image_url)} alt={product.name} />
          ) : (
            <span className="product-thumb-emoji" aria-hidden="true">
              {product.icon || "📦"}
            </span>
          )}
        </Link>
        <button
          type="button"
          className={`wishlist-float ${wished ? "active" : ""}`}
          aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
          onClick={() => toggleWishlist(product.id)}
        >
          <Heart size={16} fill={wished ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="product-card-body">
        <div className="product-card-meta">
          <span>{product.category || "General"}</span>
          <span>{product.sku}</span>
        </div>

        <Link to={`/products/${product.id}`} className="product-card-title">
          {product.name}
        </Link>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span className={`stock-badge ${kind}`}>{label}</span>
          {Number(product.review_count) > 0 && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12, color: "var(--text-secondary)" }}>
              <Star size={13} fill="#f59e0b" color="#f59e0b" />
              {product.avg_rating} ({product.review_count})
            </span>
          )}
        </div>

        <div className="product-card-price-row">
          <div className="product-price">{inr(product.price)}</div>
          {product.stock <= 0 ? (
            <button type="button" className="btn btn-secondary btn-sm" disabled>
              Out of stock
            </button>
          ) : qty > 0 ? (
            <div className="qty-stepper">
              <button
                type="button"
                aria-label={`Decrease quantity of ${product.name}`}
                onClick={() => updateCartQuantity(product.id, qty - 1)}
              >
                −
              </button>
              <span>{qty}</span>
              <button
                type="button"
                aria-label={`Increase quantity of ${product.name}`}
                disabled={qty >= product.stock}
                onClick={() => updateCartQuantity(product.id, qty + 1)}
              >
                +
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => addToCart(product, 1)}>
              <ShoppingCart size={14} />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
