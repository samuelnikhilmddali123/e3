const DailySales = require('../models/DailySales');
const Expense = require('../models/Expense');
const { roundCurrency } = require('./dateUtils');

/**
 * Pure daily cash balance calculation.
 * QR payments are tracked in totalSales ONLY and NEVER added to physical cash balance.
 */
function calculateCashBalance({
  openingBalance = 0,
  cashAmount = 0,
  qrAmount = 0,
  totalExpenses = 0,
}) {
  const opening = roundCurrency(Number(openingBalance) || 0);
  const cash = roundCurrency(Number(cashAmount) || 0);
  const qr = roundCurrency(Number(qrAmount) || 0);
  const expenses = roundCurrency(Number(totalExpenses) || 0);

  const totalSales = roundCurrency(cash + qr);
  const availableCash = roundCurrency(opening + cash);
  const closingBalance = roundCurrency(availableCash - expenses);

  return {
    openingBalance: opening,
    cashAmount: cash,
    qrAmount: qr,
    totalSales,
    totalExpenses: expenses,
    availableCash,
    closingBalance,
  };
}

/**
 * Returns the sum of all expense amounts recorded on a specific YYYY-MM-DD date.
 */
async function getExpensesTotalForDate(date) {
  const agg = await Expense.aggregate([
    { $match: { date } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return roundCurrency(agg[0]?.total || 0);
}

/**
 * Computes the closing balance carried forward from all dates strictly before targetDate.
 * Walks chronologically so:
 *  - Legacy records without openingBalance inherit the running balance cleanly.
 *  - Records with an explicit openingBalance anchor the chain accurately.
 *  - Expenses added/edited on any previous day are always reflected in the carry-forward.
 */
async function getPreviousClosingBalance(targetDate) {
  const [salesDocs, expenseAgg] = await Promise.all([
    DailySales.find({ date: { $lt: targetDate } })
      .sort({ date: 1 })
      .select('date cashAmount openingBalance')
      .lean(),
    Expense.aggregate([
      { $match: { date: { $lt: targetDate } } },
      { $group: { _id: '$date', total: { $sum: '$amount' } } },
    ]),
  ]);

  if (salesDocs.length === 0 && expenseAgg.length === 0) {
    return 0;
  }

  const salesByDate = new Map(salesDocs.map((s) => [s.date, s]));
  const expensesByDate = new Map(
    expenseAgg.map((e) => [e._id, roundCurrency(e.total || 0)])
  );

  const allDates = Array.from(
    new Set([...salesByDate.keys(), ...expensesByDate.keys()])
  ).sort();

  let runningBalance = 0;
  for (const d of allDates) {
    const sale = salesByDate.get(d);
    const expenses = expensesByDate.get(d) || 0;

    if (sale) {
      const opening =
        typeof sale.openingBalance === 'number' && Number.isFinite(sale.openingBalance)
          ? roundCurrency(sale.openingBalance)
          : runningBalance;
      const cash = roundCurrency(sale.cashAmount || 0);
      runningBalance = roundCurrency(opening + cash - expenses);
    } else {
      runningBalance = roundCurrency(runningBalance - expenses);
    }
  }

  return roundCurrency(runningBalance);
}

/**
 * Computes full Daily Cash Balance breakdown for a specific date.
 * If the date has a saved DailySales doc with an explicit openingBalance, uses it;
 * otherwise automatically uses the previous day's closing balance.
 */
async function getDailyBalanceForDate(targetDate, saleDoc = undefined) {
  const [sale, totalExpenses, previousDayClosingBalance] = await Promise.all([
    saleDoc !== undefined ? Promise.resolve(saleDoc) : DailySales.findOne({ date: targetDate }),
    getExpensesTotalForDate(targetDate),
    getPreviousClosingBalance(targetDate),
  ]);

  const hasExplicitOpening =
    sale &&
    typeof sale.openingBalance === 'number' &&
    Number.isFinite(sale.openingBalance);

  const openingBalance = hasExplicitOpening
    ? roundCurrency(sale.openingBalance)
    : previousDayClosingBalance;

  const cashAmount = sale ? roundCurrency(sale.cashAmount || 0) : 0;
  const qrAmount = sale ? roundCurrency(sale.qrAmount || 0) : 0;

  return {
    date: targetDate,
    previousDayClosingBalance,
    hasExplicitOpeningBalance: Boolean(hasExplicitOpening),
    ...calculateCashBalance({
      openingBalance,
      cashAmount,
      qrAmount,
      totalExpenses,
    }),
  };
}

/**
 * Synchronizes stored availableCash and closingBalance on DailySales for `date`
 * whenever expenses are created or updated on that date.
 */
async function syncSaleClosingBalance(date) {
  const sale = await DailySales.findOne({ date });
  if (!sale) return null;

  const balance = await getDailyBalanceForDate(date, sale);
  sale.openingBalance = balance.openingBalance;
  sale.availableCash = balance.availableCash;
  sale.closingBalance = balance.closingBalance;
  await sale.save();

  return balance;
}

module.exports = {
  calculateCashBalance,
  getExpensesTotalForDate,
  getPreviousClosingBalance,
  getDailyBalanceForDate,
  syncSaleClosingBalance,
};
