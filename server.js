require("dotenv").config();

const express = require("express");
const path = require("path");
const fs = require("fs");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "change-this-admin-key";
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function defaultData() {
  return {
    nextProductId: 2,
    nextOrderId: 1,
    products: [{
      id: 1,
      name: "LED Galaxy Projector",
      image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=900&q=80",
      description: "RGB galaxy projector with a relaxing starry-light effect.",
      price: 799,
      original_price: 1299,
      stock: 25,
      active: 1,
      created_at: new Date().toISOString()
    }],
    orders: []
  };
}

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    const d = defaultData();
    saveData(d);
    return d;
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    const backup = DATA_FILE + ".broken-" + Date.now();
    try { fs.copyFileSync(DATA_FILE, backup); } catch {}
    const d = defaultData();
    saveData(d);
    return d;
  }
}

function saveData(data) {
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DATA_FILE);
}

function admin(req, res, next) {
  const key = req.headers["x-admin-key"];
  if (!key || key !== ADMIN_KEY) return res.status(401).json({ error: "Unauthorized" });
  next();
}

function clean(v, max = 500) {
  return String(v ?? "").trim().slice(0, max);
}
function validPhone(phone) { return /^[6-9]\d{9}$/.test(phone); }
function validPincode(pin) { return /^\d{6}$/.test(pin); }

function transporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true") === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

async function sendOrderEmail(order) {
  const t = transporter();
  if (!t || !process.env.ORDER_EMAIL) {
    console.log("Email not configured. Order saved:", order.order_code);
    return;
  }
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:700px">
      <h2>🛍️ New COD Order — ${process.env.STORE_NAME || "My Store"}</h2>
      <p><b>Order ID:</b> ${order.order_code}</p><hr>
      <h3>Product</h3>
      <p><b>${order.product_name}</b> × ${order.quantity}</p>
      <p><b>Total:</b> ₹${order.total.toFixed(2)}</p>
      <p><b>Payment:</b> Cash on Delivery</p><hr>
      <h3>Customer</h3>
      <p><b>Name:</b> ${order.customer_name}</p>
      <p><b>Phone:</b> ${order.phone}</p>
      <p><b>Email:</b> ${order.email || "Not provided"}</p>
      <p><b>Address:</b><br>${order.house}, ${order.area}<br>
      Landmark: ${order.landmark || "None"}<br>
      ${order.city}, ${order.state} - ${order.pincode}</p>
      <p><b>Ordered:</b> ${order.created_at}</p>
    </div>`;
  await t.sendMail({
    from: `"${process.env.STORE_NAME || "COD Store"}" <${process.env.SMTP_USER}>`,
    to: process.env.ORDER_EMAIL,
    subject: `New COD Order ${order.order_code} — ₹${order.total.toFixed(2)}`,
    html
  });
}

app.get("/api/products", (req, res) => {
  const data = loadData();
  res.json(data.products.filter(p => p.active === 1));
});

app.post("/api/orders", async (req, res) => {
  try {
    const data = loadData();
    const name = clean(req.body.name, 100);
    const phone = clean(req.body.phone, 10);
    const email = clean(req.body.email, 150);
    const house = clean(req.body.house, 200);
    const area = clean(req.body.area, 200);
    const landmark = clean(req.body.landmark, 200);
    const city = clean(req.body.city, 100);
    const state = clean(req.body.state, 100);
    const pincode = clean(req.body.pincode, 6);
    const productId = Number(req.body.productId);
    const quantity = Math.min(Math.max(Number(req.body.quantity) || 1, 1), 20);

    if (!name || !validPhone(phone) || !house || !area || !city || !state || !validPincode(pincode)) {
      return res.status(400).json({ error: "Please enter valid customer and address details." });
    }

    const product = data.products.find(p => p.id === productId && p.active === 1);
    if (!product) return res.status(404).json({ error: "Product not found." });
    if (quantity > product.stock) return res.status(400).json({ error: "Not enough stock." });

    const total = Number((product.price * quantity).toFixed(2));
    const orderCode = "ORD-" + crypto.randomBytes(4).toString("hex").toUpperCase();

    const order = {
      id: data.nextOrderId++,
      order_code: orderCode,
      customer_name: name,
      phone, email, house, area, landmark, city, state, pincode,
      product_id: product.id,
      product_name: product.name,
      quantity,
      price: product.price,
      total,
      payment_method: "Cash on Delivery",
      status: "New",
      created_at: new Date().toISOString()
    };

    product.stock = Math.max(product.stock - quantity, 0);
    data.orders.unshift(order);
    saveData(data);

    try { await sendOrderEmail(order); }
    catch (e) { console.error("Order saved but email failed:", e.message); }

    res.json({ success: true, orderId: order.order_code, total, message: "Order placed successfully." });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not place order." });
  }
});

app.get("/api/admin/products", admin, (req, res) => res.json(loadData().products));

app.post("/api/admin/products", admin, (req, res) => {
  const data = loadData();
  const name = clean(req.body.name, 150);
  const image = clean(req.body.image, 1000);
  const description = clean(req.body.description, 2000);
  const price = Number(req.body.price);
  const originalPrice = Number(req.body.originalPrice || 0);
  const stock = Math.max(0, Number(req.body.stock || 0));

  if (!name || !image || !Number.isFinite(price) || price <= 0)
    return res.status(400).json({ error: "Name, image and valid price are required." });

  const product = {
    id: data.nextProductId++,
    name, image, description, price, original_price: originalPrice,
    stock, active: 1, created_at: new Date().toISOString()
  };
  data.products.unshift(product);
  saveData(data);
  res.json({ success: true, id: product.id });
});

app.put("/api/admin/products/:id", admin, (req, res) => {
  const data = loadData();
  const p = data.products.find(x => x.id === Number(req.params.id));
  if (!p) return res.status(404).json({ error: "Product not found." });

  const name = clean(req.body.name, 150);
  const image = clean(req.body.image, 1000);
  const description = clean(req.body.description, 2000);
  const price = Number(req.body.price);
  const originalPrice = Number(req.body.originalPrice || 0);
  const stock = Math.max(0, Number(req.body.stock || 0));

  if (!name || !image || !Number.isFinite(price) || price <= 0)
    return res.status(400).json({ error: "Invalid product data." });

  Object.assign(p, {name, image, description, price, original_price: originalPrice, stock});
  saveData(data);
  res.json({ success: true });
});

app.delete("/api/admin/products/:id", admin, (req, res) => {
  const data = loadData();
  const p = data.products.find(x => x.id === Number(req.params.id));
  if (p) p.active = 0;
  saveData(data);
  res.json({ success: true });
});

app.get("/api/admin/orders", admin, (req, res) => res.json(loadData().orders));

app.patch("/api/admin/orders/:id", admin, (req, res) => {
  const allowed = ["New", "Confirmed", "Shipped", "Delivered", "Cancelled"];
  const status = clean(req.body.status, 30);
  if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid status." });

  const data = loadData();
  const o = data.orders.find(x => x.id === Number(req.params.id));
  if (!o) return res.status(404).json({ error: "Order not found." });
  o.status = status;
  saveData(data);
  res.json({ success: true });
});

app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));

app.listen(PORT, () => {
  console.log(`COD Store running at http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin`);
});