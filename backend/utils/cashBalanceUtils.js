const DailySales = require('../models/DailySales');
const Expense = require('../models/Expense');
const ShopRent = require('../models/ShopRent');
const CashConfig = require('../models/CashConfig');
const { roundCurrency } = require('./dateUtils');

async function getInitialOpeningConfig() {
  return CashConfig.findOne({ key: 'initial_opening_balance' }).lean();
}

/**
 * Pure daily cash balance calculation.
 * - Funzone Cash + Shop Rent Cash = Total Cash Received
 * - Available Cash = Opening Balance + Total Cash Received
 * - Expenses are deducted ONLY from physical cash
 * - Closing Balance = Available Cash - Total Expenses
 * - QR payments are tracked separately as online transactions and NEVER mixed with cash
 */
function calculateCashBalance({
  openingBalance = 0,
  cashAmount = 0,
  qrAmount = 0,
  shopRentCash = 0,
  totalExpenses = 0,
}) {
  const opening = roundCurrency(Number(openingBalance) || 0);
  const cash = roundCurrency(Number(cashAmount) || 0);
  const qr = roundCurrency(Number(qrAmount) || 0);
  const rent = roundCurrency(Number(shopRentCash) || 0);
  const expenses = roundCurrency(Number(totalExpenses) || 0);

  const totalSales = roundCurrency(cash + qr);
  const totalCashIn = roundCurrency(cash + rent);
  const availableCash = roundCurrency(opening + totalCashIn);
  const closingBalance = roundCurrency(availableCash - expenses);

  return {
    openingBalance: opening,
    cashAmount: cash,
    qrAmount: qr,
    shopRentCash: rent,
    totalCashIn,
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
 * Returns the sum of all shop rent cash amounts recorded on a specific YYYY-MM-DD date.
 */
async function getShopRentTotalForDate(date) {
  const agg = await ShopRent.aggregate([
    { $match: { date } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return roundCurrency(agg[0]?.total || 0);
}

/**
 * Computes the closing balance carried forward from all dates strictly before targetDate.
 * Walks chronologically across DailySales, ShopRent (cash), and Expense dates.
 */
async function getPreviousClosingBalance(targetDate) {
  const [salesDocs, expenseAgg, rentAgg, initialConfig] = await Promise.all([
    DailySales.find({ date: { $lt: targetDate } })
      .sort({ date: 1 })
      .select('date cashAmount openingBalance')
      .lean(),
    Expense.aggregate([
      { $match: { date: { $lt: targetDate } } },
      { $group: { _id: '$date', total: { $sum: '$amount' } } },
    ]),
    ShopRent.aggregate([
      { $match: { date: { $lt: targetDate } } },
      { $group: { _id: '$date', total: { $sum: '$amount' } } },
    ]),
    getInitialOpeningConfig(),
  ]);

  if (salesDocs.length === 0 && expenseAgg.length === 0 && rentAgg.length === 0) {
    if (initialConfig && targetDate >= initialConfig.effectiveDate) {
      return roundCurrency(initialConfig.amount || 0);
    }
    return 0;
  }

  const salesByDate = new Map(salesDocs.map((s) => [s.date, s]));
  const expensesByDate = new Map(
    expenseAgg.map((e) => [e._id, roundCurrency(e.total || 0)])
  );
  const rentByDate = new Map(
    rentAgg.map((r) => [r._id, roundCurrency(r.total || 0)])
  );

  const allDates = Array.from(
    new Set([
      ...salesByDate.keys(),
      ...expensesByDate.keys(),
      ...rentByDate.keys(),
    ])
  ).sort();

  let runningBalance = 0;
  let appliedInitial = false;
  for (const d of allDates) {
    if (!appliedInitial && initialConfig && d >= initialConfig.effectiveDate) {
      runningBalance = roundCurrency(initialConfig.amount || 0);
      appliedInitial = true;
    }

    const sale = salesByDate.get(d);
    const expenses = expensesByDate.get(d) || 0;
    const rent = rentByDate.get(d) || 0;

    if (sale) {
      const opening =
        typeof sale.openingBalance === 'number' && Number.isFinite(sale.openingBalance)
          ? roundCurrency(sale.openingBalance)
          : runningBalance;
      const cash = roundCurrency(sale.cashAmount || 0);
      runningBalance = roundCurrency(opening + cash + rent - expenses);
    } else {
      runningBalance = roundCurrency(runningBalance + rent - expenses);
    }
  }

  if (!appliedInitial && initialConfig && targetDate >= initialConfig.effectiveDate) {
    runningBalance = roundCurrency(initialConfig.amount || 0);
  }

  return roundCurrency(runningBalance);
}

/**
 * Computes full Daily Cash Balance breakdown for a specific date.
 */
async function getDailyBalanceForDate(targetDate, saleDoc = undefined) {
  const [sale, totalExpenses, shopRentCash, previousDayClosingBalance] = await Promise.all([
    saleDoc !== undefined ? Promise.resolve(saleDoc) : DailySales.findOne({ date: targetDate }),
    getExpensesTotalForDate(targetDate),
    getShopRentTotalForDate(targetDate),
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
  const funzoneQrAmount = sale
    ? typeof sale.funzoneQrAmount === 'number' && Number.isFinite(sale.funzoneQrAmount)
      ? roundCurrency(sale.funzoneQrAmount)
      : qrAmount
    : 0;
  const trainQrAmount = sale
    ? typeof sale.trainQrAmount === 'number' && Number.isFinite(sale.trainQrAmount)
      ? roundCurrency(sale.trainQrAmount)
      : 0
    : 0;
  const hasData = Boolean(sale) || totalExpenses > 0 || shopRentCash > 0;

  return {
    date: targetDate,
    previousDayClosingBalance,
    hasExplicitOpeningBalance: Boolean(hasExplicitOpening),
    hasData,
    funzoneQrAmount,
    trainQrAmount,
    ...calculateCashBalance({
      openingBalance,
      cashAmount,
      qrAmount,
      shopRentCash,
      totalExpenses,
    }),
  };
}

/**
 * Synchronizes stored availableCash and closingBalance on DailySales for `date`
 * whenever expenses or shop rents are created or updated on that date.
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
  getShopRentTotalForDate,
  getPreviousClosingBalance,
  getDailyBalanceForDate,
  syncSaleClosingBalance,
};
