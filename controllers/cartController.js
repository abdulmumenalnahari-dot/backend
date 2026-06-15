const { readData, writeData } = require('../helpers/fileHelper');

// ─── دالة مساعدة: حساب إجماليات السلة ────────────────────────────────────────
const calculateCartTotals = (items, products) => {
  let subtotal = 0;
  const enrichedItems = [];

  for (const item of items) {
    const product = products.find(p => p.id === item.productId);
    if (!product) continue; // تجاهل منتجات محذوفة

    const variant = product.variants.find(v => v.id === item.variantId);
    const stockAvailable = variant ? variant.stock : 0;
    const availableQty = Math.min(item.quantity, stockAvailable); // لا تتجاوز المخزون

    const lineTotal = product.price * availableQty;
    subtotal += lineTotal;

    enrichedItems.push({
      ...item,
      quantity: availableQty,
      product: {
        id: product.id,
        name: product.name,
        thumbnail: product.thumbnail,
        price: product.price,
        comparePrice: product.comparePrice
      },
      variant: variant ? {
        id: variant.id,
        color: variant.color,
        colorHex: variant.colorHex,
        size: variant.size,
        stock: stockAvailable
      } : null,
      lineTotal,
      stockWarning: item.quantity > stockAvailable
        ? `الكمية المتوفرة ${stockAvailable} فقط` : null
    });
  }

  return {
    items: enrichedItems,
    subtotal: parseFloat(subtotal.toFixed(2)),
    itemCount: enrichedItems.reduce((sum, i) => sum + i.quantity, 0)
  };
};

const cartController = {

  // ─── جلب السلة مع تفاصيل المنتجات ────────────────────────────────────────
  getCart: (req, res) => {
    try {
      const carts    = readData('cart.json');
      const products = readData('products.json');

      const userCart = carts.find(c => c.userId === req.user.id);
      if (!userCart || userCart.items.length === 0) {
        return res.json({ items: [], subtotal: 0, itemCount: 0 });
      }

      const result = calculateCartTotals(userCart.items, products);
      res.json(result);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── إضافة منتج للسلة مع التحقق الفوري من المخزون ────────────────────────
  addToCart: (req, res) => {
    try {
      const { productId, variantId, quantity = 1 } = req.body;

      if (!productId || !variantId) {
        return res.status(400).json({ message: 'productId و variantId مطلوبان' });
      }
      if (quantity < 1) {
        return res.status(400).json({ message: 'الكمية يجب أن تكون 1 على الأقل' });
      }

      // ─ التحقق الفوري من المنتج والمخزون ─
      const products = readData('products.json');
      const product  = products.find(p => p.id === parseInt(productId));
      if (!product || !product.isActive) {
        return res.status(404).json({ message: 'المنتج غير موجود أو غير متاح' });
      }

      const variant = product.variants.find(v => v.id === variantId);
      if (!variant) {
        return res.status(404).json({ message: 'المتغير المحدد غير موجود' });
      }
      if (variant.stock === 0) {
        return res.status(400).json({ message: 'هذا المنتج نفد من المخزون' });
      }
      if (quantity > variant.stock) {
        return res.status(400).json({
          message: `الكمية المطلوبة تتجاوز المخزون المتاح (${variant.stock} قطعة فقط)`,
          availableStock: variant.stock
        });
      }

      // ─ إضافة للسلة ─
      const carts = readData('cart.json');
      let userCart = carts.find(c => c.userId === req.user.id);

      if (!userCart) {
        userCart = { userId: req.user.id, items: [], updatedAt: new Date().toISOString() };
        carts.push(userCart);
      }

      const existingItem = userCart.items.find(
        i => i.productId === parseInt(productId) && i.variantId === variantId
      );

      if (existingItem) {
        // التحقق من المخزون بعد الجمع
        const newQty = existingItem.quantity + parseInt(quantity);
        if (newQty > variant.stock) {
          return res.status(400).json({
            message: `لا يمكن إضافة أكثر. المخزون المتاح ${variant.stock} قطعة (لديك ${existingItem.quantity} في السلة)`,
            availableStock: variant.stock,
            currentCartQty: existingItem.quantity
          });
        }
        existingItem.quantity = newQty;
      } else {
        userCart.items.push({
          productId: parseInt(productId),
          variantId,
          quantity: parseInt(quantity),
          addedAt: new Date().toISOString()
        });
      }

      userCart.updatedAt = new Date().toISOString();
      writeData('cart.json', carts);

      // إرجاع السلة المحدّثة مع التفاصيل
      const result = calculateCartTotals(userCart.items, products);
      res.status(201).json({ message: 'تمت الإضافة للسلة', cart: result });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تحديث كمية منتج في السلة ────────────────────────────────────────────
  updateCartItem: (req, res) => {
    try {
      const { productId, variantId } = req.params;
      const { quantity } = req.body;

      if (!quantity || quantity < 1) {
        return res.status(400).json({ message: 'الكمية يجب أن تكون 1 على الأقل. للحذف استخدم DELETE' });
      }

      // التحقق من المخزون
      const products = readData('products.json');
      const product  = products.find(p => p.id === parseInt(productId));
      if (!product) return res.status(404).json({ message: 'المنتج غير موجود' });

      const variant = product.variants.find(v => v.id === variantId);
      if (!variant) return res.status(404).json({ message: 'المتغير غير موجود' });

      if (quantity > variant.stock) {
        return res.status(400).json({
          message: `الكمية تتجاوز المخزون (${variant.stock} متاح)`,
          availableStock: variant.stock
        });
      }

      const carts = readData('cart.json');
      const userCart = carts.find(c => c.userId === req.user.id);
      if (!userCart) return res.status(404).json({ message: 'السلة فارغة' });

      const item = userCart.items.find(
        i => i.productId === parseInt(productId) && i.variantId === variantId
      );
      if (!item) return res.status(404).json({ message: 'المنتج غير موجود في السلة' });

      item.quantity = parseInt(quantity);
      userCart.updatedAt = new Date().toISOString();
      writeData('cart.json', carts);

      const result = calculateCartTotals(userCart.items, products);
      res.json({ message: 'تم تحديث الكمية', cart: result });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── حذف منتج من السلة ───────────────────────────────────────────────────
  removeFromCart: (req, res) => {
    try {
      const { productId, variantId } = req.params;

      const carts = readData('cart.json');
      const userCart = carts.find(c => c.userId === req.user.id);
      if (!userCart) return res.status(404).json({ message: 'السلة فارغة' });

      const beforeCount = userCart.items.length;
      userCart.items = userCart.items.filter(
        i => !(i.productId === parseInt(productId) && i.variantId === variantId)
      );

      if (userCart.items.length === beforeCount) {
        return res.status(404).json({ message: 'المنتج غير موجود في السلة' });
      }

      userCart.updatedAt = new Date().toISOString();
      writeData('cart.json', carts);

      const products = readData('products.json');
      const result = calculateCartTotals(userCart.items, products);
      res.json({ message: 'تم حذف المنتج من السلة', cart: result });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── مسح السلة بالكامل ───────────────────────────────────────────────────
  clearCart: (req, res) => {
    try {
      const carts = readData('cart.json');
      const index = carts.findIndex(c => c.userId === req.user.id);

      if (index !== -1) {
        carts[index].items = [];
        carts[index].updatedAt = new Date().toISOString();
        writeData('cart.json', carts);
      }

      res.json({ message: 'تم مسح السلة' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = cartController;
