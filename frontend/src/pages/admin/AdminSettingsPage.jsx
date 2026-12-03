import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { settingsApi } from "../../api";
import { useStore } from "../../context/StoreContext";

export default function AdminSettingsPage() {
  const { refreshSettings, notify } = useStore();
  const [form, setForm] = useState({
    store_name: "",
    store_tagline: "",
    store_email: "",
    store_phone: "",
    store_address: "",
    gst_rate: "0.18",
    shipping_fee: "99",
    free_shipping_threshold: "999",
    default_low_stock_threshold: "10",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    settingsApi.get().then((data) => {
      setForm({
        store_name: data.store_name || "",
        store_tagline: data.store_tagline || "",
        store_email: data.store_email || "",
        store_phone: data.store_phone || "",
        store_address: data.store_address || "",
        gst_rate: String(data.gst_rate ?? 0.18),
        shipping_fee: String(data.shipping_fee ?? 99),
        free_shipping_threshold: String(data.free_shipping_threshold ?? 999),
        default_low_stock_threshold: String(data.default_low_stock_threshold ?? 10),
      });
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsApi.update(form);
      await refreshSettings();
      notify("Store settings updated");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: 740 }}>
      <div className="section-header">
        <div>
          <h1>Store Settings</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Configure tax rates, shipping charges, low-stock thresholds, and store identity
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card card-pad">
        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="set-name">Store Name</label>
            <input
              id="set-name"
              required
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-tag">Tagline</label>
            <input
              id="set-tag"
              value={form.store_tagline}
              onChange={(e) => setForm({ ...form, store_tagline: e.target.value })}
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="set-email">Support Email</label>
            <input
              id="set-email"
              type="email"
              value={form.store_email}
              onChange={(e) => setForm({ ...form, store_email: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-phone">Support Phone</label>
            <input
              id="set-phone"
              value={form.store_phone}
              onChange={(e) => setForm({ ...form, store_phone: e.target.value })}
            />
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="set-addr">Fulfillment Center Address</label>
          <input
            id="set-addr"
            value={form.store_address}
            onChange={(e) => setForm({ ...form, store_address: e.target.value })}
          />
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="set-gst">GST Rate (decimal, e.g. 0.18 = 18%)</label>
            <input
              id="set-gst"
              type="number"
              min="0"
              max="1"
              step="0.01"
              required
              value={form.gst_rate}
              onChange={(e) => setForm({ ...form, gst_rate: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-low">Default Low-Stock Threshold</label>
            <input
              id="set-low"
              type="number"
              min="0"
              step="1"
              required
              value={form.default_low_stock_threshold}
              onChange={(e) => setForm({ ...form, default_low_stock_threshold: e.target.value })}
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="set-ship">Standard Shipping Fee (₹)</label>
            <input
              id="set-ship"
              type="number"
              min="0"
              step="1"
              required
              value={form.shipping_fee}
              onChange={(e) => setForm({ ...form, shipping_fee: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-free">Free Shipping Above (₹)</label>
            <input
              id="set-free"
              type="number"
              min="0"
              step="1"
              required
              value={form.free_shipping_threshold}
              onChange={(e) => setForm({ ...form, free_shipping_threshold: e.target.value })}
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          <Save size={15} />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </button>
      </form>
    </div>
  );
}
