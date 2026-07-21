const express = require('express');
const expenseController = require('../controllers/expenseController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const {
  createExpenseValidator,
  updateExpenseValidator,
  groupIdParamValidator,
  expenseIdParamValidator,
  listExpensesValidator,
  addCommentValidator,
} = require('../validators/expenseValidator');

// mergeParams lets this router read :groupId from the parent mount path
const router = express.Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Expenses
 *   description: Group expense tracking, splits, comments, and balances
 */

router.use(authenticate);

// Must be registered before '/:expenseId' to avoid 'balances' being parsed as an id
router.get('/balances', groupIdParamValidator, validate, expenseController.getGroupBalances);

router.post('/', createExpenseValidator, validate, expenseController.createExpense);
router.get('/', listExpensesValidator, validate, expenseController.listExpenses);
router.get('/:expenseId', expenseIdParamValidator, validate, expenseController.getExpense);
router.patch('/:expenseId', updateExpenseValidator, validate, expenseController.updateExpense);
router.delete('/:expenseId', expenseIdParamValidator, validate, expenseController.deleteExpense);

router.get('/:expenseId/history', expenseIdParamValidator, validate, expenseController.getExpenseHistory);
router.post('/:expenseId/comments', addCommentValidator, validate, expenseController.addComment);

module.exports = router;
