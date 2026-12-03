import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Heart,
  Package,
  User,
  ShieldCheck,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useStore } from "../context/StoreContext";
import CartDrawer from "./CartDrawer";

export default function StoreLayout() {
  const { user, isAuthenticated, isPrivileged, logout } = useAuth();
  const { settings, cart, setCartOpen, wishlistIds } = useStore();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <div className="store-shell">
      <header className="store-header">
        <div className="store-header-inner">
          <Link to="/" className="brand-link">
            <div className="brand-mark">S</div>
            <div className="brand-text">
              <strong>{settings.store_name || "StockPilot"}</strong>
              <span>{settings.store_tagline || "Commerce & Inventory"}</span>
            </div>
          </Link>

          <nav className="store-nav" aria-label="Storefront navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/shop">Catalogue</NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/wishlist">
                  Wishlist{wishlistIds.length > 0 ? ` (${wishlistIds.length})` : ""}
                </NavLink>
                <NavLink to="/orders">Orders</NavLink>
                <NavLink to="/profile">Profile</NavLink>
              </>
            )}
          </nav>

          <div className="store-header-actions">
            {isPrivileged && (
              <Link to="/admin" className="btn btn-secondary btn-sm">
                <ShieldCheck size={15} />
                <span>Admin Panel</span>
              </Link>
            )}

            <button
              type="button"
              className="btn btn-primary btn-sm cart-pill"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingCart size={15} />
              <span>Cart</span>
              <span className="pill-count">{cart.item_count || 0}</span>
            </button>

            {isAuthenticated ? (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Link to="/profile" className="btn btn-ghost btn-sm" title={user.email}>
                  <User size={15} />
                  <span>{user.name.split(" ")[0]}</span>
                </Link>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn btn-secondary btn-sm">
                <LogIn size={15} />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="store-main">
        <Outlet />
      </main>

      <footer className="store-footer">
        <div className="store-footer-inner">
          <div>
            <strong style={{ color: "#fff" }}>{settings.store_name || "StockPilot"}</strong> —{" "}
            <span>{settings.store_address || "Chennai Fulfillment Center FC-01"}</span>
          </div>
          <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
            <Link to="/shop">Browse Catalogue</Link>
            <Link to="/orders">Track Orders</Link>
            <Link to="/wishlist">
              <Heart size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> Wishlist
            </Link>
            <Link to="/login">
              <Package size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> Account
            </Link>
          </div>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
}
