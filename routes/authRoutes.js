const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/authMiddleware');
const uploadAvatar = require('../config/multerAvatar');

// ─── مسارات عامة (لا تحتاج تسجيل دخول) ────────────────────────────────────
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh-token', authController.refreshToken);

// ─── مسارات محمية (تحتاج تسجيل دخول) ──────────────────────────────────────
router.post('/logout', authenticate, authController.logout);
router.get('/profile', authenticate, authController.getProfile);
router.put('/profile', authenticate, authController.updateProfile);
router.post('/avatar', authenticate, uploadAvatar.single('avatar'), authController.uploadAvatar);

// ─── إدارة العناوين ──────────────────────────────────────────────────────────
router.post('/addresses', authenticate, authController.addAddress);
router.put('/addresses/:addressId', authenticate, authController.updateAddress);
router.delete('/addresses/:addressId', authenticate, authController.deleteAddress);

module.exports = router;