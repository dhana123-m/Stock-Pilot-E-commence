import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { StoreProvider } from "./context/StoreContext";

import StoreLayout from "./components/StoreLayout";
import AdminLayout from "./components/AdminLayout";

import HomePage from "./pages/store/HomePage";
import CataloguePage from "./pages/store/CataloguePage";
import ProductDetailPage from "./pages/store/ProductDetailPage";
import WishlistPage from "./pages/store/WishlistPage";
import CheckoutPage from "./pages/store/CheckoutPage";
import ProfilePage from "./pages/store/ProfilePage";
import { LoginPage, RegisterPage } from "./pages/store/AuthPages";
import { OrderDetailPage, OrderHistoryPage } from "./pages/store/OrdersPage";

import AdminOverviewPage from "./pages/admin/AdminOverviewPage";
import AdminProductsPage from "./pages/admin/AdminProductsPage";
import AdminCategoriesPage from "./pages/admin/AdminCategoriesPage";
import AdminInventoryPage from "./pages/admin/AdminInventoryPage";
import AdminOrdersPage from "./pages/admin/AdminOrdersPage";
import AdminCustomersPage from "./pages/admin/AdminCustomersPage";
import AdminSuppliersPage from "./pages/admin/AdminSuppliersPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";

import "./App.css";

function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="loading-box">Verifying session...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function RequireAdminOrStaff({ children }) {
  const { isAuthenticated, isPrivileged, loading } = useAuth();
  if (loading) return <div className="loading-box">Loading workspace...</div>;
  if (!isAuthenticated) return <Navigate to="/login?redirect=/admin" replace />;
  if (!isPrivileged) return <Navigate to="/shop" replace />;
  return children;
}

function RequireAdminOnly({ children }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <div className="loading-box">Loading...</div>;
  if (!isAdmin) return <Navigate to="/admin" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <StoreProvider>
          <Routes>
            {/* Customer Storefront */}
            <Route element={<StoreLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<CataloguePage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/wishlist"
                element={
                  <RequireAuth>
                    <WishlistPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/checkout"
                element={
                  <RequireAuth>
                    <CheckoutPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/profile"
                element={
                  <RequireAuth>
                    <ProfilePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/orders"
                element={
                  <RequireAuth>
                    <OrderHistoryPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <RequireAuth>
                    <OrderDetailPage />
                  </RequireAuth>
                }
              />
            </Route>

            {/* Role-Protected Admin / Staff Dashboard */}
            <Route
              path="/admin"
              element={
                <RequireAdminOrStaff>
                  <AdminLayout />
                </RequireAdminOrStaff>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="inventory" element={<AdminInventoryPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="customers" element={<AdminCustomersPage />} />
              <Route path="suppliers" element={<AdminSuppliersPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route
                path="settings"
                element={
                  <RequireAdminOnly>
                    <AdminSettingsPage />
                  </RequireAdminOnly>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </StoreProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
