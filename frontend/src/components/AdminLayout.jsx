import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Tags,
  Boxes,
  ShoppingBag,
  Users,
  Truck,
  BarChart3,
  Settings,
  Store,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useStore } from "../context/StoreContext";

export default function AdminLayout() {
  const { user, isAdmin, logout } = useAuth();
  const { settings } = useStore();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>{settings.store_name || "StockPilot"}</strong>
            <span>Admin & Inventory</span>
          </div>
        </div>

        <div className="admin-nav-label">Operations</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          <NavLink to="/admin" end className="admin-nav-link">
            <LayoutDashboard size={17} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/admin/products" className="admin-nav-link">
            <Package size={17} />
            <span>Products</span>
          </NavLink>
          <NavLink to="/admin/categories" className="admin-nav-link">
            <Tags size={17} />
            <span>Categories</span>
          </NavLink>
          <NavLink to="/admin/inventory" className="admin-nav-link">
            <Boxes size={17} />
            <span>Inventory</span>
          </NavLink>
          <NavLink to="/admin/orders" className="admin-nav-link">
            <ShoppingBag size={17} />
            <span>Orders</span>
          </NavLink>
          <NavLink to="/admin/customers" className="admin-nav-link">
            <Users size={17} />
            <span>Customers</span>
          </NavLink>
          <NavLink to="/admin/suppliers" className="admin-nav-link">
            <Truck size={17} />
            <span>Suppliers & POs</span>
          </NavLink>
          <NavLink to="/admin/reports" className="admin-nav-link">
            <BarChart3 size={17} />
            <span>Reports</span>
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin/settings" className="admin-nav-link">
              <Settings size={17} />
              <span>Store Settings</span>
            </NavLink>
          )}
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-nav-link">
            <Store size={17} />
            <span>View Storefront</span>
          </Link>
          <div style={{ padding: "8px 10px", fontSize: 12, color: "#94a3b8" }}>
            <strong style={{ color: "#fff", display: "block" }}>{user?.name}</strong>
            <span style={{ textTransform: "uppercase", fontSize: 10 }}>{user?.role}</span>
          </div>
          <button type="button" className="admin-nav-link" style={{ background: "transparent", border: "none", textAlign: "left" }} onClick={handleLogout}>
            <LogOut size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <strong style={{ fontSize: 15 }}>StockPilot Operations Console</strong>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              GST Rate: {Math.round(Number(settings.gst_rate ?? 0.18) * 100)}% · Currency: INR (₹)
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span className="badge success">● System Active</span>
            <Link to="/shop" className="btn btn-secondary btn-sm">
              Open Storefront
            </Link>
          </div>
        </header>

        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
