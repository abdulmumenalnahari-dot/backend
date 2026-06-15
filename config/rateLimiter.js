const rateLimit = require('express-rate-limit');

// ─── دالة مساعدة: رسالة رفض موحدة ────────────────────────────────────────────
const limitMessage = (ar, en) => (req, res) => {
  const lang = req.headers['accept-language'] || '';
  const isAr = lang.includes('ar') || !lang.includes('en');
  res.status(429).json({
    message: isAr ? ar : en,
    retryAfter: res.getHeader('Retry-After')
  });
};

// ─── 1. حد عام لجميع الطلبات ─────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقيقة
  max: 200,                  // 200 طلب لكل IP
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage(
    'لقد تجاوزت الحد المسموح به من الطلبات. حاول مرة أخرى بعد 15 دقيقة.',
    'Too many requests. Please try again after 15 minutes.'
  )
});

// ─── 2. حد صارم للمصادقة (لمنع Brute Force) ─────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقيقة
  max: 10,                   // 10 محاولات فقط
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // لا تحسب الطلبات الناجحة
  message: limitMessage(
    'كثير من محاولات تسجيل الدخول الفاشلة. حاول مرة أخرى بعد 15 دقيقة.',
    'Too many failed login attempts. Please try again after 15 minutes.'
  )
});

// ─── 3. حد لعمليات الكتابة (POST/PUT/DELETE) ─────────────────────────────────
const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 دقائق
  max: 50,                   // 50 عملية كتابة
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage(
    'تجاوزت حد العمليات المسموح بها. حاول مرة أخرى بعد 10 دقائق.',
    'Write operation limit exceeded. Please try again after 10 minutes.'
  )
});

// ─── 4. حد لعمليات رفع الملفات ────────────────────────────────────────────────
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // ساعة
  max: 30,                   // 30 رفع في الساعة
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage(
    'تجاوزت حد رفع الملفات. حاول مرة أخرى بعد ساعة.',
    'File upload limit exceeded. Please try again after an hour.'
  )
});

// ─── 5. حد لنقاط البحث والفلترة ──────────────────────────────────────────────
const searchLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // دقيقة واحدة
  max: 60,                  // 60 بحث في الدقيقة
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage(
    'تجاوزت حد البحث المسموح به. حاول مرة أخرى بعد دقيقة.',
    'Search limit exceeded. Please try again after a minute.'
  )
});

// ─── 6. حد للوحة الإدارة ─────────────────────────────────────────────────────
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقيقة
  max: 300,                  // مسؤولون يحتاجون طلبات أكثر
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage(
    'تجاوزت حد طلبات لوحة الإدارة.',
    'Admin API rate limit exceeded.'
  )
});

module.exports = {
  globalLimiter,
  authLimiter,
  writeLimiter,
  uploadLimiter,
  searchLimiter,
  adminLimiter
};
