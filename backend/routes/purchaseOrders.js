const express = require("express");
const { db } = require("../db");
const { authenticate, authorize, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const pos = db
      .prepare(`
        SELECT po.*, s.name AS supplier_name, u.name AS created_by_name
        FROM purchase_orders po
        JOIN suppliers s ON s.id = po.supplier_id
        LEFT JOIN users u ON u.id = po.created_by
        ORDER BY po.id DESC
      `)
      .all();

    const getItems = db.prepare(`
      SELECT poi.*, p.name AS product_name, p.sku AS product_sku
      FROM purchase_order_items poi
      JOIN products p ON p.id = poi.product_id
      WHERE poi.purchase_order_id = ?
    `);

    res.json(pos.map((po) => ({ ...po, items: getItems.all(po.id) })));
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const { supplier_id, status = "ordered", notes = "", expected_date = "", items = [] } = req.body;
    if (!supplier_id) throw new AppError("Supplier is required", 400);
    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError("At least one product item is required", 400);
    }
    if (!["draft", "ordered"].includes(status)) {
      throw new AppError("New purchase order status must be 'draft' or 'ordered'", 400);
    }

    const supplier = db.prepare(`SELECT * FROM suppliers WHERE id = ?`).get(Number(supplier_id));
    if (!supplier) throw new AppError("Supplier not found", 404);

    const tx = db.transaction(() => {
      let totalAmount = 0;
      const verified = items.map((item) => {
        const qty = Number(item.quantity);
        const unitCost = Number(item.unit_cost);
        if (!Number.isInteger(qty) || qty <= 0) {
          throw new AppError("Item quantity must be a positive integer", 400);
        }
        if (Number.isNaN(unitCost) || unitCost < 0) {
          throw new AppError("Item unit cost must be non-negative", 400);
        }
        const prod = db.prepare(`SELECT id FROM products WHERE id = ?`).get(Number(item.product_id));
        if (!prod) throw new AppError(`Product ID ${item.product_id} not found`, 404);
        const lineTotal = Math.round(qty * unitCost * 100) / 100;
        totalAmount += lineTotal;
        return { product_id: prod.id, quantity: qty, unit_cost: unitCost, line_total: lineTotal };
      });

      const poNumber = `PO-SP-${Date.now().toString().slice(-6)}`;
      const resPo = db
        .prepare(`
          INSERT INTO purchase_orders (po_number, supplier_id, created_by, status, total_amount, notes, expected_date)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(poNumber, supplier.id, req.user.id, status, Math.round(totalAmount * 100) / 100, String(notes).trim(), String(expected_date).trim());

      const poId = resPo.lastInsertRowid;
      const insertItem = db.prepare(`
        INSERT INTO purchase_order_items (purchase_order_id, product_id, quantity, unit_cost, line_total)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const line of verified) {
        insertItem.run(poId, line.product_id, line.quantity, line.unit_cost, line.line_total);
      }
      return poId;
    });

    const poId = tx();
    const created = db.prepare(`SELECT * FROM purchase_orders WHERE id = ?`).get(poId);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put("/:id/receive", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const po = db.prepare(`SELECT * FROM purchase_orders WHERE id = ?`).get(id);
    if (!po) throw new AppError("Purchase order not found", 404);
    if (po.status === "received") throw new AppError("Purchase order already received", 400);
    if (po.status === "cancelled") throw new AppError("Cancelled purchase order cannot be received", 400);

    const tx = db.transaction(() => {
      const items = db
        .prepare(`SELECT * FROM purchase_order_items WHERE purchase_order_id = ?`)
        .all(id);

      for (const item of items) {
        const prod = db.prepare(`SELECT stock FROM products WHERE id = ?`).get(item.product_id);
        if (!prod) continue;
        db.prepare(`UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?`).run(
          item.quantity,
          item.product_id
        );
        db.prepare(`
          INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, reference_id, note, created_by)
          VALUES (?, 'purchase_order', ?, ?, ?, 'purchase_order', ?, ?, ?)
        `).run(
          item.product_id,
          item.quantity,
          prod.stock,
          prod.stock + item.quantity,
          id,
          `Received ${po.po_number}`,
          req.user.id
        );
      }

      db.prepare(`
        UPDATE purchase_orders
        SET status = 'received', received_at = datetime('now'), updated_at = datetime('now')
        WHERE id = ?
      `).run(id);
    });

    tx();
    res.json(db.prepare(`SELECT * FROM purchase_orders WHERE id = ?`).get(id));
  } catch (err) {
    next(err);
  }
});

router.put("/:id/cancel", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const po = db.prepare(`SELECT * FROM purchase_orders WHERE id = ?`).get(id);
    if (!po) throw new AppError("Purchase order not found", 404);
    if (po.status === "received") throw new AppError("Received purchase order cannot be cancelled", 400);
    db.prepare(`UPDATE purchase_orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`).run(id);
    res.json(db.prepare(`SELECT * FROM purchase_orders WHERE id = ?`).get(id));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
