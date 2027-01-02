import React, { useEffect, useState, useCallback } from 'react';
import { Plus, CalendarDays, User, Pencil, Save, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import GraceWindowBanner from '../components/GraceWindowBanner';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeExpensesPage() {
  const { user, serverDate: authServerDate, refreshAuth } = useAuth();
  const [expensesData, setExpensesData] = useState({ displayDate: '', totalExpenses: 0, expenses: [] });
  const [salesState, setSalesState] = useState(null);
  const [todayShopRent, setTodayShopRent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [editingExpense, setEditingExpense] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const [expRes, salesRes, rentRes] = await Promise.all([
        api.get('/expenses/today'),
        api.get('/sales/today'),
        api.get('/shop-rents/today'),
      ]);
      setExpensesData(expRes.data);
      setSalesState(salesRes.data);
      setTodayShopRent(Number(rentRes.data?.totalShopRent || 0));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load today\'s expenses.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleRollover = useCallback(() => {
    refreshAuth();
    loadExpenses();
  }, [refreshAuth, loadExpenses]);

  const effectiveServerDate = expensesData?.serverDate || salesState?.serverDate || authServerDate;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = itemName.trim();
    if (trimmedName.length < 2) {
      setError('Please enter an expense item name (at least 2 characters).');
      return;
    }

    const numAmount = Number(amount);
    if (amount === '' || !Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Please enter a valid expense amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingExpense) {
        const { data } = await api.put(`/expenses/${editingExpense.id}`, {
          itemName: trimmedName,
          amount: numAmount,
        });
        setSuccess(`Expense updated: ${data.expense.itemName} (${formatINR(data.expense.amount)})`);
        setEditingExpense(null);
      } else {
        const { data } = await api.post('/expenses', {
          date: expensesData.date,
          itemName: trimmedName,
          amount: numAmount,
        });
        setSuccess(`Expense added: ${data.expense.itemName} (${formatINR(data.expense.amount)})`);
      }
      setItemName('');
      setAmount('');
      await loadExpenses();
    } catch (err) {
      setError(getErrorMessage(err, editingExpense ? 'Failed to update expense.' : 'Failed to add expense.'));
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (exp) => {
    setError('');
    setSuccess('');
    setEditingExpense(exp);
    setItemName(exp.itemName);
    setAmount(String(exp.amount));
  };

  const cancelEdit = () => {
    setEditingExpense(null);
    setItemName('');
    setAmount('');
    setError('');
  };

  const pendingAmountNum = amount === '' ? 0 : Number(amount);
  const validPendingAmount =
    Number.isFinite(pendingAmountNum) && pendingAmountNum > 0 ? pendingAmountNum : 0;
  const liveTotalExpenses = editingExpense
    ? Math.max(0, Number(expensesData.totalExpenses || 0) - Number(editingExpense.amount || 0) + validPendingAmount)
    : Number(expensesData.totalExpenses || 0) + validPendingAmount;

  return (
    <AppLayout
      title="Expenses"
      subtitle="Add today's expenses — multiple entries per day are allowed"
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
              <h2 className="card-title">{editingExpense ? "Edit Today's Expense" : 'Add New Expense'}</h2>
              <p className="card-subtitle">
                {editingExpense
                  ? "Updating today's entry — past dates remain read-only"
                  : "Today's entries can be edited; past dates remain read-only"}
              </p>
            </div>
            {editingExpense && (
              <button type="button" className="btn btn-secondary" onClick={cancelEdit} disabled={submitting}>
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
                    value={expensesData.displayDate || ''}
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
                <label htmlFor="item-name" className="form-label">
                  Expense Item Name
                </label>
                <input
                  id="item-name"
                  type="text"
                  className="form-control"
                  placeholder=""
                  maxLength={120}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="expense-amount" className="form-label">
                  Amount (₹)
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  className="form-control"
                  placeholder="e.g. 500"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting}
              >
                {editingExpense ? <Save size={16} /> : <Plus size={16} />}
                {submitting
                  ? 'Saving...'
                  : editingExpense
                  ? 'SAVE CHANGES'
                  : 'ADD EXPENSE'}
              </button>
            </form>
          </div>
        </div>

        {/* Today's Expenses List */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Today&apos;s Expenses</h2>
              <p className="card-subtitle">
                {expensesData.expenses.length}{' '}
                {expensesData.expenses.length === 1 ? 'item' : 'items'} &bull; Total:{' '}
                <strong>{formatINR(expensesData.totalExpenses)}</strong>
              </p>
            </div>
          </div>

          {loading ? (
            <div className="card-body" style={{ textAlign: 'center', padding: 36 }}>
              <div className="spinner" style={{ margin: '0 auto 10px' }} />
              <span>Loading expenses...</span>
            </div>
          ) : expensesData.expenses.length === 0 ? (
            <div className="empty-state">
              <p>No expenses added yet for today.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Expense Item</th>
                    <th className="num">Amount</th>
                    <th>Manager</th>
                    <th>Time</th>
                    <th style={{ width: 90 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {expensesData.expenses.map((exp) => (
                    <tr key={exp.id} style={editingExpense?.id === exp.id ? { background: '#eff6ff' } : undefined}>
                      <td>{exp.itemName}</td>
                      <td className="num">{formatINR(exp.amount)}</td>
                      <td>{exp.employee?.name || '—'}</td>
                      <td style={{ color: '#64748b' }}>{formatTimeIST(exp.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => startEdit(exp)}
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
                    <td>Total Expenses</td>
                    <td className="num">{formatINR(expensesData.totalExpenses)}</td>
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
                ? editingExpense
                  ? 'Live preview including your edited expense amount'
                  : 'Live preview including the expense amount you are entering'
                : 'Updates automatically whenever expenses or sales change'
            }
            openingBalance={salesState?.cashBalance?.openingBalance ?? 0}
            cashAmount={salesState?.sale?.cashAmount ?? 0}
            qrAmount={salesState?.sale?.qrAmount ?? 0}
            funzoneQrAmount={salesState?.sale ? (salesState.sale.funzoneQrAmount ?? salesState.sale.qrAmount) : 0}
            trainQrAmount={salesState?.sale?.trainQrAmount ?? 0}
            shopRentCash={todayShopRent}
            totalExpenses={liveTotalExpenses}
            previousDayClosingBalance={salesState?.cashBalance?.previousDayClosingBalance}
            hasData={
              Boolean(salesState?.sale) ||
              expensesData.expenses.length > 0 ||
              todayShopRent > 0 ||
              validPendingAmount > 0
            }
          />
        </div>
      )}
    </AppLayout>
  );
}
