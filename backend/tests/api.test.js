require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const assert = require("assert");
const http = require("http");
const app = require("../server");
const { db } = require("../db");

let server;
let baseUrl;

async function req(method, path, body = null, token = null) {
  const headers = {};
  if (body !== null) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function run() {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  try {
    // 1. Health & legacy product preservation
    const health = await req("GET", "/health");
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.status, "ok");

    const allProducts = await req("GET", "/products");
    assert.strictEqual(allProducts.status, 200);
    const legacyMouse = allProducts.data.find((p) => p.sku === "MOUSE-101");
    assert.ok(legacyMouse, "Existing Wireless Mouse (MOUSE-101) must be preserved");
    assert.strictEqual(legacyMouse.category, "Electronics");

    // 2. Register & login customer
    const uniqEmail = `testcust_${Date.now()}@stockpilot.local`;
    const reg = await req("POST", "/auth/register", {
      name: "Test Customer",
      email: uniqEmail,
      phone: "+91 98400 99999",
      password: "Password123",
    });
    assert.strictEqual(reg.status, 201);
    assert.ok(reg.data.token);
    const custToken = reg.data.token;

    const me = await req("GET", "/auth/me", null, custToken);
    assert.strictEqual(me.status, 200);
    assert.strictEqual(me.data.user.role, "customer");

    // 3. Role-based protection: customer cannot create product
    const forbiddenProd = await req(
      "POST",
      "/products",
      { name: "Unauthorized Item", sku: "NO-AUTH-1", price: 100, stock: 5 },
      custToken
    );
    assert.strictEqual(forbiddenProd.status, 403);

    // 4. Admin login & Product CRUD
    const adminLogin = await req("POST", "/auth/login", {
      email: "admin@stockpilot.local",
      password: "Admin@123",
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const testSku = `TEST-SKU-${Date.now()}`;
    const createdProd = await req(
      "POST",
      "/products",
      {
        name: "QA Mechanical Keyboard",
        sku: testSku,
        category: "Electronics",
        price: 2000,
        cost_price: 1200,
        stock: 10,
        description: "Test keyboard for API verification",
      },
      adminToken
    );
    assert.strictEqual(createdProd.status, 201);
    const prodId = createdProd.data.id;
    assert.strictEqual(createdProd.data.stock, 10);

    const updatedProd = await req(
      "PUT",
      `/products/${prodId}`,
      { name: "QA Mechanical Keyboard v2", price: 2500 },
      adminToken
    );
    assert.strictEqual(updatedProd.status, 200);
    assert.strictEqual(updatedProd.data.price, 2500);

    // 5. Cart + Stock guard + Order Placement + Stock Reduction
    const overStockCart = await req(
      "POST",
      "/cart",
      { product_id: prodId, quantity: 99 },
      custToken
    );
    assert.strictEqual(overStockCart.status, 400);

    const addCart = await req(
      "POST",
      "/cart",
      { product_id: prodId, quantity: 3 },
      custToken
    );
    assert.strictEqual(addCart.status, 201);
    assert.strictEqual(addCart.data.subtotal, 7500);
    assert.strictEqual(addCart.data.gst_amount, Math.round(7500 * addCart.data.gst_rate));

    const savedAddr = await req(
      "POST",
      "/addresses",
      {
        label: "Office",
        full_name: "Test Customer",
        phone: "+91 98400 99999",
        line1: "100 Mount Road",
        city: "Chennai",
        state: "Tamil Nadu",
        postal_code: "600002",
      },
      custToken
    );
    assert.strictEqual(savedAddr.status, 201);

    const placedOrder = await req(
      "POST",
      "/orders",
      {
        address_id: savedAddr.data.id,
        payment_method: "simulated_online",
      },
      custToken
    );
    assert.strictEqual(placedOrder.status, 201);
    assert.strictEqual(placedOrder.data.status, "confirmed");
    assert.strictEqual(placedOrder.data.payment_status, "paid");

    // Verify stock reduced from 10 to 7
    const afterOrderProd = await req("GET", `/products/${prodId}`);
    assert.strictEqual(afterOrderProd.data.stock, 7);

    // Verify cart cleared
    const cartAfter = await req("GET", "/cart", null, custToken);
    assert.strictEqual(cartAfter.data.items.length, 0);

    // 6. Cancel order -> verify stock restored from 7 back to 10
    const cancelled = await req(
      "PUT",
      `/orders/${placedOrder.data.id}/status`,
      { status: "cancelled" },
      adminToken
    );
    assert.strictEqual(cancelled.status, 200);
    assert.strictEqual(cancelled.data.status, "cancelled");
    assert.strictEqual(cancelled.data.payment_status, "refunded");

    const afterCancelProd = await req("GET", `/products/${prodId}`);
    assert.strictEqual(afterCancelProd.data.stock, 10);

    // 7. Inventory adjustment
    const invAdj = await req(
      "POST",
      "/inventory/adjust",
      { product_id: prodId, type: "in", quantity: 5, note: "QA restock" },
      adminToken
    );
    assert.strictEqual(invAdj.status, 201);
    assert.strictEqual(invAdj.data.product.stock, 15);

    // 8. Dashboard & Reports
    const dash = await req("GET", "/dashboard/stats", null, adminToken);
    assert.strictEqual(dash.status, 200);
    assert.ok(dash.data.total_products >= 11);

    const salesRep = await req("GET", "/reports/sales", null, adminToken);
    assert.strictEqual(salesRep.status, 200);

    const invRep = await req("GET", "/reports/inventory", null, adminToken);
    assert.strictEqual(invRep.status, 200);

    // 9. Delete / Archive test product & clean up test user so DB stays tidy
    const delProd = await req("DELETE", `/products/${prodId}`, null, adminToken);
    assert.strictEqual(delProd.status, 200);

    // Cleanup synthetic test records created by this test run
    db.prepare(`DELETE FROM orders WHERE id = ?`).run(placedOrder.data.id);
    db.prepare(`DELETE FROM products WHERE id = ?`).run(prodId);
    db.prepare(`DELETE FROM users WHERE email = ?`).run(uniqEmail);

    console.log("ALL STOCKPILOT API & TRANSACTION TESTS PASSED!");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
