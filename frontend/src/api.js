import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const BACKEND_ORIGIN = API_URL.replace(/\/api\/?$/, "");

export function resolveAssetUrl(pathOrUrl) {
  if (!pathOrUrl) return "";
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://") || pathOrUrl.startsWith("data:")) {
    return pathOrUrl;
  }
  return `${BACKEND_ORIGIN}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export const http = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("stockpilot_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function unwrapError(err, fallback = "Request failed") {
  const msg = err?.response?.data?.error || err?.message || fallback;
  return new Error(msg);
}

async function call(fn, fallback) {
  try {
    const res = await fn();
    return res.data;
  } catch (err) {
    throw unwrapError(err, fallback);
  }
}

// Auth
export const authApi = {
  register: (payload) => call(() => http.post("/auth/register", payload), "Registration failed"),
  login: (payload) => call(() => http.post("/auth/login", payload), "Login failed"),
  me: () => call(() => http.get("/auth/me"), "Could not verify session"),
  updateProfile: (payload) => call(() => http.put("/auth/profile", payload), "Could not update profile"),
};

// Store Settings
export const settingsApi = {
  get: () => call(() => http.get("/settings"), "Could not load store settings"),
  update: (payload) => call(() => http.put("/settings", payload), "Could not update store settings"),
};

// Categories
export const categoriesApi = {
  list: () => call(() => http.get("/categories"), "Could not load categories"),
  create: (payload) => call(() => http.post("/categories", payload), "Could not create category"),
  update: (id, payload) => call(() => http.put(`/categories/${id}`, payload), "Could not update category"),
  remove: (id) => call(() => http.delete(`/categories/${id}`), "Could not delete category"),
};

// Products
export const productsApi = {
  list: (params = {}) => call(() => http.get("/products", { params }), "Could not load products"),
  get: (id) => call(() => http.get(`/products/${id}`), "Could not load product details"),
  create: (payload) => call(() => http.post("/products", payload), "Could not create product"),
  update: (id, payload) => call(() => http.put(`/products/${id}`, payload), "Could not update product"),
  remove: (id) => call(() => http.delete(`/products/${id}`), "Could not delete product"),
  uploadImage: (id, file) => {
    const formData = new FormData();
    formData.append("image", file);
    return call(
      () =>
        http.post(`/products/${id}/image`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        }),
      "Could not upload product image"
    );
  },
  addReview: (id, payload) =>
    call(() => http.post(`/products/${id}/reviews`, payload), "Could not submit review"),
};

// Cart
export const cartApi = {
  get: () => call(() => http.get("/cart"), "Could not load cart"),
  add: (product_id, quantity = 1) =>
    call(() => http.post("/cart", { product_id, quantity }), "Could not add to cart"),
  update: (id, quantity) =>
    call(() => http.put(`/cart/${id}`, { quantity }), "Could not update cart quantity"),
  remove: (id) => call(() => http.delete(`/cart/${id}`), "Could not remove cart item"),
  clear: () => call(() => http.delete("/cart"), "Could not clear cart"),
};

// Wishlist
export const wishlistApi = {
  list: () => call(() => http.get("/wishlist"), "Could not load wishlist"),
  toggle: (product_id) => call(() => http.post("/wishlist", { product_id }), "Could not update wishlist"),
  remove: (productId) => call(() => http.delete(`/wishlist/${productId}`), "Could not remove wishlist item"),
};

// Addresses
export const addressesApi = {
  list: () => call(() => http.get("/addresses"), "Could not load addresses"),
  create: (payload) => call(() => http.post("/addresses", payload), "Could not save address"),
  update: (id, payload) => call(() => http.put(`/addresses/${id}`, payload), "Could not update address"),
  remove: (id) => call(() => http.delete(`/addresses/${id}`), "Could not delete address"),
};

// Orders
export const ordersApi = {
  list: (params = {}) => call(() => http.get("/orders", { params }), "Could not load orders"),
  get: (id) => call(() => http.get(`/orders/${id}`), "Could not load order details"),
  create: (payload) => call(() => http.post("/orders", payload), "Could not place order"),
  updateStatus: (id, payload) =>
    call(() => http.put(`/orders/${id}/status`, payload), "Could not update order status"),
};

// Customers (Admin/Staff)
export const customersApi = {
  list: (params = {}) => call(() => http.get("/customers", { params }), "Could not load customers"),
  get: (id) => call(() => http.get(`/customers/${id}`), "Could not load customer details"),
};

// Suppliers & Purchase Orders (Admin/Staff)
export const suppliersApi = {
  list: () => call(() => http.get("/suppliers"), "Could not load suppliers"),
  create: (payload) => call(() => http.post("/suppliers", payload), "Could not create supplier"),
  update: (id, payload) => call(() => http.put(`/suppliers/${id}`, payload), "Could not update supplier"),
  remove: (id) => call(() => http.delete(`/suppliers/${id}`), "Could not delete supplier"),
};

export const purchaseOrdersApi = {
  list: () => call(() => http.get("/purchase-orders"), "Could not load purchase orders"),
  create: (payload) => call(() => http.post("/purchase-orders", payload), "Could not create purchase order"),
  receive: (id) => call(() => http.put(`/purchase-orders/${id}/receive`), "Could not receive purchase order"),
  cancel: (id) => call(() => http.put(`/purchase-orders/${id}/cancel`), "Could not cancel purchase order"),
};

// Inventory & Analytics
export const inventoryApi = {
  transactions: (params = {}) =>
    call(() => http.get("/inventory/transactions", { params }), "Could not load stock movements"),
  adjust: (payload) =>
    call(() => http.post("/inventory/adjust", payload), "Could not record stock adjustment"),
};

export const analyticsApi = {
  dashboard: () => call(() => http.get("/dashboard/stats"), "Could not load dashboard metrics"),
  salesReport: () => call(() => http.get("/reports/sales"), "Could not load sales report"),
  inventoryReport: () => call(() => http.get("/reports/inventory"), "Could not load inventory report"),
};
