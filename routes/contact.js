import express from 'express';
import mongoose from 'mongoose';
import { ContactMessage } from '../models/ContactMessage.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (name.length < 2 || !EMAIL_RE.test(email) || subject.length < 2 || message.length < 5) {
      return res.status(400).json({ error: 'Please complete all fields with valid details.' });
    }

    const doc = await ContactMessage.create({ name, email, subject, message });
    res.status(201).json({
      message: 'Thanks for reaching out! Our team will respond within 24 hours.',
      id: doc._id
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const messages = await ContactMessage.find().sort({ createdAt: -1 }).lean();
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid message ID.' });
    }
    const status = req.body?.status === 'Reviewed' ? 'Reviewed' : 'New';
    const doc = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!doc) {
      return res.status(404).json({ error: 'Message not found.' });
    }
    res.json({ message: doc });
  } catch (err) {
    next(err);
  }
});

export default router;
