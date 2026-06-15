const express = require('express');
const router = express.Router();
const { walletController } = require('../controllers/walletController');
const { authenticate, requireAdmin } = require('../middlewares/authMiddleware');

// ─── مسارات المستخدم ────────────────────────────────────────────────────────
router.get('/', authenticate, walletController.getWallet);
router.post('/deposit/request', authenticate, walletController.requestDeposit);

// ─── مسارات المشرف ──────────────────────────────────────────────────────────
router.get('/admin/deposits/pending', authenticate, requireAdmin, walletController.getPendingDeposits);
router.patch('/admin/deposits/:transactionId/approve', authenticate, requireAdmin, walletController.approveDeposit);
router.patch('/admin/deposits/:transactionId/reject', authenticate, requireAdmin, walletController.rejectDeposit);
router.get('/admin/transactions', authenticate, requireAdmin, walletController.getAllTransactions);

module.exports = router;
