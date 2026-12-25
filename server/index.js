require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 8) {
    return res.status(400).json({ error: "Name, email and a password of 8+ characters are required" });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email: email.toLowerCase(), passwordHash },
    });
    res.status(201).json({ id: user.id, name: user.name, email: user.email });
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Email already registered" });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

const jwt = require("jsonwebtoken");

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  try {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1d" });
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  try {
    req.user = require("jsonwebtoken").verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Please log in" });
  }
  next();
}

app.get("/api/me", auth, (req, res) => {
  res.json(req.user);
});

function adminOnly(req, res, next) {
  if (req.user.role !== "ADMIN") {
    return res.status(403).json({ error: "Admins only" });
  }
  next();
}

app.post("/api/products", auth, adminOnly, async (req, res) => {
  const { name, description, category, price, variants } = req.body || {};
  if (!name || !description || !category || !Number.isInteger(price) || price <= 0 || !Array.isArray(variants)) {
    return res.status(400).json({ error: "Missing or invalid product details" });
  }
  try {
    const product = await prisma.product.create({
      data: { name, description, category, price, variants: { create: variants } },
      include: { variants: true },
    });
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.get("/api/products", async (req, res) => {
  const { search, category } = req.query;
  const where = { isActive: true };
  if (typeof search === "string") where.name = { contains: search, mode: "insensitive" };
  if (typeof category === "string") where.category = category;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  try {
    const products = await prisma.product.findMany({
      where,
      include: { variants: true },
      orderBy: { id: "desc" },
      skip: (page - 1) * 12,
      take: 12,
    });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.post("/api/cart", auth, async (req, res) => {
  const { variantId } = req.body || {};
  if (!Number.isInteger(variantId)) {
    return res.status(400).json({ error: "Choose a size" });
  }
  try {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) return res.status(404).json({ error: "Product not found" });
    const key = { userId_variantId: { userId: req.user.id, variantId } };
    const existing = await prisma.cartItem.findUnique({ where: key });
    if ((existing?.quantity || 0) >= variant.stock) {
      return res.status(409).json({ error: "Not enough stock" });
    }
    const item = await prisma.cartItem.upsert({
      where: key,
      update: { quantity: { increment: 1 } },
      create: { userId: req.user.id, variantId },
    });
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.get("/api/cart", auth, async (req, res) => {
  try {
    const items = await prisma.cartItem.findMany({
      where: { userId: req.user.id },
      include: { variant: { include: { product: true } } },
      orderBy: { id: "asc" },
    });
    const total = items.reduce((sum, i) => sum + i.quantity * i.variant.product.price, 0);
    res.json({ items, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.post("/api/orders", auth, async (req, res) => {
  const { address } = req.body || {};
  if (typeof address !== "string" || !address.trim()) {
    return res.status(400).json({ error: "Address is required" });
  }
  try {
    const order = await prisma.$transaction(async (tx) => {
      const items = await tx.cartItem.findMany({
        where: { userId: req.user.id },
        include: { variant: { include: { product: true } } },
        orderBy: { variantId: "asc" },
      });
      if (items.length === 0) throw new Error("Your cart is empty");
      for (const i of items) {
        const updated = await tx.productVariant.updateMany({
          where: { id: i.variantId, stock: { gte: i.quantity } },
          data: { stock: { decrement: i.quantity } },
        });
        if (updated.count === 0) throw new Error("Not enough stock");
      }
      const removed = await tx.cartItem.deleteMany({ where: { id: { in: items.map((i) => i.id) } } });
      if (removed.count !== items.length) throw new Error("Cart changed, try again");
      return tx.order.create({
        data: {
          userId: req.user.id,
          address: address.trim(),
          total: items.reduce((sum, i) => sum + i.quantity * i.variant.product.price, 0),
          items: {
            create: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, unitPrice: i.variant.product.price })),
          },
        },
      });
    });
    res.status(201).json(order);
  } catch (err) {
    console.error(err);
    const known = ["Your cart is empty", "Not enough stock", "Cart changed, try again"];
    if (known.includes(err.message)) return res.status(409).json({ error: err.message });
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.post("/api/orders/:id/demo-pay", auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid order" });
  try {
    const result = await prisma.order.updateMany({
      where: { id, userId: req.user.id, status: "PENDING" },
      data: { status: "PAID" },
    });
    if (result.count === 0) return res.status(409).json({ error: "Order not found or already paid" });
    res.json({ id, status: "PAID" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.get("/api/orders", auth, async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: { items: { include: { variant: { include: { product: true } } } } },
      orderBy: { id: "desc" },
    });
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.listen(process.env.PORT || 5000, () => console.log("Server running on http://localhost:5000"));










