const express = require("express");
const bcrypt = require("bcryptjs");
const { db } = require("../db");
const {
  authenticate,
  generateToken,
  authRateLimiter,
  AppError,
} = require("../middleware/auth");

const router = express.Router();

router.post("/register", authRateLimiter, (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPhone = String(phone || "").trim();

    if (!cleanName || cleanName.length < 2) {
      throw new AppError("Name must be at least 2 characters", 400);
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AppError("Valid email address is required", 400);
    }
    if (!password || String(password).length < 6) {
      throw new AppError("Password must be at least 6 characters", 400);
    }

    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(cleanEmail);
    if (existing) {
      throw new AppError("An account with this email already exists", 409);
    }

    const passwordHash = bcrypt.hashSync(String(password), 10);
    const result = db
      .prepare(`
        INSERT INTO users (name, email, password_hash, phone, role)
        VALUES (?, ?, ?, ?, 'customer')
      `)
      .run(cleanName, cleanEmail, passwordHash, cleanPhone);

    const user = db
      .prepare(`SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?`)
      .get(result.lastInsertRowid);

    const token = generateToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post("/login", authRateLimiter, (req, res, next) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new AppError("Email and password are required", 400);
    }

    const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(cleanEmail);
    if (!user || !user.is_active) {
      throw new AppError("Invalid email or password", 401);
    }

    const valid = bcrypt.compareSync(String(password), user.password_hash);
    if (!valid) {
      throw new AppError("Invalid email or password", 401);
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      created_at: user.created_at,
    };

    const token = generateToken(safeUser);
    res.json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.put("/profile", authenticate, (req, res, next) => {
  try {
    const { name, phone, currentPassword, newPassword } = req.body;
    const cleanName = String(name || req.user.name).trim();
    const cleanPhone = String(phone ?? req.user.phone ?? "").trim();

    if (!cleanName || cleanName.length < 2) {
      throw new AppError("Name must be at least 2 characters", 400);
    }

    if (newPassword) {
      if (String(newPassword).length < 6) {
        throw new AppError("New password must be at least 6 characters", 400);
      }
      const fullUser = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.user.id);
      if (!currentPassword || !bcrypt.compareSync(String(currentPassword), fullUser.password_hash)) {
        throw new AppError("Current password is incorrect", 400);
      }
      const nextHash = bcrypt.hashSync(String(newPassword), 10);
      db.prepare(`
        UPDATE users SET name = ?, phone = ?, password_hash = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(cleanName, cleanPhone, nextHash, req.user.id);
    } else {
      db.prepare(`
        UPDATE users SET name = ?, phone = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(cleanName, cleanPhone, req.user.id);
    }

    const updated = db
      .prepare(`SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?`)
      .get(req.user.id);
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
