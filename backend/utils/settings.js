const { db } = require("../db");

function getStoreSettings() {
  const rows = db.prepare(`SELECT key, value FROM store_settings`).all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return {
    store_name: map.store_name || "StockPilot",
    store_tagline: map.store_tagline || "Smart Commerce & Fulfillment Platform",
    store_email: map.store_email || "support@stockpilot.local",
    store_phone: map.store_phone || "+91 44 2815 4900",
    store_address: map.store_address || "",
    currency: map.currency || "INR",
    gst_rate: Number(map.gst_rate ?? process.env.DEFAULT_GST_RATE ?? 0.18),
    shipping_fee: Number(map.shipping_fee ?? 99),
    free_shipping_threshold: Number(map.free_shipping_threshold ?? 999),
    default_low_stock_threshold: Number(map.default_low_stock_threshold ?? 10),
  };
}

function calculateTotals(items) {
  const settings = getStoreSettings();
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.unit_price ?? item.price ?? 0) * Number(item.quantity || 0),
    0
  );
  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  const gstRate = settings.gst_rate;
  const gstAmount = Math.round(roundedSubtotal * gstRate);
  const shippingCharge =
    roundedSubtotal === 0 || roundedSubtotal >= settings.free_shipping_threshold
      ? 0
      : settings.shipping_fee;
  const totalAmount = Math.round((roundedSubtotal + gstAmount + shippingCharge) * 100) / 100;

  return {
    subtotal: roundedSubtotal,
    gst_rate: gstRate,
    gst_amount: gstAmount,
    shipping_charge: shippingCharge,
    free_shipping_threshold: settings.free_shipping_threshold,
    total_amount: totalAmount,
  };
}

module.exports = { getStoreSettings, calculateTotals };
