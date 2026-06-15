const express = require('express');
const router  = express.Router();
const notificationController = require('../controllers/notificationController');
const { authenticate } = require('../middlewares/authMiddleware');

// جميع مسارات الإشعارات تحتاج تسجيل دخول
router.use(authenticate);

router.get('/',                         notificationController.getMyNotifications);   // GET ?page=1&unreadOnly=true
router.patch('/read-all',               notificationController.markAllAsRead);
router.patch('/:id/read',               notificationController.markAsRead);
router.delete('/clear-read',            notificationController.clearReadNotifications);
router.delete('/:id',                   notificationController.deleteNotification);

module.exports = router;
