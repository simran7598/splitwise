const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const { groupIdParamValidator, spendOverTimeValidator } = require('../validators/analyticsValidator');

const router = express.Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Analytics
 *   description: Spending trends, category breakdowns, and budget recommendations
 */

router.use(authenticate);

router.get('/dashboard', groupIdParamValidator, validate, analyticsController.getDashboardSummary);
router.get('/spend-over-time', spendOverTimeValidator, validate, analyticsController.getSpendOverTime);
router.get('/categories', groupIdParamValidator, validate, analyticsController.getCategoryBreakdown);
router.get('/trends', groupIdParamValidator, validate, analyticsController.getMonthlyTrends);
router.get('/budget-recommendations', groupIdParamValidator, validate, analyticsController.getBudgetRecommendations);

module.exports = router;
