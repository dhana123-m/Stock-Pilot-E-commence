import { useEffect, useState } from "react";
import { MapPin, Plus, Trash2, User } from "lucide-react";
import { addressesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useStore } from "../../context/StoreContext";

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { notify, confirm } = useStore();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    full_name: user?.name || "",
    phone: user?.phone || "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postal_code: "",
    is_default: false,
  });

  useEffect(() => {
    addressesApi.list().then(setAddresses).catch(() => {});
  }, []);

  async function handleProfileSave(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ name, phone });
      notify("Profile updated");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddAddress(e) {
    e.preventDefault();
    try {
      const created = await addressesApi.create(addrForm);
      const list = await addressesApi.list();
      setAddresses(list);
      setShowAdd(false);
      setAddrForm({
        label: "Home",
        full_name: user?.name || "",
        phone: user?.phone || "",
        line1: "",
        line2: "",
        city: "",
        state: "",
        postal_code: "",
        is_default: false,
      });
      notify(`Address "${created.label}" added`);
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function handleDeleteAddress(addr) {
    const ok = await confirm({
      title: "Delete Address",
      message: `Remove "${addr.label}" (${addr.line1}) from your saved addresses?`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await addressesApi.remove(addr.id);
      setAddresses((prev) => prev.filter((a) => a.id !== addr.id));
      notify("Address deleted");
    } catch (err) {
      notify(err.message, "error");
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Account Profile</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Manage your personal information and saved delivery addresses
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card card-pad">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
            <User size={18} color="var(--primary)" />
            <h3 style={{ margin: 0 }}>Personal Details</h3>
          </div>
          <form onSubmit={handleProfileSave}>
            <div className="form-field">
              <label htmlFor="prof-name">Full Name</label>
              <input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="prof-email">Email</label>
              <input id="prof-email" value={user?.email || ""} disabled />
            </div>
            <div className="form-field">
              <label htmlFor="prof-phone">Phone</label>
              <input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="form-field">
              <label>Account Role</label>
              <div>
                <span className="badge indigo" style={{ textTransform: "uppercase" }}>
                  {user?.role}
                </span>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Update Profile"}
            </button>
          </form>
        </div>

        <div className="card card-pad">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MapPin size={18} color="var(--primary)" />
              <h3 style={{ margin: 0 }}>Saved Addresses</h3>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAdd((v) => !v)}>
              <Plus size={14} />
              <span>{showAdd ? "Close" : "Add Address"}</span>
            </button>
          </div>

          {showAdd && (
            <form onSubmit={handleAddAddress} style={{ marginBottom: 16, paddingBottom: 16, borderBottom: "1px solid var(--border)" }}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="p-label">Label</label>
                  <input
                    id="p-label"
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="p-full">Recipient Name</label>
                  <input
                    id="p-full"
                    value={addrForm.full_name}
                    onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="p-phone">Phone</label>
                  <input
                    id="p-phone"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="p-pin">Postal Code</label>
                  <input
                    id="p-pin"
                    value={addrForm.postal_code}
                    onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="p-l1">Address Line 1</label>
                <input
                  id="p-l1"
                  value={addrForm.line1}
                  onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                  required
                />
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="p-city">City</label>
                  <input
                    id="p-city"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="p-state">State</label>
                  <input
                    id="p-state"
                    value={addrForm.state}
                    onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                Save Address
              </button>
            </form>
          )}

          {addresses.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>No addresses saved yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  style={{
                    padding: 12,
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <strong>{addr.full_name}</strong>
                      <span className="badge neutral">{addr.label}</span>
                      {addr.is_default ? <span className="badge indigo">Default</span> : null}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
                      {addr.line1}, {addr.city}, {addr.state} — {addr.postal_code}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{addr.phone}</div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Delete address"
                    onClick={() => handleDeleteAddress(addr)}
                  >
                    <Trash2 size={14} color="var(--danger)" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
