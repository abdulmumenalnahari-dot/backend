/**
 * سكريبت ترحيل بيانات المنتجات
 * يحوّل الهيكل القديم (sizes, inStock) إلى هيكل متقدم (variants, images)
 * شغّله مرة واحدة فقط: node scripts/migrateProducts.js
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../data/products.json');
const products = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

// دالة لتحديد الألوان حسب فئة المنتج
const getDefaultColors = (category) => {
  const clothingCategories = ['clothing', 'shoes'];
  if (clothingCategories.includes(category)) {
    return [
      { name: 'أسود', hex: '#1a1a1a' },
      { name: 'أبيض', hex: '#ffffff' }
    ];
  }
  return [{ name: 'قياسي', hex: '#cccccc' }];
};

const migrated = products.map(p => {
  // إذا كان المنتج قد تم ترحيله مسبقاً، لا تعدّل
  if (p.variants) return p;

  const oldSizes = p.sizes && p.sizes.length > 0 ? p.sizes : ['قياسي'];
  const colors = getDefaultColors(p.category);

  // بناء المتغيرات (كل لون × كل مقاس = variant)
  const variants = [];
  colors.forEach(color => {
    oldSizes.forEach(size => {
      variants.push({
        id: `${p.id}-${color.name}-${size}`.replace(/\s/g, '-'),
        color: color.name,
        colorHex: color.hex,
        size: size,
        stock: Math.floor(Math.random() * 50) + 5, // مخزون عشوائي بين 5-54
        sku: `SKU-${p.id}-${color.name.substring(0, 2)}-${size}`.toUpperCase()
      });
    });
  });

  return {
    id: p.id,
    name: p.name,
    price: p.price,
    comparePrice: null,       // السعر قبل الخصم (للعروض)
    images: [p.image],        // مصفوفة صور (أصبحت متعددة)
    thumbnail: p.image,       // الصورة الرئيسية
    category: p.category,
    description: p.description,
    rating: p.rating,
    reviews: p.reviews,
    variants,                 // المتغيرات الجديدة (لون + مقاس + مخزون)
    tags: [p.category],       // وسوم للبحث
    isActive: true,           // هل المنتج ظاهر في المتجر؟
    createdAt: '2024-01-01'
  };
});

fs.writeFileSync(filePath, JSON.stringify(migrated, null, 2), 'utf-8');
console.log(`✅ تم ترحيل ${migrated.length} منتج بنجاح!`);
console.log('📦 الهيكل الجديد: id, name, price, comparePrice, images[], thumbnail, category, description, rating, reviews, variants[], tags[], isActive, createdAt');
