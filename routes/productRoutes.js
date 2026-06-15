const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticate, requireAdmin } = require('../middlewares/authMiddleware');
const upload = require('../config/multerConfig');

// ─── مسارات عامة (بدون تسجيل دخول) ─────────────────────────────────────────
// GET /api/products?page=1&limit=12&category=shoes&minPrice=50&maxPrice=500&minRating=4&inStock=true&sort=price_asc&search=nike
router.get('/', productController.getAllProducts);
router.get('/featured', productController.getFeaturedProducts);
// GET /api/products/search?query=laptop
router.get('/search', productController.searchProducts);
// GET /api/products/:id/related
router.get('/:id/related', productController.getRelatedProducts);
// GET /api/products/:id
router.get('/:id', productController.getProductById);

// ─── مسارات المشرف (تحتاج تسجيل دخول + صلاحية Admin) ───────────────────────
// POST /api/products/:id/images  (form-data: images[])
router.post('/:id/images', authenticate, requireAdmin, upload.array('images', 10), productController.uploadProductImages);
// DELETE /api/products/:id/images (body: { imageUrl })
router.delete('/:id/images', authenticate, requireAdmin, productController.deleteProductImage);
// PATCH /api/products/:id/variants/:variantId/stock (body: { stock: number })
router.patch('/:id/variants/:variantId/stock', authenticate, requireAdmin, productController.updateVariantStock);

module.exports = router;