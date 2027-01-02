const mongoose = require('mongoose');
const ShopRent = require('../models/ShopRent');
const {
  getTodayIST,
  getServerDateInfo,
  formatDateDisplay,
  normalizeDateInput,
  roundCurrency,
} = require('../utils/dateUtils');
const { syncSaleClosingBalance } = require('../utils/cashBalanceUtils');

function formatShopRentDoc(doc) {
  return {
    id: doc._id,
    shopName: doc.shopName,
    amount: roundCurrency(doc.amount),
    date: doc.date,
    displayDate: formatDateDisplay(doc.date),
    employee: doc.employeeId && typeof doc.employeeId === 'object'
      ? {
          id: doc.employeeId._id,
          name: doc.employeeId.name,
          username: doc.employeeId.username,
        }
      : { id: doc.employeeId },
    createdAt: doc.createdAt,
  };
}

/**
 * POST /api/shop-rents
 * Employee-only. Creates a new shop rent cash entry for today (IST).
 * Multiple entries per day are allowed.
 */
async function createShopRent(req, res, next) {
  try {
    const today = getTodayIST();

    if (req.body?.date !== undefined && req.body?.date !== null && req.body?.date !== '') {
      const submittedDate = normalizeDateInput(String(req.body.date));
      if (!submittedDate) {
        return res.status(400).json({ message: 'Invalid date format.' });
      }
      if (submittedDate !== today) {
        return res.status(400).json({
          message: `You can only add shop rent for today (${formatDateDisplay(today)}). Backdated and future-dated entries are not allowed.`,
        });
      }
    }

    const rawShopName = req.body?.shopName;
    if (typeof rawShopName !== 'string' || !rawShopName.trim()) {
      return res.status(400).json({ message: 'Shop name is required.' });
    }
    const shopName = rawShopName.trim();
    if (shopName.length < 2) {
      return res.status(400).json({ message: 'Shop name must be at least 2 characters.' });
    }
    if (shopName.length > 120) {
      return res.status(400).json({ message: 'Shop name cannot exceed 120 characters.' });
    }

    if (req.body?.amount === undefined || req.body?.amount === null || req.body?.amount === '') {
      return res.status(400).json({ message: 'Rent amount is required.' });
    }
    const amountNum = Number(req.body.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ message: 'Rent amount must be a positive number greater than 0.' });
    }
    const amount = roundCurrency(amountNum);

    const created = await ShopRent.create({
      shopName,
      amount,
      date: today,
      employeeId: req.user._id,
    });

    await created.populate('employeeId', 'name username');
    const cashBalance = await syncSaleClosingBalance(today);

    return res.status(201).json({
      message: 'Shop rent added successfully.',
      shopRent: formatShopRentDoc(created),
      cashBalance,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/shop-rents/:id
 * Employee-only. Updates a shop rent entry created today (IST).
 * Historical records from previous dates cannot be edited.
 */
async function updateTodayShopRent(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid shop rent ID.' });
    }

    const today = getTodayIST();
    const existing = await ShopRent.findById(id);
    if (!existing) {
      return res.status(404).json({ message: 'Shop rent record not found.' });
    }

    if (existing.date !== today) {
      return res.status(403).json({
        message: `Only today's shop rent records (${formatDateDisplay(today)}) can be edited. Historical records are read-only.`,
      });
    }

    const rawShopName = req.body?.shopName;
    if (typeof rawShopName !== 'string' || !rawShopName.trim()) {
      return res.status(400).json({ message: 'Shop name is required.' });
    }
    const shopName = rawShopName.trim();
    if (shopName.length < 2) {
      return res.status(400).json({ message: 'Shop name must be at least 2 characters.' });
    }
    if (shopName.length > 120) {
      return res.status(400).json({ message: 'Shop name cannot exceed 120 characters.' });
    }

    if (req.body?.amount === undefined || req.body?.amount === null || req.body?.amount === '') {
      return res.status(400).json({ message: 'Rent amount is required.' });
    }
    const amountNum = Number(req.body.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ message: 'Rent amount must be a positive number greater than 0.' });
    }
    const amount = roundCurrency(amountNum);

    existing.shopName = shopName;
    existing.amount = amount;
    await existing.save();
    await existing.populate('employeeId', 'name username');
    const cashBalance = await syncSaleClosingBalance(today);

    return res.status(200).json({
      message: 'Shop rent updated successfully.',
      shopRent: formatShopRentDoc(existing),
      cashBalance,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/shop-rents/today
 * Employee-only. Lists all shop rent entries recorded today (IST) and their total.
 */
async function getTodayShopRents(_req, res, next) {
  try {
    const serverDate = getServerDateInfo();
    const today = serverDate.iso;
    const shopRents = await ShopRent.find({ date: today })
      .sort({ createdAt: -1 })
      .populate('employeeId', 'name username');

    const totalShopRent = roundCurrency(
      shopRents.reduce((sum, item) => sum + item.amount, 0)
    );

    return res.status(200).json({
      date: today,
      displayDate: formatDateDisplay(today),
      serverDate,
      totalShopRent,
      count: shopRents.length,
      shopRents: shopRents.map(formatShopRentDoc),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/shop-rents/by-date/:date
 * Employee-only. Returns read-only shop rent entries for a specific date (today or past).
 */
async function getShopRentsByDate(req, res, next) {
  try {
    const today = getTodayIST();
    const targetDate = normalizeDateInput(req.params.date);
    if (!targetDate) {
      return res.status(400).json({ message: 'Invalid date. Use YYYY-MM-DD or DD-MM-YYYY.' });
    }
    if (targetDate > today) {
      return res.status(400).json({ message: 'Future dates cannot be viewed.' });
    }

    const shopRents = await ShopRent.find({ date: targetDate })
      .sort({ createdAt: -1 })
      .populate('employeeId', 'name username');

    const totalShopRent = roundCurrency(
      shopRents.reduce((sum, item) => sum + item.amount, 0)
    );

    return res.status(200).json({
      date: targetDate,
      displayDate: formatDateDisplay(targetDate),
      isReadOnly: true,
      isToday: targetDate === today,
      totalShopRent,
      count: shopRents.length,
      shopRents: shopRents.map(formatShopRentDoc),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createShopRent,
  updateTodayShopRent,
  getTodayShopRents,
  getShopRentsByDate,
  formatShopRentDoc,
};
