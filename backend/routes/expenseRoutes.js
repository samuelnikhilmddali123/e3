const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createExpense,
  updateTodayExpense,
  getTodayExpenses,
  getExpensesByDate,
} = require('../controllers/expenseController');

const router = express.Router();

// All expense entry/history routes under /api/expenses are strictly employee-only
router.use(authenticate, requireRole('employee'));

router.post('/', createExpense);
router.put('/:id', updateTodayExpense);
router.get('/today', getTodayExpenses);
router.get('/by-date/:date', getExpensesByDate);

// Explicitly disallow editing or deleting submitted records
const immutableHandler = (_req, res) => {
  res.status(403).json({
    message: 'Submitted expense records are permanent and cannot be edited or deleted.',
  });
};
router.put('*', immutableHandler);
router.patch('*', immutableHandler);
router.delete('*', immutableHandler);

module.exports = router;
