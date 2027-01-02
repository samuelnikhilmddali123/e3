const TIMEZONE = 'Asia/Kolkata';
const BUSINESS_DAY_CUTOFF_HOUR = 3; // Business day rolls over at 03:00 AM IST

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const istDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatISTCalendarDate(date = new Date()) {
  const parts = isoDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year').value;
  const month = parts.find((p) => p.type === 'month').value;
  const day = parts.find((p) => p.type === 'day').value;
  return `${year}-${month}-${day}`;
}

function getISTClockParts(date = new Date()) {
  const parts = istDateTimeFormatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  let hour = Number(get('hour'));
  if (hour === 24) hour = 0;
  return {
    calendarIso: `${get('year')}-${get('month')}-${get('day')}`,
    hour,
    minute: Number(get('minute')),
    second: Number(get('second')),
  };
}

/**
 * Returns the active business date in Asia/Kolkata as YYYY-MM-DD.
 * Between 00:00 and 02:59:59 IST, the business date stays on the previous
 * calendar day so late-night closing records can still be entered until 3:00 AM IST.
 */
function getTodayIST(now = new Date()) {
  const shifted = new Date(now.getTime() - BUSINESS_DAY_CUTOFF_HOUR * 60 * 60 * 1000);
  return formatISTCalendarDate(shifted);
}

/**
 * Returns server business date & grace-window metadata (00:00–03:00 AM IST).
 */
function getServerDateInfo(now = new Date()) {
  const businessIso = getTodayIST(now);
  const clock = getISTClockParts(now);
  const isGracePeriod = clock.hour < BUSINESS_DAY_CUTOFF_HOUR;
  const cutoffAtMs = isGracePeriod
    ? Date.parse(`${clock.calendarIso}T0${BUSINESS_DAY_CUTOFF_HOUR}:00:00.000+05:30`)
    : null;
  const remainingMs = isGracePeriod ? Math.max(0, cutoffAtMs - now.getTime()) : 0;

  return {
    iso: businessIso,
    display: formatDateDisplay(businessIso),
    calendarIso: clock.calendarIso,
    calendarDisplay: formatDateDisplay(clock.calendarIso),
    isGracePeriod,
    cutoffHourIST: BUSINESS_DAY_CUTOFF_HOUR,
    cutoffIso: cutoffAtMs ? new Date(cutoffAtMs).toISOString() : null,
    remainingMs,
    serverNowIso: now.toISOString(),
    timezone: TIMEZONE,
  };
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
  BUSINESS_DAY_CUTOFF_HOUR,
  getTodayIST,
  getServerDateInfo,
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
