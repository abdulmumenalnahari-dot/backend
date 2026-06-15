const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');

// ─── Routes ────────────────────────────────────────────────────────────────
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const authRoutes = require('./routes/authRoutes');
const carouselRoutes = require('./routes/carouselRoutes');
const countryRoutes = require('./routes/countryRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const cartRoutes = require('./routes/cartRoutes');
const walletRoutes = require('./routes/walletRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const currencyRoutes = require('./routes/currencyRoutes');

// ─── Middleware ────────────────────────────────────────────────────────────
const i18nMiddleware = require('./middlewares/i18nMiddleware');
const {
  globalLimiter,
  authLimiter,
  writeLimiter,
  uploadLimiter,
  searchLimiter,
  adminLimiter
} = require('./config/rateLimiter');

const app = express();
const PORT = process.env.PORT || 3000;

// ═══════════════════════════════════════════════════════════════════════════
//  Security Headers (Helmet)
// ═══════════════════════════════════════════════════════════════════════════
app.use(helmet());
app.use(helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
    scriptSrc: ["'self'"]
  }
}));

// ═══════════════════════════════════════════════════════════════════════════
//  Global Rate Limiting (كل الطلبات)
// ═══════════════════════════════════════════════════════════════════════════
app.use(globalLimiter);

// ═══════════════════════════════════════════════════════════════════════════
//  Core Middleware
// ═══════════════════════════════════════════════════════════════════════════
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(i18nMiddleware); // تحديد لغة الطلب (ar/en) لكل المسارات

// ═══════════════════════════════════════════════════════════════════════════
//  Routes مع Rate Limiters المناسبة
// ═══════════════════════════════════════════════════════════════════════════

// المصادقة: حماية صارمة من Brute Force
app.use('/api/auth', authLimiter, authRoutes);

// البحث: حد سريع
app.use('/api/products/search', searchLimiter);

// رفع الملفات: حد محدد
app.use('/api/products/:id/images', uploadLimiter);
app.use('/api/admin/carousel', uploadLimiter);

// لوحة الإدارة: حد مخصص
app.use('/api/admin', adminLimiter, adminRoutes);

// باقي المسارات: الحد العام يكفي (globalLimiter طُبِّق بالأعلى)
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/carousel', carouselRoutes);
app.use('/api/countries', countryRoutes);
app.use('/api/currency', currencyRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);

// ═══════════════════════════════════════════════════════════════════════════
//  Health Check
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    lang: req.lang
  });
});

// ═══════════════════════════════════════════════════════════════════════════
//  Global Error Handler
// ═══════════════════════════════════════════════════════════════════════════
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR:`, err.message);

  // معالجة أخطاء Multer تحديداً
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: req.t ? req.t('حجم الملف يتجاوز 5MB', 'File size exceeds 5MB') : 'File too large' });
  }
  if (err.message && err.message.includes('نوع الملف')) {
    return res.status(400).json({ message: err.message });
  }

  res.status(err.status || 500).json({
    message: req.t ? req.t('حدث خطأ في السيرفر', 'Internal server error') : 'Internal server error'
  });
});

app.listen(PORT, () => {
  console.log(`\n السيرفر يعمل على المنفذ ${PORT}`);
  console.log(` الأمان: Helmet + Rate Limiting مفعّل`);
  console.log(` اللغات: دعم اللغتين العربية والإنجليزية مفعّل`);
  console.log(` العملات: 22 عملة عربية مدعومة`);
  console.log(` فحص الحالة: http://localhost:${PORT}/api/health\n`);
});