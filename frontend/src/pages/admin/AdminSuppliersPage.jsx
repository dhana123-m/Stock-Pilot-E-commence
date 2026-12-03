import { useCallback, useEffect, useState } from "react";
import { CheckCircle, Edit2, Plus, Trash2, X } from "lucide-react";
import { productsApi, purchaseOrdersApi, suppliersApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useStore } from "../../context/StoreContext";
import { formatDateTime, inr } from "../../utils";

export default function AdminSuppliersPage() {
  const { isAdmin } = useAuth();
  const { notify, confirm } = useStore();

  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [supModal, setSupModal] = useState(false);
  const [editingSup, setEditingSup] = useState(null);
  const [supForm, setSupForm] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    gstin: "",
    notes: "",
  });

  const [poModal, setPoModal] = useState(false);
  const [poForm, setPoForm] = useState({
    supplier_id: "",
    expected_date: "",
    notes: "",
    items: [{ product_id: "", quantity: 10, unit_cost: 0 }],
  });

  const loadAll = useCallback(async () => {
    try {
      const [sups, pos, prods] = await Promise.all([
        suppliersApi.list(),
        purchaseOrdersApi.list(),
        productsApi.list(),
      ]);
      setSuppliers(sups);
      setPurchaseOrders(pos);
      setProducts(prods);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    Promise.all([
      suppliersApi.list(),
      purchaseOrdersApi.list(),
      productsApi.list(),
    ])
      .then(([sups, pos, prods]) => {
        if (!active) return;
        setSuppliers(sups);
        setPurchaseOrders(pos);
        setProducts(prods);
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

  function openNewSupplier() {
    setEditingSup(null);
    setSupForm({ name: "", contact_person: "", email: "", phone: "", address: "", gstin: "", notes: "" });
    setSupModal(true);
  }

  function openEditSupplier(s) {
    setEditingSup(s);
    setSupForm({
      name: s.name || "",
      contact_person: s.contact_person || "",
      email: s.email || "",
      phone: s.phone || "",
      address: s.address || "",
      gstin: s.gstin || "",
      notes: s.notes || "",
    });
    setSupModal(true);
  }

  async function saveSupplier(e) {
    e.preventDefault();
    try {
      if (editingSup) {
        await suppliersApi.update(editingSup.id, supForm);
        notify("Supplier updated");
      } else {
        await suppliersApi.create(supForm);
        notify("Supplier added");
      }
      setSupModal(false);
      await loadAll();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function deleteSupplier(s) {
    const ok = await confirm({
      title: "Delete Supplier",
      message: `Remove supplier "${s.name}"? Suppliers with purchase orders cannot be deleted.`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await suppliersApi.remove(s.id);
      notify("Supplier deleted");
      await loadAll();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  function openNewPO() {
    const firstProd = products[0];
    setPoForm({
      supplier_id: suppliers[0]?.id ? String(suppliers[0].id) : "",
      expected_date: "",
      notes: "",
      items: [
        {
          product_id: firstProd ? String(firstProd.id) : "",
          quantity: 10,
          unit_cost: firstProd ? Number(firstProd.cost_price || firstProd.price * 0.6) : 0,
        },
      ],
    });
    setPoModal(true);
  }

  async function savePO(e) {
    e.preventDefault();
    try {
      await purchaseOrdersApi.create({
        supplier_id: Number(poForm.supplier_id),
        expected_date: poForm.expected_date,
        notes: poForm.notes,
        status: "ordered",
        items: poForm.items.map((i) => ({
          product_id: Number(i.product_id),
          quantity: parseInt(i.quantity, 10),
          unit_cost: Number(i.unit_cost),
        })),
      });
      notify("Purchase order created");
      setPoModal(false);
      await loadAll();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function receivePO(po) {
    const ok = await confirm({
      title: "Receive Purchase Order",
      message: `Mark ${po.po_number} as received? Stock for all ordered items will be added to inventory.`,
      confirmText: "Receive & Update Stock",
    });
    if (!ok) return;
    try {
      await purchaseOrdersApi.receive(po.id);
      notify(`${po.po_number} received and stock updated`);
      await loadAll();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Suppliers & Purchase Orders</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Manage vendor contacts, issue replenishment purchase orders, and receive stock into inventory
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={openNewSupplier}>
            <Plus size={16} />
            <span>Add Supplier</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={openNewPO} disabled={suppliers.length === 0 || products.length === 0}>
            <Plus size={16} />
            <span>New Purchase Order</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card loading-box">Loading suppliers & purchase orders...</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div className="card">
            <div className="card-pad" style={{ borderBottom: "1px solid var(--border)" }}>
              <h3 style={{ margin: 0 }}>Suppliers ({suppliers.length})</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Contact</th>
                    <th>Email / Phone</th>
                    <th>GSTIN</th>
                    <th>Products</th>
                    <th>POs</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{s.address}</div>
                      </td>
                      <td>{s.contact_person || "—"}</td>
                      <td>
                        <div>{s.email || "—"}</div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{s.phone}</div>
                      </td>
                      <td>{s.gstin || "—"}</td>
                      <td>{s.product_count}</td>
                      <td>{s.po_count}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" className="icon-btn" onClick={() => openEditSupplier(s)}>
                            <Edit2 size={14} />
                          </button>
                          {isAdmin && (
                            <button type="button" className="icon-btn" onClick={() => deleteSupplier(s)}>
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
          </div>

          <div className="card">
            <div className="card-pad" style={{ borderBottom: "1px solid var(--border)" }}>
              <h3 style={{ margin: 0 }}>Purchase Orders ({purchaseOrders.length})</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>PO #</th>
                    <th>Supplier</th>
                    <th>Items</th>
                    <th>Total Cost</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {purchaseOrders.map((po) => (
                    <tr key={po.id}>
                      <td><strong>{po.po_number}</strong></td>
                      <td>{po.supplier_name}</td>
                      <td>
                        {po.items?.map((i) => `${i.product_name} × ${i.quantity}`).join(", ")}
                      </td>
                      <td><strong>{inr(po.total_amount)}</strong></td>
                      <td>
                        <span
                          className={`badge ${
                            po.status === "received"
                              ? "success"
                              : po.status === "cancelled"
                              ? "danger"
                              : "info"
                          }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td>{formatDateTime(po.created_at)}</td>
                      <td>
                        {["draft", "ordered"].includes(po.status) ? (
                          <button type="button" className="btn btn-success btn-sm" onClick={() => receivePO(po)}>
                            <CheckCircle size={14} />
                            <span>Receive Stock</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Completed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {supModal && (
        <div className="modal-backdrop" onClick={() => setSupModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0 }}>{editingSup ? "Edit Supplier" : "Add Supplier"}</h2>
              <button type="button" className="icon-btn" onClick={() => setSupModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={saveSupplier}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="sup-name">Supplier Name</label>
                  <input
                    id="sup-name"
                    required
                    value={supForm.name}
                    onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="sup-contact">Contact Person</label>
                  <input
                    id="sup-contact"
                    value={supForm.contact_person}
                    onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="sup-email">Email</label>
                  <input
                    id="sup-email"
                    type="email"
                    value={supForm.email}
                    onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="sup-phone">Phone</label>
                  <input
                    id="sup-phone"
                    value={supForm.phone}
                    onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="sup-gst">GSTIN</label>
                  <input
                    id="sup-gst"
                    value={supForm.gstin}
                    onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="sup-addr">Address</label>
                  <input
                    id="sup-addr"
                    value={supForm.address}
                    onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="sup-notes">Notes</label>
                <textarea
                  id="sup-notes"
                  rows={2}
                  value={supForm.notes}
                  onChange={(e) => setSupForm({ ...supForm, notes: e.target.value })}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSupModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {poModal && (
        <div className="modal-backdrop" onClick={() => setPoModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0 }}>Create Purchase Order</h2>
              <button type="button" className="icon-btn" onClick={() => setPoModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={savePO}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="po-sup">Supplier</label>
                  <select
                    id="po-sup"
                    required
                    value={poForm.supplier_id}
                    onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })}
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="po-date">Expected Date</label>
                  <input
                    id="po-date"
                    type="date"
                    value={poForm.expected_date}
                    onChange={(e) => setPoForm({ ...poForm, expected_date: e.target.value })}
                  />
                </div>
              </div>

              {poForm.items.map((item, idx) => (
                <div key={idx} className="form-grid-2" style={{ alignItems: "end" }}>
                  <div className="form-field">
                    <label>Product</label>
                    <select
                      value={item.product_id}
                      onChange={(e) => {
                        const next = [...poForm.items];
                        const chosen = products.find((p) => String(p.id) === e.target.value);
                        next[idx] = {
                          ...next[idx],
                          product_id: e.target.value,
                          unit_cost: chosen ? Number(chosen.cost_price || chosen.price * 0.6) : 0,
                        };
                        setPoForm({ ...poForm, items: next });
                      }}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <div className="form-field">
                      <label>Qty</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...poForm.items];
                          next[idx].quantity = e.target.value;
                          setPoForm({ ...poForm, items: next });
                        }}
                      />
                    </div>
                    <div className="form-field">
                      <label>Unit Cost (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={item.unit_cost}
                        onChange={(e) => {
                          const next = [...poForm.items];
                          next[idx].unit_cost = e.target.value;
                          setPoForm({ ...poForm, items: next });
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginBottom: 14 }}
                onClick={() =>
                  setPoForm({
                    ...poForm,
                    items: [
                      ...poForm.items,
                      {
                        product_id: products[0] ? String(products[0].id) : "",
                        quantity: 10,
                        unit_cost: products[0] ? Number(products[0].cost_price || 0) : 0,
                      },
                    ],
                  })
                }
              >
                + Add Line Item
              </button>

              <div className="form-field">
                <label htmlFor="po-notes">Notes</label>
                <input
                  id="po-notes"
                  value={poForm.notes}
                  onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setPoModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create PO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
