const Expense = require('../models/Expense');
const {
  getTodayIST,
  formatDateDisplay,
  normalizeDateInput,
  roundCurrency,
} = require('../utils/dateUtils');

function formatExpenseDoc(doc) {
  return {
    id: doc._id,
    itemName: doc.itemName,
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
 * POST /api/expenses
 * Employee-only. Creates a new expense record for today (IST).
 * Multiple expense records per day are allowed.
 */
async function createExpense(req, res, next) {
  try {
    const today = getTodayIST();

    // Reject if client attempts backdated or future-dated submission
    if (req.body?.date !== undefined && req.body?.date !== null && req.body?.date !== '') {
      const submittedDate = normalizeDateInput(String(req.body.date));
      if (!submittedDate) {
        return res.status(400).json({ message: 'Invalid date format.' });
      }
      if (submittedDate !== today) {
        return res.status(400).json({
          message: `You can only add expenses for today (${formatDateDisplay(today)}). Backdated and future-dated entries are not allowed.`,
        });
      }
    }

    const rawItemName = req.body?.itemName;
    if (typeof rawItemName !== 'string' || !rawItemName.trim()) {
      return res.status(400).json({ message: 'Expense item name is required.' });
    }
    const itemName = rawItemName.trim();
    if (itemName.length < 2) {
      return res.status(400).json({ message: 'Expense item name must be at least 2 characters.' });
    }
    if (itemName.length > 120) {
      return res.status(400).json({ message: 'Expense item name cannot exceed 120 characters.' });
    }

    if (req.body?.amount === undefined || req.body?.amount === null || req.body?.amount === '') {
      return res.status(400).json({ message: 'Expense amount is required.' });
    }
    const amountNum = Number(req.body.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return res.status(400).json({ message: 'Expense amount must be a positive number greater than 0.' });
    }
    const amount = roundCurrency(amountNum);

    const created = await Expense.create({
      itemName,
      amount,
      date: today,
      employeeId: req.user._id,
    });

    await created.populate('employeeId', 'name username');

    return res.status(201).json({
      message: 'Expense added successfully.',
      expense: formatExpenseDoc(created),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/expenses/today
 * Employee-only. Lists all expenses recorded today (IST) and their total.
 */
async function getTodayExpenses(_req, res, next) {
  try {
    const today = getTodayIST();
    const expenses = await Expense.find({ date: today })
      .sort({ createdAt: -1 })
      .populate('employeeId', 'name username');

    const totalExpenses = roundCurrency(
      expenses.reduce((sum, item) => sum + item.amount, 0)
    );

    return res.status(200).json({
      date: today,
      displayDate: formatDateDisplay(today),
      totalExpenses,
      count: expenses.length,
      expenses: expenses.map(formatExpenseDoc),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/expenses/by-date/:date
 * Employee-only. Returns read-only expenses for a specific date (today or past).
 */
async function getExpensesByDate(req, res, next) {
  try {
    const today = getTodayIST();
    const targetDate = normalizeDateInput(req.params.date);
    if (!targetDate) {
      return res.status(400).json({ message: 'Invalid date. Use YYYY-MM-DD or DD-MM-YYYY.' });
    }
    if (targetDate > today) {
      return res.status(400).json({ message: 'Future dates cannot be viewed.' });
    }

    const expenses = await Expense.find({ date: targetDate })
      .sort({ createdAt: -1 })
      .populate('employeeId', 'name username');

    const totalExpenses = roundCurrency(
      expenses.reduce((sum, item) => sum + item.amount, 0)
    );

    return res.status(200).json({
      date: targetDate,
      displayDate: formatDateDisplay(targetDate),
      isReadOnly: true,
      isToday: targetDate === today,
      totalExpenses,
      count: expenses.length,
      expenses: expenses.map(formatExpenseDoc),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createExpense,
  getTodayExpenses,
  getExpensesByDate,
  formatExpenseDoc,
};
