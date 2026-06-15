const express = require('express');
const router  = express.Router();
const currencyController = require('../controllers/currencyController');
const { authenticate, requireAdmin } = require('../middlewares/authMiddleware');

// ─── مسارات عامة ───────────────────────────────────────────────────────────
// GET /api/currency?lang=ar
router.get('/', currencyController.getAllCurrencies);
// GET /api/currency/convert?amount=100&from=SAR&to=USD&lang=en
router.get('/convert', currencyController.convertCurrency);
// POST /api/currency/bulk { to: 'USD', amounts: [100, 250, 430] }
router.post('/bulk', currencyController.convertBulk);

// ─── مسارات المشرف ──────────────────────────────────────────────────────────
// PATCH /api/currency/rates (body: { rates: { USD: 0.2667, EUR: 0.2452 } })
router.patch('/rates', authenticate, requireAdmin, currencyController.updateRates);

module.exports = router;
