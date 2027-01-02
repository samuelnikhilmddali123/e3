import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, QrCode, Banknote, CalendarDays, Pencil, Save, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import GraceWindowBanner from '../components/GraceWindowBanner';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeSalesPage() {
  const { serverDate: authServerDate, refreshAuth } = useAuth();
  const [todayState, setTodayState] = useState(null);
  const [todayExpenses, setTodayExpenses] = useState(0);
  const [todayShopRent, setTodayShopRent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [funzoneQrAmount, setFunzoneQrAmount] = useState('');
  const [trainQrAmount, setTrainQrAmount] = useState('');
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
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to check today\'s sales status.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  const handleRollover = useCallback(() => {
    refreshAuth();
    fetchToday();
  }, [refreshAuth, fetchToday]);

  const effectiveServerDate = todayState?.serverDate || authServerDate;

  const parsedFunzoneQR = funzoneQrAmount === '' ? 0 : Number(funzoneQrAmount);
  const parsedTrainQR = trainQrAmount === '' ? 0 : Number(trainQrAmount);
  const parsedCash = cashAmount === '' ? 0 : Number(cashAmount);
  const safeFunzoneQR = Number.isFinite(parsedFunzoneQR) && parsedFunzoneQR >= 0 ? parsedFunzoneQR : 0;
  const safeTrainQR = Number.isFinite(parsedTrainQR) && parsedTrainQR >= 0 ? parsedTrainQR : 0;
  const safeQR = Math.round((safeFunzoneQR + safeTrainQR + Number.EPSILON) * 100) / 100;
  const safeCash = Number.isFinite(parsedCash) && parsedCash >= 0 ? parsedCash : 0;
  const totalPreview = Math.round((safeQR + safeCash + Number.EPSILON) * 100) / 100;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (funzoneQrAmount === '' || trainQrAmount === '' || cashAmount === '') {
      setError('Please enter Funzone QR, Train QR, and Cash sales amounts (enter 0 if none).');
      return;
    }

    const fzQrNum = Number(funzoneQrAmount);
    const trQrNum = Number(trainQrAmount);
    const cashNum = Number(cashAmount);
    if (!Number.isFinite(fzQrNum) || fzQrNum < 0) {
      setError('Funzone QR amount must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(trQrNum) || trQrNum < 0) {
      setError('Train QR amount must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(cashNum) || cashNum < 0) {
      setError('Cash sales amount must be a valid non-negative number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date: todayState?.date,
        funzoneQrAmount: fzQrNum,
        trainQrAmount: trQrNum,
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
        serverDate: data.serverDate || todayState?.serverDate,
        submitted: true,
        sale: data.sale,
        cashBalance: data.cashBalance,
      });
      setEditing(false);
      setFunzoneQrAmount('');
      setTrainQrAmount('');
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
  const carriedOpeningBalance =
    typeof cashBalance?.openingBalance === 'number'
      ? cashBalance.openingBalance
      : typeof cashBalance?.previousDayClosingBalance === 'number'
      ? cashBalance.previousDayClosingBalance
      : typeof sale?.openingBalance === 'number'
      ? sale.openingBalance
      : 0;

  const startEdit = () => {
    if (!sale) return;
    setError('');
    setSuccess('');
    setFunzoneQrAmount(String(sale.funzoneQrAmount ?? sale.qrAmount ?? 0));
    setTrainQrAmount(String(sale.trainQrAmount ?? 0));
    setCashAmount(String(sale.cashAmount));
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setFunzoneQrAmount('');
    setTrainQrAmount('');
    setCashAmount('');
    setError('');
  };

  return (
    <AppLayout
      title="Funzone Sales"
      subtitle="Submit today's QR & Cash collections (one submission per day)"
    >
      <div style={{ maxWidth: 820 }}>
        <GraceWindowBanner
          serverDate={effectiveServerDate}
          hasSales={Boolean(sale)}
          onRollover={handleRollover}
        />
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
                  Submitted by <strong>{sale.employee?.name || 'Manager'}</strong> on{' '}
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
                  <span className="stat-label">Funzone QR</span>
                  <div className="stat-value">{formatINR(sale.funzoneQrAmount ?? sale.qrAmount)}</div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Train QR</span>
                  <div className="stat-value">{formatINR(sale.trainQrAmount ?? 0)}</div>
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

                <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
                  <div className="form-group">
                    <label htmlFor="funzone-qr-amount" className="form-label">
                      <QrCode size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Funzone QR (₹)
                    </label>
                    <input
                      id="funzone-qr-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      className="form-control"
                      placeholder="e.g. 3000"
                      value={funzoneQrAmount}
                      onChange={(e) => setFunzoneQrAmount(e.target.value)}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="train-qr-amount" className="form-label">
                      <QrCode size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Train QR (₹)
                    </label>
                    <input
                      id="train-qr-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      className="form-control"
                      placeholder="e.g. 2000"
                      value={trainQrAmount}
                      onChange={(e) => setTrainQrAmount(e.target.value)}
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
                      Funzone QR ({formatINR(safeFunzoneQR)}) + Train QR ({formatINR(safeTrainQR)}) + Cash ({formatINR(safeCash)})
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
                ? 'Updates automatically as you type Cash or QR'
                : 'Calculated from today\'s saved sales, opening balance & expenses'
            }
            openingBalance={carriedOpeningBalance}
            cashAmount={editing || !sale ? safeCash : sale.cashAmount}
            qrAmount={editing || !sale ? safeQR : sale.qrAmount}
            funzoneQrAmount={editing || !sale ? safeFunzoneQR : (sale.funzoneQrAmount ?? sale.qrAmount)}
            trainQrAmount={editing || !sale ? safeTrainQR : (sale.trainQrAmount ?? 0)}
            shopRentCash={todayShopRent}
            totalExpenses={todayExpenses}
            previousDayClosingBalance={cashBalance?.previousDayClosingBalance}
            hasData={
              Boolean(sale) ||
              todayExpenses > 0 ||
              todayShopRent > 0 ||
              funzoneQrAmount !== '' ||
              trainQrAmount !== '' ||
              cashAmount !== ''
            }
          />
        )}
      </div>
    </AppLayout>
  );
}
