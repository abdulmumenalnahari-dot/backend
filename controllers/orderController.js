const { readData, writeData } = require('../helpers/fileHelper');
const { calculateInvoice }    = require('../utils/pricingEngine');
const { recordTransaction }   = require('./walletController');
const { createNotification }  = require('../helpers/notificationHelper');

// ─── دالة مساعدة: توليد رقم طلب فريد ─────────────────────────────────────────
const generateOrderNumber = () => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  const randPart = Math.floor(Math.random() * 9000) + 1000;
  return `ORD-${datePart}-${randPart}`;
};

const orderController = {

  // ─── معاينة الفاتورة قبل الدفع (Preview) ────────────────────────────────
  previewCheckout: (req, res) => {
    try {
      const { couponCode, shippingMethod = 'standard' } = req.body;

      const carts    = readData('cart.json');
      const products = readData('products.json');
      const coupons  = readData('coupons.json');

      const userCart = carts.find(c => c.userId === req.user.id);
      if (!userCart || userCart.items.length === 0) {
        return res.status(400).json({ message: 'السلة فارغة' });
      }

      // بناء العناصر مع التحقق من المخزون
      const cartItems = [];
      const stockErrors = [];

      for (const item of userCart.items) {
        const product = products.find(p => p.id === item.productId);
        if (!product || !product.isActive) { stockErrors.push(`منتج #${item.productId} غير متاح`); continue; }

        const variant = product.variants.find(v => v.id === item.variantId);
        if (!variant) { stockErrors.push(`متغير ${item.variantId} غير موجود`); continue; }
        if (variant.stock < item.quantity) {
          stockErrors.push(`${product.name} (${variant.color}/${variant.size}): متوفر ${variant.stock} فقط`);
          continue;
        }

        cartItems.push({
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          thumbnail: product.thumbnail,
          color: variant.color,
          size: variant.size,
          price: product.price,
          quantity: item.quantity
        });
      }

      if (stockErrors.length > 0) {
        return res.status(400).json({ message: 'مشكلة في مخزون بعض المنتجات', errors: stockErrors });
      }
      if (cartItems.length === 0) {
        return res.status(400).json({ message: 'لا توجد منتجات صالحة في السلة' });
      }

      const invoice = calculateInvoice(cartItems, couponCode, shippingMethod, coupons);

      // رصيد المحفظة للمقارنة
      const users = readData('users.json');
      const user  = users.find(u => u.id === req.user.id);
      const walletBalance = user ? (user.walletBalance || 0) : 0;

      res.json({
        items: cartItems,
        invoice,
        walletBalance,
        walletSufficient: walletBalance >= invoice.total
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── إتمام الطلب (Checkout) ───────────────────────────────────────────────
  checkout: (req, res) => {
    try {
      const {
        couponCode,
        shippingMethod = 'standard',
        paymentMethod,   // 'wallet' | 'card_simulation'
        shippingAddressId
      } = req.body;

      if (!paymentMethod) {
        return res.status(400).json({ message: 'طريقة الدفع مطلوبة (wallet أو card_simulation)' });
      }

      // ── 1. جلب البيانات ──────────────────────────────────────────────────
      const carts    = readData('cart.json');
      const products = readData('products.json');
      const coupons  = readData('coupons.json');
      const users    = readData('users.json');

      const userCart  = carts.find(c => c.userId === req.user.id);
      const userIndex = users.findIndex(u => u.id === req.user.id);

      if (!userCart || userCart.items.length === 0) {
        return res.status(400).json({ message: 'السلة فارغة' });
      }
      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      // ── 2. التحقق من المخزون وبناء بنود الفاتورة ──────────────────────────
      const cartItems  = [];
      const stockErrors = [];

      for (const item of userCart.items) {
        const product = products.find(p => p.id === item.productId);
        if (!product || !product.isActive) { stockErrors.push(`منتج #${item.productId} غير متاح`); continue; }
        const variant = product.variants.find(v => v.id === item.variantId);
        if (!variant || variant.stock < item.quantity) {
          stockErrors.push(`${product.name}: الكمية المطلوبة (${item.quantity}) غير متوفرة (${variant?.stock ?? 0} متاح)`);
          continue;
        }
        cartItems.push({
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          thumbnail: product.thumbnail,
          category: product.category,
          color: variant.color,
          colorHex: variant.colorHex,
          size: variant.size,
          sku: variant.sku,
          price: product.price,         // سعر ثابت وقت الشراء (فاتورة)
          quantity: item.quantity,
          lineTotal: parseFloat((product.price * item.quantity).toFixed(2))
        });
      }

      if (stockErrors.length > 0) {
        return res.status(400).json({ message: 'مشكلة في مخزون المنتجات', errors: stockErrors });
      }

      // ── 3. حساب الفاتورة النهائية ─────────────────────────────────────────
      const invoice = calculateInvoice(cartItems, couponCode, shippingMethod, coupons);

      if (invoice.couponError && couponCode) {
        return res.status(400).json({ message: invoice.couponError });
      }

      // ── 4. معالجة الدفع ───────────────────────────────────────────────────
      if (paymentMethod === 'wallet') {
        const balance = users[userIndex].walletBalance || 0;
        if (balance < invoice.total) {
          return res.status(400).json({
            message: 'رصيد المحفظة غير كافٍ',
            required: invoice.total,
            available: balance,
            shortfall: parseFloat((invoice.total - balance).toFixed(2))
          });
        }
        users[userIndex].walletBalance = parseFloat((balance - invoice.total).toFixed(2));
      }
      // card_simulation: نتجاهل الدفع ونعامله كناجح دائماً (محاكاة)

      // ── 5. تحديث المخزون ──────────────────────────────────────────────────
      for (const item of cartItems) {
        const pIdx = products.findIndex(p => p.id === item.productId);
        const vIdx = products[pIdx].variants.findIndex(v => v.id === item.variantId);
        products[pIdx].variants[vIdx].stock -= item.quantity;
      }

      // ── 6. تحديث استخدام الكوبون ─────────────────────────────────────────
      if (invoice.coupon) {
        const cIdx = coupons.findIndex(c => c.code.toUpperCase() === invoice.coupon.code.toUpperCase());
        if (cIdx !== -1) coupons[cIdx].usedCount += 1;
      }

      // ── 7. جلب عنوان الشحن ────────────────────────────────────────────────
      let shippingAddress = null;
      if (shippingAddressId && users[userIndex].addresses) {
        shippingAddress = users[userIndex].addresses.find(a => a.id === parseInt(shippingAddressId)) || null;
      }

      // ── 8. إنشاء الطلب ───────────────────────────────────────────────────
      const orders = readData('orders.json');
      const newOrder = {
        id: Date.now(),
        orderNumber: generateOrderNumber(),
        userId: req.user.id,
        items: cartItems,
        invoice,
        paymentMethod,
        paymentStatus: 'paid',
        shippingAddress,
        status: 'pending',        // pending → processing → shipped → delivered → cancelled
        statusHistory: [
          { status: 'pending', timestamp: new Date().toISOString(), note: 'تم استلام الطلب' }
        ],
        returnRequest: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      orders.push(newOrder);

      // ── 9. تفريغ السلة ────────────────────────────────────────────────────
      const cartIndex = carts.findIndex(c => c.userId === req.user.id);
      if (cartIndex !== -1) {
        carts[cartIndex].items = [];
        carts[cartIndex].updatedAt = new Date().toISOString();
      }

      // ── 10. حفظ جميع التغييرات ────────────────────────────────────────────
      writeData('orders.json',   orders);
      writeData('products.json', products);
      writeData('cart.json',     carts);
      writeData('coupons.json',  coupons);

      if (paymentMethod === 'wallet') {
        writeData('users.json', users);
        recordTransaction(
          req.user.id, 'purchase', invoice.total,
          `شراء - طلب ${newOrder.orderNumber}`,
          { orderId: newOrder.id, status: 'completed' }
        );
      }

      // ── 11. إشعار تأكيد الطلب ─────────────────────────────────────────────
      createNotification(req.user.id, 'order_placed', newOrder.orderNumber, { orderId: newOrder.id });

      res.status(201).json({
        message: 'تم إتمام الطلب بنجاح',
        order: {
          id: newOrder.id,
          orderNumber: newOrder.orderNumber,
          status: newOrder.status,
          invoice: newOrder.invoice,
          createdAt: newOrder.createdAt
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── جلب طلبات المستخدم ──────────────────────────────────────────────────
  getMyOrders: (req, res) => {
    try {
      const orders = readData('orders.json');
      const page   = parseInt(req.query.page)  || 1;
      const limit  = parseInt(req.query.limit) || 10;
      const { status } = req.query;

      let myOrders = orders.filter(o => o.userId === req.user.id);
      if (status) myOrders = myOrders.filter(o => o.status === status);
      myOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const total      = myOrders.length;
      const totalPages = Math.ceil(total / limit);
      const paginated  = myOrders.slice((page - 1) * limit, page * limit);

      res.json({
        data: paginated,
        pagination: { total, page, limit, totalPages, hasNext: page < totalPages, hasPrev: page > 1 }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── جلب تفاصيل طلب واحد ────────────────────────────────────────────────
  getOrderById: (req, res) => {
    try {
      const orders = readData('orders.json');
      const order  = orders.find(o => o.id === parseInt(req.params.orderId));

      if (!order) return res.status(404).json({ message: 'الطلب غير موجود' });

      // المستخدم العادي يرى طلباته فقط
      if (req.user.role === 'customer' && order.userId !== req.user.id) {
        return res.status(403).json({ message: 'غير مصرح لك بعرض هذا الطلب' });
      }

      res.json(order);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] جلب جميع الطلبات مع فلترة ──────────────────────────────────
  getAllOrders: (req, res) => {
    try {
      const orders = readData('orders.json');
      const users  = readData('users.json');
      const { status, userId, page = 1, limit = 20 } = req.query;

      let result = orders;
      if (status) result = result.filter(o => o.status === status);
      if (userId) result = result.filter(o => o.userId === parseInt(userId));

      result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const total     = result.length;
      const paginated = result.slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit));

      const enriched = paginated.map(o => {
        const user = users.find(u => u.id === o.userId);
        return { ...o, user: user ? { id: user.id, fullName: user.fullName, phone: user.phone } : null };
      });

      res.json({
        data: enriched,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] تحديث حالة الطلب ────────────────────────────────────────────
  updateOrderStatus: (req, res) => {
    try {
      const { orderId } = req.params;
      const { status, note } = req.body;

      const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: `الحالة يجب أن تكون: ${validStatuses.join(' | ')}` });
      }

      const orders = readData('orders.json');
      const index  = orders.findIndex(o => o.id === parseInt(orderId));
      if (index === -1) return res.status(404).json({ message: 'الطلب غير موجود' });

      const prevStatus = orders[index].status;
      if (prevStatus === 'delivered' || prevStatus === 'cancelled') {
        return res.status(400).json({ message: `لا يمكن تغيير حالة الطلب من "${prevStatus}"` });
      }

      // إذا تم إلغاء الطلب، نُعيد المخزون
      if (status === 'cancelled' && prevStatus !== 'cancelled') {
        const products = readData('products.json');
        for (const item of orders[index].items) {
          const pIdx = products.findIndex(p => p.id === item.productId);
          if (pIdx !== -1) {
            const vIdx = products[pIdx].variants.findIndex(v => v.id === item.variantId);
            if (vIdx !== -1) products[pIdx].variants[vIdx].stock += item.quantity;
          }
        }
        writeData('products.json', products);

        // إعادة المبلغ للمحفظة إذا كان الدفع بالمحفظة
        if (orders[index].paymentMethod === 'wallet') {
          const users = readData('users.json');
          const uIdx  = users.findIndex(u => u.id === orders[index].userId);
          if (uIdx !== -1) {
            users[uIdx].walletBalance = parseFloat(
              ((users[uIdx].walletBalance || 0) + orders[index].invoice.total).toFixed(2)
            );
            writeData('users.json', users);
            recordTransaction(
              orders[index].userId, 'refund', orders[index].invoice.total,
              `استرداد - إلغاء طلب ${orders[index].orderNumber}`,
              { orderId: orders[index].id }
            );
          }
        }
      }

      orders[index].status = status;
      orders[index].updatedAt = new Date().toISOString();
      orders[index].statusHistory.push({
        status,
        timestamp: new Date().toISOString(),
        note: note || `تم تحديث الحالة إلى ${status}`,
        updatedBy: req.user.id
      });

      // ── إشعار تلقائي بتغيير الحالة ────────────────────────────────────────
      const notifTypeMap = {
        processing: 'order_processing',
        shipped:    'order_shipped',
        delivered:  'order_delivered',
        cancelled:  'order_cancelled'
      };
      if (notifTypeMap[status]) {
        createNotification(
          orders[index].userId,
          notifTypeMap[status],
          orders[index].orderNumber,
          { orderId: orders[index].id }
        );
      }

      writeData('orders.json', orders);
      res.json({ message: 'تم تحديث حالة الطلب', order: orders[index] });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── طلب استرجاع (Return Request) ────────────────────────────────────────
  requestReturn: (req, res) => {
    try {
      const { orderId } = req.params;
      const { reason, items: returnItems } = req.body;

      if (!reason) return res.status(400).json({ message: 'سبب الإرجاع مطلوب' });

      const orders = readData('orders.json');
      const index  = orders.findIndex(o => o.id === parseInt(orderId));

      if (index === -1) return res.status(404).json({ message: 'الطلب غير موجود' });
      if (orders[index].userId !== req.user.id) {
        return res.status(403).json({ message: 'غير مصرح لك' });
      }
      if (orders[index].status !== 'delivered') {
        return res.status(400).json({ message: 'يمكن طلب الإرجاع فقط للطلبات المُسلَّمة' });
      }
      if (orders[index].returnRequest) {
        return res.status(400).json({ message: 'تم تقديم طلب إرجاع مسبقاً لهذا الطلب' });
      }

      orders[index].returnRequest = {
        status: 'pending',   // pending → approved → rejected
        reason,
        items: returnItems || 'all',
        requestedAt: new Date().toISOString()
      };
      orders[index].updatedAt = new Date().toISOString();

      writeData('orders.json', orders);
      res.status(201).json({
        message: 'تم تقديم طلب الإرجاع بنجاح. سيتم مراجعته من الإدارة',
        returnRequest: orders[index].returnRequest
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] معالجة طلبات الاسترجاع ─────────────────────────────────────
  processReturn: (req, res) => {
    try {
      const { orderId } = req.params;
      const { decision, note } = req.body; // 'approved' | 'rejected'

      if (!['approved', 'rejected'].includes(decision)) {
        return res.status(400).json({ message: 'القرار يجب أن يكون approved أو rejected' });
      }

      const orders = readData('orders.json');
      const index  = orders.findIndex(o => o.id === parseInt(orderId));

      if (index === -1) return res.status(404).json({ message: 'الطلب غير موجود' });
      if (!orders[index].returnRequest) return res.status(400).json({ message: 'لا يوجد طلب إرجاع لهذا الطلب' });
      if (orders[index].returnRequest.status !== 'pending') {
        return res.status(400).json({ message: 'تمت معالجة طلب الإرجاع مسبقاً' });
      }

      orders[index].returnRequest.status    = decision;
      orders[index].returnRequest.processedAt = new Date().toISOString();
      orders[index].returnRequest.processedBy = req.user.id;
      if (note) orders[index].returnRequest.adminNote = note;

      // إذا تمت الموافقة → استرداد المبلغ للمحفظة
      if (decision === 'approved') {
        const users = readData('users.json');
        const uIdx  = users.findIndex(u => u.id === orders[index].userId);
        if (uIdx !== -1) {
          users[uIdx].walletBalance = parseFloat(
            ((users[uIdx].walletBalance || 0) + orders[index].invoice.total).toFixed(2)
          );
          writeData('users.json', users);
          recordTransaction(
            orders[index].userId, 'refund', orders[index].invoice.total,
            `استرداد - إرجاع طلب ${orders[index].orderNumber}`,
            { orderId: orders[index].id }
          );
        }
        orders[index].status = 'cancelled';
        orders[index].statusHistory.push({
          status: 'cancelled', timestamp: new Date().toISOString(),
          note: 'تم قبول طلب الإرجاع واسترداد المبلغ', updatedBy: req.user.id
        });
      }

      orders[index].updatedAt = new Date().toISOString();
      writeData('orders.json', orders);

      res.json({
        message: decision === 'approved' ? 'تمت الموافقة على الإرجاع واسترداد المبلغ' : 'تم رفض طلب الإرجاع',
        order: orders[index]
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── التحقق من صحة كوبون (Validate Coupon) ──────────────────────────────
  validateCoupon: (req, res) => {
    try {
      const { couponCode, subtotal } = req.body;
      if (!couponCode || !subtotal) {
        return res.status(400).json({ message: 'couponCode و subtotal مطلوبان' });
      }

      const coupons = readData('coupons.json');
      const { discount, coupon, error } = require('../utils/pricingEngine').applyCoupon(
        couponCode, parseFloat(subtotal), coupons
      );

      if (error) return res.status(400).json({ valid: false, message: error });

      res.json({
        valid: true,
        coupon: { code: coupon.code, type: coupon.type, value: coupon.value },
        discount,
        message: `تم تطبيق الخصم: ${discount} ريال`
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = orderController;
