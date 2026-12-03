const express = require("express");
const { db } = require("../db");
const { authenticate, authorize, AppError } = require("../middleware/auth");
const { getStoreSettings } = require("../utils/settings");

const router = express.Router();

// Public store configuration (GST rate, shipping rules, branding)
router.get("/settings", (req, res) => {
  res.json(getStoreSettings());
});

router.put("/settings", authenticate, authorize("admin"), (req, res, next) => {
  try {
    const allowedKeys = [
      "store_name",
      "store_tagline",
      "store_email",
      "store_phone",
      "store_address",
      "gst_rate",
      "shipping_fee",
      "free_shipping_threshold",
      "default_low_stock_threshold",
    ];

    if (req.body.gst_rate !== undefined) {
      const r = Number(req.body.gst_rate);
      if (Number.isNaN(r) || r < 0 || r > 1) {
        throw new AppError("GST rate must be between 0 and 1 (e.g. 0.18 for 18%)", 400);
      }
    }

    const upsert = db.prepare(`
      INSERT INTO store_settings (key, value, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `);

    const tx = db.transaction(() => {
      for (const key of allowedKeys) {
        if (req.body[key] !== undefined) {
          upsert.run(key, String(req.body[key]).trim());
        }
      }
    });
    tx();
    res.json(getStoreSettings());
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/stats
router.get("/dashboard/stats", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const productStats = db
      .prepare(`
        SELECT
          COUNT(*) AS total_products,
          COALESCE(SUM(stock), 0) AS total_units,
          COALESCE(SUM(stock * price), 0) AS inventory_value,
          COALESCE(SUM(CASE WHEN stock <= COALESCE(low_stock_threshold, 10) THEN 1 ELSE 0 END), 0) AS low_stock_count,
          COALESCE(SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_count
        FROM products
        WHERE is_active = 1
      `)
      .get();

    const orderStats = db
      .prepare(`
        SELECT
          COUNT(*) AS total_orders,
          COALESCE(SUM(CASE WHEN status = 'delivered' THEN total_amount ELSE 0 END), 0) AS completed_revenue,
          COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS gross_revenue,
          COALESCE(SUM(CASE WHEN status IN ('pending', 'confirmed', 'processing') THEN 1 ELSE 0 END), 0) AS active_orders
        FROM orders
      `)
      .get();

    const customerCount = db
      .prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'customer'`)
      .get().count;

    const lowStockProducts = db
      .prepare(`
        SELECT id, name, sku, category, price, stock, low_stock_threshold, icon, image_url
        FROM products
        WHERE is_active = 1 AND stock <= COALESCE(low_stock_threshold, 10)
        ORDER BY stock ASC, id DESC
        LIMIT 10
      `)
      .all();

    const recentOrders = db
      .prepare(`
        SELECT o.id, o.order_number, o.shipping_name, o.total_amount, o.status, o.payment_method, o.payment_status, o.created_at
        FROM orders o
        ORDER BY o.id DESC
        LIMIT 8
      `)
      .all();

    const salesSeries = db
      .prepare(`
        SELECT
          substr(created_at, 1, 10) AS date,
          COUNT(*) AS orders,
          COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
        FROM orders
        GROUP BY substr(created_at, 1, 10)
        ORDER BY date ASC
        LIMIT 30
      `)
      .all();

    const categoryBreakdown = db
      .prepare(`
        SELECT
          COALESCE(c.name, p.category, 'Uncategorized') AS category,
          COUNT(p.id) AS product_count,
          COALESCE(SUM(p.stock), 0) AS total_units,
          COALESCE(SUM(p.stock * p.price), 0) AS stock_value
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.is_active = 1
        GROUP BY COALESCE(c.name, p.category, 'Uncategorized')
        ORDER BY stock_value DESC
      `)
      .all();

    res.json({
      total_products: productStats.total_products,
      total_units: productStats.total_units,
      total_inventory_value: Math.round(productStats.inventory_value * 100) / 100,
      low_stock_count: productStats.low_stock_count,
      out_of_stock_count: productStats.out_of_stock_count,
      total_orders: orderStats.total_orders,
      active_orders: orderStats.active_orders,
      completed_revenue: Math.round(orderStats.completed_revenue * 100) / 100,
      gross_revenue: Math.round(orderStats.gross_revenue * 100) / 100,
      total_customers: customerCount,
      low_stock_products: lowStockProducts,
      recent_orders: recentOrders,
      sales_series: salesSeries,
      category_breakdown: categoryBreakdown,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/sales
router.get("/reports/sales", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const summary = db
      .prepare(`
        SELECT
          COUNT(*) AS total_orders,
          COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
          COALESCE(SUM(CASE WHEN status = 'delivered' THEN total_amount ELSE 0 END), 0) AS delivered_revenue,
          COALESCE(SUM(CASE WHEN status != 'cancelled' THEN subtotal ELSE 0 END), 0) AS net_subtotal,
          COALESCE(SUM(CASE WHEN status != 'cancelled' THEN gst_amount ELSE 0 END), 0) AS total_gst,
          COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS gross_revenue
        FROM orders
      `)
      .get();

    const byStatus = db
      .prepare(`
        SELECT status, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS revenue
        FROM orders
        GROUP BY status
      `)
      .all();

    const dailySales = db
      .prepare(`
        SELECT substr(created_at, 1, 10) AS date,
               COUNT(*) AS order_count,
               COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
        FROM orders
        GROUP BY substr(created_at, 1, 10)
        ORDER BY date DESC
        LIMIT 30
      `)
      .all();

    const topProducts = db
      .prepare(`
        SELECT
          oi.product_id,
          oi.product_name,
          oi.product_sku,
          SUM(oi.quantity) AS units_sold,
          SUM(oi.line_total) AS total_revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status != 'cancelled'
        GROUP BY oi.product_id, oi.product_name, oi.product_sku
        ORDER BY total_revenue DESC
        LIMIT 15
      `)
      .all();

    res.json({ summary, by_status: byStatus, daily_sales: dailySales, top_products: topProducts });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/inventory
router.get("/reports/inventory", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const products = db
      .prepare(`
        SELECT
          p.id, p.name, p.sku, COALESCE(c.name, p.category, 'Uncategorized') AS category,
          COALESCE(s.name, p.supplier, '') AS supplier,
          p.price, p.cost_price, p.stock, p.low_stock_threshold,
          (p.stock * p.price) AS retail_value,
          (p.stock * COALESCE(p.cost_price, 0)) AS cost_value,
          CASE
            WHEN p.stock = 0 THEN 'out_of_stock'
            WHEN p.stock <= COALESCE(p.low_stock_threshold, 10) THEN 'low_stock'
            ELSE 'in_stock'
          END AS stock_status
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN suppliers s ON s.id = p.supplier_id
        WHERE p.is_active = 1
        ORDER BY p.stock ASC, p.name ASC
      `)
      .all();

    const byCategory = db
      .prepare(`
        SELECT
          COALESCE(c.name, p.category, 'Uncategorized') AS category,
          COUNT(p.id) AS sku_count,
          COALESCE(SUM(p.stock), 0) AS total_units,
          COALESCE(SUM(p.stock * p.price), 0) AS retail_value
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.is_active = 1
        GROUP BY COALESCE(c.name, p.category, 'Uncategorized')
        ORDER BY retail_value DESC
      `)
      .all();

    res.json({ products, by_category: byCategory });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
