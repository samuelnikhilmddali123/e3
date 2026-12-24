import React, { useEffect, useState, useCallback } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import api, { getErrorMessage } from '../services/api';
import { formatINR } from '../services/formatters';

export default function AdminExpensesPage() {
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [employees, setEmployees] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [totals, setTotals] = useState({ totalExpenses: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadExpenses = useCallback(async (params = {}) => {
    setLoading(true);
    setError('');
    try {
      const query = {};
      if (params.date) query.date = params.date;
      else if (params.month) query.month = params.month;
      if (params.employeeId) query.employeeId = params.employeeId;

      const { data } = await api.get('/admin/expenses', { params: query });
      setExpenses(data.expenses || []);
      setTotals(data.totals || { totalExpenses: 0, count: 0 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load expenses overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api
      .get('/admin/employees')
      .then((res) => setEmployees(res.data.employees || []))
      .catch(() => {});
    loadExpenses({});
  }, [loadExpenses]);

  const handleApply = (e) => {
    e.preventDefault();
    loadExpenses({ date: dateFilter, month: monthFilter, employeeId: employeeFilter });
  };

  const handleReset = () => {
    setDateFilter('');
    setMonthFilter('');
    setEmployeeFilter('');
    loadExpenses({});
  };

  return (
    <AppLayout
      title="Expenses Overview"
      subtitle="View and filter all recorded expenses across employees (read-only)"
    >
      <AlertMessage type="danger" message={error} />

      <div className="stats-grid" style={{ maxWidth: 480 }}>
        <div className="stat-card highlight">
          <span className="stat-label">Filtered Total Expenses</span>
          <div className="stat-value">{loading ? '...' : formatINR(totals.totalExpenses)}</div>
          <div className="stat-hint">
            {totals.count} {totals.count === 1 ? 'record' : 'records'}
          </div>
        </div>
      </div>

      <div className="card">
        <form className="filter-bar" onSubmit={handleApply}>
          <div className="filter-field">
            <label htmlFor="exp-date-filter">Filter by Date</label>
            <input
              id="exp-date-filter"
              type="date"
              className="form-control"
              value={dateFilter}
              onChange={(e) => {
                const nextDate = e.target.value;
                setDateFilter(nextDate);
                const nextMonth = nextDate ? '' : monthFilter;
                if (nextDate) setMonthFilter('');
                loadExpenses({ date: nextDate, month: nextMonth, employeeId: employeeFilter });
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="exp-month-filter">Filter by Month</label>
            <input
              id="exp-month-filter"
              type="month"
              className="form-control"
              value={monthFilter}
              onChange={(e) => {
                const nextMonth = e.target.value;
                setMonthFilter(nextMonth);
                const nextDate = nextMonth ? '' : dateFilter;
                if (nextMonth) setDateFilter('');
                loadExpenses({ date: nextDate, month: nextMonth, employeeId: employeeFilter });
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="exp-emp-filter">Filter by Employee</label>
            <select
              id="exp-emp-filter"
              className="form-control"
              value={employeeFilter}
              onChange={(e) => {
                const nextEmp = e.target.value;
                setEmployeeFilter(nextEmp);
                loadExpenses({ date: dateFilter, month: monthFilter, employeeId: nextEmp });
              }}
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.username?.includes('@') ? emp.username : `@${emp.username}`})
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-primary">
            <Filter size={15} />
            Apply Filter
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleReset}>
            <RotateCcw size={15} />
            Reset
          </button>
        </form>

        {loading ? (
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <div className="spinner" style={{ margin: '0 auto 10px' }} />
            <span>Loading expense records...</span>
          </div>
        ) : expenses.length === 0 ? (
          <div className="empty-state">
            <p>No expense records match the selected filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Expense Item</th>
                  <th className="num">Amount</th>
                  <th>Employee</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td>{exp.displayDate}</td>
                    <td>{exp.itemName}</td>
                    <td className="num">{formatINR(exp.amount)}</td>
                    <td>{exp.employee?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total Expenses ({totals.count} items)</td>
                  <td className="num">{formatINR(totals.totalExpenses)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
