const express = require("express");
const { db } = require("../db");
const { authenticate, AppError } = require("../middleware/auth");
const { calculateTotals } = require("../utils/settings");

const router = express.Router();

function getOrCreateCart(userId) {
  let cart = db.prepare(`SELECT * FROM carts WHERE user_id = ?`).get(userId);
  if (!cart) {
    const res = db.prepare(`INSERT INTO carts (user_id) VALUES (?)`).run(userId);
    cart = db.prepare(`SELECT * FROM carts WHERE id = ?`).get(res.lastInsertRowid);
  }
  return cart;
}

function buildCartResponse(userId) {
  const cart = getOrCreateCart(userId);
  const items = db
    .prepare(`
      SELECT
        ci.id,
        ci.product_id,
        ci.quantity,
        p.name,
        p.sku,
        COALESCE(c.name, p.category, '') AS category,
        p.price,
        p.stock,
        p.image_url,
        p.icon,
        p.is_active
      FROM cart_items ci
      JOIN products p ON p.id = ci.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE ci.cart_id = ?
      ORDER BY ci.id DESC
    `)
    .all(cart.id);

  const validItems = items.filter((item) => item.is_active === 1);
  const totals = calculateTotals(
    validItems.map((i) => ({ unit_price: i.price, quantity: i.quantity }))
  );

  return {
    cart_id: cart.id,
    items: validItems,
    item_count: validItems.reduce((sum, i) => sum + i.quantity, 0),
    ...totals,
  };
}

router.get("/", authenticate, (req, res, next) => {
  try {
    res.json(buildCartResponse(req.user.id));
  } catch (err) {
    next(err);
  }
});

router.post("/", authenticate, (req, res, next) => {
  try {
    const productId = Number(req.body.product_id);
    const qtyToAdd = Number(req.body.quantity ?? 1);

    if (!productId || !Number.isInteger(qtyToAdd) || qtyToAdd <= 0) {
      throw new AppError("Valid product_id and positive integer quantity are required", 400);
    }

    const product = db.prepare(`SELECT * FROM products WHERE id = ? AND is_active = 1`).get(productId);
    if (!product) throw new AppError("Product not found", 404);
    if (product.stock <= 0) throw new AppError("This product is currently out of stock", 400);

    const cart = getOrCreateCart(req.user.id);
    const existingItem = db
      .prepare(`SELECT * FROM cart_items WHERE cart_id = ? AND product_id = ?`)
      .get(cart.id, productId);

    const nextQty = (existingItem ? existingItem.quantity : 0) + qtyToAdd;
    if (nextQty > product.stock) {
      throw new AppError(`Only ${product.stock} unit(s) available in stock`, 400);
    }

    if (existingItem) {
      db.prepare(`
        UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?
      `).run(nextQty, existingItem.id);
    } else {
      db.prepare(`
        INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)
      `).run(cart.id, productId, nextQty);
    }

    res.status(201).json(buildCartResponse(req.user.id));
  } catch (err) {
    next(err);
  }
});

router.put("/:id", authenticate, (req, res, next) => {
  try {
    const paramId = Number(req.params.id);
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new AppError("Quantity must be a non-negative integer", 400);
    }

    const cart = getOrCreateCart(req.user.id);
    // Support matching either cart_item.id or product_id for ergonomic REST clients
    const item = db
      .prepare(`SELECT * FROM cart_items WHERE cart_id = ? AND (id = ? OR product_id = ?)`)
      .get(cart.id, paramId, paramId);

    if (!item) throw new AppError("Cart item not found", 404);

    if (quantity === 0) {
      db.prepare(`DELETE FROM cart_items WHERE id = ?`).run(item.id);
      return res.json(buildCartResponse(req.user.id));
    }

    const product = db.prepare(`SELECT stock, is_active FROM products WHERE id = ?`).get(item.product_id);
    if (!product || !product.is_active) throw new AppError("Product is no longer available", 400);
    if (quantity > product.stock) {
      throw new AppError(`Only ${product.stock} unit(s) available in stock`, 400);
    }

    db.prepare(`UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?`).run(
      quantity,
      item.id
    );

    res.json(buildCartResponse(req.user.id));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", authenticate, (req, res, next) => {
  try {
    const paramId = Number(req.params.id);
    const cart = getOrCreateCart(req.user.id);
    const result = db
      .prepare(`DELETE FROM cart_items WHERE cart_id = ? AND (id = ? OR product_id = ?)`)
      .run(cart.id, paramId, paramId);

    if (result.changes === 0) throw new AppError("Cart item not found", 404);
    res.json(buildCartResponse(req.user.id));
  } catch (err) {
    next(err);
  }
});

router.delete("/", authenticate, (req, res, next) => {
  try {
    const cart = getOrCreateCart(req.user.id);
    db.prepare(`DELETE FROM cart_items WHERE cart_id = ?`).run(cart.id);
    res.json(buildCartResponse(req.user.id));
  } catch (err) {
    next(err);
  }
});

module.exports = { router, buildCartResponse };
