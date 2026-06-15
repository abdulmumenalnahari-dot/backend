const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/jwt');
const { readData } = require('../helpers/fileHelper');

/**
 * Middleware للتحقق من صحة الـ Access Token
 * يُستخدم على أي مسار يحتاج تسجيل دخول
 */
const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ message: 'الوصول مرفوض. يجب تسجيل الدخول أولاً' });
  }

  // التحقق إذا كان التوكن في قائمة السواد (Blacklist) أي تم تسجيل الخروج به
  const blacklist = readData('tokenBlacklist.json');
  if (blacklist.includes(token)) {
    return res.status(401).json({ message: 'انتهت جلستك. يرجى تسجيل الدخول مجدداً' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // التحقق من أن المستخدم غير محظور
    const users = readData('users.json');
    const user  = users.find(u => u.id === decoded.id);
    if (user && user.isBanned) {
      return res.status(403).json({ message: 'تم حظر حسابك. تواصل مع الدعم للمساعدة' });
    }

    req.user = decoded; // { id, username, role }
    next();
  } catch (err) {
    return res.status(403).json({ message: 'توكن غير صالح أو منتهي الصلاحية' });
  }
};

/**
 * Middleware للتحقق من صلاحية Admin
 */
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
    return res.status(403).json({ message: 'هذا الإجراء يتطلب صلاحيات مشرف' });
  }
  next();
};

/**
 * Middleware للتحقق من صلاحية Super Admin فقط
 */
const requireSuperAdmin = (req, res, next) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ message: 'هذا الإجراء يتطلب صلاحيات المشرف الأعلى فقط' });
  }
  next();
};

module.exports = { authenticate, requireAdmin, requireSuperAdmin };
