import React, { useEffect, useState, useCallback } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import api, { getErrorMessage } from '../services/api';
import { formatINR } from '../services/formatters';

export default function AdminSalesPage() {
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [sales, setSales] = useState([]);
  const [totals, setTotals] = useState({ qrSales: 0, cashSales: 0, totalSales: 0, count: 0 });
  const [periodTotals, setPeriodTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSales = useCallback(async (params = {}) => {
    setLoading(true);
    setError('');
    try {
      const query = {};
      if (params.date) query.date = params.date;
      else if (params.month) query.month = params.month;

      const { data } = await api.get('/admin/sales', { params: query });
      setSales(data.sales || []);
      setTotals(data.totals || { qrSales: 0, cashSales: 0, totalSales: 0, count: 0 });
      setPeriodTotals(data.periodTotals || null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load sales overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSales({});
  }, [loadSales]);

  const handleApply = (e) => {
    e.preventDefault();
    loadSales({ date: dateFilter, month: monthFilter });
  };

  const handleReset = () => {
    setDateFilter('');
    setMonthFilter('');
    loadSales({});
  };

  return (
    <AppLayout
      title="Sales Overview"
      subtitle="Daily, weekly & monthly Funzone sales records (read-only)"
    >
      <AlertMessage type="danger" message={error} />

      {/* Daily / Weekly / Monthly Totals */}
      {periodTotals && (
        <div className="period-grid">
          <div className="period-card">
            <div className="period-card-head">
              <span className="period-card-title">Daily Total</span>
              <span className="period-card-range">{periodTotals.daily.label}</span>
            </div>
            <div className="period-row">
              <span>QR Sales</span>
              <strong>{formatINR(periodTotals.daily.qrSales)}</strong>
            </div>
            <div className="period-row">
              <span>Cash Sales</span>
              <strong>{formatINR(periodTotals.daily.cashSales)}</strong>
            </div>
            <div className="period-row">
              <span>Total Sales</span>
              <strong>{formatINR(periodTotals.daily.totalSales)}</strong>
            </div>
          </div>

          <div className="period-card">
            <div className="period-card-head">
              <span className="period-card-title">Weekly Total</span>
              <span className="period-card-range">{periodTotals.weekly.label}</span>
            </div>
            <div className="period-row">
              <span>QR Sales</span>
              <strong>{formatINR(periodTotals.weekly.qrSales)}</strong>
            </div>
            <div className="period-row">
              <span>Cash Sales</span>
              <strong>{formatINR(periodTotals.weekly.cashSales)}</strong>
            </div>
            <div className="period-row">
              <span>Total Sales</span>
              <strong>{formatINR(periodTotals.weekly.totalSales)}</strong>
            </div>
          </div>

          <div className="period-card">
            <div className="period-card-head">
              <span className="period-card-title">Monthly Total</span>
              <span className="period-card-range">{periodTotals.monthly.label}</span>
            </div>
            <div className="period-row">
              <span>QR Sales</span>
              <strong>{formatINR(periodTotals.monthly.qrSales)}</strong>
            </div>
            <div className="period-row">
              <span>Cash Sales</span>
              <strong>{formatINR(periodTotals.monthly.cashSales)}</strong>
            </div>
            <div className="period-row">
              <span>Total Sales</span>
              <strong>{formatINR(periodTotals.monthly.totalSales)}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Sales Table + Filters */}
      <div className="card">
        <form className="filter-bar" onSubmit={handleApply}>
          <div className="filter-field">
            <label htmlFor="sales-date-filter">Filter by Date</label>
            <input
              id="sales-date-filter"
              type="date"
              className="form-control"
              value={dateFilter}
              onChange={(e) => {
                const nextDate = e.target.value;
                setDateFilter(nextDate);
                const nextMonth = nextDate ? '' : monthFilter;
                if (nextDate) setMonthFilter('');
                loadSales({ date: nextDate, month: nextMonth });
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="sales-month-filter">Filter by Month</label>
            <input
              id="sales-month-filter"
              type="month"
              className="form-control"
              value={monthFilter}
              onChange={(e) => {
                const nextMonth = e.target.value;
                setMonthFilter(nextMonth);
                const nextDate = nextMonth ? '' : dateFilter;
                if (nextMonth) setDateFilter('');
                loadSales({ date: nextDate, month: nextMonth });
              }}
            />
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
            <span>Loading sales records...</span>
          </div>
        ) : sales.length === 0 ? (
          <div className="empty-state">
            <p>No sales records match the selected filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Funzone QR</th>
                  <th className="num">Train QR</th>
                  <th className="num">Total QR</th>
                  <th className="num">Cash Sales</th>
                  <th className="num">Total Sales</th>
                  <th>Manager</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td>{s.displayDate}</td>
                    <td className="num">{formatINR(s.funzoneQrAmount ?? s.qrAmount)}</td>
                    <td className="num">{formatINR(s.trainQrAmount ?? 0)}</td>
                    <td className="num">{formatINR(s.qrAmount)}</td>
                    <td className="num">{formatINR(s.cashAmount)}</td>
                    <td className="num">
                      <strong>{formatINR(s.totalAmount)}</strong>
                    </td>
                    <td>{s.employee?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total ({totals.count} {totals.count === 1 ? 'day' : 'days'})</td>
                  <td className="num">
                    {formatINR(
                      sales.reduce((sum, s) => sum + (s.funzoneQrAmount ?? s.qrAmount ?? 0), 0)
                    )}
                  </td>
                  <td className="num">
                    {formatINR(sales.reduce((sum, s) => sum + (s.trainQrAmount ?? 0), 0))}
                  </td>
                  <td className="num">{formatINR(totals.qrSales)}</td>
                  <td className="num">{formatINR(totals.cashSales)}</td>
                  <td className="num">{formatINR(totals.totalSales)}</td>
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
