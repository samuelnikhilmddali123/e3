const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createShopRent,
  updateTodayShopRent,
  getTodayShopRents,
  getShopRentsByDate,
} = require('../controllers/shopRentController');

const router = express.Router();

// All shop rent entry/history routes under /api/shop-rents are strictly employee-only
router.use(authenticate, requireRole('employee'));

router.post('/', createShopRent);
router.put('/:id', updateTodayShopRent);
router.get('/today', getTodayShopRents);
router.get('/by-date/:date', getShopRentsByDate);

const immutableHandler = (_req, res) => {
  res.status(403).json({
    message: 'Submitted shop rent records are permanent and cannot be edited or deleted.',
  });
};
router.put('*', immutableHandler);
router.patch('*', immutableHandler);
router.delete('*', immutableHandler);

module.exports = router;
