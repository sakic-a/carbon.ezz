require('dotenv').config();


if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET environment variable is required");
if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET environment variable is required");

const express = require("express");
const fs = require("fs");
const path = require("path");
const cookieParser = require("cookie-parser");

const jwt = require("jsonwebtoken");

const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const cors = require("cors");
const db = require("./db");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const passport = require("passport");
const session = require("express-session");
require("./config/passport");
const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 5001;

const isProduction = process.env.NODE_ENV === "production";

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
};

const COOKIE_OPTIONS = {
  ...CLEAR_COOKIE_OPTIONS,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

db.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS sort_order INTEGER")
  ?.catch?.(err => console.error("Migration error:", err.message));
db.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS is_in_stock BOOLEAN DEFAULT TRUE")
  ?.catch?.(err => console.error("Migration error:", err.message));

db.query(`
  CREATE TABLE IF NOT EXISTS gallery_images (
    id SERIAL PRIMARY KEY,
    src VARCHAR(255) NOT NULL,
    alt VARCHAR(255),
    title TEXT,
    car_brand TEXT,
    job_types TEXT[] DEFAULT '{}'::TEXT[],
    extra_images TEXT[] DEFAULT '{}'::TEXT[],
    sort_order INTEGER DEFAULT 0
  )
`)?.catch?.(err => console.error("Gallery migration error:", err.message));
db.query("ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS title TEXT")
  ?.catch?.(err => console.error("Gallery migration error:", err.message));
db.query("ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS car_brand TEXT")
  ?.catch?.(err => console.error("Gallery migration error:", err.message));
db.query("ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS job_types TEXT[] DEFAULT '{}'::TEXT[]")
  ?.catch?.(err => console.error("Gallery migration error:", err.message));
db.query("ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS extra_images TEXT[] DEFAULT '{}'::TEXT[]")
  ?.catch?.(err => console.error("Gallery migration error:", err.message));
db.query(`
  CREATE TABLE IF NOT EXISTS uploaded_files (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )
`)?.catch?.(err => console.error("Uploaded files migration error:", err.message));

// CLIENT_URL may hold one or several comma-separated origins. The production
// domain (with and without www) is always allowed so a stale CLIENT_URL on the
// host can't silently break every cross-site request from carbonez.ba.
const configuredOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const allowedOrigins = [
  ...new Set([...configuredOrigins, "https://carbonez.ba", "https://www.carbonez.ba"]),
];
const allowedOrigin = configuredOrigins[0]; // used for post-login redirects
app.use(
  cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  })
);
// Allow cross-origin embedding of /uploads/* images on carbonez.ba
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 150, // limit each IP to 150 requests per windowMs
  message: { success: false, error: "Too many requests, please try again later." }
});
app.use("/api/", apiLimiter);

const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15, // limit each IP to 15 requests per windowMs
  message: { success: false, error: "Too many attempts, please try again later." }
});
app.use("/api/auth/login", strictLimiter);
app.use("/api/auth/register", strictLimiter);
app.use("/api/inquiries", strictLimiter);

app.use(express.json());
app.use(cookieParser());

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}
// Serve uploads statically from disk first, falling back to Postgres if container disk was wiped on redeploy
app.use("/uploads", express.static(uploadsDir, { maxAge: "30d" }));
app.get("/uploads/:filename", async (req, res) => {
  const safeName = path.basename(req.params.filename || "");
  if (!safeName) return res.status(404).end();
  try {
    const result = await db.query(
      "SELECT mime_type, data FROM uploaded_files WHERE filename = $1",
      [safeName]
    );
    if (!result?.rows?.length) {
      return res.status(404).end();
    }
    const { mime_type, data } = result.rows[0];
    // Cache back onto local disk so subsequent requests hit express.static directly
    fs.promises.writeFile(path.join(uploadsDir, safeName), data).catch(() => {});
    res.setHeader("Content-Type", mime_type || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=2592000");
    return res.send(data);
  } catch (err) {
    console.error("Failed to serve uploaded file from DB:", err.message);
    return res.status(500).end();
  }
});

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
  const token = bearerToken || req.cookies?.token;

  if (!token)
    return res.status(401).json({ success: false, error: "No token provided" });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err)
      return res.status(403).json({ success: false, error: "Invalid or expired token" });
    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin")
    return res.status(403).json({ success: false, error: "Admin access required" });
  next();
}


app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
  })
);

