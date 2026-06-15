const { readData, writeData } = require('./fileHelper');

/**
 * أنواع الإشعارات وقوالبها
 */
const NOTIFICATION_TEMPLATES = {
  order_placed: (orderNumber) => ({
    title: '✅ تم استلام طلبك',
    body: `تم تأكيد طلبك رقم ${orderNumber} بنجاح. سنبدأ بتجهيزه قريباً.`,
    icon: 'order'
  }),
  order_processing: (orderNumber) => ({
    title: '⚙️ جاري تجهيز طلبك',
    body: `طلبك رقم ${orderNumber} قيد التجهيز الآن.`,
    icon: 'processing'
  }),
  order_shipped: (orderNumber) => ({
    title: '🚚 طلبك في الطريق إليك',
    body: `طلبك رقم ${orderNumber} تم شحنه وسيصل قريباً.`,
    icon: 'shipping'
  }),
  order_delivered: (orderNumber) => ({
    title: '📦 تم توصيل طلبك',
    body: `طلبك رقم ${orderNumber} وصل بنجاح. نتمنى أن ينال إعجابك!`,
    icon: 'delivered'
  }),
  order_cancelled: (orderNumber) => ({
    title: '❌ تم إلغاء طلبك',
    body: `طلبك رقم ${orderNumber} تم إلغاؤه. تم استرداد المبلغ إذا كان مدفوعاً.`,
    icon: 'cancelled'
  }),
  wallet_deposit: (amount) => ({
    title: '💰 تم شحن محفظتك',
    body: `تم إضافة ${amount} ريال إلى رصيد محفظتك.`,
    icon: 'wallet'
  }),
  wallet_deduction: (amount) => ({
    title: '💸 تم خصم من محفظتك',
    body: `تم خصم ${amount} ريال من رصيد محفظتك.`,
    icon: 'wallet'
  }),
  deposit_rejected: (amount) => ({
    title: '⚠️ رُفض طلب شحن محفظتك',
    body: `تم رفض طلب شحن المحفظة بمبلغ ${amount} ريال. راجع سبب الرفض أو تواصل مع الدعم.`,
    icon: 'warning'
  }),
  return_approved: (orderNumber) => ({
    title: '✅ تمت الموافقة على إرجاعك',
    body: `تمت الموافقة على طلب إرجاع الطلب ${orderNumber} وتم استرداد المبلغ.`,
    icon: 'return'
  }),
  return_rejected: (orderNumber) => ({
    title: '❌ رُفض طلب إرجاعك',
    body: `تم رفض طلب إرجاع الطلب ${orderNumber}. للاستفسار تواصل مع الدعم.`,
    icon: 'return'
  }),
  review_approved: (productName) => ({
    title: '⭐ تم نشر تقييمك',
    body: `تم نشر تقييمك للمنتج "${productName}" بنجاح.`,
    icon: 'review'
  }),
  low_stock_alert: (productName) => ({
    title: '⚠️ مخزون منخفض',
    body: `المنتج "${productName}" أوشك على النفاد. قم بتحديث المخزون.`,
    icon: 'alert'
  }),
  account_banned: () => ({
    title: '🚫 تم تعليق حسابك',
    body: 'تم تعليق حسابك من قِبل الإدارة. تواصل مع الدعم لمعرفة السبب.',
    icon: 'ban'
  })
};

/**
 * إنشاء إشعار جديد وحفظه
 * @param {number} userId - معرّف المستخدم المستهدف
 * @param {string} type - نوع الإشعار من NOTIFICATION_TEMPLATES
 * @param {any} templateParam - المعامل الممرر للـ template (رقم الطلب، المبلغ، إلخ)
 * @param {object} meta - بيانات إضافية اختيارية (orderId, productId, ...)
 */
const createNotification = (userId, type, templateParam, meta = {}) => {
  const template = NOTIFICATION_TEMPLATES[type];
  if (!template) return null;

  const { title, body, icon } = template(templateParam);

  const notifications = readData('notifications.json');
  const notification = {
    id: Date.now(),
    userId,
    type,
    title,
    body,
    icon,
    isRead: false,
    createdAt: new Date().toISOString(),
    ...meta
  };

  notifications.push(notification);
  writeData('notifications.json', notifications);
  return notification;
};

module.exports = { createNotification, NOTIFICATION_TEMPLATES };
