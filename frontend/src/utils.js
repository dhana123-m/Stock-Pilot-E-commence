export const LOW = 10;
export const CATEGORIES = ["Electronics", "Home & Kitchen", "Apparel", "Beauty", "Toys & Games"];
export const CATEGORY_ICONS = { Electronics: "📱", "Home & Kitchen": "🏠", Apparel: "👕", Beauty: "💄", "Toys & Games": "🧸" };

export const inr = (n) => "₹" + n.toLocaleString("en-IN");

export const stockState = (p) =>
  p.stock === 0 ? ["out", "Out of stock"] : p.stock <= LOW ? ["low", `Only ${p.stock} left`] : ["available", "In stock"];
