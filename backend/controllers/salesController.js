const DailySales = require('../models/DailySales');
const {
  getTodayIST,
  getServerDateInfo,
  formatDateDisplay,
  normalizeDateInput,
  roundCurrency,
} = require('../utils/dateUtils');
const {
  calculateCashBalance,
  getExpensesTotalForDate,
  getShopRentTotalForDate,
  getPreviousClosingBalance,
  getDailyBalanceForDate,
} = require('../utils/cashBalanceUtils');

function formatSaleDoc(doc) {
  const totalQr = roundCurrency(doc.qrAmount);
  const hasSplitQr =
    typeof doc.funzoneQrAmount === 'number' && Number.isFinite(doc.funzoneQrAmount);
  const funzoneQrAmount = hasSplitQr ? roundCurrency(doc.funzoneQrAmount) : totalQr;
  const trainQrAmount =
    typeof doc.trainQrAmount === 'number' && Number.isFinite(doc.trainQrAmount)
      ? roundCurrency(doc.trainQrAmount)
      : 0;

  return {
    id: doc._id,
    date: doc.date,
    displayDate: formatDateDisplay(doc.date),
    funzoneQrAmount,
    trainQrAmount,
    qrAmount: totalQr,
    cashAmount: roundCurrency(doc.cashAmount),
    totalAmount: roundCurrency(doc.totalAmount),
    openingBalance:
      typeof doc.openingBalance === 'number' && Number.isFinite(doc.openingBalance)
        ? roundCurrency(doc.openingBalance)
        : undefined,
    availableCash:
      typeof doc.availableCash === 'number' && Number.isFinite(doc.availableCash)
        ? roundCurrency(doc.availableCash)
        : undefined,
    closingBalance:
      typeof doc.closingBalance === 'number' && Number.isFinite(doc.closingBalance)
        ? roundCurrency(doc.closingBalance)
        : undefined,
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

function parseNonNegativeAmount(value, label) {
  if (value === undefined || value === null || value === '') {
    return { error: `${label} is required.` };
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return { error: `${label} must be a valid number.` };
  }
  if (num < 0) {
    return { error: `${label} cannot be negative.` };
  }
  return { value: roundCurrency(num) };
}

/**
 * POST /api/sales
 * Employee-only. Creates today's single Funzone sales record.
 * Strictly enforces:
 *  - Server-derived IST date (rejects backdated or future-dated payloads)
 *  - Server-derived employeeId from JWT
 *  - Server-computed totalAmount
 *  - Exactly ONE submission per calendar day across all employees (atomic unique index)
 */
async function createDailySales(req, res, next) {
  try {
    const today = getTodayIST();

    // Reject if client tries to submit a backdated or future date
    if (req.body?.date !== undefined && req.body?.date !== null && req.body?.date !== '') {
      const submittedDate = normalizeDateInput(String(req.body.date));
      if (!submittedDate) {
        return res.status(400).json({ message: 'Invalid date format.' });
      }
      if (submittedDate !== today) {
        return res.status(400).json({
          message: `You can only submit sales for today (${formatDateDisplay(today)}). Backdated and future-dated entries are not allowed.`,
        });
      }
    }

    let funzoneQrAmount;
    let trainQrAmount;
    if (req.body?.funzoneQrAmount !== undefined || req.body?.trainQrAmount !== undefined) {
      const fzParsed = parseNonNegativeAmount(req.body?.funzoneQrAmount, 'Funzone QR amount');
      if (fzParsed.error) {
        return res.status(400).json({ message: fzParsed.error });
      }
      const trParsed = parseNonNegativeAmount(req.body?.trainQrAmount, 'Train QR amount');
      if (trParsed.error) {
        return res.status(400).json({ message: trParsed.error });
      }
      funzoneQrAmount = fzParsed.value;
      trainQrAmount = trParsed.value;
    } else {
      const qrParsed = parseNonNegativeAmount(req.body?.qrAmount, 'QR sales amount');
      if (qrParsed.error) {
        return res.status(400).json({ message: qrParsed.error });
      }
      funzoneQrAmount = qrParsed.value;
      trainQrAmount = 0;
    }

    const cashParsed = parseNonNegativeAmount(req.body?.cashAmount, 'Cash sales amount');
    if (cashParsed.error) {
      return res.status(400).json({ message: cashParsed.error });
    }

    const qrAmount = roundCurrency(funzoneQrAmount + trainQrAmount);
    const cashAmount = cashParsed.value;
    const totalAmount = roundCurrency(qrAmount + cashAmount);

    const [previousDayClosingBalance, totalExpenses, shopRentCash] = await Promise.all([
      getPreviousClosingBalance(today),
      getExpensesTotalForDate(today),
      getShopRentTotalForDate(today),
    ]);

    const openingBalance = previousDayClosingBalance;

    const cashBalance = calculateCashBalance({
      openingBalance,
      cashAmount,
      qrAmount,
      shopRentCash,
      totalExpenses,
    });

    // Explicitly check first for a nicer UX message; unique index handles races atomically
    const existing = await DailySales.findOne({ date: today }).populate('employeeId', 'name username');
    if (existing) {
      return res.status(409).json({
        message: `Funzone sales for today (${formatDateDisplay(today)}) have already been submitted by ${existing.employeeId?.name || 'a manager'}. Only one sales submission is allowed per day.`,
        existingSale: formatSaleDoc(existing),
      });
    }

    const created = await DailySales.create({
      date: today,
      funzoneQrAmount,
      trainQrAmount,
      qrAmount,
      cashAmount,
      totalAmount,
      openingBalance: cashBalance.openingBalance,
      availableCash: cashBalance.availableCash,
      closingBalance: cashBalance.closingBalance,
      employeeId: req.user._id,
    });

    await created.populate('employeeId', 'name username');

    return res.status(201).json({
      message: 'Today\'s Funzone sales submitted successfully.',
      sale: formatSaleDoc(created),
      serverDate: getServerDateInfo(),
      cashBalance: {
        date: today,
        previousDayClosingBalance,
        hasExplicitOpeningBalance: false,
        ...cashBalance,
      },
    });
  } catch (err) {
    // Handle simultaneous duplicate submissions atomically via unique index
    if (err && err.code === 11000) {
      const today = getTodayIST();
      const existing = await DailySales.findOne({ date: today }).populate('employeeId', 'name username');
      return res.status(409).json({
        message: `Funzone sales for today (${formatDateDisplay(today)}) have already been submitted. Only one sales submission is allowed per day.`,
        existingSale: existing ? formatSaleDoc(existing) : null,
      });
    }
    return next(err);
  }
}

/**
 * PUT /api/sales/today
 * Employee-only. Updates today's Funzone sales record.
 * Strictly enforces server-derived IST date (only today's record can be edited).
 */
async function updateTodaySales(req, res, next) {
  try {
    const today = getTodayIST();

    if (req.body?.date !== undefined && req.body?.date !== null && req.body?.date !== '') {
      const submittedDate = normalizeDateInput(String(req.body.date));
      if (!submittedDate) {
        return res.status(400).json({ message: 'Invalid date format.' });
      }
      if (submittedDate !== today) {
        return res.status(403).json({
          message: `Only today's sales record (${formatDateDisplay(today)}) can be edited. Historical records are read-only.`,
        });
      }
    }

    let funzoneQrAmount;
    let trainQrAmount;
    if (req.body?.funzoneQrAmount !== undefined || req.body?.trainQrAmount !== undefined) {
      const fzParsed = parseNonNegativeAmount(req.body?.funzoneQrAmount, 'Funzone QR amount');
      if (fzParsed.error) {
        return res.status(400).json({ message: fzParsed.error });
      }
      const trParsed = parseNonNegativeAmount(req.body?.trainQrAmount, 'Train QR amount');
      if (trParsed.error) {
        return res.status(400).json({ message: trParsed.error });
      }
      funzoneQrAmount = fzParsed.value;
      trainQrAmount = trParsed.value;
    } else {
      const qrParsed = parseNonNegativeAmount(req.body?.qrAmount, 'QR sales amount');
      if (qrParsed.error) {
        return res.status(400).json({ message: qrParsed.error });
      }
      funzoneQrAmount = qrParsed.value;
      trainQrAmount = 0;
    }

    const cashParsed = parseNonNegativeAmount(req.body?.cashAmount, 'Cash sales amount');
    if (cashParsed.error) {
      return res.status(400).json({ message: cashParsed.error });
    }

    const qrAmount = roundCurrency(funzoneQrAmount + trainQrAmount);
    const cashAmount = cashParsed.value;
    const totalAmount = roundCurrency(qrAmount + cashAmount);

    const existing = await DailySales.findOne({ date: today });
    if (!existing) {
      return res.status(404).json({
        message: `No sales record found for today (${formatDateDisplay(today)}) to edit.`,
      });
    }

    const [previousDayClosingBalance, totalExpenses, shopRentCash] = await Promise.all([
      getPreviousClosingBalance(today),
      getExpensesTotalForDate(today),
      getShopRentTotalForDate(today),
    ]);

    const openingBalance = previousDayClosingBalance;

    const cashBalance = calculateCashBalance({
      openingBalance,
      cashAmount,
      qrAmount,
      shopRentCash,
      totalExpenses,
    });

    const updated = await DailySales.findOneAndUpdate(
      { date: today },
      {
        $set: {
          funzoneQrAmount,
          trainQrAmount,
          qrAmount,
          cashAmount,
          totalAmount,
          openingBalance: cashBalance.openingBalance,
          availableCash: cashBalance.availableCash,
          closingBalance: cashBalance.closingBalance,
        },
      },
      { new: true, runValidators: true }
    ).populate('employeeId', 'name username');

    if (!updated) {
      return res.status(404).json({
        message: `No sales record found for today (${formatDateDisplay(today)}) to edit.`,
      });
    }

    return res.status(200).json({
      message: "Today's Funzone sales updated successfully.",
      sale: formatSaleDoc(updated),
      serverDate: getServerDateInfo(),
      cashBalance: {
        date: today,
        previousDayClosingBalance,
        hasExplicitOpeningBalance: false,
        ...cashBalance,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/sales/today
 * Employee-only. Returns today's sales record (or null) and server IST date.
 */
async function getTodaySales(_req, res, next) {
  try {
    const serverDate = getServerDateInfo();
    const today = serverDate.iso;
    const sale = await DailySales.findOne({ date: today }).populate('employeeId', 'name username');
    const cashBalance = await getDailyBalanceForDate(today, sale);
    return res.status(200).json({
      date: today,
      displayDate: formatDateDisplay(today),
      serverDate,
      submitted: Boolean(sale),
      sale: sale ? formatSaleDoc(sale) : null,
      cashBalance,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/sales/by-date/:date
 * Employee-only. Returns read-only sales record for a specific date (today or past).
 * Rejects future dates.
 */
async function getSalesByDate(req, res, next) {
  try {
    const today = getTodayIST();
    const targetDate = normalizeDateInput(req.params.date);
    if (!targetDate) {
      return res.status(400).json({ message: 'Invalid date. Use YYYY-MM-DD or DD-MM-YYYY.' });
    }
    if (targetDate > today) {
      return res.status(400).json({ message: 'Future dates cannot be viewed.' });
    }

    const sale = await DailySales.findOne({ date: targetDate }).populate('employeeId', 'name username');
    const cashBalance = await getDailyBalanceForDate(targetDate, sale);
    return res.status(200).json({
      date: targetDate,
      displayDate: formatDateDisplay(targetDate),
      isReadOnly: true,
      isToday: targetDate === today,
      sale: sale ? formatSaleDoc(sale) : null,
      cashBalance,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/sales/recent
 * Employee-only. Lists recent daily sales records (read-only history view).
 */
async function getRecentSales(req, res, next) {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 90);
    const sales = await DailySales.find()
      .sort({ date: -1 })
      .limit(limit)
      .populate('employeeId', 'name username');

    return res.status(200).json({
      sales: sales.map(formatSaleDoc),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createDailySales,
  updateTodaySales,
  getTodaySales,
  getSalesByDate,
  getRecentSales,
  formatSaleDoc,
};
