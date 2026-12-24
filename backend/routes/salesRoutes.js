const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createDailySales,
  updateTodaySales,
  getTodaySales,
  getSalesByDate,
  getRecentSales,
} = require('../controllers/salesController');

const router = express.Router();

// All sales entry/history routes under /api/sales are strictly employee-only
router.use(authenticate, requireRole('employee'));

router.post('/', createDailySales);
router.put('/today', updateTodaySales);
router.get('/today', getTodaySales);
router.get('/recent', getRecentSales);
router.get('/by-date/:date', getSalesByDate);

// Explicitly disallow editing or deleting submitted records
const immutableHandler = (_req, res) => {
  res.status(403).json({
    message: 'Submitted sales records are permanent and cannot be edited or deleted.',
  });
};
router.put('*', immutableHandler);
router.patch('*', immutableHandler);
router.delete('*', immutableHandler);

module.exports = router;
