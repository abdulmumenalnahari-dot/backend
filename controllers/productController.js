const path = require('path');
const fs = require('fs');
const { readData, writeData } = require('../helpers/fileHelper');

const productController = {

  // ─── جلب المنتجات مع Pagination والفلترة المتقدمة ──────────────────────────
  getAllProducts: (req, res) => {
    try {
      let products = readData('products.json').filter(p => p.isActive);

      // ── الفلترة ──────────────────────────────────────────────────────────────
      const { category, minPrice, maxPrice, minRating, inStock, search, tags, sort } = req.query;

      if (category) {
        products = products.filter(p => p.category.toLowerCase() === category.toLowerCase());
      }

      if (minPrice) {
        products = products.filter(p => p.price >= parseFloat(minPrice));
      }

      if (maxPrice) {
        products = products.filter(p => p.price <= parseFloat(maxPrice));
      }

      if (minRating) {
        products = products.filter(p => p.rating >= parseFloat(minRating));
      }

      if (inStock === 'true') {
        products = products.filter(p =>
          p.variants.some(v => v.stock > 0)
        );
      }

      if (search) {
        const q = search.toLowerCase();
        products = products.filter(p =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
        );
      }

      if (tags) {
        const tagList = tags.split(',').map(t => t.trim().toLowerCase());
        products = products.filter(p =>
          p.tags && tagList.some(tag => p.tags.map(t => t.toLowerCase()).includes(tag))
        );
      }

      // ── الترتيب ───────────────────────────────────────────────────────────────
      if (sort) {
        switch (sort) {
          case 'price_asc':   products.sort((a, b) => a.price - b.price); break;
          case 'price_desc':  products.sort((a, b) => b.price - a.price); break;
          case 'rating_desc': products.sort((a, b) => b.rating - a.rating); break;
          case 'newest':      products.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); break;
          default: break;
        }
      }

      // ── Pagination ────────────────────────────────────────────────────────────
      const page  = parseInt(req.query.page)  || 1;
      const limit = parseInt(req.query.limit) || 12;
      const total = products.length;
      const totalPages = Math.ceil(total / limit);
      const startIndex = (page - 1) * limit;
      const paginated = products.slice(startIndex, startIndex + limit);

      res.json({
        data: paginated,
        pagination: {
          total,
          page,
          limit,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── جلب تفاصيل منتج واحد ────────────────────────────────────────────────
  getProductById: (req, res) => {
    try {
      const products = readData('products.json');
      const product = products.find(p => p.id === parseInt(req.params.id));
      if (!product) {
        return res.status(404).json({ message: 'المنتج غير موجود' });
      }
      res.json(product);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── المنتجات المميزة (أعلى 6 تقييماً) ────────────────────────────────────
  getFeaturedProducts: (req, res) => {
    try {
      const products = readData('products.json').filter(p => p.isActive);
      const featured = products
        .filter(p => p.rating >= 4.5)
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 6);
      res.json(featured);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── منتجات قسم محدد مع Pagination ────────────────────────────────────────
  getProductsByCategory: (req, res) => {
    try {
      const allProducts = readData('products.json').filter(p => p.isActive);
      let products = allProducts.filter(p =>
        p.category.toLowerCase() === req.params.category.toLowerCase()
      );

      const page  = parseInt(req.query.page)  || 1;
      const limit = parseInt(req.query.limit) || 12;
      const total = products.length;
      const totalPages = Math.ceil(total / limit);
      const startIndex = (page - 1) * limit;
      const paginated = products.slice(startIndex, startIndex + limit);

      res.json({
        data: paginated,
        pagination: { total, page, limit, totalPages, hasNext: page < totalPages, hasPrev: page > 1 }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── البحث في المنتجات ────────────────────────────────────────────────────
  searchProducts: (req, res) => {
    try {
      const { query } = req.query;
      if (!query) return res.status(400).json({ message: 'كلمة البحث مطلوبة' });

      const products = readData('products.json').filter(p => p.isActive);
      const q = query.toLowerCase();
      const results = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
      );
      res.json({ data: results, total: results.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── رفع صور للمنتج (Admin) ────────────────────────────────────────────────
  uploadProductImages: (req, res) => {
    try {
      const { id } = req.params;
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ message: 'لم يتم رفع أي صور' });
      }

      const products = readData('products.json');
      const productIndex = products.findIndex(p => p.id === parseInt(id));
      if (productIndex === -1) {
        return res.status(404).json({ message: 'المنتج غير موجود' });
      }

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const newImages = req.files.map(f => `${baseUrl}/uploads/products/${f.filename}`);

      products[productIndex].images = [...products[productIndex].images, ...newImages];
      if (!products[productIndex].thumbnail || products[productIndex].thumbnail.startsWith('https://images.unsplash')) {
        products[productIndex].thumbnail = newImages[0];
      }

      writeData('products.json', products);
      res.json({
        message: `تم رفع ${newImages.length} صورة بنجاح`,
        images: products[productIndex].images
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── حذف صورة من المنتج (Admin) ───────────────────────────────────────────
  deleteProductImage: (req, res) => {
    try {
      const { id } = req.params;
      const { imageUrl } = req.body;

      const products = readData('products.json');
      const productIndex = products.findIndex(p => p.id === parseInt(id));
      if (productIndex === -1) {
        return res.status(404).json({ message: 'المنتج غير موجود' });
      }

      const product = products[productIndex];
      if (product.images.length <= 1) {
        return res.status(400).json({ message: 'يجب أن يبقى للمنتج صورة واحدة على الأقل' });
      }

      // حذف الملف المحلي إذا كان مخزناً على السيرفر
      if (imageUrl.includes('/uploads/products/')) {
        const filename = path.basename(imageUrl);
        const filePath = path.join(__dirname, '../uploads/products', filename);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }

      product.images = product.images.filter(img => img !== imageUrl);
      if (product.thumbnail === imageUrl) {
        product.thumbnail = product.images[0];
      }

      writeData('products.json', products);
      res.json({ message: 'تم حذف الصورة بنجاح', images: product.images });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تحديث مخزون Variant محدد (Admin) ────────────────────────────────────
  updateVariantStock: (req, res) => {
    try {
      const { id, variantId } = req.params;
      const { stock } = req.body;

      if (stock === undefined || stock < 0) {
        return res.status(400).json({ message: 'قيمة المخزون غير صالحة' });
      }

      const products = readData('products.json');
      const productIndex = products.findIndex(p => p.id === parseInt(id));
      if (productIndex === -1) {
        return res.status(404).json({ message: 'المنتج غير موجود' });
      }

      const variantIndex = products[productIndex].variants.findIndex(v => v.id === variantId);
      if (variantIndex === -1) {
        return res.status(404).json({ message: 'المتغير غير موجود' });
      }

      products[productIndex].variants[variantIndex].stock = parseInt(stock);
      writeData('products.json', products);

      res.json({
        message: 'تم تحديث المخزون بنجاح',
        variant: products[productIndex].variants[variantIndex]
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── المنتجات ذات الصلة ──────────────────────────────────────────────────
  getRelatedProducts: (req, res) => {
    try {
      const productId = parseInt(req.params.id);
      const products  = readData('products.json').filter(p => p.isActive);
      const current   = products.find(p => p.id === productId);

      if (!current) return res.status(404).json({ message: 'المنتج غير موجود' });

      // 1. منتجات نفس الفئة (مستبعداً المنتج الحالي)
      let related = products.filter(p => p.id !== productId && p.category === current.category);

      // 2. إذا كانت النتائج أقل من 4، نضيف منتجات بنفس الوسوم
      if (related.length < 4 && current.tags && current.tags.length > 0) {
        const byTags = products.filter(p =>
          p.id !== productId &&
          p.category !== current.category &&
          p.tags && p.tags.some(t => current.tags.includes(t))
        );
        related = [...related, ...byTags];
      }

      // ترتيب حسب التقييم وأخذ أعلى 8
      related = related
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 8)
        .map(p => ({
          id: p.id,
          name: p.name,
          price: p.price,
          comparePrice: p.comparePrice,
          thumbnail: p.thumbnail,
          rating: p.rating,
          reviews: p.reviews,
          category: p.category,
          inStock: p.variants.some(v => v.stock > 0)
        }));

      res.json({ data: related, total: related.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = productController;