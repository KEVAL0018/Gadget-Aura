import express from 'express';
import mongoose from 'mongoose';
import { ORDER_STATUSES, Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateOrderNumber() {
  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return `GA-${year}-${suffix}`;
}

router.post('/', async (req, res, next) => {
  const decremented = [];
  try {
    const customerInput = req.body?.customer || {};
    const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
    const paymentMethod = req.body?.paymentMethod === 'Card / UPI' ? 'Card / UPI' : 'Cash on Delivery';

    const customer = {
      name: String(customerInput.name || '').trim(),
      email: String(customerInput.email || '').trim().toLowerCase(),
      phone: String(customerInput.phone || '').trim(),
      address: String(customerInput.address || '').trim(),
      city: String(customerInput.city || '').trim(),
      postalCode: String(customerInput.postalCode || '').trim()
    };

    if (!customer.name || !EMAIL_RE.test(customer.email) || !customer.phone || !customer.address || !customer.city) {
      return res.status(400).json({ error: 'Please complete all required shipping details.' });
    }
    if (itemsInput.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    // Aggregate quantities per product ID to prevent duplicate line manipulation
    const qtyById = new Map();
    for (const raw of itemsInput) {
      const id = String(raw?.productId || '');
      const qty = Number(raw?.quantity);
      if (!mongoose.isValidObjectId(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
        return res.status(400).json({ error: 'Invalid cart item or quantity.' });
      }
      qtyById.set(id, (qtyById.get(id) || 0) + qty);
    }

    const productIds = Array.from(qtyById.keys());
    const dbProducts = await Product.find({ _id: { $in: productIds } });
    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    const orderItems = [];
    let subtotal = 0;

    for (const [id, quantity] of qtyById.entries()) {
      const product = productMap.get(id);
      if (!product) {
        return res.status(404).json({ error: 'One or more products are no longer available.' });
      }
      if (product.stock < quantity) {
        return res.status(409).json({
          error: `Only ${product.stock} unit(s) left in stock for ${product.name}.`
        });
      }

      const updateResult = await Product.updateOne(
        { _id: product._id, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } }
      );
      if (updateResult.modifiedCount !== 1) {
        throw Object.assign(new Error(`Insufficient stock for ${product.name}.`), { statusCode: 409 });
      }
      decremented.push({ id: product._id, quantity });

      subtotal += product.price * quantity;
      orderItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity,
        image: product.image
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const shipping = subtotal >= 50 ? 0 : 5;
    const total = Number((subtotal + shipping).toFixed(2));

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: req.user?._id || null,
      customer,
      items: orderItems,
      subtotal,
      shipping,
      total,
      paymentMethod,
      status: 'Pending'
    });

    res.status(201).json({ order });
  } catch (err) {
    // Roll back stock decrements if order creation fails midway
    for (const item of decremented) {
      await Product.updateOne({ _id: item.id }, { $inc: { stock: item.quantity } }).catch(() => {});
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
});

router.get('/my', requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({
      $or: [{ user: req.user._id }, { 'customer.email': req.user.email }]
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).lean();
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const { status } = req.body || {};
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

export default router;
