const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { authenticate } = require('../middlewares/authMiddleware');

// جميع مسارات السلة تحتاج تسجيل دخول
router.use(authenticate);

router.get('/', cartController.getCart);
router.post('/', cartController.addToCart);
router.put('/:productId/:variantId', cartController.updateCartItem);
router.delete('/clear', cartController.clearCart);
router.delete('/:productId/:variantId', cartController.removeFromCart);

module.exports = router;