app.use(passport.initialize());
app.use(passport.session());

// Mount image upload routes
const uploadRoutes = require("./routes/uploadRoutes")(authenticateToken, requireAdmin);
app.use("/api", uploadRoutes);

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || "smtp.gmail.com",
  port: parseInt(process.env.EMAIL_PORT || "587"),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER || "",
    pass: process.env.EMAIL_PASS || "",
  },
});

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendReplyEmail({ to, userName, originalMessage, replyText }) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log("[Email] Skipped – EMAIL_USER / EMAIL_PASS not configured");
    return;
  }
  const from = process.env.EMAIL_FROM || `"Carbon.ez" <${process.env.EMAIL_USER}>`;
  await transporter.sendMail({
    from,
    to,
    subject: "Reply from Carbon.ez",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#f5c518">Carbon.ez</h2>
        <p>Hello ${escapeHtml(userName) || "there"},</p>
        <p>You received a reply to your inquiry:</p>
        <blockquote style="border-left:3px solid #ccc;padding-left:12px;color:#555">
          ${escapeHtml(originalMessage)}
        </blockquote>
        <p style="background:#fffbe6;border:1px solid #f5c518;padding:12px;border-radius:6px">
          <strong>Reply:</strong><br>${escapeHtml(replyText)}
        </p>
        <p style="color:#999;font-size:12px">Carbon.ez — premium carbon steering wheels</p>
      </div>`,
  });
}

app.get("/api/products", async (req, res) => {
  try {
    const query = `
      SELECT p.*,
      COALESCE(json_agg(pi.image_url) FILTER (WHERE pi.image_url IS NOT NULL), '[]') as gallery
      FROM products p
      LEFT JOIN product_images pi ON p.id = pi.product_id
      GROUP BY p.id
      ORDER BY p.sort_order ASC NULLS FIRST, p.id DESC`;
    const result = await db.query(query);
    const products = result.rows.map((p) => ({ ...p, nameBs: p.name_bs }));
    res.json(products);
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.get("/api/products/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const query = `
      SELECT p.*,
      COALESCE(json_agg(pi.image_url) FILTER (WHERE pi.image_url IS NOT NULL), '[]') as gallery
      FROM products p
      LEFT JOIN product_images pi ON p.id = pi.product_id
      WHERE p.id = $1
      GROUP BY p.id`;
    const result = await db.query(query, [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, error: "Product not found" });
    const p = result.rows[0];
    res.json({ ...p, nameBs: p.name_bs });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

// ── Auth ──────────────────────────────────────────────────────────────────────
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    if (result.rows.length === 0) return res.status(401).json({ success: false, error: "Invalid credentials" });
    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, COOKIE_OPTIONS).json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: token,
      },
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;
  const nameRegex = /^[a-zA-ZğüşıöçĞÜŞİÖÇ\s]{2,50}$/;
  if (!nameRegex.test(name)) {
    return res.status(400).json({
      success: false,
      error: "Full name must be 2-50 characters and contain only letters."
    });
  }

  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/;
  if (!passwordRegex.test(password)) {
    return res.status(400).json({
      success: false,
      error: "Password must be at least 8 characters and include uppercase, lowercase, number, and special character (!@#$%^&*)."
    });
  }
  try {
    const userCheck = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    if (userCheck.rows.length > 0) return res.status(400).json({ success: false, error: "User already exists" });
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const newUser = await db.query(
      "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING *",
      [name, email, hashedPassword, "customer"]
    );
    const token = jwt.sign(
      { id: newUser.rows[0].id, email: newUser.rows[0].email, role: "customer" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.cookie("token", token, COOKIE_OPTIONS).json({
      success: true,
      user: {
        id: newUser.rows[0].id,
        name: newUser.rows[0].name,
        email: newUser.rows[0].email,
        role: "customer",
        token: token,
      },
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.post("/api/auth/change-password", authenticateToken, async (req, res) => {
  const { email, currentPassword, newPassword } = req.body;
  if (req.user.email !== email && req.user.role !== "admin")
    return res.status(403).json({ success: false, error: "Forbidden" });
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/;
  if (!passwordRegex.test(newPassword))
    return res.status(400).json({ success: false, error: "Password must be at least 8 characters and include uppercase, lowercase, number, and special character (!@#$%^&*)." });
  try {
    const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, error: "User not found" });
    const user = result.rows[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(401).json({ success: false, error: "Incorrect current password" });
    const salt = await bcrypt.genSalt(10);
    const hashedNew = await bcrypt.hash(newPassword, salt);
    await db.query("UPDATE users SET password = $1 WHERE email = $2", [hashedNew, email]);
    res.json({ success: true });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.delete("/api/auth/profile", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    await db.query("DELETE FROM users WHERE id = $1", [userId]);
    res.clearCookie("token", CLEAR_COOKIE_OPTIONS);
    res.json({ success: true });
  } catch (err) {
    console.error("Delete profile error:", err.message);
    res.status(500).json({ success: false, error: "Server Error" });
  }
});

app.get(
  "/api/auth/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: "select_account",
  })
);

app.get("/api/auth/facebook", (req, res) => {
  res.status(501).json({
    error: "Facebook OAuth not configured. Install passport-facebook and set FACEBOOK_APP_ID / FACEBOOK_APP_SECRET in .env"
  });
});

app.get(
  "/api/auth/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: `${process.env.CLIENT_URL || 'http://localhost:5173'}/login`,
  }),
  (req, res) => {
    const token = jwt.sign(
      { id: req.user.id, email: req.user.email, role: req.user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    const user = { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role, token: token };
    res.cookie("token", token, COOKIE_OPTIONS);
    res.redirect(
      `${allowedOrigin}/auth/google/callback?user=${encodeURIComponent(JSON.stringify(user))}`
    );
  }
);

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("token", CLEAR_COOKIE_OPTIONS);
  res.json({ success: true });
});

app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.json({ success: true, user: req.user });
});

// ── Orders ────────────────────────────────────────────────────────────────────
app.post("/api/orders", authenticateToken, async (req, res) => {
  const { userEmail, shipping, items } = req.body;
  if (req.user.email !== userEmail && req.user.role !== "admin")
    return res.status(403).json({ success: false, error: "Forbidden" });
  try {
    // Resolve prices from DB — never trust client-submitted prices
    const resolvedItems = [];
    let serverTotal = 0;
    for (const item of items) {
      const quantity = parseInt(item.quantity, 10);
      if (!item.id || isNaN(quantity) || quantity < 1) {
        return res.status(400).json({ success: false, error: "Invalid item" });
      }
      const productRes = await db.query("SELECT * FROM products WHERE id = $1", [item.id]);
      if (productRes.rows.length === 0) {
        return res.status(400).json({ success: false, error: `Product not found: ${item.id}` });
      }
      const product = productRes.rows[0];
      if (product.is_in_stock === false) {
        return res.status(400).json({ success: false, error: `Product "${product.name}" is out of stock.` });
      }
      serverTotal += parseFloat(product.price) * quantity;
      resolvedItems.push({ name: product.name, price: product.price, quantity, image: product.image });
    }

    await db.query("BEGIN");
    const orderRes = await db.query(
      `INSERT INTO orders (user_email, total, shipping_name, shipping_address, shipping_city, shipping_zip, shipping_country, shipping_phone)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        userEmail,
        serverTotal,
        shipping.name,
        shipping.address,
        shipping.city,
        shipping.zip,
        shipping.country,
        shipping.phone,
      ],
    );
    const orderId = orderRes.rows[0].id;
    for (const item of resolvedItems) {
      await db.query(
        `INSERT INTO order_items (order_id, product_name, price, quantity, image)
                 VALUES ($1, $2, $3, $4, $5)`,
        [orderId, item.name, item.price, item.quantity, item.image],
      );
    }
    await db.query("COMMIT");
    res.json({ success: true, orderId });
  } catch (err) {
    await db.query("ROLLBACK");
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

// GET orders for a specific user (by email) – used by UserDashboard
app.get("/api/orders/user/:email", authenticateToken, async (req, res) => {
  const { email } = req.params;
  if (req.user.email !== email && req.user.role !== "admin")
    return res.status(403).json({ success: false, error: "Forbidden" });
  try {
    const ordersRes = await db.query(
      "SELECT * FROM orders WHERE user_email = $1 ORDER BY created_at DESC",
      [email]
    );
    const orders = ordersRes.rows;
    for (let order of orders) {
      const itemsRes = await db.query("SELECT * FROM order_items WHERE order_id = $1", [order.id]);
      order.items = itemsRes.rows.map((i) => ({
        name: i.product_name,
        price: i.price,
        quantity: i.quantity,
        image: i.image,
      }));
    }
    res.json(orders);
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.get("/api/admin/orders", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const ordersRes = await db.query("SELECT * FROM orders ORDER BY created_at DESC");
    const orders = ordersRes.rows;
    for (let order of orders) {
      const itemsRes = await db.query("SELECT * FROM order_items WHERE order_id = $1", [order.id]);
      order.items = itemsRes.rows.map((i) => ({
        name: i.product_name, price: i.price, quantity: i.quantity, image: i.image,
      }));
      order.user = order.user_email;
      order.shipping = { name: order.shipping_name, address: order.shipping_address, city: order.shipping_city, phone: order.shipping_phone };
    }
    res.json(orders);
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.patch("/api/orders/:id/status", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const validStatuses = ["Pending", "Approved", "Declined"];
  if (!validStatuses.includes(status))
    return res.status(400).json({ success: false, error: "Invalid status value" });
  try {
    const result = await db.query("UPDATE orders SET status = $1 WHERE id = $2 RETURNING *", [status, id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, error: "Order not found" });
    res.json({ success: true, order: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

// ── Products CRUD ─────────────────────────────────────────────────────────────
app.post("/api/products", authenticateToken, requireAdmin, async (req, res) => {
  const { name, nameBs, price, category, image, description, gallery, isInStock } = req.body;
  try {
    await db.query("BEGIN");
    const productRes = await db.query(
      "INSERT INTO products (name, name_bs, price, category, image, description, is_in_stock) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
      [name, nameBs, price, category, image, description, isInStock !== false]
    );
    const newProduct = productRes.rows[0];
    if (gallery && gallery.length > 0) {
      for (const imgUrl of gallery) {
        await db.query("INSERT INTO product_images (product_id, image_url) VALUES ($1, $2)", [newProduct.id, imgUrl]);
      }
    }
    await db.query("COMMIT");
    newProduct.gallery = gallery || [];
    res.json({ ...newProduct, nameBs: newProduct.name_bs });
  } catch (err) {
    await db.query("ROLLBACK");
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.delete("/api/products/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await db.query("DELETE FROM products WHERE id = $1", [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.put("/api/products/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { name, nameBs, price, category, image, description, gallery, isInStock } = req.body;
  try {
    await db.query("BEGIN");
    const productRes = await db.query(
      "UPDATE products SET name = $1, name_bs = $2, price = $3, category = $4, image = $5, description = $6, is_in_stock = $7 WHERE id = $8 RETURNING *",
      [name, nameBs, price, category, image, description, isInStock !== false, id]
    );
    if (productRes.rows.length === 0) { await db.query("ROLLBACK"); return res.status(404).json({ success: false, error: "Product not found" }); }
    const updatedProduct = productRes.rows[0];
    await db.query("DELETE FROM product_images WHERE product_id = $1", [id]);
    if (gallery && gallery.length > 0) {
      for (const imgUrl of gallery) {
        await db.query("INSERT INTO product_images (product_id, image_url) VALUES ($1, $2)", [updatedProduct.id, imgUrl]);
      }
    }
    await db.query("COMMIT");
    updatedProduct.gallery = gallery || [];
    res.json({ ...updatedProduct, nameBs: updatedProduct.name_bs });
  } catch (err) {
    await db.query("ROLLBACK");
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.patch("/api/products/reorder", authenticateToken, requireAdmin, async (req, res) => {
  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds)) {
    return res.status(400).json({ success: false, error: "orderedIds must be an array" });
  }
  try {
    await db.query("BEGIN");
    for (let i = 0; i < orderedIds.length; i++) {
      await db.query("UPDATE products SET sort_order = $1 WHERE id = $2", [i + 1, orderedIds[i]]);
    }
    await db.query("COMMIT");
    res.json({ success: true });
  } catch (err) {
    await db.query("ROLLBACK");
    console.error(err.message);
    res.status(500).json({ success: false, error: "Failed to reorder products" });
  }
});

// ── Contact / Messages ────────────────────────────────────────────────────────
app.post("/api/contact", async (req, res) => {
  const { name, email, message, phone } = req.body;
  if (!name || !email || !message || !phone) {
    return res.status(400).json({ success: false, error: "Name, email, phone, and message are required." });
  }
  try {
    await db.query(
      "INSERT INTO messages (name, email, message, phone) VALUES ($1, $2, $3, $4)",
      [name, email.toLowerCase(), message, phone]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

app.get("/api/admin/messages", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM messages ORDER BY created_at DESC");
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

// GET messages for a specific user (by email) – used by UserDashboard
app.get("/api/messages/user/:email", authenticateToken, async (req, res) => {
  const { email } = req.params;
  if (req.user.email.toLowerCase() !== email.toLowerCase() && req.user.role !== "admin")
    return res.status(403).json({ success: false, error: "Forbidden" });
  try {
    const result = await db.query(
      "SELECT * FROM messages WHERE LOWER(email) = LOWER($1) ORDER BY created_at DESC",
      [email]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});

// Admin replies to a user message — saves reply AND sends email to user
app.patch("/api/messages/:id/reply", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { reply } = req.body;
  try {
    const result = await db.query(
      "UPDATE messages SET reply = $1 WHERE id = $2 RETURNING *",
      [reply, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, error: "Message not found" });
    const msg = result.rows[0];

    // Send reply email to the user (non-blocking — don't fail the request if email fails)
    sendReplyEmail({
      to: msg.email,
      userName: msg.name,
      originalMessage: msg.message,
      replyText: reply,
    }).catch((err) => console.error("[Email] Failed to send reply email:", err.message));

    res.json({ success: true, message: msg });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server Error");
  }
});


app.post("/api/configurator-inquiries", async (req, res) => {
  const {
    name,
    email,
    phone,
    selectedModel,
    wheelShape,
    topMaterial,
    sideMaterial,
    bottomMaterial,
    ringEnabled,
    ringColour,
    threadColour,
    notes,
    carModel,
  } = req.body;

  if (!name || !email || !selectedModel || !carModel || !phone) {
    return res.status(400).json({ success: false, error: "Missing required contact, model, or car details" });
  }

  try {
    const result = await db.query(
      `INSERT INTO configurator_inquiries 
       (name, email, phone, selected_model, wheel_shape, top_material, side_material, bottom_material, ring_enabled, ring_colour, thread_colour, notes, car_model)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [
        name,
        email,
        phone,
        selectedModel,
        wheelShape || "factory",
        topMaterial || "smooth",
        sideMaterial || "smooth",
        bottomMaterial || "smooth",
        !!ringEnabled,
        ringColour || null,
        threadColour || "black",
        notes || null,
        carModel,
      ]
    );
    res.json({ success: true, inquiry: result.rows[0] });
  } catch (err) {
    console.error("Failed to insert configurator inquiry:", err.message);
    res.status(500).send("Server Error");
  }
});

app.get("/api/admin/configurator-inquiries", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM configurator_inquiries ORDER BY created_at DESC"
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Failed to fetch configurator inquiries:", err.message);
    res.status(500).send("Server Error");
  }
});

app.get("/api/configurator-inquiries/user/:email", authenticateToken, async (req, res) => {
  const { email } = req.params;
  if (req.user.email !== email && req.user.role !== "admin") {
    return res.status(403).json({ success: false, error: "Forbidden" });
  }
  try {
    const result = await db.query(
      "SELECT * FROM configurator_inquiries WHERE email = $1 ORDER BY created_at DESC",
      [email]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Failed to fetch user configurator inquiries:", err.message);
    res.status(500).send("Server Error");
  }
});

app.delete("/api/admin/configurator-inquiries/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query(
      "DELETE FROM configurator_inquiries WHERE id = $1 RETURNING *",
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Inquiry not found" });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Failed to delete configurator inquiry:", err.message);
    res.status(500).send("Server Error");
  }
});

app.patch("/api/admin/configurator-inquiries/:id/reply", authenticateToken, requireAdmin, async (req, res) => { 
  const { id } = req.params;
  const { reply } = req.body;
  try {
    const result = await db.query(
      "UPDATE configurator_inquiries SET reply = $1 WHERE id = $2 RETURNING *",
      [reply, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Inquiry not found" });
    }
    res.json({ success: true, inquiry: result.rows[0] });
  } catch (err) {
    console.error("Failed to reply to configurator inquiry:", err.message);
    res.status(500).send("Server Error");
  }
});

// ======================= GALLERY ROUTES =======================

app.get("/api/gallery", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM gallery_images ORDER BY sort_order ASC, id ASC");
    res.json({ success: true, gallery: result.rows });
  } catch (err) {
    console.error("Failed to fetch gallery images:", err.message);
    res.status(500).json({ success: false, error: "Server Error" });
  }
});

app.post("/api/gallery", authenticateToken, requireAdmin, async (req, res) => {
  const { images } = req.body;
  if (!images || !Array.isArray(images) || images.length === 0) {
    return res.status(400).json({ success: false, error: "No images provided" });
  }
  try {
    const maxOrderRes = await db.query("SELECT MAX(sort_order) as max FROM gallery_images");
    let currentMax = maxOrderRes.rows[0].max || 0;
    const inserted = [];
    
    for (const img of images) {
      currentMax++;
      const src = img.src || img.imageUrl;
      const title = typeof img.title === "string" && img.title.trim() ? img.title.trim() : null;
      const rawBrand = img.car_brand ?? img.carBrand ?? null;
      const carBrand = typeof rawBrand === "string" && rawBrand.trim() ? rawBrand.trim().toLowerCase() : null;
      const rawJobs = img.job_types ?? img.jobTypes ?? [];
      const jobTypes = Array.isArray(rawJobs)
        ? rawJobs.map((j) => String(j).trim().toLowerCase()).filter(Boolean)
        : [];
      const rawExtra = img.extra_images ?? img.extraImages ?? [];
      const extraImages = Array.isArray(rawExtra)
        ? rawExtra.map((u) => String(u).trim()).filter((u) => u && u !== src)
        : [];
      const alt = title || img.alt || "Carbon.ez Gallery Image";
      const result = await db.query(
        "INSERT INTO gallery_images (src, alt, title, car_brand, job_types, extra_images, sort_order) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
        [src, alt, title, carBrand, jobTypes, extraImages, currentMax]
      );
      inserted.push(result.rows[0]);
    }
    res.json({ success: true, inserted });
  } catch (err) {
    console.error("Failed to insert gallery images:", err.message);
    res.status(500).json({ success: false, error: "Server Error" });
  }
});

app.patch("/api/gallery/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const newSrc =
    typeof req.body.src === "string" && req.body.src.trim()
      ? req.body.src.trim()
      : null;
  const title =
    typeof req.body.title === "string" && req.body.title.trim()
      ? req.body.title.trim()
      : null;
  const rawBrand = req.body.car_brand ?? req.body.carBrand ?? null;
  const carBrand =
    typeof rawBrand === "string" && rawBrand.trim()
      ? rawBrand.trim().toLowerCase()
      : null;
  const rawJobs = req.body.job_types ?? req.body.jobTypes ?? [];
  const jobTypes = Array.isArray(rawJobs)
    ? rawJobs.map((j) => String(j).trim().toLowerCase()).filter(Boolean)
    : [];
  const rawExtra = req.body.extra_images ?? req.body.extraImages;
  const extraImages = Array.isArray(rawExtra)
    ? rawExtra.map((u) => String(u).trim()).filter((u) => u && u !== newSrc)
    : null;
  const alt = title || req.body.alt || "Carbon.ez Gallery Image";

  try {
    const result = await db.query(
      `UPDATE gallery_images
       SET src = COALESCE($1, src),
           title = $2,
           alt = $3,
           car_brand = $4,
           job_types = $5,
           extra_images = COALESCE($6, extra_images)
       WHERE id = $7
       RETURNING *`,
      [newSrc, title, alt, carBrand, jobTypes, extraImages, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Image not found" });
    }
    res.json({ success: true, image: result.rows[0] });
  } catch (err) {
    console.error("Failed to update gallery image:", err.message);
    res.status(500).json({ success: false, error: "Server Error" });
  }
});

app.put("/api/gallery/reorder", authenticateToken, requireAdmin, async (req, res) => {
  const { updates } = req.body; // array of { id, sort_order }
  if (!updates || !Array.isArray(updates)) {
    return res.status(400).json({ success: false, error: "Invalid updates format" });
  }
  try {
    // Basic iterative update (could be optimized with a transaction)
    for (const update of updates) {
      await db.query("UPDATE gallery_images SET sort_order = $1 WHERE id = $2", [update.sort_order, update.id]);
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Failed to reorder gallery images:", err.message);
    res.status(500).json({ success: false, error: "Server Error" });
  }
});

app.delete("/api/gallery/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query("DELETE FROM gallery_images WHERE id = $1 RETURNING *", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Image not found" });
    }
    res.json({ success: true, deleted: result.rows[0] });
  } catch (err) {
    console.error("Failed to delete gallery image:", err.message);
    res.status(500).json({ success: false, error: "Server Error" });
  }
});
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
