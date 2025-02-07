const users = require('../data/users');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = '735df89b6fa471b134653b0a88c6db709b86684e99b7a58290d0675725488dc300394ab679c6b16de88e3299b7e0df1508f4f72d6c57e7dc6063dd3da4c0b7ec'; // في الإنتاج، يجب وضع هذا في ملف .env

const authController = {
  register: async (req, res) => {
    try {
      const { username, email, password } = req.body;

      // التحقق من وجود المستخدم
      const userExists = users.find(
        u => u.username === username || u.email === email
      );

      if (userExists) {
        return res.status(400).json({
          message: 'اسم المستخدم أو البريد الإلكتروني مستخدم بالفعل'
        });
      }

      // تشفير كلمة المرور
      const hashedPassword = await bcrypt.hash(password, 10);

      // إنشاء مستخدم جديد
      const newUser = {
        id: users.length + 1,
        username,
        email,
        password: hashedPassword
      };

      users.push(newUser);

      // إنشاء توكن
      const token = jwt.sign(
        { id: newUser.id, username: newUser.username },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.status(200).json({
        message: 'تم إنشاء الحساب بنجاح',
        token
      });
    } catch (error) {
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  login: async (req, res) => {
    try {
      const { username, password } = req.body;

      // البحث عن المستخدم
      const user = users.find(u => u.username === username);

      if (!user) {
        return res.status(401).json({
          message: 'اسم المستخدم أو كلمة المرور غير صحيحة'
        });
      }

      // التحقق من كلمة المرور
      const isValidPassword = await bcrypt.compare(password, user.password);

      if (!isValidPassword) {
        return res.status(401).json({
          message: 'اسم المستخدم أو كلمة المرور غير صحيحة'
        });
      }

      // إنشاء توكن
      const token = jwt.sign(
        { id: user.id, username: user.username },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({
        message: 'تم تسجيل الدخول بنجاح',
        token
      });
    } catch (error) {
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = authController; 