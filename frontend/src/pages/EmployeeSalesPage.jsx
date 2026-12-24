import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, QrCode, Banknote, CalendarDays, Pencil, Save, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeSalesPage() {
  const [todayState, setTodayState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrAmount, setQrAmount] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchToday = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/sales/today');
      setTodayState(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to check today\'s sales status.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  const parsedQR = qrAmount === '' ? 0 : Number(qrAmount);
  const parsedCash = cashAmount === '' ? 0 : Number(cashAmount);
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

    const qrNum = Number(qrAmount);
    const cashNum = Number(cashAmount);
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
      const { data } = editing
        ? await api.put('/sales/today', { qrAmount: qrNum, cashAmount: cashNum })
        : await api.post('/sales', { qrAmount: qrNum, cashAmount: cashNum });
      setSuccess(
        data.message ||
          (editing ? "Today's Funzone sales updated successfully." : 'Funzone sales submitted successfully.')
      );
      setTodayState({
        date: data.sale.date,
        displayDate: data.sale.displayDate,
        submitted: true,
        sale: data.sale,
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

  const startEdit = () => {
    if (!sale) return;
    setError('');
    setSuccess('');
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
      <div style={{ maxWidth: 700 }}>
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
                  <span className="stat-label">QR Sales</span>
                  <div className="stat-value">{formatINR(sale.qrAmount)}</div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Cash Sales</span>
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

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="qr-amount" className="form-label">
                      <QrCode size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      QR Sales Amount (₹)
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
                      Cash Sales Amount (₹)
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
      </div>
    </AppLayout>
  );
}
