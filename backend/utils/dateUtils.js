const TIMEZONE = 'Asia/Kolkata';

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Returns today's calendar date in Asia/Kolkata as YYYY-MM-DD.
 */
function getTodayIST() {
  const parts = isoDateFormatter.formatToParts(new Date());
  const year = parts.find((p) => p.type === 'year').value;
  const month = parts.find((p) => p.type === 'month').value;
  const day = parts.find((p) => p.type === 'day').value;
  return `${year}-${month}-${day}`;
}

/**
 * Returns current month in Asia/Kolkata as YYYY-MM.
 */
function getCurrentMonthIST() {
  return getTodayIST().slice(0, 7);
}

/**
 * Validates YYYY-MM-DD calendar date format and checks that it is a real date.
 */
function isValidISODate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates YYYY-MM format.
 */
function isValidMonth(monthStr) {
  if (typeof monthStr !== 'string' || !/^\d{4}-\d{2}$/.test(monthStr)) {
    return false;
  }
  const month = Number(monthStr.split('-')[1]);
  return month >= 1 && month <= 12;
}

/**
 * Converts YYYY-MM-DD to DD-MM-YYYY for Indian display format.
 */
function formatDateDisplay(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
  const [year, month, day] = isoDate.split('-');
  return `${day}-${month}-${year}`;
}

/**
 * Converts DD-MM-YYYY or YYYY-MM-DD safely to YYYY-MM-DD.
 * Returns null if invalid.
 */
function normalizeDateInput(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidISODate(trimmed) ? trimmed : null;
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split('-');
    const iso = `${y}-${m}-${d}`;
    return isValidISODate(iso) ? iso : null;
  }
  return null;
}

/**
 * Adds/subtracts days from a YYYY-MM-DD string.
 */
function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns { startDate, endDate } for the ISO week (Monday-Sunday) containing isoDate.
 */
function getWeekRange(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const startDate = addDays(isoDate, diffToMonday);
  const endDate = addDays(startDate, 6);
  return { startDate, endDate };
}

/**
 * Returns { startDate, endDate } for a YYYY-MM month string.
 */
function getMonthRange(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

/**
 * Builds a MongoDB date filter object from query parameters.
 */
function buildDateFilter({ date, month, startDate, endDate }) {
  if (date) {
    const normalized = normalizeDateInput(date);
    if (!normalized) return { error: 'Invalid date filter. Use YYYY-MM-DD or DD-MM-YYYY.' };
    return { filter: normalized };
  }
  if (month) {
    if (!isValidMonth(month)) return { error: 'Invalid month filter. Use YYYY-MM.' };
    const range = getMonthRange(month);
    return { filter: { $gte: range.startDate, $lte: range.endDate } };
  }
  if (startDate || endDate) {
    const cond = {};
    if (startDate) {
      const s = normalizeDateInput(startDate);
      if (!s) return { error: 'Invalid startDate. Use YYYY-MM-DD or DD-MM-YYYY.' };
      cond.$gte = s;
    }
    if (endDate) {
      const e = normalizeDateInput(endDate);
      if (!e) return { error: 'Invalid endDate. Use YYYY-MM-DD or DD-MM-YYYY.' };
      cond.$lte = e;
    }
    if (cond.$gte && cond.$lte && cond.$gte > cond.$lte) {
      return { error: 'startDate cannot be after endDate.' };
    }
    return { filter: cond };
  }
  return { filter: null };
}

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

module.exports = {
  TIMEZONE,
  getTodayIST,
  getCurrentMonthIST,
  isValidISODate,
  isValidMonth,
  formatDateDisplay,
  normalizeDateInput,
  addDays,
  getWeekRange,
  getMonthRange,
  buildDateFilter,
  roundCurrency,
};
