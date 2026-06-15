/**
 * Middleware تعدد اللغات
 * يحدد لغة الطلب من: ?lang=ar | Header Accept-Language | الافتراضي: ar
 * يضع req.lang = 'ar' | 'en' لاستخدامه في Controllers
 */
const i18nMiddleware = (req, res, next) => {
  // الأولوية: Query Param > Header > Default
  let lang = req.query.lang || req.headers['accept-language'] || 'ar';

  // تبسيط القيمة (en-US → en)
  lang = lang.split(',')[0].split('-')[0].toLowerCase();

  // دعم العربية فقط أو الإنجليزية، غير ذلك الافتراضي عربي
  req.lang = ['ar', 'en'].includes(lang) ? lang : 'ar';

  // إضافة دالة مساعدة للـ Controllers
  req.t = (arText, enText) => req.lang === 'en' ? enText : arText;

  next();
};

module.exports = i18nMiddleware;
