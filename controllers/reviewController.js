const { readData, writeData } = require('../helpers/fileHelper');
const { createNotification }  = require('../helpers/notificationHelper');

const reviewController = {

  // ─── جلب تقييمات منتج معين ───────────────────────────────────────────────
  getProductReviews: (req, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const { page = 1, limit = 10, sort = 'newest' } = req.query;

      // التحقق من وجود المنتج
      const products = readData('products.json');
      const product  = products.find(p => p.id === productId);
      if (!product) return res.status(404).json({ message: 'المنتج غير موجود' });

      let reviews = readData('reviews.json').filter(r => r.productId === productId);

      // الترتيب
      switch (sort) {
        case 'highest': reviews.sort((a, b) => b.rating - a.rating); break;
        case 'lowest':  reviews.sort((a, b) => a.rating - b.rating); break;
        case 'oldest':  reviews.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)); break;
        default:        reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); break;
      }

      const total      = reviews.length;
      const totalPages = Math.ceil(total / parseInt(limit));
      const paginated  = reviews.slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit));

      // إحصائيات التقييمات
      const allReviews = readData('reviews.json').filter(r => r.productId === productId);
      const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      allReviews.forEach(r => { ratingBreakdown[r.rating] = (ratingBreakdown[r.rating] || 0) + 1; });
      const avgRating = allReviews.length > 0
        ? parseFloat((allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length).toFixed(1))
        : 0;

      res.json({
        data: paginated,
        stats: { avgRating, totalReviews: total, ratingBreakdown },
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages, hasNext: parseInt(page) < totalPages }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── إضافة تقييم (يتطلب شراء وتوصيل فعلي) ───────────────────────────────
  addReview: (req, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const { rating, title, comment } = req.body;

      // ── 1. التحقق من صحة البيانات ────────────────────────────────────────
      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ message: 'التقييم يجب أن يكون بين 1 و 5' });
      }
      if (!comment || comment.trim().length < 10) {
        return res.status(400).json({ message: 'التعليق يجب أن يحتوي على 10 أحرف على الأقل' });
      }

      // ── 2. التحقق من وجود المنتج ─────────────────────────────────────────
      const products = readData('products.json');
      const product  = products.find(p => p.id === productId);
      if (!product) return res.status(404).json({ message: 'المنتج غير موجود' });

      // ── 3. التحقق من الشراء الفعلي (Verified Purchase) ───────────────────
      const orders = readData('orders.json');
      const verifiedPurchase = orders.find(o =>
        o.userId === req.user.id &&
        o.status === 'delivered' &&
        o.items.some(i => i.productId === productId)
      );

      if (!verifiedPurchase) {
        return res.status(403).json({
          message: 'لا يمكنك كتابة تقييم إلا بعد استلام المنتج فعلياً',
          hint: 'يجب أن يكون الطلب في حالة "تم التوصيل" لكتابة التقييم'
        });
      }

      // ── 4. التحقق من عدم التقييم المسبق لنفس المنتج ──────────────────────
      const reviews = readData('reviews.json');
      const alreadyReviewed = reviews.find(r => r.productId === productId && r.userId === req.user.id);
      if (alreadyReviewed) {
        return res.status(400).json({ message: 'لقد قمت بتقييم هذا المنتج مسبقاً' });
      }

      // ── 5. جلب بيانات المستخدم ───────────────────────────────────────────
      const users = readData('users.json');
      const user  = users.find(u => u.id === req.user.id);

      // ── 6. إنشاء التقييم ─────────────────────────────────────────────────
      const newReview = {
        id: Date.now(),
        productId,
        userId: req.user.id,
        username: user ? user.username : req.user.username,
        fullName: user ? user.fullName : '',
        orderId: verifiedPurchase.id,
        orderNumber: verifiedPurchase.orderNumber,
        rating: parseInt(rating),
        title: title ? title.trim() : null,
        comment: comment.trim(),
        verifiedPurchase: true,
        isApproved: true,   // تلقائي للمرحلة الحالية (يمكن جعله يحتاج مراجعة لاحقاً)
        likes: 0,
        createdAt: new Date().toISOString()
      };

      reviews.push(newReview);
      writeData('reviews.json', reviews);

      // ── 7. تحديث متوسط التقييم في المنتج ─────────────────────────────────
      const productReviews = reviews.filter(r => r.productId === productId);
      const newAvgRating = parseFloat(
        (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
      );

      const productIndex = products.findIndex(p => p.id === productId);
      products[productIndex].rating  = newAvgRating;
      products[productIndex].reviews = productReviews.length;
      writeData('products.json', products);

      // ── 8. إشعار تأكيد النشر ─────────────────────────────────────────────
      createNotification(req.user.id, 'review_approved', product.name, { reviewId: newReview.id, productId });

      res.status(201).json({
        message: 'تم نشر تقييمك بنجاح',
        review: newReview,
        newProductRating: newAvgRating
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تعديل تقييم (صاحبه فقط) ─────────────────────────────────────────────
  updateReview: (req, res) => {
    try {
      const reviewId = parseInt(req.params.reviewId);
      const { rating, title, comment } = req.body;

      const reviews = readData('reviews.json');
      const index   = reviews.findIndex(r => r.id === reviewId);

      if (index === -1) return res.status(404).json({ message: 'التقييم غير موجود' });
      if (reviews[index].userId !== req.user.id) {
        return res.status(403).json({ message: 'لا يمكنك تعديل تقييم شخص آخر' });
      }

      if (rating && (rating < 1 || rating > 5)) {
        return res.status(400).json({ message: 'التقييم بين 1 و 5 فقط' });
      }
      if (comment && comment.trim().length < 10) {
        return res.status(400).json({ message: 'التعليق 10 أحرف على الأقل' });
      }

      if (rating)  reviews[index].rating  = parseInt(rating);
      if (title)   reviews[index].title   = title.trim();
      if (comment) reviews[index].comment = comment.trim();
      reviews[index].editedAt = new Date().toISOString();

      writeData('reviews.json', reviews);

      // إعادة حساب متوسط التقييم
      const products = readData('products.json');
      const productId = reviews[index].productId;
      const productReviews = reviews.filter(r => r.productId === productId);
      const newAvgRating = parseFloat(
        (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
      );
      const pIdx = products.findIndex(p => p.id === productId);
      if (pIdx !== -1) { products[pIdx].rating = newAvgRating; writeData('products.json', products); }

      res.json({ message: 'تم تحديث التقييم', review: reviews[index] });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── حذف تقييم (صاحبه أو Admin) ─────────────────────────────────────────
  deleteReview: (req, res) => {
    try {
      const reviewId = parseInt(req.params.reviewId);
      const reviews  = readData('reviews.json');
      const index    = reviews.findIndex(r => r.id === reviewId);

      if (index === -1) return res.status(404).json({ message: 'التقييم غير موجود' });

      const isOwner = reviews[index].userId === req.user.id;
      const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';

      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: 'غير مصرح لك بحذف هذا التقييم' });
      }

      const productId = reviews[index].productId;
      reviews.splice(index, 1);
      writeData('reviews.json', reviews);

      // إعادة حساب التقييم بعد الحذف
      const products = readData('products.json');
      const productReviews = reviews.filter(r => r.productId === productId);
      const pIdx = products.findIndex(p => p.id === productId);
      if (pIdx !== -1) {
        products[pIdx].rating  = productReviews.length > 0
          ? parseFloat((productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1))
          : 0;
        products[pIdx].reviews = productReviews.length;
        writeData('products.json', products);
      }

      res.json({ message: 'تم حذف التقييم' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── الإعجاب بتقييم (مفيد/غير مفيد) ─────────────────────────────────────
  likeReview: (req, res) => {
    try {
      const reviewId = parseInt(req.params.reviewId);
      const reviews  = readData('reviews.json');
      const index    = reviews.findIndex(r => r.id === reviewId);

      if (index === -1) return res.status(404).json({ message: 'التقييم غير موجود' });
      if (reviews[index].userId === req.user.id) {
        return res.status(400).json({ message: 'لا يمكنك الإعجاب بتقييمك الخاص' });
      }

      reviews[index].likes = (reviews[index].likes || 0) + 1;
      writeData('reviews.json', reviews);

      res.json({ message: 'شكراً على تقييمك للتقييم', likes: reviews[index].likes });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تقييمات المستخدم الخاصة ─────────────────────────────────────────────
  getMyReviews: (req, res) => {
    try {
      const reviews = readData('reviews.json').filter(r => r.userId === req.user.id);
      reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      res.json({ data: reviews, total: reviews.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = reviewController;
