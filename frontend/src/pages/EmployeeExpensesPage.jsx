import React, { useEffect, useState, useCallback } from 'react';
import { Plus, CalendarDays, User } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeExpensesPage() {
  const { user } = useAuth();
  const [expensesData, setExpensesData] = useState({ displayDate: '', totalExpenses: 0, expenses: [] });
  const [loading, setLoading] = useState(true);
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/expenses/today');
      setExpensesData(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load today\'s expenses.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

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
      const { data } = await api.post('/expenses', {
        itemName: trimmedName,
        amount: numAmount,
      });
      setSuccess(`Expense added: ${data.expense.itemName} (${formatINR(data.expense.amount)})`);
      setItemName('');
      setAmount('');
      await loadExpenses();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add expense.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Expenses"
      subtitle="Add today's expenses — multiple entries per day are allowed"
    >
      <div className="split-grid">
        {/* Entry Form */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Add New Expense</h2>
              <p className="card-subtitle">Each entry is saved as a permanent record</p>
            </div>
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
                    Employee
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
                  placeholder="e.g. Vegetables, Electricity, Cleaning Materials"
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
                <Plus size={16} />
                {submitting ? 'Saving...' : 'ADD EXPENSE'}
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
                    <th>Employee</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {expensesData.expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td>{exp.itemName}</td>
                      <td className="num">{formatINR(exp.amount)}</td>
                      <td>{exp.employee?.name || '—'}</td>
                      <td style={{ color: '#64748b' }}>{formatTimeIST(exp.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total Expenses</td>
                    <td className="num">{formatINR(expensesData.totalExpenses)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
