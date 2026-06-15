const express = require('express');
const router  = express.Router();
const { authenticate, requireAdmin, requireSuperAdmin } = require('../middlewares/authMiddleware');
const {
  getDashboardStats,
  productAdmin,
  categoryAdmin,
  couponAdmin,
  userAdmin,
  carouselAdmin
} = require('../controllers/adminController');
const upload = require('../config/multerConfig');

// جميع مسارات الإدارة تحتاج تسجيل دخول + صلاحية Admin على الأقل
router.use(authenticate, requireAdmin);

// ─── لوحة الإحصائيات ──────────────────────────────────────────────────────
// GET /api/admin/dashboard
router.get('/dashboard', getDashboardStats);

// ─── إدارة المنتجات ────────────────────────────────────────────────────────
// GET    /api/admin/products?page=1&limit=20&category=shoes&isActive=false
router.get('/products', (req, res) => {
  const { readData } = require('../helpers/fileHelper');
  let products = readData('products.json');
  const { category, isActive, search, page = 1, limit = 20 } = req.query;
  if (category) products = products.filter(p => p.category.toLowerCase() === category.toLowerCase());
  if (isActive !== undefined) products = products.filter(p => String(p.isActive) === isActive);
  if (search)   products = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const total = products.length;
  const paginated = products.slice((parseInt(page)-1)*parseInt(limit), parseInt(page)*parseInt(limit));
  res.json({ data: paginated, pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total/limit) } });
});
router.post('/products',                                    productAdmin.createProduct);
router.put('/products/:id',                                 productAdmin.updateProduct);
router.delete('/products/:id',                              productAdmin.deleteProduct);
router.post('/products/:id/variants',                       productAdmin.addVariant);
router.delete('/products/:id/variants/:variantId',          productAdmin.deleteVariant);

// ─── إدارة الأقسام ─────────────────────────────────────────────────────────
router.post('/categories',      categoryAdmin.createCategory);
router.put('/categories/:id',   categoryAdmin.updateCategory);
router.delete('/categories/:id', categoryAdmin.deleteCategory);

// ─── إدارة الكوبونات ───────────────────────────────────────────────────────
router.get('/coupons',               couponAdmin.getAllCoupons);
router.post('/coupons',              couponAdmin.createCoupon);
router.patch('/coupons/:id/toggle',  couponAdmin.toggleCoupon);
router.delete('/coupons/:id',        couponAdmin.deleteCoupon);

// ─── إدارة المستخدمين ──────────────────────────────────────────────────────
router.get('/users',                         userAdmin.getAllUsers);
router.get('/users/:userId',                 userAdmin.getUserById);
router.patch('/users/:userId/ban',           userAdmin.toggleBanUser);
router.patch('/users/:userId/wallet',        userAdmin.adjustWalletBalance);
// تغيير الدور: Super Admin فقط
router.patch('/users/:userId/role', requireSuperAdmin, userAdmin.changeUserRole);

// ─── إدارة الشرائح الإعلانية ───────────────────────────────────────────────
router.post('/carousel',        carouselAdmin.addSlide);
router.delete('/carousel/:id',  carouselAdmin.deleteSlide);

module.exports = router;
