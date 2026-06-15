const { readData, writeData } = require('../helpers/fileHelper');

const wishlistController = {

  // ─── جلب المفضلة مع تفاصيل المنتجات ─────────────────────────────────────
  getWishlist: (req, res) => {
    try {
      const wishlists = readData('wishlist.json');
      const products  = readData('products.json');

      const userWishlist = wishlists.find(w => w.userId === req.user.id);
      if (!userWishlist || userWishlist.productIds.length === 0) {
        return res.json({ items: [], total: 0 });
      }

      const items = userWishlist.productIds
        .map(pid => products.find(p => p.id === pid))
        .filter(Boolean); // تجاهل المنتجات المحذوفة

      res.json({ items, total: items.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── إضافة منتج للمفضلة (أو حذفه إذا كان موجوداً - Toggle) ───────────────
  toggleWishlist: (req, res) => {
    try {
      const productId = parseInt(req.params.productId);

      // التحقق من وجود المنتج
      const products = readData('products.json');
      const product = products.find(p => p.id === productId);
      if (!product) {
        return res.status(404).json({ message: 'المنتج غير موجود' });
      }

      const wishlists = readData('wishlist.json');
      let userWishlist = wishlists.find(w => w.userId === req.user.id);

      if (!userWishlist) {
        // إنشاء قائمة مفضلة جديدة للمستخدم
        userWishlist = { userId: req.user.id, productIds: [] };
        wishlists.push(userWishlist);
      }

      const index = userWishlist.productIds.indexOf(productId);
      let action;

      if (index === -1) {
        userWishlist.productIds.push(productId);
        action = 'added';
      } else {
        userWishlist.productIds.splice(index, 1);
        action = 'removed';
      }

      writeData('wishlist.json', wishlists);

      res.json({
        message: action === 'added' ? 'تمت الإضافة للمفضلة' : 'تم الحذف من المفضلة',
        action,
        productId,
        totalWishlistItems: userWishlist.productIds.length
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── مسح المفضلة بالكامل ─────────────────────────────────────────────────
  clearWishlist: (req, res) => {
    try {
      const wishlists = readData('wishlist.json');
      const index = wishlists.findIndex(w => w.userId === req.user.id);

      if (index !== -1) {
        wishlists[index].productIds = [];
        writeData('wishlist.json', wishlists);
      }

      res.json({ message: 'تم مسح المفضلة' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = wishlistController;
