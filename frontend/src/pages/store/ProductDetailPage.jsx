import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Heart, ShoppingCart, Star, Truck } from "lucide-react";
import { productsApi, resolveAssetUrl } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useStore } from "../../context/StoreContext";
import { formatDateTime, inr, stockState } from "../../utils";

export default function ProductDetailPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const { addToCart, wishlistIds, toggleWishlist, settings, notify } = useStore();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [qty, setQty] = useState(1);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = useCallback(async () => {
    try {
      const data = await productsApi.get(id);
      setProduct(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    productsApi
      .get(id)
      .then((data) => {
        if (active) {
          setProduct(data);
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

  async function handleReviewSubmit(e) {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await productsApi.addReview(id, {
        rating: Number(rating),
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewTitle("");
      setReviewComment("");
      notify("Review saved");
      await loadProduct();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) return <div className="card loading-box">Loading product details...</div>;
  if (error || !product) {
    return (
      <div className="card empty-box">
        <h3>{error || "Product not found"}</h3>
        <Link to="/shop" className="btn btn-secondary">
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const [kind, label] = stockState(product, settings.default_low_stock_threshold);
  const wished = wishlistIds.includes(product.id);
  const primaryImg = product.image_url || product.images?.[0]?.image_url;

  return (
    <div>
      <Link to="/shop" className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} />
        <span>Back to Catalogue</span>
      </Link>

      <div className="card card-pad detail-grid" style={{ marginBottom: 28 }}>
        <div
          style={{
            background: "var(--surface-alt)",
            borderRadius: 12,
            minHeight: 340,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {primaryImg ? (
            <img
              src={resolveAssetUrl(primaryImg)}
              alt={product.name}
              style={{ width: "100%", height: 380, objectFit: "contain", background: "var(--surface-alt)" }}
            />
          ) : (
            <span style={{ fontSize: 96 }}>{product.icon || "📦"}</span>
          )}
        </div>

        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <span className="badge indigo">{product.category || "General"}</span>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>SKU: {product.sku}</span>
          </div>

          <h1 style={{ margin: "0 0 10px" }}>{product.name}</h1>

          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <span className={`stock-badge ${kind}`}>{label}</span>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              {product.stock} unit(s) available
            </span>
            {product.review_count > 0 && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13 }}>
                <Star size={14} fill="#f59e0b" color="#f59e0b" />
                <strong>{product.avg_rating}</strong> ({product.review_count} reviews)
              </span>
            )}
          </div>

          <div style={{ fontSize: 28, fontWeight: 800, color: "var(--deep-blue)", marginBottom: 6 }}>
            {inr(product.price)}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 18 }}>
            Plus {Math.round(Number(settings.gst_rate ?? 0.18) * 100)}% GST calculated at checkout. Free shipping over{" "}
            {inr(settings.free_shipping_threshold ?? 999)}.
          </div>

          <p style={{ color: "var(--text-secondary)", marginBottom: 22 }}>
            {product.description || "High-quality warehouse-verified product ready for dispatch."}
          </p>

          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 20 }}>
            {product.stock > 0 && (
              <div className="qty-stepper">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={qty >= product.stock}
                  onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                >
                  +
                </button>
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary"
              disabled={product.stock <= 0}
              onClick={() => addToCart(product, qty)}
            >
              <ShoppingCart size={16} />
              <span>{product.stock <= 0 ? "Out of stock" : "Add to Cart"}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => toggleWishlist(product.id)}
            >
              <Heart size={16} fill={wished ? "#dc2626" : "none"} color={wished ? "#dc2626" : "currentColor"} />
              <span>{wished ? "Saved in Wishlist" : "Save to Wishlist"}</span>
            </button>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background: "var(--bg)",
              border: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 13,
              color: "var(--text-secondary)",
            }}
          >
            <Truck size={18} color="var(--primary)" />
            <span>
              Supplied by <strong>{product.supplier || "StockPilot Verified Partner"}</strong> · Live inventory tracking enabled
            </span>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <div className="grid-2">
        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Customer Reviews ({product.reviews?.length || 0})</h3>
          {!product.reviews || product.reviews.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>No reviews yet. Be the first to review this item.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {product.reviews.map((rev) => (
                <div key={rev.id} style={{ paddingBottom: 12, borderBottom: "1px solid var(--border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{rev.user_name}</strong>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12 }}>
                      <Star size={13} fill="#f59e0b" color="#f59e0b" /> {rev.rating}/5
                    </span>
                  </div>
                  {rev.title && <div style={{ fontWeight: 600, marginTop: 4 }}>{rev.title}</div>}
                  {rev.comment && <p style={{ margin: "4px 0", color: "var(--text-secondary)" }}>{rev.comment}</p>}
                  <small style={{ color: "var(--text-muted)" }}>{formatDateTime(rev.created_at)}</small>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ marginTop: 0 }}>Write a Review</h3>
          {!isAuthenticated ? (
            <p style={{ color: "var(--text-secondary)" }}>
              Please <Link to="/login" style={{ color: "var(--primary)", fontWeight: 600 }}>sign in</Link> to post a product review.
            </p>
          ) : (
            <form onSubmit={handleReviewSubmit}>
              <div className="form-field">
                <label htmlFor="rev-rating">Rating</label>
                <select
                  id="rev-rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                >
                  <option value={5}>5 - Excellent</option>
                  <option value={4}>4 - Very Good</option>
                  <option value={3}>3 - Good</option>
                  <option value={2}>2 - Fair</option>
                  <option value={1}>1 - Poor</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="rev-title">Headline</label>
                <input
                  id="rev-title"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Summarize your experience"
                />
              </div>
              <div className="form-field">
                <label htmlFor="rev-comment">Review</label>
                <textarea
                  id="rev-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share product quality and delivery feedback"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                {submittingReview ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
