import { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { categoriesApi, productsApi, resolveAssetUrl, suppliersApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useStore } from "../../context/StoreContext";
import { inr, stockState } from "../../utils";

const EMPTY_FORM = {
  name: "",
  sku: "",
  category_id: "",
  supplier_id: "",
  price: "",
  cost_price: "",
  stock: "0",
  low_stock_threshold: "10",
  description: "",
  image_url: "",
  icon: "📦",
  is_featured: false,
};

export default function AdminProductsPage() {
  const { isAdmin } = useAuth();
  const { notify, confirm, settings } = useStore();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [prods, cats, sups] = await Promise.all([
        productsApi.list({
          search: search.trim() || undefined,
          category: categoryFilter !== "All" ? categoryFilter : undefined,
        }),
        categoriesApi.list(),
        suppliersApi.list(),
      ]);
      setProducts(prods);
      setCategories(cats);
      setSuppliers(sups);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, notify]);

  useEffect(() => {
    let active = true;
    Promise.all([
      productsApi.list({
        search: search.trim() || undefined,
        category: categoryFilter !== "All" ? categoryFilter : undefined,
      }),
      categoriesApi.list(),
      suppliersApi.list(),
    ])
      .then(([prods, cats, sups]) => {
        if (!active) return;
        setProducts(prods);
        setCategories(cats);
        setSuppliers(sups);
      })
      .catch((err) => {
        if (active) notify(err.message, "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, categoryFilter, notify]);

  function openCreate() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id ? String(categories[0].id) : "",
      low_stock_threshold: String(settings.default_low_stock_threshold ?? 10),
    });
    setImageFile(null);
    setModalOpen(true);
  }

  function openEdit(p) {
    setEditingId(p.id);
    setForm({
      name: p.name || "",
      sku: p.sku || "",
      category_id: p.category_id ? String(p.category_id) : "",
      supplier_id: p.supplier_id ? String(p.supplier_id) : "",
      price: String(p.price ?? ""),
      cost_price: String(p.cost_price ?? 0),
      stock: String(p.stock ?? 0),
      low_stock_threshold: String(p.low_stock_threshold ?? 10),
      description: p.description || "",
      image_url: p.image_url || "",
      icon: p.icon || "📦",
      is_featured: Boolean(p.is_featured),
    });
    setImageFile(null);
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        category_id: form.category_id ? Number(form.category_id) : null,
        supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
        price: Number(form.price),
        cost_price: Number(form.cost_price || 0),
        stock: parseInt(form.stock || "0", 10),
        low_stock_threshold: parseInt(form.low_stock_threshold || "10", 10),
        description: form.description,
        image_url: form.image_url,
        icon: form.icon || "📦",
        is_featured: form.is_featured,
      };

      const saved = editingId
        ? await productsApi.update(editingId, payload)
        : await productsApi.create(payload);

      if (imageFile) {
        await productsApi.uploadImage(saved.id, imageFile);
      }

      notify(editingId ? "Product updated" : "Product created");
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p) {
    const ok = await confirm({
      title: "Delete Product",
      message: `Remove "${p.name}" (${p.sku})? If this product has order history, it will be archived safely.`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await productsApi.remove(p.id);
      notify(res.message || "Product removed");
      await loadAll();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Product Management</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Create, edit, upload images, and manage SKUs across your catalogue
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          <span>Add Product</span>
        </button>
      </div>

      <div className="card card-pad" style={{ marginBottom: 18, display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div className="search-input-wrap" style={{ flex: 1, minWidth: 220 }}>
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Search by product name or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input"
          style={{ width: 220 }}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-box">Loading products...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Supplier</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      No products match your search.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const [kind, label] = stockState(p);
                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div className="drawer-item-thumb" style={{ width: 38, height: 38, fontSize: 18 }}>
                              {p.image_url ? (
                                <img src={resolveAssetUrl(p.image_url)} alt={p.name} />
                              ) : (
                                <span>{p.icon || "📦"}</span>
                              )}
                            </div>
                            <div>
                              <strong>{p.name}</strong>
                              {p.is_featured ? (
                                <span className="badge indigo" style={{ marginLeft: 6 }}>
                                  Featured
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td>{p.sku}</td>
                        <td>{p.category}</td>
                        <td>{p.supplier || "—"}</td>
                        <td>{inr(p.price)}</td>
                        <td>{p.stock}</td>
                        <td>
                          <span className={`stock-badge ${kind}`}>{label}</span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Edit ${p.name}`}
                              onClick={() => openEdit(p)}
                            >
                              <Edit2 size={14} />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label={`Delete ${p.name}`}
                                onClick={() => handleDelete(p)}
                              >
                                <Trash2 size={14} color="var(--danger)" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 18 }}>
              <h2 style={{ margin: 0 }}>{editingId ? "Edit Product" : "Add New Product"}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="prod-name">Product Name</label>
                  <input
                    id="prod-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="prod-sku">SKU</label>
                  <input
                    id="prod-sku"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="prod-cat">Category</label>
                  <select
                    id="prod-cat"
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="prod-sup">Supplier</label>
                  <select
                    id="prod-sup"
                    value={form.supplier_id}
                    onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                  >
                    <option value="">Select supplier</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="prod-price">Selling Price (₹)</label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="prod-cost">Cost Price (₹)</label>
                  <input
                    id="prod-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.cost_price}
                    onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="prod-stock">Stock Quantity</label>
                  <input
                    id="prod-stock"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="prod-low">Low-Stock Threshold</label>
                  <input
                    id="prod-low"
                    type="number"
                    min="0"
                    step="1"
                    value={form.low_stock_threshold}
                    onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="prod-img-url">Product Image URL</label>
                  <input
                    id="prod-img-url"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="/uploads/products/my-product.jpg or https://..."
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="prod-upload">Or Upload Image File</label>
                  <label className="btn btn-secondary btn-sm" style={{ justifyContent: "flex-start" }}>
                    <Upload size={14} />
                    <span>{imageFile ? imageFile.name : "Choose image file..."}</span>
                    <input
                      id="prod-upload"
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="prod-desc">Description</label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                />
                <span>Feature this product on Storefront Home</span>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
