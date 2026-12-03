const express = require("express");
const { db } = require("../db");
const { authenticate, authorize, AppError } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim().toLowerCase();
    const params = [];
    let where = "WHERE u.role = 'customer'";
    if (search) {
      where += " AND (LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.phone) LIKE ?)";
      const q = `%${search}%`;
      params.push(q, q, q);
    }

    const customers = db
      .prepare(`
        SELECT
          u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
          COUNT(o.id) AS order_count,
          COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS total_spent,
          MAX(o.created_at) AS last_order_at
        FROM users u
        LEFT JOIN orders o ON o.user_id = u.id
        ${where}
        GROUP BY u.id
        ORDER BY u.id DESC
      `)
      .all(...params);

    res.json(customers);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", authenticate, authorize("admin", "staff"), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const customer = db
      .prepare(`SELECT id, name, email, phone, role, is_active, created_at FROM users WHERE id = ?`)
      .get(id);
    if (!customer) throw new AppError("Customer not found", 404);

    const addresses = db.prepare(`SELECT * FROM addresses WHERE user_id = ?`).all(id);
    const orders = db
      .prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC`)
      .all(id);

    res.json({ ...customer, addresses, orders });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
