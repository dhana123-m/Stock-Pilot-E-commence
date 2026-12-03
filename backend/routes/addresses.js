const express = require("express");
const { db } = require("../db");
const { authenticate, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, (req, res, next) => {
  try {
    const rows = db
      .prepare(`SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC`)
      .all(req.user.id);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, (req, res, next) => {
  try {
    const { label, full_name, phone, line1, line2, city, state, postal_code, country, is_default } =
      req.body;

    if (!full_name || !phone || !line1 || !city || !state || !postal_code) {
      throw new AppError("Full name, phone, address line 1, city, state, and postal code are required", 400);
    }

    const tx = db.transaction(() => {
      const existingCount = db
        .prepare(`SELECT COUNT(*) AS count FROM addresses WHERE user_id = ?`)
        .get(req.user.id).count;
      const shouldDefault = is_default || existingCount === 0 ? 1 : 0;

      if (shouldDefault) {
        db.prepare(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`).run(req.user.id);
      }

      const result = db
        .prepare(`
          INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          req.user.id,
          String(label || "Home").trim(),
          String(full_name).trim(),
          String(phone).trim(),
          String(line1).trim(),
          String(line2 || "").trim(),
          String(city).trim(),
          String(state).trim(),
          String(postal_code).trim(),
          String(country || "India").trim(),
          shouldDefault
        );
      return result.lastInsertRowid;
    });

    const id = tx();
    res.status(201).json(db.prepare(`SELECT * FROM addresses WHERE id = ?`).get(id));
  } catch (err) {
    next(err);
  }
});

router.put("/:id", authenticate, (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = db
      .prepare(`SELECT * FROM addresses WHERE id = ? AND user_id = ?`)
      .get(id, req.user.id);
    if (!existing) throw new AppError("Address not found", 404);

    const tx = db.transaction(() => {
      if (req.body.is_default) {
        db.prepare(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`).run(req.user.id);
      }
      db.prepare(`
        UPDATE addresses
        SET label = ?, full_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?, state = ?, postal_code = ?, country = ?, is_default = ?, updated_at = datetime('now')
        WHERE id = ? AND user_id = ?
      `).run(
        String(req.body.label ?? existing.label).trim(),
        String(req.body.full_name ?? existing.full_name).trim(),
        String(req.body.phone ?? existing.phone).trim(),
        String(req.body.line1 ?? existing.line1).trim(),
        String(req.body.line2 ?? existing.line2).trim(),
        String(req.body.city ?? existing.city).trim(),
        String(req.body.state ?? existing.state).trim(),
        String(req.body.postal_code ?? existing.postal_code).trim(),
        String(req.body.country ?? existing.country).trim(),
        req.body.is_default ? 1 : existing.is_default,
        id,
        req.user.id
      );
    });
    tx();
    res.json(db.prepare(`SELECT * FROM addresses WHERE id = ?`).get(id));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authenticate, (req, res, next) => {
  try {
    const result = db
      .prepare(`DELETE FROM addresses WHERE id = ? AND user_id = ?`)
      .run(Number(req.params.id), req.user.id);
    if (result.changes === 0) throw new AppError("Address not found", 404);
    res.json({ message: "Address deleted" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
