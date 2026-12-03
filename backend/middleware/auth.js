const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const { db } = require("../db");

const JWT_SECRET = process.env.JWT_SECRET || "stockpilot_dev_fallback_secret_change_me";

class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare(`SELECT id, name, email, phone, role, is_active, created_at FROM users WHERE id = ?`)
      .get(decoded.id);

    if (!user || !user.is_active) {
      return res.status(401).json({ error: "User account is inactive or missing" });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = db
        .prepare(`SELECT id, name, email, phone, role, is_active FROM users WHERE id = ?`)
        .get(decoded.id);
      if (user && user.is_active) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions for this action" });
    }
    next();
  };
}

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Please try again shortly." },
});

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err && err.code === "SQLITE_CONSTRAINT_UNIQUE") {
    return res.status(409).json({ error: "A record with this unique value already exists" });
  }
  if (err && err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
    return res.status(400).json({ error: "Referenced record does not exist or is in use" });
  }
  if (err && err.name === "MulterError") {
    return res.status(400).json({ error: err.message });
  }

  const status = err.statusCode || 500;
  const message = status >= 500 ? "Internal server error" : err.message;
  if (status >= 500) {
    console.error("[ServerError]", err);
  }
  res.status(status).json({ error: message });
}

module.exports = {
  AppError,
  generateToken,
  authenticate,
  optionalAuth,
  authorize,
  authRateLimiter,
  errorHandler,
};
