const express = require("express");
const { db } = require("../db");
const { authenticate, AppError } = require("../middleware/auth");
const { calculateTotals } = require("../utils/settings");

const router = express.Router();

const ALLOWED_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const ALLOWED_PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];

function getOrderWithDetails(orderId) {
  const order = db
    .prepare(`
      SELECT o.*, u.name AS customer_name, u.email AS customer_email
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.id = ?
    `)
    .get(orderId);
  if (!order) return null;

  const items = db
    .prepare(`
      SELECT oi.*, p.image_url, p.icon
      FROM order_items oi
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE oi.order_id = ?
    `)
    .all(orderId);

  const payment = db.prepare(`SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1`).get(orderId);

  return { ...order, items, payment };
}

// GET /api/orders
router.get("/", authenticate, (req, res, next) => {
  try {
    const isPrivileged = req.user.role === "admin" || req.user.role === "staff";
    const { status = "", search = "", payment_status = "" } = req.query;

    const conditions = [];
    const params = [];

    if (!isPrivileged) {
      conditions.push("o.user_id = ?");
      params.push(req.user.id);
    }
    if (status && status !== "all") {
      conditions.push("o.status = ?");
      params.push(status);
    }
    if (payment_status && payment_status !== "all") {
      conditions.push("o.payment_status = ?");
      params.push(payment_status);
    }
    if (search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      conditions.push("(LOWER(o.order_number) LIKE ? OR LOWER(o.shipping_name) LIKE ? OR LOWER(u.email) LIKE ?)");
      params.push(q, q, q);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = db
      .prepare(`
        SELECT o.*, u.name AS customer_name, u.email AS customer_email,
               (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
               (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS total_units
        FROM orders o
        JOIN users u ON u.id = o.user_id
        ${where}
        ORDER BY o.id DESC
      `)
      .all(...params);

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id
router.get("/:id", authenticate, (req, res, next) => {
  try {
    const order = getOrderWithDetails(Number(req.params.id));
    if (!order) throw new AppError("Order not found", 404);

    const isPrivileged = req.user.role === "admin" || req.user.role === "staff";
    if (!isPrivileged && order.user_id !== req.user.id) {
      throw new AppError("You do not have access to this order", 403);
    }

    res.json(order);
  } catch (err) {
    next(err);
  }
});

// POST /api/orders
router.post("/", authenticate, (req, res, next) => {
  try {
    const {
      address_id,
      shipping_name,
      shipping_phone,
      shipping_address,
      payment_method = "cod",
      notes = "",
      items: requestedItems,
    } = req.body;

    if (!["cod", "simulated_online"].includes(payment_method)) {
      throw new AppError("Payment method must be 'cod' or 'simulated_online'", 400);
    }

    const placeOrderTx = db.transaction(() => {
      // Resolve delivery address
      let resolvedAddressId = null;
      let resolvedName = String(shipping_name || "").trim();
      let resolvedPhone = String(shipping_phone || "").trim();
      let resolvedAddress = String(shipping_address || "").trim();

      if (address_id) {
        const addr = db
          .prepare(`SELECT * FROM addresses WHERE id = ? AND user_id = ?`)
          .get(Number(address_id), req.user.id);
        if (!addr) throw new AppError("Selected delivery address not found", 404);
        resolvedAddressId = addr.id;
        resolvedName = addr.full_name;
        resolvedPhone = addr.phone;
        resolvedAddress = [addr.line1, addr.line2, addr.city, addr.state, addr.postal_code, addr.country]
          .filter(Boolean)
          .join(", ");
      }

      if (!resolvedName || !resolvedPhone || !resolvedAddress) {
        throw new AppError("Delivery name, phone, and address are required", 400);
      }

      // Load items from DB cart (preferred) or validate requestedItems
      const cart = db.prepare(`SELECT * FROM carts WHERE user_id = ?`).get(req.user.id);
      let lineRequests = [];

      if (cart) {
        lineRequests = db
          .prepare(`SELECT product_id, quantity FROM cart_items WHERE cart_id = ?`)
          .all(cart.id);
      }
      if (lineRequests.length === 0 && Array.isArray(requestedItems) && requestedItems.length > 0) {
        lineRequests = requestedItems.map((i) => ({
          product_id: Number(i.product_id),
          quantity: Number(i.quantity),
        }));
      }

      if (lineRequests.length === 0) {
        throw new AppError("Your cart is empty", 400);
      }

      // Fetch authoritative product records & validate stock
      const verifiedItems = [];
      for (const reqItem of lineRequests) {
        const qty = Number(reqItem.quantity);
        if (!Number.isInteger(qty) || qty <= 0) {
          throw new AppError("Each order item must have a positive integer quantity", 400);
        }
        const product = db
          .prepare(`SELECT * FROM products WHERE id = ? AND is_active = 1`)
          .get(Number(reqItem.product_id));
        if (!product) {
          throw new AppError(`Product ID ${reqItem.product_id} is unavailable`, 400);
        }
        if (product.stock < qty) {
          throw new AppError(
            `Insufficient stock for ${product.name} (available: ${product.stock}, requested: ${qty})`,
            400
          );
        }
        verifiedItems.push({ product, qty });
      }

      // Authoritative backend price & tax calculation
      const totals = calculateTotals(
        verifiedItems.map(({ product, qty }) => ({
          unit_price: product.price,
          quantity: qty,
        }))
      );

      const isSimulatedOnline = payment_method === "simulated_online";
      const orderStatus = isSimulatedOnline ? "confirmed" : "pending";
      const paymentStatus = isSimulatedOnline ? "paid" : "pending";
      const suffix = Math.floor(10000 + Math.random() * 90000);
      const orderNumber = `ORD-SP-${Date.now().toString().slice(-5)}${suffix.toString().slice(0, 2)}`;
      const trackingNumber = `TRK-SP-${suffix}`;

      const orderRes = db
        .prepare(`
          INSERT INTO orders (
            order_number, user_id, address_id, shipping_name, shipping_phone, shipping_address,
            subtotal, gst_rate, gst_amount, shipping_charge, total_amount,
            status, payment_method, payment_status, notes, tracking_number
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          orderNumber,
          req.user.id,
          resolvedAddressId,
          resolvedName,
          resolvedPhone,
          resolvedAddress,
          totals.subtotal,
          totals.gst_rate,
          totals.gst_amount,
          totals.shipping_charge,
          totals.total_amount,
          orderStatus,
          payment_method,
          paymentStatus,
          String(notes || "").trim(),
          trackingNumber
        );

      const orderId = orderRes.lastInsertRowid;

      const insertOrderItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const updateStock = db.prepare(`
        UPDATE products SET stock = stock - ?, updated_at = datetime('now')
        WHERE id = ? AND stock >= ?
      `);
      const insertStockTx = db.prepare(`
        INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, reference_id, note, created_by)
        VALUES (?, 'order', ?, ?, ?, 'order', ?, ?, ?)
      `);

      for (const { product, qty } of verifiedItems) {
        const lineTotal = Math.round(product.price * qty * 100) / 100;
        insertOrderItem.run(orderId, product.id, product.name, product.sku, product.price, qty, lineTotal);

        const stockRes = updateStock.run(qty, product.id, qty);
        if (stockRes.changes === 0) {
          throw new AppError(`Insufficient stock for ${product.name}`, 409);
        }

        insertStockTx.run(
          product.id,
          -qty,
          product.stock,
          product.stock - qty,
          orderId,
          `Order ${orderNumber}`,
          req.user.id
        );
      }

      db.prepare(`
        INSERT INTO payments (order_id, method, provider_label, transaction_ref, amount, status, is_simulated, paid_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        orderId,
        payment_method,
        isSimulatedOnline
          ? "Simulated Online Payment (Demo Gateway — No real money processed)"
          : "Cash on Delivery",
        isSimulatedOnline ? `SIM-TXN-${Date.now()}` : `COD-${orderNumber}`,
        totals.total_amount,
        paymentStatus,
        isSimulatedOnline ? new Date().toISOString() : ""
      );

      if (cart) {
        db.prepare(`DELETE FROM cart_items WHERE cart_id = ?`).run(cart.id);
      }

      return orderId;
    });

    const newOrderId = placeOrderTx();
    res.status(201).json(getOrderWithDetails(newOrderId));
  } catch (err) {
    next(err);
  }
});

// PUT /api/orders/:id/status
router.put("/:id/status", authenticate, (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
    if (!order) throw new AppError("Order not found", 404);

    const isPrivileged = req.user.role === "admin" || req.user.role === "staff";
    const { status, payment_status, tracking_number } = req.body;

    if (!isPrivileged) {
      if (order.user_id !== req.user.id) {
        throw new AppError("You cannot modify this order", 403);
      }
      if (status !== "cancelled" || !["pending", "confirmed"].includes(order.status)) {
        throw new AppError("Customers can only cancel pending or confirmed orders", 403);
      }
    }

    if (status && !ALLOWED_STATUSES.includes(status)) {
      throw new AppError("Invalid order status", 400);
    }
    if (payment_status && !ALLOWED_PAYMENT_STATUSES.includes(payment_status)) {
      throw new AppError("Invalid payment status", 400);
    }

    const nextStatus = status || order.status;
    if (order.status === "cancelled" && nextStatus !== "cancelled") {
      throw new AppError("Cancelled orders cannot be reopened", 400);
    }

    const updateTx = db.transaction(() => {
      let nextPaymentStatus = payment_status || order.payment_status;

      // Restore stock transactionally when transitioning into cancelled
      if (order.status !== "cancelled" && nextStatus === "cancelled") {
        const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(orderId);
        const restoreStock = db.prepare(`
          UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?
        `);
        const insertStockTx = db.prepare(`
          INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, reference_id, note, created_by)
          VALUES (?, 'cancel_restore', ?, ?, ?, 'order', ?, ?, ?)
        `);

        for (const item of items) {
          const prod = db.prepare(`SELECT stock FROM products WHERE id = ?`).get(item.product_id);
          if (prod) {
            restoreStock.run(item.quantity, item.product_id);
            insertStockTx.run(
              item.product_id,
              item.quantity,
              prod.stock,
              prod.stock + item.quantity,
              orderId,
              `Restored from cancelled order ${order.order_number}`,
              req.user.id
            );
          }
        }

        if (order.payment_status === "paid" && !payment_status) {
          nextPaymentStatus = "refunded";
          db.prepare(`UPDATE payments SET status = 'refunded' WHERE order_id = ?`).run(orderId);
        }
      } else if (nextStatus === "delivered" && order.payment_method === "cod" && !payment_status) {
        nextPaymentStatus = "paid";
        db.prepare(`UPDATE payments SET status = 'paid', paid_at = datetime('now') WHERE order_id = ?`).run(orderId);
      } else if (payment_status) {
        db.prepare(`UPDATE payments SET status = ? WHERE order_id = ?`).run(payment_status, orderId);
      }

      db.prepare(`
        UPDATE orders
        SET status = ?, payment_status = ?, tracking_number = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(
        nextStatus,
        nextPaymentStatus,
        tracking_number !== undefined ? String(tracking_number).trim() : order.tracking_number,
        orderId
      );
    });

    updateTx();
    res.json(getOrderWithDetails(orderId));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
