const express = require('express');
const router  = express.Router();
const orderController = require('../controllers/orderController');
const { authenticate, requireAdmin } = require('../middlewares/authMiddleware');

// ─── مسارات المستخدم ────────────────────────────────────────────────────────
router.post('/preview',          authenticate, orderController.previewCheckout);   // معاينة الفاتورة
router.post('/checkout',         authenticate, orderController.checkout);           // إتمام الطلب
router.post('/validate-coupon',  authenticate, orderController.validateCoupon);    // التحقق من كوبون
router.get('/my-orders',         authenticate, orderController.getMyOrders);        // طلباتي
router.get('/my-orders/:orderId', authenticate, orderController.getOrderById);      // تفاصيل طلب
router.post('/my-orders/:orderId/return', authenticate, orderController.requestReturn); // طلب إرجاع

// ─── مسارات المشرف ──────────────────────────────────────────────────────────
router.get('/',                             authenticate, requireAdmin, orderController.getAllOrders);
router.get('/:orderId',                    authenticate, requireAdmin, orderController.getOrderById);
router.patch('/:orderId/status',           authenticate, requireAdmin, orderController.updateOrderStatus);
router.patch('/:orderId/return/process',   authenticate, requireAdmin, orderController.processReturn);

module.exports = router;
