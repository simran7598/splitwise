const express = require('express');
const walletController = require('../controllers/walletController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const {
  groupIdParamValidator,
  rechargeValidator,
  withdrawValidator,
  listTransactionsValidator,
} = require('../validators/walletValidator');

const router = express.Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Wallet
 *   description: Shared group wallet - recharge, withdraw, transaction history
 */

router.use(authenticate);

router.get('/', groupIdParamValidator, validate, walletController.getWallet);
router.get('/transactions', listTransactionsValidator, validate, walletController.listTransactions);
router.post('/recharge', rechargeValidator, validate, walletController.manualRecharge);
router.post('/withdraw', withdrawValidator, validate, walletController.withdraw);

module.exports = router;
