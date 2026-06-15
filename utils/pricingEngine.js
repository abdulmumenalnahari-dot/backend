/**
 * محرك التسعير - يحسب الإجمالي النهائي للطلب
 * يشمل: المجموع الفرعي، رسوم الشحن، الكوبون، ضريبة VAT، الإجمالي النهائي
 */

const VAT_RATE = 0.15; // ضريبة القيمة المضافة 15%

/**
 * حساب رسوم الشحن
 * @param {number} subtotal - المجموع الفرعي قبل الشحن
 * @param {string} shippingMethod - 'standard' | 'express' | 'free'
 */
const calculateShipping = (subtotal, shippingMethod = 'standard') => {
  if (shippingMethod === 'free' || subtotal >= 300) return 0; // شحن مجاني عند 300+
  if (shippingMethod === 'express') return 35;
  return 15; // standard
};

/**
 * التحقق من الكوبون وحساب الخصم
 * @param {string} couponCode
 * @param {number} subtotal
 * @param {Array} coupons - مصفوفة الكوبونات من الملف
 * @returns {{ discount, coupon, error }}
 */
const applyCoupon = (couponCode, subtotal, coupons) => {
  if (!couponCode) return { discount: 0, coupon: null, error: null };

  const coupon = coupons.find(c => c.code.toUpperCase() === couponCode.toUpperCase());

  if (!coupon)          return { discount: 0, coupon: null, error: 'كود الخصم غير صالح' };
  if (!coupon.isActive) return { discount: 0, coupon: null, error: 'كود الخصم غير فعّال' };
  if (new Date(coupon.expiresAt) < new Date())
    return { discount: 0, coupon: null, error: 'انتهت صلاحية كود الخصم' };
  if (coupon.usedCount >= coupon.maxUses)
    return { discount: 0, coupon: null, error: 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون' };
  if (subtotal < coupon.minOrderAmount)
    return { discount: 0, coupon: null, error: `الحد الأدنى للطلب هو ${coupon.minOrderAmount} ريال لاستخدام هذا الكوبون` };

  let discount = 0;
  if (coupon.type === 'percentage') {
    discount = parseFloat((subtotal * (coupon.value / 100)).toFixed(2));
  } else { // fixed
    discount = Math.min(coupon.value, subtotal); // لا يتجاوز الخصم قيمة الطلب
  }

  return { discount, coupon, error: null };
};

/**
 * الحساب الكامل للفاتورة
 * @param {Array} items - عناصر السلة المُخصّبة
 * @param {string} couponCode
 * @param {string} shippingMethod
 * @param {Array} coupons - بيانات الكوبونات
 */
const calculateInvoice = (items, couponCode, shippingMethod, coupons) => {
  const subtotal = parseFloat(
    items.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2)
  );

  const shippingFee = calculateShipping(subtotal, shippingMethod);
  const { discount, coupon, error: couponError } = applyCoupon(couponCode, subtotal, coupons);

  const afterDiscount = parseFloat((subtotal - discount).toFixed(2));
  const vatAmount     = parseFloat((afterDiscount * VAT_RATE).toFixed(2));
  const total         = parseFloat((afterDiscount + vatAmount + shippingFee).toFixed(2));

  return {
    subtotal,
    discount,
    coupon: coupon ? { code: coupon.code, type: coupon.type, value: coupon.value } : null,
    couponError,
    shippingFee,
    shippingMethod,
    vatRate: VAT_RATE,
    vatAmount,
    total,
    currency: 'SAR'
  };
};

module.exports = { calculateInvoice, applyCoupon, calculateShipping, VAT_RATE };
