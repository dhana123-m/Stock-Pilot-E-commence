const express = require("express");
const { db, slugify } = require("../db");
const { authenticate, authorize, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/", (req, res, next) => {
  try {
    const categories = db
      .prepare(`
        SELECT c.*, COUNT(p.id) AS product_count
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
        GROUP BY c.id
        ORDER BY c.name ASC
      `)
      .all();
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const { name, description, icon } = req.body;
    const cleanName = String(name || "").trim();
    if (!cleanName) {
      throw new AppError("Category name is required", 400);
    }
    const slug = slugify(cleanName);
    const result = db
      .prepare(`
        INSERT INTO categories (name, slug, description, icon)
        VALUES (?, ?, ?, ?)
      `)
      .run(cleanName, slug, String(description || "").trim(), String(icon || "📦").trim());

    const created = db.prepare(`SELECT * FROM categories WHERE id = ?`).get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM categories WHERE id = ?`).get(id);
    if (!existing) throw new AppError("Category not found", 404);

    const name = String(req.body.name ?? existing.name).trim();
    if (!name) throw new AppError("Category name is required", 400);

    const description = String(req.body.description ?? existing.description ?? "").trim();
    const icon = String(req.body.icon ?? existing.icon ?? "📦").trim();
    const isActive = req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE categories
        SET name = ?, slug = ?, description = ?, icon = ?, is_active = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(name, slugify(name), description, icon, isActive, id);

      db.prepare(`UPDATE products SET category = ? WHERE category_id = ?`).run(name, id);
    });
    tx();

    const updated = db.prepare(`SELECT * FROM categories WHERE id = ?`).get(id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authenticate, authorize("admin"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const linked = db.prepare(`SELECT COUNT(*) AS count FROM products WHERE category_id = ?`).get(id);
    if (linked.count > 0) {
      throw new AppError("Cannot delete a category that still has products assigned", 400);
    }
    const result = db.prepare(`DELETE FROM categories WHERE id = ?`).run(id);
    if (result.changes === 0) throw new AppError("Category not found", 404);
    res.json({ message: "Category deleted successfully" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
