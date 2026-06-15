const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { readData, writeData } = require('../helpers/fileHelper');
const { JWT_SECRET, JWT_REFRESH_SECRET, JWT_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN } = require('../config/jwt');

const authController = {

  // ─── إنشاء حساب جديد ───────────────────────────────────────────────────────
  register: async (req, res) => {
    try {
      const { fullName, username, email, phone, password } = req.body;

      // التحقق من إرسال جميع الحقول المطلوبة
      if (!fullName || !username || !email || !phone || !password) {
        return res.status(400).json({ message: 'جميع الحقول مطلوبة' });
      }

      const users = readData('users.json');

      // التحقق من عدم تكرار (اسم المستخدم، البريد، رقم الهاتف)
      const userExists = users.find(
        u => u.username === username || u.email === email || u.phone === phone
      );
      if (userExists) {
        return res.status(400).json({
          message: 'اسم المستخدم أو البريد الإلكتروني أو رقم الهاتف مستخدم بالفعل'
        });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = {
        id: Date.now(), // ID فريد لتجنب التكرار
        fullName,
        username,
        email,
        phone,
        password: hashedPassword,
        role: 'customer', // الدور الافتراضي عند التسجيل
        addresses: [],
        createdAt: new Date().toISOString().split('T')[0]
      };

      users.push(newUser);
      writeData('users.json', users);

      // إنشاء Access Token و Refresh Token
      const accessToken = jwt.sign(
        { id: newUser.id, username: newUser.username, role: newUser.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );
      const refreshToken = jwt.sign(
        { id: newUser.id, username: newUser.username },
        JWT_REFRESH_SECRET,
        { expiresIn: JWT_REFRESH_EXPIRES_IN }
      );

      res.status(201).json({
        message: 'تم إنشاء الحساب بنجاح',
        accessToken,
        refreshToken,
        user: {
          id: newUser.id,
          fullName: newUser.fullName,
          username: newUser.username,
          email: newUser.email,
          phone: newUser.phone,
          role: newUser.role
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تسجيل الدخول ──────────────────────────────────────────────────────────
  login: async (req, res) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ message: 'اسم المستخدم وكلمة المرور مطلوبان' });
      }

      const users = readData('users.json');
      const user = users.find(u => u.username === username);

      if (!user) {
        return res.status(401).json({ message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      }

      const accessToken = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );
      const refreshToken = jwt.sign(
        { id: user.id, username: user.username },
        JWT_REFRESH_SECRET,
        { expiresIn: JWT_REFRESH_EXPIRES_IN }
      );

      res.json({
        message: 'تم تسجيل الدخول بنجاح',
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          fullName: user.fullName,
          username: user.username,
          email: user.email,
          phone: user.phone,
          role: user.role
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تجديد الـ Access Token باستخدام Refresh Token ────────────────────────
  refreshToken: (req, res) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(401).json({ message: 'Refresh Token مطلوب' });
      }

      const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);

      const users = readData('users.json');
      const user = users.find(u => u.id === decoded.id);
      if (!user) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      const newAccessToken = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );

      res.json({ accessToken: newAccessToken });
    } catch (error) {
      res.status(403).json({ message: 'Refresh Token غير صالح أو منتهي الصلاحية' });
    }
  },

  // ─── تسجيل الخروج (إضافة التوكن لقائمة السواد) ────────────────────────────
  logout: (req, res) => {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(400).json({ message: 'لا يوجد توكن لإلغائه' });
      }

      const blacklist = readData('tokenBlacklist.json');
      blacklist.push(token);
      writeData('tokenBlacklist.json', blacklist);

      res.json({ message: 'تم تسجيل الخروج بنجاح' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── جلب بيانات الملف الشخصي ────────────────────────────────────────────
  getProfile: (req, res) => {
    try {
      const users = readData('users.json');
      const user = users.find(u => u.id === req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      const { password, ...safeUser } = user; // إخفاء كلمة المرور
      res.json(safeUser);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تحديث بيانات الملف الشخصي ──────────────────────────────────────────
  updateProfile: async (req, res) => {
    try {
      const { fullName, phone, currentPassword, newPassword } = req.body;
      const users = readData('users.json');
      const userIndex = users.findIndex(u => u.id === req.user.id);

      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      // التحقق من عدم تكرار رقم الهاتف إذا تم تغييره
      if (phone && phone !== users[userIndex].phone) {
        const phoneExists = users.find(u => u.phone === phone && u.id !== req.user.id);
        if (phoneExists) {
          return res.status(400).json({ message: 'رقم الهاتف مستخدم بالفعل' });
        }
        users[userIndex].phone = phone;
      }

      if (fullName) users[userIndex].fullName = fullName;

      // تغيير كلمة المرور (اختياري)
      if (currentPassword && newPassword) {
        const isValid = await bcrypt.compare(currentPassword, users[userIndex].password);
        if (!isValid) {
          return res.status(400).json({ message: 'كلمة المرور الحالية غير صحيحة' });
        }
        users[userIndex].password = await bcrypt.hash(newPassword, 10);
      }

      writeData('users.json', users);

      const { password, ...safeUser } = users[userIndex];
      res.json({ message: 'تم تحديث الملف الشخصي بنجاح', user: safeUser });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── رفع الصورة الشخصية (Avatar) ──────────────────────────────────────────
  uploadAvatar: (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'الرجاء اختيار صورة لرفعها' });
      }

      const users = readData('users.json');
      const userIndex = users.findIndex(u => u.id === req.user.id);

      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      // req.file.filename corresponds to what we configured in multerAvatar.js
      const avatarUrl = `${baseUrl}/uploads/avatars/${req.file.filename}`;

      users[userIndex].avatar = avatarUrl;
      writeData('users.json', users);

      res.json({
        message: 'تم تحديث الصورة الشخصية بنجاح',
        avatar: avatarUrl
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── إضافة عنوان شحن ─────────────────────────────────────────────────────
  addAddress: (req, res) => {
    try {
      const { label, fullName, phone, country, city, district, street, buildingNo, postalCode, isDefault } = req.body;

      if (!label || !fullName || !phone || !country || !city || !street) {
        return res.status(400).json({ message: 'الحقول المطلوبة: label, fullName, phone, country, city, street' });
      }

      const users = readData('users.json');
      const userIndex = users.findIndex(u => u.id === req.user.id);
      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      const newAddress = {
        id: Date.now(),
        label,       // مثال: "المنزل", "العمل"
        fullName,
        phone,
        country,
        city,
        district: district || '',
        street,
        buildingNo: buildingNo || '',
        postalCode: postalCode || '',
        isDefault: isDefault || false
      };

      // إذا كان هذا عنواناً افتراضياً، نلغي الافتراضي القديم
      if (isDefault) {
        users[userIndex].addresses = users[userIndex].addresses.map(a => ({ ...a, isDefault: false }));
      }

      // إذا لم يكن هناك أي عناوين، يصبح هذا افتراضياً تلقائياً
      if (users[userIndex].addresses.length === 0) {
        newAddress.isDefault = true;
      }

      users[userIndex].addresses.push(newAddress);
      writeData('users.json', users);

      res.status(201).json({ message: 'تم إضافة العنوان بنجاح', address: newAddress });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── تحديث عنوان شحن ────────────────────────────────────────────────────
  updateAddress: (req, res) => {
    try {
      const { addressId } = req.params;
      const updates = req.body;

      const users = readData('users.json');
      const userIndex = users.findIndex(u => u.id === req.user.id);
      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      const addrIndex = users[userIndex].addresses.findIndex(a => a.id === parseInt(addressId));
      if (addrIndex === -1) {
        return res.status(404).json({ message: 'العنوان غير موجود' });
      }

      // إذا تم تعيينه كافتراضي، ألغِ الآخرين
      if (updates.isDefault) {
        users[userIndex].addresses = users[userIndex].addresses.map(a => ({ ...a, isDefault: false }));
      }

      users[userIndex].addresses[addrIndex] = {
        ...users[userIndex].addresses[addrIndex],
        ...updates,
        id: users[userIndex].addresses[addrIndex].id // منع تغيير الـ ID
      };

      writeData('users.json', users);
      res.json({ message: 'تم تحديث العنوان بنجاح', address: users[userIndex].addresses[addrIndex] });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── حذف عنوان شحن ──────────────────────────────────────────────────────
  deleteAddress: (req, res) => {
    try {
      const { addressId } = req.params;

      const users = readData('users.json');
      const userIndex = users.findIndex(u => u.id === req.user.id);
      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      const addrIndex = users[userIndex].addresses.findIndex(a => a.id === parseInt(addressId));
      if (addrIndex === -1) {
        return res.status(404).json({ message: 'العنوان غير موجود' });
      }

      const wasDefault = users[userIndex].addresses[addrIndex].isDefault;
      users[userIndex].addresses.splice(addrIndex, 1);

      // إذا كان المحذوف هو الافتراضي، اجعل الأول الجديد افتراضياً
      if (wasDefault && users[userIndex].addresses.length > 0) {
        users[userIndex].addresses[0].isDefault = true;
      }

      writeData('users.json', users);
      res.json({ message: 'تم حذف العنوان بنجاح' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = authController;