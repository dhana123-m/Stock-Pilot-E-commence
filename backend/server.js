
const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// SQLite database
const db = new Database("inventory.db");

// Create products table
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    sku TEXT UNIQUE NOT NULL,
    category TEXT,
    price REAL DEFAULT 0,
    stock INTEGER DEFAULT 0,
    supplier TEXT
  )
`);

// Get all products
app.get("/api/products", (req, res) => {
  try {
    const products = db
      .prepare("SELECT * FROM products ORDER BY id DESC")
      .all();

    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add product
app.post("/api/products", (req, res) => {
  try {
    const { name, sku, category, price, stock, supplier } = req.body;

    if (!name || !sku) {
      return res.status(400).json({
        error: "Product name and SKU are required",
      });
    }

    const result = db
      .prepare(`
        INSERT INTO products
        (name, sku, category, price, stock, supplier)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        name,
        sku,
        category || "",
        Number(price) || 0,
        Number(stock) || 0,
        supplier || ""
      );

    const savedProduct = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(result.lastInsertRowid);

    res.status(201).json(savedProduct);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update product
app.put("/api/products/:id", (req, res) => {
  try {
    const { name, sku, category, price, stock, supplier } = req.body;

    const result = db
      .prepare(`
        UPDATE products
        SET name = ?, sku = ?, category = ?,
            price = ?, stock = ?, supplier = ?
        WHERE id = ?
      `)
      .run(
        name,
        sku,
        category || "",
        Number(price) || 0,
        Number(stock) || 0,
        supplier || "",
        req.params.id
      );

    if (result.changes === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    const updatedProduct = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(req.params.id);

    res.json(updatedProduct);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete product
app.delete("/api/products/:id", (req, res) => {
  try {
    const result = db
      .prepare("DELETE FROM products WHERE id = ?")
      .run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Inventory backend running at http://localhost:${PORT}`);
});
