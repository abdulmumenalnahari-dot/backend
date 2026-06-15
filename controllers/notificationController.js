const { readData, writeData } = require('../helpers/fileHelper');

const notificationController = {

  // ─── جلب إشعارات المستخدم ────────────────────────────────────────────────
  getMyNotifications: (req, res) => {
    try {
      const { page = 1, limit = 20, unreadOnly } = req.query;

      let notifications = readData('notifications.json')
        .filter(n => n.userId === req.user.id);

      if (unreadOnly === 'true') {
        notifications = notifications.filter(n => !n.isRead);
      }

      notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const total      = notifications.length;
      const unreadCount = readData('notifications.json').filter(n => n.userId === req.user.id && !n.isRead).length;
      const totalPages = Math.ceil(total / parseInt(limit));
      const paginated  = notifications.slice((parseInt(page) - 1) * parseInt(limit), parseInt(page) * parseInt(limit));

      res.json({
        data: paginated,
        unreadCount,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── وضع علامة "مقروء" على إشعار واحد ───────────────────────────────────
  markAsRead: (req, res) => {
    try {
      const notificationId = parseInt(req.params.id);
      const notifications  = readData('notifications.json');
      const index = notifications.findIndex(
        n => n.id === notificationId && n.userId === req.user.id
      );

      if (index === -1) return res.status(404).json({ message: 'الإشعار غير موجود' });

      notifications[index].isRead   = true;
      notifications[index].readAt   = new Date().toISOString();
      writeData('notifications.json', notifications);

      res.json({ message: 'تم تعليم الإشعار كمقروء' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── وضع علامة "مقروء" على جميع الإشعارات ───────────────────────────────
  markAllAsRead: (req, res) => {
    try {
      const notifications = readData('notifications.json');
      let count = 0;

      notifications.forEach(n => {
        if (n.userId === req.user.id && !n.isRead) {
          n.isRead = true;
          n.readAt = new Date().toISOString();
          count++;
        }
      });

      writeData('notifications.json', notifications);
      res.json({ message: `تم تعليم ${count} إشعار كمقروء` });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── حذف إشعار ───────────────────────────────────────────────────────────
  deleteNotification: (req, res) => {
    try {
      const notificationId = parseInt(req.params.id);
      const notifications  = readData('notifications.json');
      const index = notifications.findIndex(
        n => n.id === notificationId && n.userId === req.user.id
      );

      if (index === -1) return res.status(404).json({ message: 'الإشعار غير موجود' });

      notifications.splice(index, 1);
      writeData('notifications.json', notifications);
      res.json({ message: 'تم حذف الإشعار' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── حذف جميع الإشعارات المقروءة ────────────────────────────────────────
  clearReadNotifications: (req, res) => {
    try {
      const notifications = readData('notifications.json');
      const before = notifications.length;
      const filtered = notifications.filter(n => !(n.userId === req.user.id && n.isRead));

      writeData('notifications.json', filtered);
      res.json({ message: `تم حذف ${before - filtered.length} إشعار مقروء` });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = notificationController;
