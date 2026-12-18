import express from 'express';
import mongoose from 'mongoose';
import { PRODUCT_CATEGORIES, Product } from '../models/Product.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = express.Router();

function makeSlug(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const SORT_MAP = {
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  featured: { featured: -1, createdAt: -1 }
};

router.get('/', async (req, res, next) => {
  try {
    const { category, featured, search, sort } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }
    if (featured === 'true') {
      filter.featured = true;
    }
    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }

    const sortSpec = SORT_MAP[sort] || SORT_MAP.featured;
    const products = await Product.find(filter).sort(sortSpec).lean();

    res.json({ products, categories: PRODUCT_CATEGORIES });
  } catch (err) {
    next(err);
  }
});

router.get('/:idOrSlug', async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const query = mongoose.isValidObjectId(idOrSlug)
      ? { _id: idOrSlug }
      : { slug: idOrSlug.toLowerCase() };

    const product = await Product.findOne(query).lean();
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const {
      name,
      category,
      description,
      price,
      originalPrice,
      badge,
      image,
      stock,
      featured,
      specs
    } = req.body || {};

    if (!name || !category || !description || price === undefined || !image) {
      return res.status(400).json({ error: 'Name, category, description, price, and image are required.' });
    }

    const baseSlug = makeSlug(name) || 'product';
    let slug = baseSlug;
    let counter = 1;
    while (await Product.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const product = await Product.create({
      name: String(name).trim(),
      slug,
      category,
      description: String(description).trim(),
      price: Number(price),
      originalPrice: originalPrice ? Number(originalPrice) : null,
      badge: badge ? String(badge).trim() : '',
      image: String(image).trim(),
      stock: stock !== undefined ? Number(stock) : 20,
      featured: Boolean(featured),
      specs: Array.isArray(specs)
        ? specs.map((s) => String(s).trim()).filter(Boolean)
        : String(specs || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
    });

    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const updates = {};
    const fields = ['name', 'category', 'description', 'price', 'originalPrice', 'badge', 'image', 'stock', 'featured', 'specs'];
    for (const field of fields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    });

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
