const { readData, writeData } = require('../helpers/fileHelper');
const { calculateInvoice }    = require('../utils/pricingEngine');

// ════════════════════════════════════════════════════════════════════
//  لوحة الإحصائيات
// ════════════════════════════════════════════════════════════════════
const getDashboardStats = (req, res) => {
  try {
    const orders       = readData('orders.json');
    const users        = readData('users.json');
    const products     = readData('products.json');
    const transactions = readData('transactions.json');

    // ── إحصائيات المبيعات ──────────────────────────────────────────
    const paidOrders  = orders.filter(o => o.paymentStatus === 'paid' && o.status !== 'cancelled');
    const totalSales  = parseFloat(paidOrders.reduce((s, o) => s + o.invoice.total, 0).toFixed(2));
    const totalOrders = orders.length;

    // مبيعات آخر 7 أيام
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentOrders = paidOrders.filter(o => new Date(o.createdAt) >= sevenDaysAgo);
    const recentSales  = parseFloat(recentOrders.reduce((s, o) => s + o.invoice.total, 0).toFixed(2));

    // ── توزيع حالات الطلبات ────────────────────────────────────────
    const statusBreakdown = orders.reduce((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {});

    // ── المنتجات الأكثر مبيعاً ─────────────────────────────────────
    const salesMap = {};
    for (const order of paidOrders) {
      for (const item of order.items) {
        if (!salesMap[item.productId]) {
          salesMap[item.productId] = {
            productId: item.productId,
            name:      item.name,
            thumbnail: item.thumbnail,
            totalQty:  0,
            totalRevenue: 0
          };
        }
        salesMap[item.productId].totalQty      += item.quantity;
        salesMap[item.productId].totalRevenue  += item.lineTotal;
      }
    }
    const topProducts = Object.values(salesMap)
      .sort((a, b) => b.totalQty - a.totalQty)
      .slice(0, 10);

    // ── إحصائيات المنتجات ──────────────────────────────────────────
    const totalProducts   = products.length;
    const activeProducts  = products.filter(p => p.isActive).length;
    const lowStockItems   = [];
    for (const p of products) {
      for (const v of p.variants) {
        if (v.stock <= 5) {
          lowStockItems.push({ productId: p.id, name: p.name, variantId: v.id, color: v.color, size: v.size, stock: v.stock });
        }
      }
    }

    // ── إحصائيات المستخدمين ────────────────────────────────────────
    const totalUsers    = users.length;
    const newUsersToday = users.filter(u => {
      if (!u.createdAt) return false;
      return new Date(u.createdAt).toDateString() === new Date().toDateString();
    }).length;
    const roleBreakdown = users.reduce((acc, u) => {
      acc[u.role] = (acc[u.role] || 0) + 1;
      return acc;
    }, {});

    // ── إحصائيات المحفظة ───────────────────────────────────────────
    const pendingDeposits = transactions.filter(t => t.type === 'deposit_request' && t.status === 'pending');
    const totalWalletBalance = parseFloat(users.reduce((s, u) => s + (u.walletBalance || 0), 0).toFixed(2));

    // ── مبيعات يومية (آخر 7 أيام) ─────────────────────────────────
    const dailySales = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dayStr = date.toISOString().split('T')[0];
      const dayOrders = paidOrders.filter(o => o.createdAt.startsWith(dayStr));
      dailySales.push({
        date: dayStr,
        orders: dayOrders.length,
        revenue: parseFloat(dayOrders.reduce((s, o) => s + o.invoice.total, 0).toFixed(2))
      });
    }

    res.json({
      sales: { total: totalSales, totalOrders, recentSales7Days: recentSales, recentOrders7Days: recentOrders.length },
      ordersBreakdown: statusBreakdown,
      topProducts,
      dailySales,
      products: { total: totalProducts, active: activeProducts, lowStock: lowStockItems.length, lowStockItems: lowStockItems.slice(0, 20) },
      users: { total: totalUsers, newToday: newUsersToday, roles: roleBreakdown },
      wallet: { pendingDeposits: pendingDeposits.length, totalUserBalances: totalWalletBalance }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'حدث خطأ في السيرفر' });
  }
};

