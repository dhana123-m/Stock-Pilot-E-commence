import { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { categoriesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useStore } from "../../context/StoreContext";

export default function AdminCategoriesPage() {
  const { isAdmin } = useAuth();
  const { notify, confirm } = useStore();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", icon: "📦", description: "" });

  const load = useCallback(async () => {
    try {
      setCategories(await categoriesApi.list());
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    categoriesApi
      .list()
      .then((data) => {
        if (active) setCategories(data);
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
  }, [notify]);

  function openNew() {
    setEditing(null);
    setForm({ name: "", icon: "📦", description: "" });
    setModalOpen(true);
  }

  function openEdit(cat) {
    setEditing(cat);
    setForm({ name: cat.name, icon: cat.icon || "📦", description: cat.description || "" });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      if (editing) {
        await categoriesApi.update(editing.id, form);
        notify("Category updated");
      } else {
        await categoriesApi.create(form);
        notify("Category created");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function handleDelete(cat) {
    const ok = await confirm({
      title: "Delete Category",
      message: `Delete "${cat.name}"? Only categories without assigned products can be deleted.`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await categoriesApi.remove(cat.id);
      notify("Category deleted");
      await load();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Category Management</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Organize storefront navigation and product taxonomy
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>
          <Plus size={16} />
          <span>Add Category</span>
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-box">Loading categories...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Slug</th>
                  <th>Description</th>
                  <th>Products</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <strong>
                        {cat.icon} {cat.name}
                      </strong>
                    </td>
                    <td>{cat.slug}</td>
                    <td>{cat.description || "—"}</td>
                    <td>{cat.product_count}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button type="button" className="icon-btn" onClick={() => openEdit(cat)}>
                          <Edit2 size={14} />
                        </button>
                        {isAdmin && (
                          <button type="button" className="icon-btn" onClick={() => handleDelete(cat)}>
                            <Trash2 size={14} color="var(--danger)" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0 }}>{editing ? "Edit Category" : "New Category"}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="cat-name">Category Name</label>
                  <input
                    id="cat-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="cat-icon">Icon</label>
                  <input
                    id="cat-icon"
                    value={form.icon}
                    onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="cat-desc">Description</label>
                <textarea
                  id="cat-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
