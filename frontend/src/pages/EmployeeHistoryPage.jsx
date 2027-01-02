import React, { useState, useEffect, useCallback } from 'react';
import { CalendarDays, Eye, Search } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatDateDDMMYYYY, shiftISODate, formatTimeIST } from '../services/formatters';

export default function EmployeeHistoryPage() {
  const { serverDate } = useAuth();
  const maxDate = serverDate?.iso ? shiftISODate(serverDate.iso, -1) : '';
  const [selectedDate, setSelectedDate] = useState(maxDate);
  const [salesResult, setSalesResult] = useState(null);
  const [expensesResult, setExpensesResult] = useState(null);
  const [shopRentResult, setShopRentResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedDate && maxDate) {
      setSelectedDate(maxDate);
    }
  }, [maxDate, selectedDate]);

  const fetchByDate = useCallback(async (dateIso) => {
    if (!dateIso) return;
    setLoading(true);
    setError('');
    try {
      const [salesRes, expRes, rentRes] = await Promise.all([
        api.get(`/sales/by-date/${dateIso}`),
        api.get(`/expenses/by-date/${dateIso}`),
        api.get(`/shop-rents/by-date/${dateIso}`),
      ]);
      setSalesResult(salesRes.data);
      setExpensesResult(expRes.data);
      setShopRentResult(rentRes.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load historical records.'));
      setSalesResult(null);
      setExpensesResult(null);
      setShopRentResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDate) {
      fetchByDate(selectedDate);
    }
  }, [selectedDate, fetchByDate]);

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchByDate(selectedDate);
  };

  const sale = salesResult?.sale || null;
  const expenses = expensesResult?.expenses || [];
  const totalExpenses = expensesResult?.totalExpenses || 0;
  const shopRents = shopRentResult?.shopRents || [];
  const totalShopRent = shopRentResult?.totalShopRent || 0;

  return (
    <AppLayout
      title="Previous Records"
      subtitle="View historical sales and expenses (strictly read-only)"
    >
      <div className="card">
        <form className="filter-bar" onSubmit={handleSubmit}>
          <div className="filter-field">
            <label htmlFor="history-date">
              <CalendarDays size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Select Date
            </label>
            <input
              id="history-date"
              type="date"
              className="form-control"
              value={selectedDate}
              max={serverDate?.iso || undefined}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading || !selectedDate}>
            <Search size={15} />
            {loading ? 'Loading...' : 'View Records'}
          </button>
          <span className="readonly-badge" style={{ marginLeft: 'auto', alignSelf: 'center' }}>
            <Eye size={13} />
            Historical Records Are Read-Only
          </span>
        </form>
      </div>

      <AlertMessage type="danger" message={error} />

      {loading ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <div className="spinner" style={{ margin: '0 auto 10px' }} />
            <span>Loading records for {formatDateDDMMYYYY(selectedDate)}...</span>
          </div>
        </div>
      ) : (
        selectedDate && (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-label">Date</span>
                <div className="stat-value" style={{ fontSize: 21 }}>
                  {formatDateDDMMYYYY(selectedDate)}
                </div>
              </div>
              <div className="stat-card">
                <span className="stat-label">Funzone QR</span>
                <div className="stat-value">{formatINR(sale ? (sale.funzoneQrAmount ?? sale.qrAmount) : 0)}</div>
              </div>
              <div className="stat-card">
                <span className="stat-label">Train QR</span>
                <div className="stat-value">{formatINR(sale?.trainQrAmount || 0)}</div>
              </div>
              <div className="stat-card">
                <span className="stat-label">Funzone Cash + Train Cash</span>
                <div className="stat-value">{formatINR(sale?.cashAmount || 0)}</div>
              </div>
              <div className="stat-card highlight">
                <span className="stat-label">Total Sales</span>
                <div className="stat-value">{formatINR(sale?.totalAmount || 0)}</div>
              </div>
              <div className="stat-card">
                <span className="stat-label">Total Expenses</span>
                <div className="stat-value">{formatINR(totalExpenses)}</div>
              </div>
            </div>

            <DailyCashSummary
              title={`Daily Cash Balance — ${formatDateDDMMYYYY(selectedDate)}`}
              subtitle="Historical cash balance breakdown (read-only)"
              openingBalance={salesResult?.cashBalance?.openingBalance ?? 0}
              cashAmount={sale?.cashAmount ?? 0}
              qrAmount={sale?.qrAmount ?? 0}
              funzoneQrAmount={sale ? (sale.funzoneQrAmount ?? sale.qrAmount) : 0}
              trainQrAmount={sale?.trainQrAmount ?? 0}
              shopRentCash={totalShopRent}
              totalExpenses={totalExpenses}
              previousDayClosingBalance={salesResult?.cashBalance?.previousDayClosingBalance}
              hasData={Boolean(sale) || shopRents.length > 0 || expenses.length > 0}
            />

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  Funzone Sales — {formatDateDDMMYYYY(selectedDate)}
                </h2>
              </div>
              {sale ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th className="num">Funzone QR</th>
                        <th className="num">Train QR</th>
                        <th className="num">Funzone Cash + Train Cash</th>
                        <th className="num">Total Sales</th>
                        <th>Manager</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{sale.displayDate}</td>
                        <td className="num">{formatINR(sale.funzoneQrAmount ?? sale.qrAmount)}</td>
                        <td className="num">{formatINR(sale.trainQrAmount ?? 0)}</td>
                        <td className="num">{formatINR(sale.cashAmount)}</td>
                        <td className="num">
                          <strong>{formatINR(sale.totalAmount)}</strong>
                        </td>
                        <td>{sale.employee?.name || '—'}</td>
                        <td style={{ color: '#64748b' }}>{formatTimeIST(sale.createdAt)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <p>No Funzone sales record found for {formatDateDDMMYYYY(selectedDate)}.</p>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  Shop Rent (Cash) — {formatDateDDMMYYYY(selectedDate)}
                </h2>
              </div>
              {shopRents.length === 0 ? (
                <div className="empty-state">
                  <p>No shop rent recorded for {formatDateDDMMYYYY(selectedDate)}.</p>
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
                      </tr>
                    </thead>
                    <tbody>
                      {shopRents.map((rent) => (
                        <tr key={rent.id}>
                          <td>{rent.shopName}</td>
                          <td className="num">{formatINR(rent.amount)}</td>
                          <td>{rent.employee?.name || '—'}</td>
                          <td style={{ color: '#64748b' }}>{formatTimeIST(rent.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>Total Shop Rent (Cash)</td>
                        <td className="num">{formatINR(totalShopRent)}</td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  Expenses — {formatDateDDMMYYYY(selectedDate)}
                </h2>
              </div>
              {expenses.length === 0 ? (
                <div className="empty-state">
                  <p>No expenses recorded for {formatDateDDMMYYYY(selectedDate)}.</p>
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
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((exp) => (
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
                        <td className="num">{formatINR(totalExpenses)}</td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </AppLayout>
  );
}
