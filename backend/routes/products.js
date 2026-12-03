const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { db, slugify } = require("../db");
const { authenticate, optionalAuth, authorize, AppError } = require("../middleware/auth");

const router = express.Router();

const uploadDir = path.resolve(__dirname, "../uploads/products");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || ".png").toLowerCase();
    cb(null, `prod-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new AppError("Only image files are allowed", 400));
    }
    cb(null, true);
  },
});

function resolveCategory({ category_id, category }) {
  if (category_id) {
    const cat = db.prepare(`SELECT id, name, icon FROM categories WHERE id = ?`).get(Number(category_id));
    if (cat) return cat;
  }
  if (category && String(category).trim()) {
    const clean = String(category).trim();
    let cat = db.prepare(`SELECT id, name, icon FROM categories WHERE LOWER(name) = LOWER(?)`).get(clean);
    if (!cat) {
      const res = db
        .prepare(`INSERT INTO categories (name, slug, icon) VALUES (?, ?, '📦')`)
        .run(clean, slugify(clean));
      cat = { id: res.lastInsertRowid, name: clean, icon: "📦" };
    }
    return cat;
  }
  return null;
}

function resolveSupplier({ supplier_id, supplier }) {
  if (supplier_id) {
    const sup = db.prepare(`SELECT id, name FROM suppliers WHERE id = ?`).get(Number(supplier_id));
    if (sup) return sup;
  }
  if (supplier && String(supplier).trim()) {
    const clean = String(supplier).trim();
    const sup = db.prepare(`SELECT id, name FROM suppliers WHERE LOWER(name) = LOWER(?)`).get(clean);
    if (sup) return sup;
    return { id: null, name: clean };
  }
  return { id: null, name: "" };
}

function enrichProduct(row) {
  if (!row) return null;
  const images = db
    .prepare(`SELECT id, image_url, alt_text, is_primary FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC`)
    .all(row.id);
  const reviewStats = db
    .prepare(`SELECT COUNT(*) AS review_count, COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating FROM reviews WHERE product_id = ?`)
    .get(row.id);

  return {
    ...row,
    images,
    review_count: reviewStats.review_count,
    avg_rating: reviewStats.avg_rating,
  };
}

// GET /api/products
router.get("/", optionalAuth, (req, res, next) => {
  try {
    const {
      search = "",
      category = "",
      category_id = "",
      minPrice = "",
      maxPrice = "",
      stockStatus = "",
      featured = "",
      sort = "newest",
      includeInactive = "",
    } = req.query;

    const conditions = [];
    const params = [];

    const isPrivileged = req.user && (req.user.role === "admin" || req.user.role === "staff");
    if (!(isPrivileged && includeInactive === "true")) {
      conditions.push("p.is_active = 1");
    }

    if (search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      conditions.push("(LOWER(p.name) LIKE ? OR LOWER(p.sku) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(COALESCE(c.name, p.category, '')) LIKE ?)");
      params.push(q, q, q, q);
    }

    if (category_id) {
      conditions.push("p.category_id = ?");
      params.push(Number(category_id));
    } else if (category && category !== "All") {
      conditions.push("LOWER(COALESCE(c.name, p.category, '')) = LOWER(?)");
      params.push(category.trim());
    }

    if (minPrice !== "" && !Number.isNaN(Number(minPrice))) {
      conditions.push("p.price >= ?");
      params.push(Number(minPrice));
    }
    if (maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
      conditions.push("p.price <= ?");
      params.push(Number(maxPrice));
    }

    if (stockStatus === "in_stock") {
      conditions.push("p.stock > 0");
    } else if (stockStatus === "low_stock") {
      conditions.push("p.stock > 0 AND p.stock <= COALESCE(p.low_stock_threshold, 10)");
    } else if (stockStatus === "out_of_stock") {
      conditions.push("p.stock = 0");
    }

    if (featured === "true") {
      conditions.push("p.is_featured = 1");
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    let orderBy = "p.id DESC";
    if (sort === "price_asc") orderBy = "p.price ASC, p.id DESC";
    else if (sort === "price_desc") orderBy = "p.price DESC, p.id DESC";
    else if (sort === "name_asc") orderBy = "LOWER(p.name) ASC";
    else if (sort === "stock_asc") orderBy = "p.stock ASC, p.id DESC";
    else if (sort === "rating_desc") orderBy = "avg_rating DESC, review_count DESC, p.id DESC";

    const rows = db
      .prepare(`
        SELECT
          p.*,
          COALESCE(c.name, p.category, 'Uncategorized') AS category,
          COALESCE(s.name, p.supplier, '') AS supplier,
          (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count,
          (SELECT COALESCE(ROUND(AVG(r.rating), 1), 0) FROM reviews r WHERE r.product_id = p.id) AS avg_rating
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN suppliers s ON s.id = p.supplier_id
        ${whereClause}
        ORDER BY ${orderBy}
      `)
      .all(...params);

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id
router.get("/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const product = db
      .prepare(`
        SELECT
          p.*,
          COALESCE(c.name, p.category, 'Uncategorized') AS category,
          COALESCE(s.name, p.supplier, '') AS supplier
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN suppliers s ON s.id = p.supplier_id
        WHERE p.id = ?
      `)
      .get(id);

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    const reviews = db
      .prepare(`
        SELECT r.*, u.name AS user_name
        FROM reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.product_id = ?
        ORDER BY r.created_at DESC
      `)
      .all(id);

    res.json({ ...enrichProduct(product), reviews });
  } catch (err) {
    next(err);
  }
});

// POST /api/products
router.post("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const {
      name,
      sku,
      category,
      category_id,
      price,
      cost_price,
      stock,
      low_stock_threshold,
      supplier,
      supplier_id,
      description,
      image_url,
      icon,
      is_featured,
    } = req.body;

    const cleanName = String(name || "").trim();
    const cleanSku = String(sku || "").trim().toUpperCase();
    const numPrice = Number(price);
    const numStock = Number(stock ?? 0);

    if (!cleanName || !cleanSku) {
      throw new AppError("Product name and SKU are required", 400);
    }
    if (Number.isNaN(numPrice) || numPrice < 0) {
      throw new AppError("Price must be a valid non-negative number", 400);
    }
    if (!Number.isInteger(numStock) || numStock < 0) {
      throw new AppError("Stock must be a non-negative integer", 400);
    }

    const cat = resolveCategory({ category_id, category });
    const sup = resolveSupplier({ supplier_id, supplier });

    const tx = db.transaction(() => {
      const result = db
        .prepare(`
          INSERT INTO products (
            name, sku, category, category_id, price, cost_price, stock,
            low_stock_threshold, supplier, supplier_id, description, image_url,
            icon, is_featured, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'), datetime('now'))
        `)
        .run(
          cleanName,
          cleanSku,
          cat ? cat.name : "",
          cat ? cat.id : null,
          numPrice,
          Math.max(0, Number(cost_price) || 0),
          numStock,
          Math.max(0, parseInt(low_stock_threshold ?? 10, 10) || 10),
          sup.name,
          sup.id,
          String(description || "").trim(),
          String(image_url || "").trim(),
          String(icon || (cat ? cat.icon : "📦")).trim(),
          is_featured ? 1 : 0
        );

      const newId = result.lastInsertRowid;

      if (image_url && String(image_url).trim()) {
        db.prepare(`
          INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
          VALUES (?, ?, ?, 1)
        `).run(newId, String(image_url).trim(), cleanName);
      }

      if (numStock > 0) {
        db.prepare(`
          INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, note, created_by)
          VALUES (?, 'in', ?, 0, ?, 'product_create', 'Opening stock on product creation', ?)
        `).run(newId, numStock, numStock, req.user.id);
      }

      return newId;
    });

    const createdId = tx();
    const saved = db.prepare(`SELECT * FROM products WHERE id = ?`).get(createdId);
    res.status(201).json(enrichProduct(saved));
  } catch (err) {
    next(err);
  }
});

// PUT /api/products/:id
router.put("/:id", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id);
    if (!existing) {
      throw new AppError("Product not found", 404);
    }

    const cleanName = String(req.body.name ?? existing.name).trim();
    const cleanSku = String(req.body.sku ?? existing.sku).trim().toUpperCase();
    const numPrice = req.body.price !== undefined ? Number(req.body.price) : existing.price;
    const numCost = req.body.cost_price !== undefined ? Number(req.body.cost_price) : existing.cost_price;
    const numStock = req.body.stock !== undefined ? Number(req.body.stock) : existing.stock;

    if (!cleanName || !cleanSku) {
      throw new AppError("Product name and SKU are required", 400);
    }
    if (Number.isNaN(numPrice) || numPrice < 0) {
      throw new AppError("Price must be a valid non-negative number", 400);
    }
    if (!Number.isInteger(numStock) || numStock < 0) {
      throw new AppError("Stock must be a non-negative integer", 400);
    }

    const cat = resolveCategory({
      category_id: req.body.category_id !== undefined ? req.body.category_id : existing.category_id,
      category: req.body.category !== undefined ? req.body.category : existing.category,
    });
    const sup = resolveSupplier({
      supplier_id: req.body.supplier_id !== undefined ? req.body.supplier_id : existing.supplier_id,
      supplier: req.body.supplier !== undefined ? req.body.supplier : existing.supplier,
    });

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE products
        SET name = ?, sku = ?, category = ?, category_id = ?, price = ?, cost_price = ?,
            stock = ?, low_stock_threshold = ?, supplier = ?, supplier_id = ?,
            description = ?, image_url = ?, icon = ?, is_featured = ?, is_active = ?,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(
        cleanName,
        cleanSku,
        cat ? cat.name : "",
        cat ? cat.id : null,
        numPrice,
        Math.max(0, Number(numCost) || 0),
        numStock,
        Math.max(0, parseInt(req.body.low_stock_threshold ?? existing.low_stock_threshold ?? 10, 10) || 10),
        sup.name,
        sup.id,
        String(req.body.description ?? existing.description ?? "").trim(),
        String(req.body.image_url ?? existing.image_url ?? "").trim(),
        String(req.body.icon ?? existing.icon ?? "📦").trim(),
        req.body.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : existing.is_featured,
        req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active,
        id
      );

      if (numStock !== existing.stock) {
        const diff = numStock - existing.stock;
        db.prepare(`
          INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, note, created_by)
          VALUES (?, 'adjustment', ?, ?, ?, 'product_edit', 'Stock updated via product edit', ?)
        `).run(id, diff, existing.stock, numStock, req.user.id);
      }
    });

    tx();
    const updated = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id);
    res.json(enrichProduct(updated));
  } catch (err) {
    next(err);
  }
});

// POST /api/products/:id/image (Multer image upload)
router.post(
  "/:id/image",
  authenticate,
  authorize("admin", "staff"),
  upload.single("image"),
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id);
      if (!existing) {
        throw new AppError("Product not found", 404);
      }
      if (!req.file) {
        throw new AppError("Image file is required", 400);
      }

      const imageUrl = `/uploads/products/${req.file.filename}`;
      const tx = db.transaction(() => {
        db.prepare(`UPDATE product_images SET is_primary = 0 WHERE product_id = ?`).run(id);
        db.prepare(`
          INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
          VALUES (?, ?, ?, 1)
        `).run(id, imageUrl, existing.name);
        db.prepare(`UPDATE products SET image_url = ?, updated_at = datetime('now') WHERE id = ?`).run(
          imageUrl,
          id
        );
      });
      tx();

      const updated = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id);
      res.status(201).json({ image_url: imageUrl, product: enrichProduct(updated) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/products/:id/reviews
router.post("/:id/reviews", authenticate, (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    const product = db.prepare(`SELECT id FROM products WHERE id = ?`).get(productId);
    if (!product) throw new AppError("Product not found", 404);

    const rating = Number(req.body.rating);
    const title = String(req.body.title || "").trim();
    const comment = String(req.body.comment || "").trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError("Rating must be an integer between 1 and 5", 400);
    }

    db.prepare(`
      INSERT INTO reviews (product_id, user_id, rating, title, comment, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      ON CONFLICT(product_id, user_id)
      DO UPDATE SET rating = excluded.rating, title = excluded.title, comment = excluded.comment, updated_at = datetime('now')
    `).run(productId, req.user.id, rating, title, comment);

    const reviews = db
      .prepare(`
        SELECT r.*, u.name AS user_name
        FROM reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.product_id = ?
        ORDER BY r.created_at DESC
      `)
      .all(productId);

    res.status(201).json({ reviews });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id
router.delete("/:id", authenticate, authorize("admin"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const hasOrders = db.prepare(`SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?`).get(id).count;
    if (hasOrders > 0) {
      // Soft-deactivate products referenced by historical orders so foreign keys & order history stay intact
      const result = db
        .prepare(`UPDATE products SET is_active = 0, updated_at = datetime('now') WHERE id = ?`)
        .run(id);
      if (result.changes === 0) throw new AppError("Product not found", 404);
      return res.json({ message: "Product archived because it appears in existing orders", archived: true });
    }

    const result = db.prepare(`DELETE FROM products WHERE id = ?`).run(id);
    if (result.changes === 0) {
      throw new AppError("Product not found", 404);
    }
    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
