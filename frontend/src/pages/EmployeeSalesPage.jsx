import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, QrCode, Banknote, CalendarDays, Pencil, Save, X, Wallet } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeSalesPage() {
  const [todayState, setTodayState] = useState(null);
  const [todayExpenses, setTodayExpenses] = useState(0);
  const [todayShopRent, setTodayShopRent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [openingBalance, setOpeningBalance] = useState('');
  const [qrAmount, setQrAmount] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchToday = useCallback(async () => {
    setLoading(true);
    try {
      const [salesRes, expRes, rentRes] = await Promise.all([
        api.get('/sales/today'),
        api.get('/expenses/today'),
        api.get('/shop-rents/today'),
      ]);
      const data = salesRes.data;
      setTodayState(data);
      setTodayExpenses(Number(expRes.data?.totalExpenses || 0));
      setTodayShopRent(Number(rentRes.data?.totalShopRent || 0));
      if (!data.sale) {
        const carry = data.cashBalance?.previousDayClosingBalance;
        setOpeningBalance(
          typeof carry === 'number' && Number.isFinite(carry) ? String(carry) : '0'
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to check today\'s sales status.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  const parsedOpening = openingBalance === '' ? 0 : Number(openingBalance);
  const parsedQR = qrAmount === '' ? 0 : Number(qrAmount);
  const parsedCash = cashAmount === '' ? 0 : Number(cashAmount);
  const safeOpening = Number.isFinite(parsedOpening) ? parsedOpening : 0;
  const safeQR = Number.isFinite(parsedQR) && parsedQR >= 0 ? parsedQR : 0;
  const safeCash = Number.isFinite(parsedCash) && parsedCash >= 0 ? parsedCash : 0;
  const totalPreview = Math.round((safeQR + safeCash + Number.EPSILON) * 100) / 100;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (qrAmount === '' || cashAmount === '') {
      setError('Please enter both QR sales amount and Cash sales amount (enter 0 if none).');
      return;
    }

    const openingNum = openingBalance === '' ? 0 : Number(openingBalance);
    const qrNum = Number(qrAmount);
    const cashNum = Number(cashAmount);
    if (!Number.isFinite(openingNum)) {
      setError('Opening balance must be a valid number.');
      return;
    }
    if (!Number.isFinite(qrNum) || qrNum < 0) {
      setError('QR sales amount must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(cashNum) || cashNum < 0) {
      setError('Cash sales amount must be a valid non-negative number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        openingBalance: openingNum,
        qrAmount: qrNum,
        cashAmount: cashNum,
      };
      const { data } = editing
        ? await api.put('/sales/today', payload)
        : await api.post('/sales', payload);
      setSuccess(
        data.message ||
          (editing ? "Today's Funzone sales updated successfully." : 'Funzone sales submitted successfully.')
      );
      setTodayState({
        date: data.sale.date,
        displayDate: data.sale.displayDate,
        submitted: true,
        sale: data.sale,
        cashBalance: data.cashBalance,
      });
      setEditing(false);
      setQrAmount('');
      setCashAmount('');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to submit sales.');
      setError(msg);
      if (err?.response?.status === 409 && err?.response?.data?.existingSale) {
        setTodayState((prev) => ({
          ...prev,
          submitted: true,
          sale: err.response.data.existingSale,
        }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const sale = todayState?.sale || null;
  const cashBalance = todayState?.cashBalance || null;

  const startEdit = () => {
    if (!sale) return;
    setError('');
    setSuccess('');
    const currentOpening =
      typeof cashBalance?.openingBalance === 'number'
        ? cashBalance.openingBalance
        : typeof sale.openingBalance === 'number'
        ? sale.openingBalance
        : 0;
    setOpeningBalance(String(currentOpening));
    setQrAmount(String(sale.qrAmount));
    setCashAmount(String(sale.cashAmount));
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setQrAmount('');
    setCashAmount('');
    setError('');
  };

  return (
    <AppLayout
      title="Funzone Sales"
      subtitle="Submit today's QR & Cash collections (one submission per day)"
    >
      <div style={{ maxWidth: 820 }}>
        <AlertMessage type="success" message={success} />
        <AlertMessage type="danger" message={error} />

        {loading ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
              <div className="spinner" style={{ margin: '0 auto 10px' }} />
              <span>Checking today&apos;s sales status...</span>
            </div>
          </div>
        ) : sale && !editing ? (
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Today&apos;s Funzone Sales</h2>
                <p className="card-subtitle">
                  You can edit today&apos;s sales record anytime today. Previous dates are read-only.
                </p>
              </div>
              <button type="button" className="btn btn-primary" onClick={startEdit}>
                <Pencil size={14} />
                Edit Today&apos;s Sales
              </button>
            </div>
            <div className="card-body">
              <div className="alert alert-success">
                <CheckCircle2 size={18} />
                <span>
                  Submitted by <strong>{sale.employee?.name || 'Employee'}</strong> on{' '}
                  <strong>{sale.displayDate}</strong> at {formatTimeIST(sale.createdAt)}.
                </span>
              </div>

              <div className="stats-grid" style={{ marginBottom: 0 }}>
                <div className="stat-card">
                  <span className="stat-label">Date</span>
                  <div className="stat-value" style={{ fontSize: 20 }}>
                    {sale.displayDate}
                  </div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Funzone QR + Train QR</span>
                  <div className="stat-value">{formatINR(sale.qrAmount)}</div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Funzone Cash + Train Cash</span>
                  <div className="stat-value">{formatINR(sale.cashAmount)}</div>
                </div>
                <div className="stat-card highlight">
                  <span className="stat-label">Total Sales</span>
                  <div className="stat-value">{formatINR(sale.totalAmount)}</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  {editing ? "Edit Today's Funzone Sales" : "Add Today's Funzone Sales"}
                </h2>
                <p className="card-subtitle">
                  Date is locked to today. Only today&apos;s record can be edited; past records are read-only.
                </p>
              </div>
              {editing && (
                <button type="button" className="btn btn-secondary" onClick={cancelEdit} disabled={submitting}>
                  <X size={14} />
                  Cancel
                </button>
              )}
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit} noValidate>
                <div className="form-group">
                  <label htmlFor="sales-date" className="form-label">
                    <CalendarDays size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Date (Locked to Today)
                  </label>
                  <input
                    id="sales-date"
                    type="text"
                    className="form-control"
                    value={todayState?.displayDate || ''}
                    readOnly
                    disabled
                  />
                  <span className="form-hint">
                    Timezone: Asia/Kolkata (IST). Date modification is not permitted.
                  </span>
                </div>

                <div className="form-group">
                  <label htmlFor="opening-balance" className="form-label">
                    <Wallet size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Opening Balance (₹)
                  </label>
                  <input
                    id="opening-balance"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="e.g. 1000"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    disabled={submitting}
                  />
                  <span className="form-hint">
                    Cash carried forward from the previous day
                    {typeof cashBalance?.previousDayClosingBalance === 'number'
                      ? ` (auto-filled: ${formatINR(cashBalance.previousDayClosingBalance)})`
                      : ''}.
                  </span>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="qr-amount" className="form-label">
                      <QrCode size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Funzone QR + Train QR (₹)
                    </label>
                    <input
                      id="qr-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      className="form-control"
                      placeholder="e.g. 5000"
                      value={qrAmount}
                      onChange={(e) => setQrAmount(e.target.value)}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="cash-amount" className="form-label">
                      <Banknote size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Funzone Cash + Train Cash (₹)
                    </label>
                    <input
                      id="cash-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      className="form-control"
                      placeholder="e.g. 2500"
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      disabled={submitting}
                      required
                    />
                  </div>
                </div>

                <div className="total-preview-box">
                  <div>
                    <div className="total-preview-label">Total Sales (QR + Cash)</div>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      {formatINR(safeQR)} + {formatINR(safeCash)}
                    </div>
                  </div>
                  <div className="total-preview-value">{formatINR(totalPreview)}</div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg btn-block"
                  disabled={submitting}
                >
                  {editing ? <Save size={16} /> : null}
                  {submitting
                    ? editing
                      ? 'Saving Changes...'
                      : 'Submitting...'
                    : editing
                    ? 'Save Changes'
                    : "Submit Today's Funzone Sales"}
                </button>
              </form>
            </div>
          </div>
        )}

        {!loading && (
          <DailyCashSummary
            title={editing || !sale ? 'Live Daily Cash Balance Summary' : "Today's Daily Cash Balance Summary"}
            subtitle={
              editing || !sale
                ? 'Updates automatically as you type Opening Balance, Cash, or QR'
                : 'Calculated from today\'s saved sales, opening balance & expenses'
            }
            openingBalance={
              editing || !sale
                ? safeOpening
                : (cashBalance?.openingBalance ?? sale.openingBalance ?? 0)
            }
            cashAmount={editing || !sale ? safeCash : sale.cashAmount}
            qrAmount={editing || !sale ? safeQR : sale.qrAmount}
            shopRentCash={todayShopRent}
            totalExpenses={todayExpenses}
            previousDayClosingBalance={cashBalance?.previousDayClosingBalance}
          />
        )}
      </div>
    </AppLayout>
  );
}
