import React, { useEffect, useState, useCallback } from 'react';
import { Plus, CalendarDays, User, Pencil, Save, X, Store } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import GraceWindowBanner from '../components/GraceWindowBanner';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeShopRentPage() {
  const { user, serverDate: authServerDate, refreshAuth } = useAuth();
  const [rentData, setRentData] = useState({ displayDate: '', totalShopRent: 0, shopRents: [] });
  const [salesState, setSalesState] = useState(null);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [loading, setLoading] = useState(true);
  const [shopName, setShopName] = useState('');
  const [amount, setAmount] = useState('');
  const [editingRent, setEditingRent] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rentRes, salesRes, expRes] = await Promise.all([
        api.get('/shop-rents/today'),
        api.get('/sales/today'),
        api.get('/expenses/today'),
      ]);
      setRentData(rentRes.data);
      setSalesState(salesRes.data);
      setTotalExpenses(Number(expRes.data?.totalExpenses || 0));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load today\'s shop rent entries.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRollover = useCallback(() => {
    refreshAuth();
    loadData();
  }, [refreshAuth, loadData]);

  const effectiveServerDate = rentData?.serverDate || salesState?.serverDate || authServerDate;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = shopName.trim();
    if (trimmedName.length < 2) {
      setError('Please enter a shop name (at least 2 characters).');
      return;
    }

    const numAmount = Number(amount);
    if (amount === '' || !Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Please enter a valid rent cash amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingRent) {
        const { data } = await api.put(`/shop-rents/${editingRent.id}`, {
          shopName: trimmedName,
          amount: numAmount,
        });
        setSuccess(`Shop rent updated: ${data.shopRent.shopName} (${formatINR(data.shopRent.amount)})`);
        setEditingRent(null);
      } else {
        const { data } = await api.post('/shop-rents', {
          date: rentData.date,
          shopName: trimmedName,
          amount: numAmount,
        });
        setSuccess(`Shop rent added: ${data.shopRent.shopName} (${formatINR(data.shopRent.amount)})`);
      }
      setShopName('');
      setAmount('');
      await loadData();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          editingRent ? 'Failed to update shop rent.' : 'Failed to add shop rent.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (rent) => {
    setError('');
    setSuccess('');
    setEditingRent(rent);
    setShopName(rent.shopName);
    setAmount(String(rent.amount));
  };

  const cancelEdit = () => {
    setEditingRent(null);
    setShopName('');
    setAmount('');
    setError('');
  };

  const pendingAmountNum = amount === '' ? 0 : Number(amount);
  const validPendingAmount =
    Number.isFinite(pendingAmountNum) && pendingAmountNum > 0 ? pendingAmountNum : 0;
  const liveTotalRent = editingRent
    ? Math.max(0, Number(rentData.totalShopRent || 0) - Number(editingRent.amount || 0) + validPendingAmount)
    : Number(rentData.totalShopRent || 0) + validPendingAmount;

  return (
    <AppLayout
      title="Shop Rent (Cash)"
      subtitle="Record cash rent paid by ETHREE shopkeepers — added directly to physical cash"
    >
      <GraceWindowBanner
        serverDate={effectiveServerDate}
        hasSales={Boolean(salesState?.sale)}
        onRollover={handleRollover}
      />
      <div className="split-grid">
        {/* Entry Form */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                {editingRent ? "Edit Today's Shop Rent" : 'Add Shop Rent (Cash)'}
              </h2>
              <p className="card-subtitle">
                {editingRent
                  ? "Updating today's entry — past dates remain read-only"
                  : 'Multiple shop rent entries per day are allowed'}
              </p>
            </div>
            {editingRent && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={cancelEdit}
                disabled={submitting}
              >
                <X size={14} />
                Cancel
              </button>
            )}
          </div>
          <div className="card-body">
            <AlertMessage type="success" message={success} />
            <AlertMessage type="danger" message={error} />

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-grid" style={{ marginBottom: 16 }}>
                <div className="form-group">
                  <label className="form-label">
                    <CalendarDays size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    Date (Locked)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={rentData.displayDate || ''}
                    readOnly
                    disabled
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <User size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    Manager
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={user?.name || ''}
                    readOnly
                    disabled
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="shop-name" className="form-label">
                  <Store size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Shop Name
                </label>
                <input
                  id="shop-name"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Shop 1 - Tea Stall"
                  maxLength={120}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="rent-amount" className="form-label">
                  Amount in Cash (₹)
                </label>
                <input
                  id="rent-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  className="form-control"
                  placeholder="e.g. 2000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={submitting}
                  required
                />
                <span className="form-hint">
                  Added to physical cash balance: Funzone Cash + Shop Rent Cash = Total Cash Received.
                </span>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting}
              >
                {editingRent ? <Save size={16} /> : <Plus size={16} />}
                {submitting
                  ? 'Saving...'
                  : editingRent
                  ? 'SAVE CHANGES'
                  : 'ADD SHOP RENT'}
              </button>
            </form>
          </div>
        </div>

        {/* Today's Shop Rent List */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Today&apos;s Shop Rent Collected</h2>
              <p className="card-subtitle">
                {rentData.shopRents.length}{' '}
                {rentData.shopRents.length === 1 ? 'shop' : 'shops'} &bull; Total:{' '}
                <strong>{formatINR(rentData.totalShopRent)}</strong>
              </p>
            </div>
          </div>

          {loading ? (
            <div className="card-body" style={{ textAlign: 'center', padding: 36 }}>
              <div className="spinner" style={{ margin: '0 auto 10px' }} />
              <span>Loading shop rents...</span>
            </div>
          ) : rentData.shopRents.length === 0 ? (
            <div className="empty-state">
              <p>No shop rent cash collected yet for today.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Shop Name</th>
                    <th className="num">Cash Amount</th>
                    <th>Manager</th>
                    <th>Time</th>
                    <th style={{ width: 90 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rentData.shopRents.map((rent) => (
                    <tr
                      key={rent.id}
                      style={editingRent?.id === rent.id ? { background: '#eff6ff' } : undefined}
                    >
                      <td>{rent.shopName}</td>
                      <td className="num">{formatINR(rent.amount)}</td>
                      <td>{rent.employee?.name || '—'}</td>
                      <td style={{ color: '#64748b' }}>{formatTimeIST(rent.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => startEdit(rent)}
                          disabled={submitting}
                        >
                          <Pencil size={12} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total Shop Rent (Cash)</td>
                    <td className="num">{formatINR(rentData.totalShopRent)}</td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>

      {!loading && (
        <div style={{ marginTop: 20 }}>
          <DailyCashSummary
            title="Today's Daily Cash Balance Summary"
            subtitle={
              validPendingAmount > 0
                ? editingRent
                  ? 'Live preview including your edited shop rent amount'
                  : 'Live preview including the shop rent amount you are entering'
                : 'Updates automatically whenever sales, shop rent, or expenses change'
            }
            openingBalance={salesState?.cashBalance?.openingBalance ?? 0}
            cashAmount={salesState?.sale?.cashAmount ?? 0}
            qrAmount={salesState?.sale?.qrAmount ?? 0}
            funzoneQrAmount={salesState?.sale ? (salesState.sale.funzoneQrAmount ?? salesState.sale.qrAmount) : 0}
            trainQrAmount={salesState?.sale?.trainQrAmount ?? 0}
            shopRentCash={liveTotalRent}
            totalExpenses={totalExpenses}
            previousDayClosingBalance={salesState?.cashBalance?.previousDayClosingBalance}
            hasData={
              Boolean(salesState?.sale) ||
              rentData.shopRents.length > 0 ||
              totalExpenses > 0 ||
              validPendingAmount > 0
            }
          />
        </div>
      )}
    </AppLayout>
  );
}
