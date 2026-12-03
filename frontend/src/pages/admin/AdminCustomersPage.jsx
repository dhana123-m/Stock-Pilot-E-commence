import { useEffect, useState } from "react";
import { Eye, Search, X } from "lucide-react";
import { customersApi } from "../../api";
import { ORDER_STATUS_META, formatDateTime, inr } from "../../utils";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    let active = true;
    customersApi
      .list({ search: search.trim() || undefined })
      .then((data) => {
        if (active) setCustomers(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search]);

  async function openCustomer(id) {
    const data = await customersApi.get(id);
    setDetail(data);
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Customer Management</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            View registered storefront customers, lifetime value, and order history
          </p>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 18 }}>
        <div className="search-input-wrap" style={{ maxWidth: 420 }}>
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Search customers by name, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-box">Loading customers...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Orders</th>
                  <th>Total Spent</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong></td>
                      <td>{c.email}</td>
                      <td>{c.phone || "—"}</td>
                      <td>{c.order_count}</td>
                      <td><strong>{inr(c.total_spent)}</strong></td>
                      <td>{formatDateTime(c.created_at)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openCustomer(c.id)}
                        >
                          <Eye size={14} />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal-card" style={{ width: "min(100%, 640px)" }} onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0 }}>{detail.name}</h2>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {detail.email} · {detail.phone || "No phone"}
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setDetail(null)}>
                <X size={16} />
              </button>
            </div>

            <h4>Saved Addresses ({detail.addresses?.length || 0})</h4>
            {detail.addresses?.length ? (
              <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
                {detail.addresses.map((a) => (
                  <div key={a.id} style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 8, fontSize: 13 }}>
                    <strong>{a.label}</strong> — {a.line1}, {a.city}, {a.state} {a.postal_code}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>No addresses saved.</p>
            )}

            <h4>Orders ({detail.orders?.length || 0})</h4>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.orders?.map((o) => {
                    const st = ORDER_STATUS_META[o.status] || { label: o.status, tone: "neutral" };
                    return (
                      <tr key={o.id}>
                        <td><strong>{o.order_number}</strong></td>
                        <td><span className={`badge ${st.tone}`}>{st.label}</span></td>
                        <td>{inr(o.total_amount)}</td>
                        <td>{formatDateTime(o.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
