import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { wishlistApi } from "../../api";
import ProductCard from "../../components/ProductCard";
import { useStore } from "../../context/StoreContext";

export default function WishlistPage() {
  const { wishlistIds } = useStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    wishlistApi
      .list()
      .then((data) => {
        if (active) setItems(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [wishlistIds]);

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Your Wishlist</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Saved products ready to move into your cart
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card loading-box">Loading wishlist...</div>
      ) : items.length === 0 ? (
        <div className="card empty-box">
          <Heart size={36} />
          <h3>No saved items yet</h3>
          <p>Click the heart icon on any product to save it here.</p>
          <Link to="/shop" className="btn btn-primary">
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
