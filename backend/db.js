const path = require("path");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");

const dbPath = path.resolve(__dirname, process.env.DB_PATH || "./inventory.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

function slugify(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getColumnNames(tableName) {
  return db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all()
    .map((col) => col.name);
}

function addColumnIfMissing(tableName, columnName, definition) {
  const cols = getColumnNames(tableName);
  if (!cols.includes(columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('admin', 'staff', 'customer')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL DEFAULT 'Home',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      line1 TEXT NOT NULL,
      line2 TEXT DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT '📦',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      contact_person TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      gstin TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      category TEXT DEFAULT '',
      price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      supplier TEXT DEFAULT ''
    );
  `);

  // Preserve and migrate existing products table without losing existing rows
  addColumnIfMissing("products", "category_id", "INTEGER REFERENCES categories(id) ON DELETE SET NULL");
  addColumnIfMissing("products", "supplier_id", "INTEGER REFERENCES suppliers(id) ON DELETE SET NULL");
  addColumnIfMissing("products", "description", "TEXT DEFAULT ''");
  addColumnIfMissing("products", "cost_price", "REAL DEFAULT 0");
  addColumnIfMissing("products", "low_stock_threshold", "INTEGER DEFAULT 10");
  addColumnIfMissing("products", "image_url", "TEXT DEFAULT ''");
  addColumnIfMissing("products", "icon", "TEXT DEFAULT '📦'");
  addColumnIfMissing("products", "is_featured", "INTEGER DEFAULT 0");
  addColumnIfMissing("products", "is_active", "INTEGER DEFAULT 1");
  addColumnIfMissing("products", "created_at", "TEXT DEFAULT ''");
  addColumnIfMissing("products", "updated_at", "TEXT DEFAULT ''");

  db.exec(`
    UPDATE products
    SET created_at = COALESCE(NULLIF(created_at, ''), datetime('now')),
        updated_at = COALESCE(NULLIF(updated_at, ''), datetime('now')),
        low_stock_threshold = COALESCE(low_stock_threshold, 10),
        is_active = COALESCE(is_active, 1);

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      alt_text TEXT DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_number TEXT NOT NULL UNIQUE,
      supplier_id INTEGER NOT NULL,
      created_by INTEGER,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'ordered', 'received', 'cancelled')),
      total_amount REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      expected_date TEXT DEFAULT '',
      received_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      unit_cost REAL NOT NULL DEFAULT 0,
      line_total REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cart_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(cart_id, product_id),
      FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      address_id INTEGER,
      shipping_name TEXT NOT NULL,
      shipping_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      subtotal REAL NOT NULL DEFAULT 0,
      gst_rate REAL NOT NULL DEFAULT 0.18,
      gst_amount REAL NOT NULL DEFAULT 0,
      shipping_charge REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
      payment_method TEXT NOT NULL DEFAULT 'cod' CHECK(payment_method IN ('cod', 'simulated_online')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'paid', 'failed', 'refunded')),
      notes TEXT DEFAULT '',
      tracking_number TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
      FOREIGN KEY (address_id) REFERENCES addresses(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      product_sku TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      line_total REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      method TEXT NOT NULL,
      provider_label TEXT NOT NULL DEFAULT 'Cash on Delivery',
      transaction_ref TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'failed', 'refunded')),
      is_simulated INTEGER NOT NULL DEFAULT 1,
      paid_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS stock_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('in', 'out', 'adjustment', 'order', 'cancel_restore', 'purchase_order')),
      quantity_change INTEGER NOT NULL,
      previous_stock INTEGER NOT NULL,
      new_stock INTEGER NOT NULL,
      reference_type TEXT DEFAULT '',
      reference_id INTEGER,
      note TEXT DEFAULT '',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      title TEXT DEFAULT '',
      comment TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(product_id, user_id),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_supplier_id ON products(supplier_id);
    CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_stock_tx_product_id ON stock_transactions(product_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);
    CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON addresses(user_id);
  `);

  seedDefaults();
}

function seedDefaults() {
  const defaultSettings = {
    store_name: "StockPilot",
    store_tagline: "Smart Commerce & Fulfillment Platform",
    store_email: "support@stockpilot.local",
    store_phone: "+91 44 2815 4900",
    store_address: "Chennai Fulfillment Center FC-01, Guindy Industrial Estate, Chennai 600032",
    currency: "INR",
    gst_rate: process.env.DEFAULT_GST_RATE || "0.18",
    shipping_fee: "99",
    free_shipping_threshold: "999",
    default_low_stock_threshold: "10",
  };

  const upsertSetting = db.prepare(
    `INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)`
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    upsertSetting.run(key, String(value));
  }

  // Seed categories
  const defaultCategories = [
    { name: "Electronics", icon: "📱", description: "Audio, wearables, chargers, and everyday tech" },
    { name: "Home & Kitchen", icon: "🏠", description: "Cookware, hydration, fitness, and home essentials" },
    { name: "Apparel", icon: "👕", description: "Comfort basics and active footwear" },
    { name: "Beauty", icon: "🧴", description: "Skincare and personal care essentials" },
    { name: "Toys & Games", icon: "🧸", description: "Creative building sets and indoor games" },
  ];

  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (name, slug, description, icon) VALUES (?, ?, ?, ?)`
  );
  for (const cat of defaultCategories) {
    insertCat.run(cat.name, slugify(cat.name), cat.description, cat.icon);
  }

  // Ensure any category names on existing migrated products also exist in categories table
  const existingProductCats = db
    .prepare(`SELECT DISTINCT TRIM(category) AS category FROM products WHERE category IS NOT NULL AND TRIM(category) != ''`)
    .all();
  for (const row of existingProductCats) {
    insertCat.run(row.category, slugify(row.category), "", "📦");
  }

  // Seed suppliers
  const defaultSuppliers = [
    {
      name: "Demo Supplier",
      contact_person: "Arun Kumar",
      email: "arun@demosupplier.in",
      phone: "+91 98400 11223",
      address: "Ambattur Industrial Estate, Chennai",
      gstin: "33AABCD1234E1Z5",
      notes: "Original legacy supplier preserved from initial inventory",
    },
    {
      name: "Apex Tech Distributors",
      contact_person: "Priya Nair",
      email: "orders@apextech.in",
      phone: "+91 98801 44556",
      address: "Electronic City Phase 1, Bengaluru",
      gstin: "29AABCA7890F1Z2",
      notes: "Primary electronics & accessories wholesaler",
    },
    {
      name: "Vanguard Home & Lifestyle",
      contact_person: "Rohan Mehta",
      email: "supply@vanguardhome.in",
      phone: "+91 98201 77889",
      address: "Andheri East, Mumbai",
      gstin: "27AABCV5678G1Z9",
      notes: "Kitchenware, apparel, and lifestyle supplier",
    },
  ];
  const insertSup = db.prepare(`
    INSERT OR IGNORE INTO suppliers (name, contact_person, email, phone, address, gstin, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of defaultSuppliers) {
    insertSup.run(s.name, s.contact_person, s.email, s.phone, s.address, s.gstin, s.notes);
  }

  // Link existing migrated products to category_id & supplier_id if null
  db.exec(`
    UPDATE products
    SET category_id = (SELECT id FROM categories WHERE LOWER(categories.name) = LOWER(products.category) LIMIT 1)
    WHERE category_id IS NULL AND category IS NOT NULL AND TRIM(category) != '';

    UPDATE products
    SET supplier_id = (SELECT id FROM suppliers WHERE LOWER(suppliers.name) = LOWER(products.supplier) LIMIT 1)
    WHERE supplier_id IS NULL AND supplier IS NOT NULL AND TRIM(supplier) != '';
  `);

  // Seed demo users (admin, staff, customer) if not present
  const userCount = db.prepare(`SELECT COUNT(*) AS count FROM users`).get().count;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, phone, role)
      VALUES (?, ?, ?, ?, ?)
    `);
    const adminHash = bcrypt.hashSync("Admin@123", 10);
    const staffHash = bcrypt.hashSync("Staff@123", 10);
    const customerHash = bcrypt.hashSync("Customer@123", 10);

    insertUser.run("StockPilot Admin", "admin@stockpilot.local", adminHash, "+91 98400 10001", "admin");
    insertUser.run("Warehouse Staff", "staff@stockpilot.local", staffHash, "+91 98400 10002", "staff");
    const custRes = insertUser.run("Aarav Sharma", "customer@stockpilot.local", customerHash, "+91 98400 20001", "customer");

    db.prepare(`
      INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      custRes.lastInsertRowid,
      "Home",
      "Aarav Sharma",
      "+91 98400 20001",
      "42 Anna Salai, Teynampet",
      "Near Gemini Circle",
      "Chennai",
      "Tamil Nadu",
      "600018",
      "India",
      1
    );
  }

  // Seed additional catalog products if only legacy product(s) exist (< 3 products)
  const productCount = db.prepare(`SELECT COUNT(*) AS count FROM products`).get().count;
  if (productCount < 3) {
    const getCatId = db.prepare(`SELECT id FROM categories WHERE name = ?`);
    const getSupId = db.prepare(`SELECT id FROM suppliers WHERE name = ?`);
    const insertProduct = db.prepare(`
      INSERT OR IGNORE INTO products (
        name, sku, category, category_id, price, cost_price, stock,
        low_stock_threshold, supplier, supplier_id, description, icon, is_featured, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const seedProducts = [
      {
        name: "Wireless Earbuds Pro",
        sku: "EL-1042",
        category: "Electronics",
        price: 3499,
        cost_price: 2200,
        stock: 42,
        supplier: "Apex Tech Distributors",
        description: "Active noise cancellation earbuds with 30-hour battery life, dual-mic ENC, and USB-C fast charging.",
        icon: "🎧",
        is_featured: 1,
      },
      {
        name: "USB-C GaN Charger 65W",
        sku: "EL-1187",
        category: "Electronics",
        price: 1799,
        cost_price: 1050,
        stock: 8,
        supplier: "Apex Tech Distributors",
        description: "Compact 3-port GaN fast charger supporting PD 3.0 and PPS for laptops, tablets, and smartphones.",
        icon: "🔌",
        is_featured: 1,
      },
      {
        name: "Smart Watch Series 4",
        sku: "EL-1210",
        category: "Electronics",
        price: 5999,
        cost_price: 4100,
        stock: 0,
        supplier: "Apex Tech Distributors",
        description: "AMOLED fitness smartwatch with SpO2 tracking, Bluetooth calling, and 7-day battery backup.",
        icon: "⌚",
        is_featured: 0,
      },
      {
        name: "Stainless Steel Bottle 1L",
        sku: "HK-2210",
        category: "Home & Kitchen",
        price: 699,
        cost_price: 380,
        stock: 64,
        supplier: "Vanguard Home & Lifestyle",
        description: "Double-wall vacuum insulated 304 stainless steel bottle keeping drinks cold for 24h or hot for 12h.",
        icon: "🍶",
        is_featured: 1,
      },
      {
        name: "Non-stick Skillet Pan 28cm",
        sku: "HK-2294",
        category: "Home & Kitchen",
        price: 1299,
        cost_price: 750,
        stock: 31,
        supplier: "Vanguard Home & Lifestyle",
        description: "PFOA-free granite-coated induction-compatible skillet with ergonomic stay-cool bakelite handle.",
        icon: "🍳",
        is_featured: 0,
      },
      {
        name: "Cotton Crew Tee, Navy",
        sku: "AP-3307",
        category: "Apparel",
        price: 499,
        cost_price: 240,
        stock: 120,
        supplier: "Vanguard Home & Lifestyle",
        description: "100% combed bio-washed 180 GSM cotton crew neck t-shirt built for breathable all-day comfort.",
        icon: "👕",
        is_featured: 1,
      },
      {
        name: "Running Shoes, Carbon Black",
        sku: "AP-3391",
        category: "Apparel",
        price: 2799,
        cost_price: 1650,
        stock: 6,
        supplier: "Vanguard Home & Lifestyle",
        description: "Lightweight engineered mesh running shoes with responsive EVA midsole cushioning.",
        icon: "👟",
        is_featured: 1,
      },
      {
        name: "Vitamin C Glow Serum 30ml",
        sku: "BT-4021",
        category: "Beauty",
        price: 899,
        cost_price: 420,
        stock: 27,
        supplier: "Vanguard Home & Lifestyle",
        description: "15% L-Ascorbic Acid + Ferulic Acid daily brightening serum suitable for all skin types.",
        icon: "🧴",
        is_featured: 0,
      },
      {
        name: "Building Blocks Set 500pc",
        sku: "TG-5150",
        category: "Toys & Games",
        price: 1499,
        cost_price: 820,
        stock: 15,
        supplier: "Vanguard Home & Lifestyle",
        description: "500-piece interlocking STEM construction bricks in a reusable storage box for ages 5+.",
        icon: "🧱",
        is_featured: 0,
      },
      {
        name: "TPE Yoga Mat 6mm",
        sku: "HK-2331",
        category: "Home & Kitchen",
        price: 899,
        cost_price: 460,
        stock: 4,
        supplier: "Vanguard Home & Lifestyle",
        description: "Anti-slip dual-layer eco-friendly TPE exercise mat with alignment lines and carry strap.",
        icon: "🧘",
        is_featured: 0,
      },
    ];

    for (const p of seedProducts) {
      const cat = getCatId.get(p.category);
      const sup = getSupId.get(p.supplier);
      insertProduct.run(
        p.name,
        p.sku,
        p.category,
        cat ? cat.id : null,
        p.price,
        p.cost_price,
        p.stock,
        10,
        p.supplier,
        sup ? sup.id : null,
        p.description,
        p.icon,
        p.is_featured
      );
    }

    // Update legacy Wireless Mouse icon & description if empty
    db.prepare(`
      UPDATE products
      SET icon = COALESCE(NULLIF(icon, ''), '🖱️'),
          description = CASE WHEN description = '' THEN 'Ergonomic 2.4GHz wireless optical mouse with silent click switches and USB nano receiver.' ELSE description END,
          cost_price = CASE WHEN cost_price = 0 THEN 520 ELSE cost_price END,
          is_featured = 1
      WHERE sku = 'MOUSE-101'
    `).run();
  }

  // Attach real product studio images to seeded SKUs when image_url is not yet set
  const defaultProductImages = {
    "MOUSE-101": "/uploads/products/mouse-101.jpg",
    "EL-1042": "/uploads/products/el-1042.jpg",
    "EL-1187": "/uploads/products/el-1187.jpg",
    "EL-1210": "/uploads/products/el-1210.jpg",
    "HK-2210": "/uploads/products/hk-2210.jpg",
    "HK-2294": "/uploads/products/hk-2294.jpg",
    "AP-3307": "/uploads/products/ap-3307.jpg",
    "AP-3391": "/uploads/products/ap-3391.jpg",
    "BT-4021": "/uploads/products/bt-4021.jpg",
    "TG-5150": "/uploads/products/tg-5150.jpg",
    "HK-2331": "/uploads/products/hk-2331.jpg",
  };
  const findProdBySku = db.prepare(`SELECT id, name, image_url FROM products WHERE sku = ?`);
  const setProdImg = db.prepare(`UPDATE products SET image_url = ? WHERE id = ?`);
  const countProdImgs = db.prepare(`SELECT COUNT(*) AS count FROM product_images WHERE product_id = ?`);
  const insertProdImg = db.prepare(`
    INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
    VALUES (?, ?, ?, 1)
  `);

  for (const [sku, imgUrl] of Object.entries(defaultProductImages)) {
    const prod = findProdBySku.get(sku);
    if (!prod) continue;
    if (!prod.image_url) {
      setProdImg.run(imgUrl, prod.id);
    }
    if (countProdImgs.get(prod.id).count === 0) {
      insertProdImg.run(prod.id, imgUrl, prod.name);
    }
  }

  // Seed initial stock_transactions if empty so movement history has baseline entries
  const txCount = db.prepare(`SELECT COUNT(*) AS count FROM stock_transactions`).get().count;
  if (txCount === 0) {
    const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get();
    const allProducts = db.prepare(`SELECT id, stock FROM products`).all();
    const insertTx = db.prepare(`
      INSERT INTO stock_transactions (product_id, type, quantity_change, previous_stock, new_stock, reference_type, note, created_by)
      VALUES (?, 'in', ?, 0, ?, 'seed', 'Initial inventory balance', ?)
    `);
    for (const p of allProducts) {
      if (p.stock > 0) {
        insertTx.run(p.id, p.stock, p.stock, admin ? admin.id : null);
      }
    }
  }

  // Seed a sample delivered order + purchase order if orders table is empty so analytics & charts look alive immediately
  const orderCount = db.prepare(`SELECT COUNT(*) AS count FROM orders`).get().count;
  if (orderCount === 0) {
    const customer = db.prepare(`SELECT id, name, phone FROM users WHERE role = 'customer' LIMIT 1`).get();
    const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get();
    const addr = customer
      ? db.prepare(`SELECT * FROM addresses WHERE user_id = ? LIMIT 1`).get(customer.id)
      : null;
    const p1 = db.prepare(`SELECT * FROM products WHERE sku = 'MOUSE-101'`).get();
    const p2 = db.prepare(`SELECT * FROM products WHERE sku = 'EL-1042'`).get();

    if (customer && p1 && p2) {
      const subtotal = p1.price * 2 + p2.price * 1;
      const gstRate = 0.18;
      const gstAmount = Math.round(subtotal * gstRate);
      const shippingCharge = subtotal >= 999 ? 0 : 99;
      const totalAmount = subtotal + gstAmount + shippingCharge;
      const shippingAddress = addr
        ? `${addr.line1}, ${addr.city}, ${addr.state} ${addr.postal_code}`
        : "42 Anna Salai, Chennai, Tamil Nadu 600018";

      const orderRes = db.prepare(`
        INSERT INTO orders (
          order_number, user_id, address_id, shipping_name, shipping_phone, shipping_address,
          subtotal, gst_rate, gst_amount, shipping_charge, total_amount,
          status, payment_method, payment_status, tracking_number, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'delivered', 'simulated_online', 'paid', 'TRK-SP-10001', datetime('now', '-2 days'))
      `).run(
        "ORD-SP-10001",
        customer.id,
        addr ? addr.id : null,
        customer.name,
        customer.phone || "+91 98400 20001",
        shippingAddress,
        subtotal,
        gstRate,
        gstAmount,
        shippingCharge,
        totalAmount
      );

      const orderId = orderRes.lastInsertRowid;
      db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(orderId, p1.id, p1.name, p1.sku, p1.price, 2, p1.price * 2);

      db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(orderId, p2.id, p2.name, p2.sku, p2.price, 1, p2.price);

      db.prepare(`
        INSERT INTO payments (order_id, method, provider_label, transaction_ref, amount, status, is_simulated, paid_at)
        VALUES (?, 'simulated_online', 'Simulated Online Payment (Demo Gateway)', 'SIM-PAY-10001', ?, 'paid', 1, datetime('now', '-2 days'))
      `).run(orderId, totalAmount);

      // Seed one sample review
      db.prepare(`
        INSERT OR IGNORE INTO reviews (product_id, user_id, rating, title, comment)
        VALUES (?, ?, 5, 'Smooth and reliable', 'Great build quality and fast dispatch from StockPilot.')
      `).run(p1.id, customer.id);

      // Seed one sample purchase order
      const sup = db.prepare(`SELECT id FROM suppliers LIMIT 1`).get();
      if (sup) {
        const poRes = db.prepare(`
          INSERT INTO purchase_orders (po_number, supplier_id, created_by, status, total_amount, notes, expected_date)
          VALUES ('PO-SP-2001', ?, ?, 'ordered', ?, 'Monthly replenishment for wireless accessories', date('now', '+5 days'))
        `).run(sup.id, admin ? admin.id : null, (p1.cost_price || 500) * 20);
        db.prepare(`
          INSERT INTO purchase_order_items (purchase_order_id, product_id, quantity, unit_cost, line_total)
          VALUES (?, ?, 20, ?, ?)
        `).run(poRes.lastInsertRowid, p1.id, p1.cost_price || 500, (p1.cost_price || 500) * 20);
      }
    }
  }
}

initializeDatabase();

module.exports = { db, slugify, initializeDatabase };
