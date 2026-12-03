const express = require("express");
const { db } = require("../db");
const { authenticate, authorize, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const rows = db
      .prepare(`
        SELECT s.*,
               COUNT(DISTINCT p.id) AS product_count,
               COUNT(DISTINCT po.id) AS po_count
        FROM suppliers s
        LEFT JOIN products p ON p.supplier_id = s.id AND p.is_active = 1
        LEFT JOIN purchase_orders po ON po.supplier_id = s.id
        GROUP BY s.id
        ORDER BY s.id DESC
      `)
      .all();
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const { name, contact_person, email, phone, address, gstin, notes } = req.body;
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new AppError("Supplier name is required", 400);

    const result = db
      .prepare(`
        INSERT INTO suppliers (name, contact_person, email, phone, address, gstin, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        cleanName,
        String(contact_person || "").trim(),
        String(email || "").trim(),
        String(phone || "").trim(),
        String(address || "").trim(),
        String(gstin || "").trim().toUpperCase(),
        String(notes || "").trim()
      );

    res.status(201).json(db.prepare(`SELECT * FROM suppliers WHERE id = ?`).get(result.lastInsertRowid));
  } catch (err) {
    next(err);
  }
});

router.put("/:id", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM suppliers WHERE id = ?`).get(id);
    if (!existing) throw new AppError("Supplier not found", 404);

    const name = String(req.body.name ?? existing.name).trim();
    if (!name) throw new AppError("Supplier name is required", 400);

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE suppliers
        SET name = ?, contact_person = ?, email = ?, phone = ?, address = ?, gstin = ?, notes = ?, is_active = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(
        name,
        String(req.body.contact_person ?? existing.contact_person).trim(),
        String(req.body.email ?? existing.email).trim(),
        String(req.body.phone ?? existing.phone).trim(),
        String(req.body.address ?? existing.address).trim(),
        String(req.body.gstin ?? existing.gstin).trim().toUpperCase(),
        String(req.body.notes ?? existing.notes).trim(),
        req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active,
        id
      );

      db.prepare(`UPDATE products SET supplier = ? WHERE supplier_id = ?`).run(name, id);
    });
    tx();

    res.json(db.prepare(`SELECT * FROM suppliers WHERE id = ?`).get(id));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authenticate, authorize("admin"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const linkedPO = db.prepare(`SELECT COUNT(*) AS count FROM purchase_orders WHERE supplier_id = ?`).get(id).count;
    if (linkedPO > 0) {
      throw new AppError("Cannot delete a supplier with purchase order history", 400);
    }
    const tx = db.transaction(() => {
      db.prepare(`UPDATE products SET supplier_id = NULL WHERE supplier_id = ?`).run(id);
      const result = db.prepare(`DELETE FROM suppliers WHERE id = ?`).run(id);
      if (result.changes === 0) throw new AppError("Supplier not found", 404);
    });
    tx();
    res.json({ message: "Supplier deleted successfully" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
