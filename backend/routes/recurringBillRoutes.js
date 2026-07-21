const express = require('express');
const recurringBillController = require('../controllers/recurringBillController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const {
  groupIdParamValidator,
  billIdParamValidator,
  createRecurringBillValidator,
  updateRecurringBillValidator,
  pauseResumeValidator,
} = require('../validators/recurringBillValidator');

const router = express.Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: RecurringBills
 *   description: Recurring bill / subscription tracking with automatic expense generation
 */

router.use(authenticate);

router.post('/', createRecurringBillValidator, validate, recurringBillController.createRecurringBill);
router.get('/', groupIdParamValidator, validate, recurringBillController.listRecurringBills);
router.get('/:billId', billIdParamValidator, validate, recurringBillController.getRecurringBill);
router.patch('/:billId', updateRecurringBillValidator, validate, recurringBillController.updateRecurringBill);
router.delete('/:billId', billIdParamValidator, validate, recurringBillController.deleteRecurringBill);
router.patch('/:billId/status', pauseResumeValidator, validate, recurringBillController.setActiveStatus);
router.post('/:billId/generate-now', billIdParamValidator, validate, recurringBillController.generateNow);

module.exports = router;
