// في الإنتاج يجب وضع هذه القيم في ملف .env
const JWT_SECRET = '735df89b6fa471b134653b0a88c6db709b86684e99b7a58290d0675725488dc300394ab679c6b16de88e3299b7e0df1508f4f72d6c57e7dc6063dd3da4c0b7ec';
const JWT_REFRESH_SECRET = 'refresh_a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1';
const JWT_EXPIRES_IN = '15m';       // مدة صلاحية Access Token (قصيرة للأمان)
const JWT_REFRESH_EXPIRES_IN = '7d'; // مدة صلاحية Refresh Token

module.exports = {
  JWT_SECRET,
  JWT_REFRESH_SECRET,
  JWT_EXPIRES_IN,
  JWT_REFRESH_EXPIRES_IN
};
