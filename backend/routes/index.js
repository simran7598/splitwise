const express = require('express');
const authRoutes = require('./authRoutes');
const groupRoutes = require('./groupRoutes');
const expenseRoutes = require('./expenseRoutes');
const debtRoutes = require('./debtRoutes');
const walletRoutes = require('./walletRoutes');
const paymentRoutes = require('./paymentRoutes');
const currencyRoutes = require('./currencyRoutes');
const recurringBillRoutes = require('./recurringBillRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const notificationRoutes = require('./notificationRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'API is healthy', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/groups', groupRoutes);
router.use('/groups/:groupId/expenses', expenseRoutes);
router.use('/groups/:groupId/debts', debtRoutes);
router.use('/groups/:groupId/wallet', walletRoutes);
router.use('/groups/:groupId/payments', paymentRoutes);
router.use('/groups/:groupId/recurring-bills', recurringBillRoutes);
router.use('/groups/:groupId/analytics', analyticsRoutes);
router.use('/currency', currencyRoutes);
router.use('/notifications', notificationRoutes);
router.use('/admin', adminRoutes);

// Future module routes will be mounted here as they are built:
// router.use('/expenses', expenseRoutes);
// router.use('/wallet', walletRoutes);
// router.use('/payments', paymentRoutes);
// router.use('/analytics', analyticsRoutes);
// router.use('/admin', adminRoutes);

module.exports = router;
