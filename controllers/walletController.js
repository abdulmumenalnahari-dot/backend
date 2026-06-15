const { readData, writeData } = require('../helpers/fileHelper');

// ─── دالة مساعدة: تسجيل حركة في transactions.json ────────────────────────────
const recordTransaction = (userId, type, amount, description, meta = {}) => {
  const transactions = readData('transactions.json');
  const tx = {
    id: Date.now(),
    userId,
    type,        // 'deposit_request' | 'deposit_approved' | 'deposit_rejected' | 'purchase' | 'refund'
    amount: parseFloat(amount.toFixed(2)),
    description,
    status: meta.status || 'completed',
    createdAt: new Date().toISOString(),
    ...meta
  };
  transactions.push(tx);
  writeData('transactions.json', transactions);
  return tx;
};

const walletController = {

  // ─── جلب رصيد المحفظة وسجل الحركات ──────────────────────────────────────
  getWallet: (req, res) => {
    try {
      const users = readData('users.json');
      const user  = users.find(u => u.id === req.user.id);
      if (!user) return res.status(404).json({ message: 'المستخدم غير موجود' });

      const transactions = readData('transactions.json');
      const userTxs = transactions
        .filter(t => t.userId === req.user.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      res.json({
        balance: user.walletBalance || 0,
        currency: 'SAR',
        transactions: userTxs
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── طلب شحن المحفظة (يحتاج موافقة Admin) ───────────────────────────────
  requestDeposit: (req, res) => {
    try {
      const { amount, paymentMethod, referenceNumber } = req.body;

      if (!amount || parseFloat(amount) <= 0) {
        return res.status(400).json({ message: 'المبلغ يجب أن يكون أكبر من صفر' });
      }
      if (!paymentMethod) {
        return res.status(400).json({ message: 'طريقة الدفع مطلوبة' });
      }

      const tx = recordTransaction(
        req.user.id,
        'deposit_request',
        parseFloat(amount),
        `طلب شحن محفظة بمبلغ ${amount} ريال`,
        {
          status: 'pending',
          paymentMethod,  // 'bank_transfer' | 'stc_pay' | 'mada' | ...
          referenceNumber: referenceNumber || null
        }
      );

      res.status(201).json({
        message: 'تم إرسال طلب الشحن بنجاح. سيتم مراجعته من قبل الإدارة',
        transaction: tx
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] جلب جميع طلبات الشحن المعلّقة ───────────────────────────────
  getPendingDeposits: (req, res) => {
    try {
      const transactions = readData('transactions.json');
      const users        = readData('users.json');

      const pending = transactions
        .filter(t => t.type === 'deposit_request' && t.status === 'pending')
        .map(t => {
          const user = users.find(u => u.id === t.userId);
          return {
            ...t,
            user: user ? {
              id: user.id,
              fullName: user.fullName,
              username: user.username,
              phone: user.phone
            } : null
          };
        })
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

      res.json({ pending, total: pending.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] الموافقة على طلب الشحن ─────────────────────────────────────
  approveDeposit: (req, res) => {
    try {
      const { transactionId } = req.params;
      const { adminNote } = req.body;

      const transactions = readData('transactions.json');
      const txIndex = transactions.findIndex(t => t.id === parseInt(transactionId));

      if (txIndex === -1) {
        return res.status(404).json({ message: 'الطلب غير موجود' });
      }
      if (transactions[txIndex].type !== 'deposit_request') {
        return res.status(400).json({ message: 'هذه العملية ليست طلب شحن' });
      }
      if (transactions[txIndex].status !== 'pending') {
        return res.status(400).json({ message: 'تم معالجة هذا الطلب مسبقاً' });
      }

      // تحديث حالة الطلب
      transactions[txIndex].status = 'approved';
      transactions[txIndex].approvedAt = new Date().toISOString();
      transactions[txIndex].approvedBy = req.user.id;
      if (adminNote) transactions[txIndex].adminNote = adminNote;

      // إضافة المبلغ لرصيد المستخدم
      const users = readData('users.json');
      const userIndex = users.findIndex(u => u.id === transactions[txIndex].userId);
      if (userIndex === -1) {
        return res.status(404).json({ message: 'المستخدم غير موجود' });
      }

      users[userIndex].walletBalance = parseFloat(
        ((users[userIndex].walletBalance || 0) + transactions[txIndex].amount).toFixed(2)
      );

      writeData('transactions.json', transactions);
      writeData('users.json', users);

      // تسجيل حركة الإيداع الفعلية
      recordTransaction(
        transactions[txIndex].userId,
        'deposit_approved',
        transactions[txIndex].amount,
        `تم شحن المحفظة بمبلغ ${transactions[txIndex].amount} ريال`,
        { relatedRequestId: parseInt(transactionId) }
      );

      res.json({
        message: 'تمت الموافقة على الطلب وتم شحن المحفظة',
        newBalance: users[userIndex].walletBalance,
        transaction: transactions[txIndex]
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] رفض طلب الشحن ───────────────────────────────────────────────
  rejectDeposit: (req, res) => {
    try {
      const { transactionId } = req.params;
      const { reason } = req.body;

      const transactions = readData('transactions.json');
      const txIndex = transactions.findIndex(t => t.id === parseInt(transactionId));

      if (txIndex === -1) {
        return res.status(404).json({ message: 'الطلب غير موجود' });
      }
      if (transactions[txIndex].status !== 'pending') {
        return res.status(400).json({ message: 'تم معالجة هذا الطلب مسبقاً' });
      }

      transactions[txIndex].status = 'rejected';
      transactions[txIndex].rejectedAt = new Date().toISOString();
      transactions[txIndex].rejectedBy = req.user.id;
      transactions[txIndex].rejectionReason = reason || 'لم يتم تحديد سبب';

      writeData('transactions.json', transactions);

      res.json({
        message: 'تم رفض طلب الشحن',
        transaction: transactions[txIndex]
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  },

  // ─── [ADMIN] جلب جميع المعاملات (للتقارير) ───────────────────────────────
  getAllTransactions: (req, res) => {
    try {
      const transactions = readData('transactions.json');
      const users        = readData('users.json');

      const { type, status, userId } = req.query;
      let result = transactions;

      if (type)   result = result.filter(t => t.type   === type);
      if (status) result = result.filter(t => t.status === status);
      if (userId) result = result.filter(t => t.userId === parseInt(userId));

      const enriched = result.map(t => {
        const user = users.find(u => u.id === t.userId);
        return { ...t, user: user ? { id: user.id, fullName: user.fullName, username: user.username } : null };
      }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      res.json({ data: enriched, total: enriched.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = { walletController, recordTransaction };
