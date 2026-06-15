const express = require('express');
const router = express.Router();
const wishlistController = require('../controllers/wishlistController');
const { authenticate } = require('../middlewares/authMiddleware');

// جميع مسارات المفضلة تحتاج تسجيل دخول
router.use(authenticate);

router.get('/', wishlistController.getWishlist);
router.post('/:productId', wishlistController.toggleWishlist);   // إضافة أو حذف (Toggle)
router.delete('/', wishlistController.clearWishlist);            // مسح الكل

module.exports = router;
