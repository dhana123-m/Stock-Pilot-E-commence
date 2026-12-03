const express = require("express");
const { db } = require("../db");
const { authenticate, authorize, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/transactions", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const productId = req.query.product_id ? Number(req.query.product_id) : null;
    const where = productId ? "WHERE st.product_id = ?" : "";
    const params = productId ? [productId] : [];

    const rows = db
      .prepare(`
        SELECT st.*, p.name AS product_name, p.sku AS product_sku, u.name AS actor_name
        FROM stock_transactions st
        JOIN products p ON p.id = st.product_id
        LEFT JOIN users u ON u.id = st.created_by
        ${where}
        ORDER BY st.id DESC
        LIMIT 200
      `)
      .all(...params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/adjust", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const { product_id, type, quantity, note = "" } = req.body;
    const prodId = Number(product_id);
    const qty = Number(quantity);

    if (!prodId || !["in", "out", "adjustment"].includes(type)) {
      throw new AppError("Valid product_id and movement type (in, out, adjustment) are required", 400);
    }
    if (!Number.isInteger(qty) || (type !== "adjustment" && qty <= 0) || (type === "adjustment" && qty < 0)) {
      throw new AppError("Quantity must be a valid integer", 400);
    }

    const tx = db.transaction(() => {
      const product = db.prepare(`SELECT * FROM products WHERE id = ?`).get(prodId);
      if (!product) throw new AppError("Product not found", 404);

      const prevStock = product.stock;
      let nextStock = prevStock;
      let change = 0;

      if (type === "in") {
        nextStock = prevStock + qty;
        change = qty;
      } else if (type === "out") {
        if (prevStock - qty < 0) {
          throw new AppError(`Cannot remove ${qty} units; only ${prevStock} in stock`, 400);
        }
        nextStock = prevStock - qty;
        change = -qty;
      } else {
        // adjustment sets exact target stock
        nextStock = qty;
        change = qty - prevStock;
      }

      db.prepare(`UPDATE products SET stock = ?, updated_at = datetime('now') WHERE id = ?`).run(
        nextStock,
        prodId
      );

      const resTx = db
        .prepare(`
          INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, note, created_by)
          VALUES (?, ?, ?, ?, ?, 'manual', ?, ?)
        `)
        .run(
          prodId,
          type,
          change,
          prevStock,
          nextStock,
          String(note || `Manual stock ${type}`).trim(),
          req.user.id
        );

      return {
        transaction: db.prepare(`SELECT * FROM stock_transactions WHERE id = ?`).get(resTx.lastInsertRowid),
        product: db.prepare(`SELECT * FROM products WHERE id = ?`).get(prodId),
      };
    });

    res.status(201).json(tx());
  } catch (err) {
    next(err);
  }
});

module.exports = router;
