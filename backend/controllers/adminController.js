const mongoose = require('mongoose');
const DailySales = require('../models/DailySales');
const Expense = require('../models/Expense');
const User = require('../models/User');
const { formatSaleDoc } = require('./salesController');
const { formatExpenseDoc } = require('./expenseController');
const {
  getTodayIST,
  getServerDateInfo,
  getCurrentMonthIST,
  getWeekRange,
  getMonthRange,
  buildDateFilter,
  formatDateDisplay,
  roundCurrency,
  normalizeDateInput,
  isValidMonth,
} = require('../utils/dateUtils');
const { buildCSV } = require('../utils/csvUtils');
const { getDailyBalanceForDate } = require('../utils/cashBalanceUtils');

function buildEmployeeFilter(employeeId) {
  if (!employeeId) return { filter: null };
  if (!mongoose.Types.ObjectId.isValid(employeeId)) {
    return { error: 'Invalid employee filter.' };
  }
  return { filter: new mongoose.Types.ObjectId(employeeId) };
}

/**
 * GET /api/admin/summary
 * Strictly read-only dashboard summary KPIs + daily/weekly/monthly snapshots + employee-wise totals.
 */
async function getSummary(req, res, next) {
  try {
    const { date, month, startDate, endDate } = req.query;
    const dateFilterRes = buildDateFilter({ date, month, startDate, endDate });
    if (dateFilterRes.error) {
      return res.status(400).json({ message: dateFilterRes.error });
    }

    const salesQuery = dateFilterRes.filter ? { date: dateFilterRes.filter } : {};
    const expenseQuery = dateFilterRes.filter ? { date: dateFilterRes.filter } : {};

    const today = getTodayIST();
    const weekRange = getWeekRange(today);
    const monthRange = getMonthRange(getCurrentMonthIST());

    const [
      salesAgg,
      expenseAgg,
      todaySalesAgg,
      weekSalesAgg,
      monthSalesAgg,
      todayExpenseAgg,
      weekExpenseAgg,
      monthExpenseAgg,
      employeeSalesAgg,
      employeeExpenseAgg,
      employees,
      todayCashBalance,
    ] = await Promise.all([
      DailySales.aggregate([
        { $match: salesQuery },
        {
          $group: {
            _id: null,
            qrCollections: { $sum: '$qrAmount' },
            cashCollections: { $sum: '$cashAmount' },
            totalSales: { $sum: '$totalAmount' },
            daysCount: { $sum: 1 },
          },
        },
      ]),
      Expense.aggregate([
        { $match: expenseQuery },
        {
          $group: {
            _id: null,
            totalExpenses: { $sum: '$amount' },
            expenseCount: { $sum: 1 },
          },
        },
      ]),
      DailySales.aggregate([
        { $match: { date: today } },
        { $group: { _id: null, total: { $sum: '$totalAmount' }, qr: { $sum: '$qrAmount' }, cash: { $sum: '$cashAmount' } } },
      ]),
      DailySales.aggregate([
        { $match: { date: { $gte: weekRange.startDate, $lte: weekRange.endDate } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' }, qr: { $sum: '$qrAmount' }, cash: { $sum: '$cashAmount' } } },
      ]),
      DailySales.aggregate([
        { $match: { date: { $gte: monthRange.startDate, $lte: monthRange.endDate } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' }, qr: { $sum: '$qrAmount' }, cash: { $sum: '$cashAmount' } } },
      ]),
      Expense.aggregate([
        { $match: { date: today } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { date: { $gte: weekRange.startDate, $lte: weekRange.endDate } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { date: { $gte: monthRange.startDate, $lte: monthRange.endDate } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      DailySales.aggregate([
        { $match: salesQuery },
        {
          $group: {
            _id: '$employeeId',
            qrSales: { $sum: '$qrAmount' },
            cashSales: { $sum: '$cashAmount' },
            totalSales: { $sum: '$totalAmount' },
            salesDays: { $sum: 1 },
          },
        },
      ]),
      Expense.aggregate([
        { $match: expenseQuery },
        {
          $group: {
            _id: '$employeeId',
            totalExpenses: { $sum: '$amount' },
            expenseCount: { $sum: 1 },
          },
        },
      ]),
      User.find({ role: 'employee' }).select('name username createdAt').sort({ name: 1 }),
      getDailyBalanceForDate(today),
    ]);

    const s = salesAgg[0] || { qrCollections: 0, cashCollections: 0, totalSales: 0, daysCount: 0 };
    const e = expenseAgg[0] || { totalExpenses: 0, expenseCount: 0 };

    const totalSales = roundCurrency(s.qrCollections + s.cashCollections);
    const qrCollections = roundCurrency(s.qrCollections);
    const cashCollections = roundCurrency(s.cashCollections);
    const totalExpenses = roundCurrency(e.totalExpenses);
    const netBalance = roundCurrency(totalSales - totalExpenses);

    const salesByEmp = new Map(employeeSalesAgg.map((row) => [String(row._id), row]));
    const expByEmp = new Map(employeeExpenseAgg.map((row) => [String(row._id), row]));

    const employeeBreakdown = employees.map((emp) => {
      const id = String(emp._id);
      const es = salesByEmp.get(id) || { qrSales: 0, cashSales: 0, totalSales: 0, salesDays: 0 };
      const ee = expByEmp.get(id) || { totalExpenses: 0, expenseCount: 0 };
      return {
        id: emp._id,
        name: emp.name,
        username: emp.username,
        salesDays: es.salesDays,
        qrSales: roundCurrency(es.qrSales),
        cashSales: roundCurrency(es.cashSales),
        totalSales: roundCurrency(es.totalSales),
        expenseCount: ee.expenseCount,
        totalExpenses: roundCurrency(ee.totalExpenses),
      };
    });

    return res.status(200).json({
      serverDate: getServerDateInfo(),
      summary: {
        totalSales,
        qrCollections,
        cashCollections,
        totalExpenses,
        netBalance,
        salesDaysCount: s.daysCount,
        expenseCount: e.expenseCount,
      },
      todayCashBalance,
      periods: {
        daily: {
          label: formatDateDisplay(today),
          openingBalance: todayCashBalance.openingBalance,
          totalSales: roundCurrency(todaySalesAgg[0]?.total || 0),
          qrSales: roundCurrency(todaySalesAgg[0]?.qr || 0),
          cashSales: roundCurrency(todaySalesAgg[0]?.cash || 0),
          availableCash: todayCashBalance.availableCash,
          totalExpenses: roundCurrency(todayExpenseAgg[0]?.total || 0),
          closingBalance: todayCashBalance.closingBalance,
          netBalance: roundCurrency((todaySalesAgg[0]?.total || 0) - (todayExpenseAgg[0]?.total || 0)),
        },
        weekly: {
          label: `${formatDateDisplay(weekRange.startDate)} to ${formatDateDisplay(weekRange.endDate)}`,
          totalSales: roundCurrency(weekSalesAgg[0]?.total || 0),
          qrSales: roundCurrency(weekSalesAgg[0]?.qr || 0),
          cashSales: roundCurrency(weekSalesAgg[0]?.cash || 0),
          totalExpenses: roundCurrency(weekExpenseAgg[0]?.total || 0),
          netBalance: roundCurrency((weekSalesAgg[0]?.total || 0) - (weekExpenseAgg[0]?.total || 0)),
        },
        monthly: {
          label: getCurrentMonthIST(),
          totalSales: roundCurrency(monthSalesAgg[0]?.total || 0),
          qrSales: roundCurrency(monthSalesAgg[0]?.qr || 0),
          cashSales: roundCurrency(monthSalesAgg[0]?.cash || 0),
          totalExpenses: roundCurrency(monthExpenseAgg[0]?.total || 0),
          netBalance: roundCurrency((monthSalesAgg[0]?.total || 0) - (monthExpenseAgg[0]?.total || 0)),
        },
      },
      employeeBreakdown,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/sales
 * Read-only sales overview with date, month, range, and employee filters.
 */
async function getSalesOverview(req, res, next) {
  try {
    const { date, month, startDate, endDate, employeeId } = req.query;

    const dateFilterRes = buildDateFilter({ date, month, startDate, endDate });
    if (dateFilterRes.error) {
      return res.status(400).json({ message: dateFilterRes.error });
    }
    const empFilterRes = buildEmployeeFilter(employeeId);
    if (empFilterRes.error) {
      return res.status(400).json({ message: empFilterRes.error });
    }

    const query = {};
    if (dateFilterRes.filter) query.date = dateFilterRes.filter;
    if (empFilterRes.filter) query.employeeId = empFilterRes.filter;

    const today = getTodayIST();
    const weekRange = getWeekRange(today);
    const monthRange = getMonthRange(month && isValidMonth(month) ? month : getCurrentMonthIST());

    const [sales, todayTotals, weekTotals, monthTotals] = await Promise.all([
      DailySales.find(query)
        .sort({ date: -1 })
        .populate('employeeId', 'name username'),
      DailySales.aggregate([
        { $match: { date: today } },
        { $group: { _id: null, qr: { $sum: '$qrAmount' }, cash: { $sum: '$cashAmount' }, total: { $sum: '$totalAmount' } } },
      ]),
      DailySales.aggregate([
        { $match: { date: { $gte: weekRange.startDate, $lte: weekRange.endDate } } },
        { $group: { _id: null, qr: { $sum: '$qrAmount' }, cash: { $sum: '$cashAmount' }, total: { $sum: '$totalAmount' } } },
      ]),
      DailySales.aggregate([
        { $match: { date: { $gte: monthRange.startDate, $lte: monthRange.endDate } } },
        { $group: { _id: null, qr: { $sum: '$qrAmount' }, cash: { $sum: '$cashAmount' }, total: { $sum: '$totalAmount' } } },
      ]),
    ]);

    const filteredTotals = sales.reduce(
      (acc, row) => {
        acc.qrSales += row.qrAmount;
        acc.cashSales += row.cashAmount;
        acc.totalSales += row.totalAmount;
        return acc;
      },
      { qrSales: 0, cashSales: 0, totalSales: 0 }
    );

    return res.status(200).json({
      sales: sales.map(formatSaleDoc),
      totals: {
        qrSales: roundCurrency(filteredTotals.qrSales),
        cashSales: roundCurrency(filteredTotals.cashSales),
        totalSales: roundCurrency(filteredTotals.totalSales),
        count: sales.length,
      },
      periodTotals: {
        daily: {
          label: formatDateDisplay(today),
          qrSales: roundCurrency(todayTotals[0]?.qr || 0),
          cashSales: roundCurrency(todayTotals[0]?.cash || 0),
          totalSales: roundCurrency(todayTotals[0]?.total || 0),
        },
        weekly: {
          label: `${formatDateDisplay(weekRange.startDate)} – ${formatDateDisplay(weekRange.endDate)}`,
          qrSales: roundCurrency(weekTotals[0]?.qr || 0),
          cashSales: roundCurrency(weekTotals[0]?.cash || 0),
          totalSales: roundCurrency(weekTotals[0]?.total || 0),
        },
        monthly: {
          label: month && isValidMonth(month) ? month : getCurrentMonthIST(),
          qrSales: roundCurrency(monthTotals[0]?.qr || 0),
          cashSales: roundCurrency(monthTotals[0]?.cash || 0),
          totalSales: roundCurrency(monthTotals[0]?.total || 0),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/expenses
 * Read-only expenses overview with date, month, range, and employee filters.
 */
async function getExpensesOverview(req, res, next) {
  try {
    const { date, month, startDate, endDate, employeeId } = req.query;

    const dateFilterRes = buildDateFilter({ date, month, startDate, endDate });
    if (dateFilterRes.error) {
      return res.status(400).json({ message: dateFilterRes.error });
    }
    const empFilterRes = buildEmployeeFilter(employeeId);
    if (empFilterRes.error) {
      return res.status(400).json({ message: empFilterRes.error });
    }

    const query = {};
    if (dateFilterRes.filter) query.date = dateFilterRes.filter;
    if (empFilterRes.filter) query.employeeId = empFilterRes.filter;

    const expenses = await Expense.find(query)
      .sort({ date: -1, createdAt: -1 })
      .populate('employeeId', 'name username');

    const totalExpenses = roundCurrency(
      expenses.reduce((sum, item) => sum + item.amount, 0)
    );

    return res.status(200).json({
      expenses: expenses.map(formatExpenseDoc),
      totals: {
        totalExpenses,
        count: expenses.length,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/employees
 * Read-only list of employee accounts for filtering and employee-wise views.
 */
async function getEmployees(_req, res, next) {
  try {
    const employees = await User.find({ role: 'employee' })
      .select('name username createdAt')
      .sort({ name: 1 });

    return res.status(200).json({
      employees: employees.map((emp) => ({
        id: emp._id,
        name: emp.name,
        username: emp.username,
        createdAt: emp.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Shared report generator used by both JSON report API and CSV export.
 */
async function generateReportData(queryParams) {
  const type = String(queryParams.type || 'daily').toLowerCase();
  const validTypes = ['daily', 'weekly', 'monthly', 'qr', 'cash', 'expense', 'net-balance'];
  if (!validTypes.includes(type)) {
    return { error: `Invalid report type. Allowed: ${validTypes.join(', ')}` };
  }

  const today = getTodayIST();
  let startDate;
  let endDate;
  let periodLabel;

  if (queryParams.startDate && queryParams.endDate) {
    startDate = normalizeDateInput(queryParams.startDate);
    endDate = normalizeDateInput(queryParams.endDate);
    if (!startDate || !endDate || startDate > endDate) {
      return { error: 'Invalid date range provided.' };
    }
    periodLabel = `${formatDateDisplay(startDate)} to ${formatDateDisplay(endDate)}`;
  } else if (type === 'daily') {
    const d = queryParams.date ? normalizeDateInput(queryParams.date) : today;
    if (!d) return { error: 'Invalid date. Use YYYY-MM-DD or DD-MM-YYYY.' };
    startDate = d;
    endDate = d;
    periodLabel = formatDateDisplay(d);
  } else if (type === 'weekly') {
    const anchor = queryParams.date ? normalizeDateInput(queryParams.date) : today;
    if (!anchor) return { error: 'Invalid date. Use YYYY-MM-DD or DD-MM-YYYY.' };
    const range = getWeekRange(anchor);
    startDate = range.startDate;
    endDate = range.endDate;
    periodLabel = `${formatDateDisplay(startDate)} to ${formatDateDisplay(endDate)}`;
  } else {
    const m = queryParams.month && isValidMonth(queryParams.month)
      ? queryParams.month
      : getCurrentMonthIST();
    if (queryParams.month && !isValidMonth(queryParams.month)) {
      return { error: 'Invalid month. Use YYYY-MM.' };
    }
    const range = getMonthRange(m);
    startDate = range.startDate;
    endDate = range.endDate;
    periodLabel = m;
  }

  const dateCond = { $gte: startDate, $lte: endDate };
  const [salesDocs, expenseDocs] = await Promise.all([
    DailySales.find({ date: dateCond })
      .sort({ date: -1 })
      .populate('employeeId', 'name username'),
    Expense.find({ date: dateCond })
      .sort({ date: -1, createdAt: -1 })
      .populate('employeeId', 'name username'),
  ]);

  const totalQR = roundCurrency(salesDocs.reduce((s, r) => s + r.qrAmount, 0));
  const totalCash = roundCurrency(salesDocs.reduce((s, r) => s + r.cashAmount, 0));
  const totalSales = roundCurrency(totalQR + totalCash);
  const totalExpenses = roundCurrency(expenseDocs.reduce((s, r) => s + r.amount, 0));
  const netBalance = roundCurrency(totalSales - totalExpenses);

  const summary = {
    totalQR,
    totalCash,
    totalSales,
    totalExpenses,
    netBalance,
    salesDaysCount: salesDocs.length,
    expenseCount: expenseDocs.length,
  };

  if (type === 'qr') {
    return {
      type,
      title: 'QR Collection Report',
      periodLabel,
      startDate,
      endDate,
      summary,
      columns: ['Date', 'Funzone QR (₹)', 'Train QR (₹)', 'Total QR (₹)', 'Manager'],
      rows: salesDocs.map((d) => {
        const fz =
          typeof d.funzoneQrAmount === 'number' && Number.isFinite(d.funzoneQrAmount)
            ? roundCurrency(d.funzoneQrAmount)
            : roundCurrency(d.qrAmount);
        const tr =
          typeof d.trainQrAmount === 'number' && Number.isFinite(d.trainQrAmount)
            ? roundCurrency(d.trainQrAmount)
            : 0;
        return [
          formatDateDisplay(d.date),
          fz,
          tr,
          roundCurrency(d.qrAmount),
          d.employeeId?.name || 'Unknown',
        ];
      }),
    };
  }

  if (type === 'cash') {
    return {
      type,
      title: 'Cash Collection Report',
      periodLabel,
      startDate,
      endDate,
      summary,
      columns: ['Date', 'Cash Sales (₹)', 'Manager'],
      rows: salesDocs.map((d) => [
        formatDateDisplay(d.date),
        roundCurrency(d.cashAmount),
        d.employeeId?.name || 'Unknown',
      ]),
    };
  }

  if (type === 'expense') {
    return {
      type,
      title: 'Expense Report',
      periodLabel,
      startDate,
      endDate,
      summary,
      columns: ['Date', 'Expense Item', 'Amount (₹)', 'Manager'],
      rows: expenseDocs.map((d) => [
        formatDateDisplay(d.date),
        d.itemName,
        roundCurrency(d.amount),
        d.employeeId?.name || 'Unknown',
      ]),
    };
  }

  // Combine by date for daily, weekly, monthly, net-balance reports
  const byDate = new Map();
  for (const s of salesDocs) {
    byDate.set(s.date, {
      date: s.date,
      qr: roundCurrency(s.qrAmount),
      cash: roundCurrency(s.cashAmount),
      totalSales: roundCurrency(s.totalAmount),
      expenses: 0,
      salesEmployee: s.employeeId?.name || 'Unknown',
    });
  }
  for (const e of expenseDocs) {
    const existing = byDate.get(e.date) || {
      date: e.date,
      qr: 0,
      cash: 0,
      totalSales: 0,
      expenses: 0,
      salesEmployee: '-',
    };
    existing.expenses = roundCurrency(existing.expenses + e.amount);
    byDate.set(e.date, existing);
  }

  const combinedRows = Array.from(byDate.values()).sort((a, b) => (a.date < b.date ? 1 : -1));

  const titleMap = {
    daily: 'Daily Report',
    weekly: 'Weekly Report',
    monthly: 'Monthly Report',
    'net-balance': 'Net Balance Report',
  };

  if (type === 'daily') {
    const dailyCashBalance = await getDailyBalanceForDate(startDate);
    return {
      type,
      title: titleMap[type],
      periodLabel,
      startDate,
      endDate,
      summary: {
        ...summary,
        hasData: dailyCashBalance.hasData,
        funzoneQrAmount: dailyCashBalance.funzoneQrAmount,
        trainQrAmount: dailyCashBalance.trainQrAmount,
        openingBalance: dailyCashBalance.openingBalance,
        shopRentCash: dailyCashBalance.shopRentCash,
        totalCashIn: dailyCashBalance.totalCashIn,
        availableCash: dailyCashBalance.availableCash,
        closingBalance: dailyCashBalance.closingBalance,
      },
      columns: [
        'Date',
        'Opening Balance (₹)',
        'Funzone Cash + Train Cash (₹)',
        'Shop Rent Cash (₹)',
        'Total Cash In (₹)',
        'Available Cash (₹)',
        'Expenses (₹)',
        'Closing Cash Balance (₹)',
        'Funzone QR (₹)',
        'Train QR (₹)',
        'Total QR - Online Only (₹)',
        'Total Funzone Sales (₹)',
        'Sales Manager',
      ],
      rows: [
        [
          formatDateDisplay(startDate),
          dailyCashBalance.openingBalance,
          dailyCashBalance.cashAmount,
          dailyCashBalance.shopRentCash,
          dailyCashBalance.totalCashIn,
          dailyCashBalance.availableCash,
          dailyCashBalance.totalExpenses,
          dailyCashBalance.closingBalance,
          dailyCashBalance.funzoneQrAmount,
          dailyCashBalance.trainQrAmount,
          dailyCashBalance.qrAmount,
          dailyCashBalance.totalSales,
          combinedRows[0]?.salesEmployee || '-',
        ],
      ],
    };
  }

  return {
    type,
    title: titleMap[type],
    periodLabel,
    startDate,
    endDate,
    summary,
    columns: ['Date', 'QR Sales (₹)', 'Cash Sales (₹)', 'Total Sales (₹)', 'Expenses (₹)', 'Net Balance (₹)', 'Sales Manager'],
    rows: combinedRows.map((r) => [
      formatDateDisplay(r.date),
      r.qr,
      r.cash,
      r.totalSales,
      r.expenses,
      roundCurrency(r.totalSales - r.expenses),
      r.salesEmployee,
    ]),
  };
}

/**
 * GET /api/admin/reports
 */
async function getReport(req, res, next) {
  try {
    const report = await generateReportData(req.query);
    if (report.error) {
      return res.status(400).json({ message: report.error });
    }
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/reports/export
 * Downloads report as an RFC-4180 CSV file with UTF-8 BOM.
 */
async function exportReportCSV(req, res, next) {
  try {
    const report = await generateReportData(req.query);
    if (report.error) {
      return res.status(400).json({ message: report.error });
    }

    const totalRow =
      report.type === 'qr'
        ? [
            'TOTAL',
            report.rows.reduce((s, r) => s + Number(r[1] || 0), 0),
            report.rows.reduce((s, r) => s + Number(r[2] || 0), 0),
            report.summary.totalQR,
            '',
          ]
        : report.type === 'cash'
        ? ['TOTAL', report.summary.totalCash, '']
        : report.type === 'expense'
        ? ['TOTAL', '', report.summary.totalExpenses, '']
        : report.type === 'daily'
        ? [
            'TOTAL',
            report.summary.openingBalance,
            report.summary.totalCash,
            report.summary.shopRentCash,
            report.summary.totalCashIn,
            report.summary.availableCash,
            report.summary.totalExpenses,
            report.summary.closingBalance,
            report.summary.funzoneQrAmount,
            report.summary.trainQrAmount,
            report.summary.totalQR,
            report.summary.totalSales,
            '',
          ]
        : [
            'TOTAL',
            report.summary.totalQR,
            report.summary.totalCash,
            report.summary.totalSales,
            report.summary.totalExpenses,
            report.summary.netBalance,
            '',
          ];

    const csv = buildCSV(report.columns, [...report.rows, totalRow]);
    const safeFilename = `ethree-${report.type}-report-${report.startDate}-to-${report.endDate}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSummary,
  getSalesOverview,
  getExpensesOverview,
  getEmployees,
  getReport,
  exportReportCSV,
};