// ════════════════════════════════════════════════════════════════════
//  إدارة المنتجات (Admin CRUD)
// ════════════════════════════════════════════════════════════════════
const productAdmin = {

  createProduct: (req, res) => {
    try {
      const { name, price, comparePrice, category, description, tags, variants } = req.body;
      if (!name || !price || !category || !description) {
        return res.status(400).json({ message: 'الحقول المطلوبة: name, price, category, description' });
      }
      if (!variants || !Array.isArray(variants) || variants.length === 0) {
        return res.status(400).json({ message: 'يجب إضافة متغير واحد على الأقل (variants)' });
      }

      const products = readData('products.json');
      const newProduct = {
        id: Date.now(),
        name,
        price: parseFloat(price),
        comparePrice: comparePrice ? parseFloat(comparePrice) : null,
        images: [],
        thumbnail: null,
        category,
        description,
        rating: 0,
        reviews: 0,
        variants: variants.map((v, idx) => ({
          id: `${Date.now()}-v${idx}`,
          color:    v.color    || 'قياسي',
          colorHex: v.colorHex || '#cccccc',
          size:     v.size     || 'قياسي',
          stock:    parseInt(v.stock) || 0,
          sku:      v.sku || `SKU-${Date.now()}-${idx}`
        })),
        tags: tags || [category],
        isActive: true,
        createdAt: new Date().toISOString().split('T')[0]
      };

      products.push(newProduct);
      writeData('products.json', products);
      res.status(201).json({ message: 'تم إنشاء المنتج بنجاح', product: newProduct });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  updateProduct: (req, res) => {
    try {
      const products = readData('products.json');
      const index    = products.findIndex(p => p.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'المنتج غير موجود' });

      const allowedFields = ['name', 'price', 'comparePrice', 'category', 'description', 'tags', 'isActive', 'thumbnail'];
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) products[index][field] = req.body[field];
      }
      if (req.body.price)        products[index].price        = parseFloat(req.body.price);
      if (req.body.comparePrice) products[index].comparePrice = parseFloat(req.body.comparePrice);

      writeData('products.json', products);
      res.json({ message: 'تم تحديث المنتج', product: products[index] });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  deleteProduct: (req, res) => {
    try {
      const products = readData('products.json');
      const index    = products.findIndex(p => p.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'المنتج غير موجود' });

      // حذف ناعم: إخفاء بدلاً من الحذف للحفاظ على الطلبات التاريخية
      products[index].isActive = false;
      writeData('products.json', products);
      res.json({ message: 'تم إخفاء المنتج بنجاح (حذف ناعم)' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  addVariant: (req, res) => {
    try {
      const { color, colorHex, size, stock, sku } = req.body;
      if (!color || !size || stock === undefined) {
        return res.status(400).json({ message: 'color, size, stock مطلوبة' });
      }

      const products = readData('products.json');
      const index    = products.findIndex(p => p.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'المنتج غير موجود' });

      const newVariant = {
        id: `${req.params.id}-${Date.now()}`,
        color,
        colorHex: colorHex || '#cccccc',
        size,
        stock: parseInt(stock),
        sku: sku || `SKU-${req.params.id}-${Date.now()}`
      };

      products[index].variants.push(newVariant);
      writeData('products.json', products);
      res.status(201).json({ message: 'تم إضافة المتغير', variant: newVariant });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  deleteVariant: (req, res) => {
    try {
      const products = readData('products.json');
      const pIndex   = products.findIndex(p => p.id === parseInt(req.params.id));
      if (pIndex === -1) return res.status(404).json({ message: 'المنتج غير موجود' });

      const vCount = products[pIndex].variants.length;
      if (vCount <= 1) return res.status(400).json({ message: 'يجب أن يبقى متغير واحد على الأقل' });

      products[pIndex].variants = products[pIndex].variants.filter(v => v.id !== req.params.variantId);
      writeData('products.json', products);
      res.json({ message: 'تم حذف المتغير' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

// ════════════════════════════════════════════════════════════════════
//  إدارة الأقسام (Admin CRUD)
// ════════════════════════════════════════════════════════════════════
const categoryAdmin = {

  createCategory: (req, res) => {
    try {
      const { name, description, image } = req.body;
      if (!name) return res.status(400).json({ message: 'اسم القسم مطلوب' });

      const categories = readData('categories.json');
      const exists     = categories.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (exists) return res.status(400).json({ message: 'هذا القسم موجود بالفعل' });

      const newCategory = {
        id: Date.now(),
        name,
        image: image || '',
        description: description || ''
      };
      categories.push(newCategory);
      writeData('categories.json', categories);
      res.status(201).json({ message: 'تم إنشاء القسم', category: newCategory });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  updateCategory: (req, res) => {
    try {
      const categories = readData('categories.json');
      const index      = categories.findIndex(c => c.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'القسم غير موجود' });

      const { name, description, image } = req.body;
      if (name)        categories[index].name        = name;
      if (description) categories[index].description = description;
      if (image)       categories[index].image        = image;

      writeData('categories.json', categories);
      res.json({ message: 'تم تحديث القسم', category: categories[index] });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  deleteCategory: (req, res) => {
    try {
      const categories = readData('categories.json');
      const index      = categories.findIndex(c => c.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'القسم غير موجود' });

      // التحقق من عدم وجود منتجات في هذا القسم
      const products       = readData('products.json');
      const categoryName   = categories[index].name.toLowerCase();
      const linkedProducts = products.filter(p => p.category.toLowerCase() === categoryName && p.isActive);
      if (linkedProducts.length > 0) {
        return res.status(400).json({
          message: `لا يمكن حذف القسم. يحتوي على ${linkedProducts.length} منتج نشط. أعد تصنيف المنتجات أولاً.`
        });
      }

      categories.splice(index, 1);
      writeData('categories.json', categories);
      res.json({ message: 'تم حذف القسم بنجاح' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

// ════════════════════════════════════════════════════════════════════
//  إدارة الكوبونات (Admin CRUD)
// ════════════════════════════════════════════════════════════════════
const couponAdmin = {

  getAllCoupons: (req, res) => {
    try {
      const coupons = readData('coupons.json');
      res.json(coupons);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  createCoupon: (req, res) => {
    try {
      const { code, type, value, minOrderAmount, maxUses, expiresAt } = req.body;
      if (!code || !type || !value || !expiresAt) {
        return res.status(400).json({ message: 'code, type, value, expiresAt مطلوبة' });
      }
      if (!['percentage', 'fixed'].includes(type)) {
        return res.status(400).json({ message: 'النوع يجب أن يكون percentage أو fixed' });
      }
      if (type === 'percentage' && (value <= 0 || value > 100)) {
        return res.status(400).json({ message: 'نسبة الخصم يجب أن تكون بين 1 و 100' });
      }

      const coupons = readData('coupons.json');
      if (coupons.find(c => c.code.toUpperCase() === code.toUpperCase())) {
        return res.status(400).json({ message: 'كود الخصم موجود بالفعل' });
      }

      const newCoupon = {
        id: Date.now(),
        code: code.toUpperCase(),
        type,
        value: parseFloat(value),
        minOrderAmount: parseFloat(minOrderAmount) || 0,
        maxUses: parseInt(maxUses) || 9999,
        usedCount: 0,
        isActive: true,
        expiresAt,
        createdAt: new Date().toISOString().split('T')[0]
      };
      coupons.push(newCoupon);
      writeData('coupons.json', coupons);
      res.status(201).json({ message: 'تم إنشاء الكوبون', coupon: newCoupon });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  toggleCoupon: (req, res) => {
    try {
      const coupons = readData('coupons.json');
      const index   = coupons.findIndex(c => c.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'الكوبون غير موجود' });

      coupons[index].isActive = !coupons[index].isActive;
      writeData('coupons.json', coupons);
      res.json({
        message: coupons[index].isActive ? 'تم تفعيل الكوبون' : 'تم إيقاف الكوبون',
        coupon: coupons[index]
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  deleteCoupon: (req, res) => {
    try {
      const coupons = readData('coupons.json');
      const index   = coupons.findIndex(c => c.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'الكوبون غير موجود' });

      coupons.splice(index, 1);
      writeData('coupons.json', coupons);
      res.json({ message: 'تم حذف الكوبون' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

// ════════════════════════════════════════════════════════════════════
//  إدارة المستخدمين
// ════════════════════════════════════════════════════════════════════
const userAdmin = {

  getAllUsers: (req, res) => {
    try {
      const users = readData('users.json');
      const { role, isBanned, search, page = 1, limit = 20 } = req.query;

      let result = users;
      if (role)     result = result.filter(u => u.role === role);
      if (isBanned) result = result.filter(u => String(u.isBanned) === isBanned);
      if (search) {
        const q = search.toLowerCase();
        result = result.filter(u =>
          u.username?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.fullName?.toLowerCase().includes(q) ||
          u.phone?.includes(q)
        );
      }

      const total     = result.length;
      const paginated = result
        .slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit))
        .map(({ password, ...safe }) => safe); // إخفاء كلمة المرور

      res.json({
        data: paginated,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  getUserById: (req, res) => {
    try {
      const users = readData('users.json');
      const user  = users.find(u => u.id === parseInt(req.params.userId));
      if (!user) return res.status(404).json({ message: 'المستخدم غير موجود' });
      const { password, ...safe } = user;
      res.json(safe);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  toggleBanUser: (req, res) => {
    try {
      const { userId } = req.params;
      const { reason } = req.body;

      const users = readData('users.json');
      const index = users.findIndex(u => u.id === parseInt(userId));
      if (index === -1) return res.status(404).json({ message: 'المستخدم غير موجود' });

      // منع حظر Super Admin
      if (users[index].role === 'super_admin') {
        return res.status(403).json({ message: 'لا يمكن حظر مشرف أعلى' });
      }
      // منع حظر النفس
      if (users[index].id === req.user.id) {
        return res.status(400).json({ message: 'لا يمكنك حظر نفسك' });
      }

      users[index].isBanned = !users[index].isBanned;
      users[index].banReason = users[index].isBanned ? (reason || 'لم يتم تحديد السبب') : null;
      users[index].bannedAt  = users[index].isBanned ? new Date().toISOString() : null;
      users[index].bannedBy  = users[index].isBanned ? req.user.id : null;

      writeData('users.json', users);
      res.json({
        message: users[index].isBanned ? 'تم حظر المستخدم' : 'تم رفع الحظر عن المستخدم',
        user: (() => { const { password, ...safe } = users[index]; return safe; })()
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  changeUserRole: (req, res) => {
    try {
      const { userId } = req.params;
      const { role }   = req.body;
      const validRoles = ['customer', 'admin', 'super_admin'];

      if (!validRoles.includes(role)) {
        return res.status(400).json({ message: `الدور يجب أن يكون: ${validRoles.join(' | ')}` });
      }

      const users = readData('users.json');
      const index = users.findIndex(u => u.id === parseInt(userId));
      if (index === -1) return res.status(404).json({ message: 'المستخدم غير موجود' });

      // فقط super_admin يمكنه تعيين super_admin آخر
      if (role === 'super_admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ message: 'فقط المشرف الأعلى يمكنه تعيين مشرف أعلى آخر' });
      }

      users[index].role = role;
      writeData('users.json', users);
      res.json({ message: `تم تغيير دور المستخدم إلى ${role}`, userId: parseInt(userId), newRole: role });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  adjustWalletBalance: (req, res) => {
    try {
      const { userId } = req.params;
      const { amount, description } = req.body;

      if (amount === undefined) return res.status(400).json({ message: 'amount مطلوب' });

      const users = readData('users.json');
      const index = users.findIndex(u => u.id === parseInt(userId));
      if (index === -1) return res.status(404).json({ message: 'المستخدم غير موجود' });

      const newBalance = parseFloat(((users[index].walletBalance || 0) + parseFloat(amount)).toFixed(2));
      if (newBalance < 0) return res.status(400).json({ message: 'لا يمكن أن يكون الرصيد سالباً' });

      users[index].walletBalance = newBalance;
      writeData('users.json', users);

      const { recordTransaction } = require('./walletController');
      recordTransaction(
        parseInt(userId),
        amount >= 0 ? 'deposit_approved' : 'deduction',
        Math.abs(parseFloat(amount)),
        description || `تعديل رصيد يدوي من الإدارة: ${amount > 0 ? '+' : ''}${amount} ريال`,
        { byAdmin: req.user.id }
      );

      res.json({ message: 'تم تعديل الرصيد', newBalance });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

// ════════════════════════════════════════════════════════════════════
//  إدارة الشرائح الإعلانية (Carousel)
// ════════════════════════════════════════════════════════════════════
const carouselAdmin = {

  addSlide: (req, res) => {
    try {
      const { image, title, subtitle, link } = req.body;
      if (!image) return res.status(400).json({ message: 'رابط الصورة مطلوب' });

      const slides = readData('carousel.json');
      const newSlide = { id: Date.now(), image, title: title || null, subtitle: subtitle || null, link: link || null };
      slides.push(newSlide);
      writeData('carousel.json', slides);
      res.status(201).json({ message: 'تم إضافة الشريحة', slide: newSlide });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  deleteSlide: (req, res) => {
    try {
      const slides = readData('carousel.json');
      const index  = slides.findIndex(s => s.id === parseInt(req.params.id));
      if (index === -1) return res.status(404).json({ message: 'الشريحة غير موجودة' });

      slides.splice(index, 1);
      writeData('carousel.json', slides);
      res.json({ message: 'تم حذف الشريحة' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = { getDashboardStats, productAdmin, categoryAdmin, couponAdmin, userAdmin, carouselAdmin };
