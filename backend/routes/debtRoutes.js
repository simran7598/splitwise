const express = require('express');
const debtController = require('../controllers/debtController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const { groupIdParamValidator, createSettlementValidator } = require('../validators/debtValidator');

const router = express.Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Debts
 *   description: Debt simplification and settlement recording
 */

router.use(authenticate);

router.get('/simplified', groupIdParamValidator, validate, debtController.getSimplifiedDebts);
router.get('/settlements', groupIdParamValidator, validate, debtController.listSettlements);
router.post('/settlements', createSettlementValidator, validate, debtController.recordSettlement);

module.exports = router;
