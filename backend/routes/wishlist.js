const express = require("express");
const { db } = require("../db");
const { authenticate, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, (req, res, next) => {
  try {
    const items = db
      .prepare(`
        SELECT w.id AS wishlist_id, w.created_at AS saved_at,
               p.*, COALESCE(c.name, p.category, '') AS category
        FROM wishlists w
        JOIN products p ON p.id = w.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE w.user_id = ? AND p.is_active = 1
        ORDER BY w.created_at DESC
      `)
      .all(req.user.id);
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, (req, res, next) => {
  try {
    const productId = Number(req.body.product_id);
    const product = db.prepare(`SELECT id FROM products WHERE id = ? AND is_active = 1`).get(productId);
    if (!product) throw new AppError("Product not found", 404);

    const existing = db
      .prepare(`SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?`)
      .get(req.user.id, productId);

    if (existing) {
      db.prepare(`DELETE FROM wishlists WHERE id = ?`).run(existing.id);
      return res.json({ wished: false, product_id: productId });
    }

    db.prepare(`INSERT INTO wishlists (user_id, product_id) VALUES (?, ?)`).run(
      req.user.id,
      productId
    );
    res.status(201).json({ wished: true, product_id: productId });
  } catch (err) {
    next(err);
  }
});

router.delete("/:productId", authenticate, (req, res, next) => {
  try {
    db.prepare(`DELETE FROM wishlists WHERE user_id = ? AND product_id = ?`).run(
      req.user.id,
      Number(req.params.productId)
    );
    res.json({ message: "Removed from wishlist" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
