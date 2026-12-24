const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  getSummary,
  getSalesOverview,
  getExpensesOverview,
  getEmployees,
  getReport,
  exportReportCSV,
} = require('../controllers/adminController');

const router = express.Router();

// All admin routes are strictly admin-only and strictly READ-ONLY
router.use(authenticate, requireRole('admin'));

router.get('/summary', getSummary);
router.get('/sales', getSalesOverview);
router.get('/expenses', getExpensesOverview);
router.get('/employees', getEmployees);
router.get('/reports', getReport);
router.get('/reports/export', exportReportCSV);

// Explicitly block any write attempt on admin routes
const readOnlyHandler = (_req, res) => {
  res.status(403).json({
    message: 'Admin access is strictly read-only. Records cannot be created, edited, or deleted.',
  });
};
router.post('*', readOnlyHandler);
router.put('*', readOnlyHandler);
router.patch('*', readOnlyHandler);
router.delete('*', readOnlyHandler);

module.exports = router;
