import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  QrCode,
  Banknote,
  ReceiptIndianRupee,
  Wallet,
  TrendingUp,
  FileSpreadsheet,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import api, { getErrorMessage } from '../services/api';
import { formatINR } from '../services/formatters';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/summary');
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin dashboard summary.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const summary = data?.summary || {
    totalSales: 0,
    qrCollections: 0,
    cashCollections: 0,
    totalExpenses: 0,
    netBalance: 0,
    salesDaysCount: 0,
    expenseCount: 0,
  };
  const periods = data?.periods || {};
  const todayCashBalance = data?.todayCashBalance || null;
  const employees = data?.employeeBreakdown || [];

  return (
    <AppLayout
      title="Admin Dashboard"
      subtitle="Read-only overview of ETHREE Food Court sales, expenses & net balance"
    >
      <AlertMessage type="danger" message={error} />

      {/* 5 Main KPI Summary Cards */}
      <div className="stats-grid">
        <div className="stat-card highlight">
          <div className="stat-top">
            <span className="stat-label">Total Sales</span>
            <span className="stat-icon">
              <IndianRupee size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(summary.totalSales)}</div>
          <div className="stat-hint">
            {summary.salesDaysCount} {summary.salesDaysCount === 1 ? 'day' : 'days'} recorded
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">QR Collections</span>
            <span className="stat-icon">
              <QrCode size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(summary.qrCollections)}</div>
          <div className="stat-hint">UPI / QR payments</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Cash Collections</span>
            <span className="stat-icon">
              <Banknote size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(summary.cashCollections)}</div>
          <div className="stat-hint">Counter cash</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Expenses</span>
            <span className="stat-icon">
              <ReceiptIndianRupee size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(summary.totalExpenses)}</div>
          <div className="stat-hint">
            {summary.expenseCount} {summary.expenseCount === 1 ? 'expense' : 'expenses'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Net Balance</span>
            <span className="stat-icon">
              <Wallet size={18} />
            </span>
          </div>
          <div
            className={`stat-value ${
              summary.netBalance >= 0 ? 'text-positive' : 'text-negative'
            }`}
          >
            {loading ? '...' : formatINR(summary.netBalance)}
          </div>
          <div className="stat-hint">Total Sales − Total Expenses</div>
        </div>
      </div>

      {/* Today's Daily Cash Balance Summary */}
      {!loading && todayCashBalance && (
        <DailyCashSummary
          title={`Today's Cash Balance Summary (${periods.daily?.label || data?.serverDate?.display || ''})`}
          subtitle="Read-only physical cash reconciliation (QR excluded from cash balance)"
          openingBalance={todayCashBalance.openingBalance}
          cashAmount={todayCashBalance.cashAmount}
          qrAmount={todayCashBalance.qrAmount}
          funzoneQrAmount={todayCashBalance.funzoneQrAmount}
          trainQrAmount={todayCashBalance.trainQrAmount}
          shopRentCash={todayCashBalance.shopRentCash ?? 0}
          totalExpenses={todayCashBalance.totalExpenses}
          previousDayClosingBalance={todayCashBalance.previousDayClosingBalance}
          hasData={Boolean(todayCashBalance.hasData)}
        />
      )}

      {/* Daily / Weekly / Monthly Snapshot */}
      {!loading && periods.daily && (
        <div className="period-grid">
          <div className="period-card">
            <div className="period-card-head">
              <span className="period-card-title">Daily (Today)</span>
              <span className="period-card-range">{periods.daily.label}</span>
            </div>
            <div className="period-row">
              <span>QR Sales</span>
              <strong>{formatINR(periods.daily.qrSales)}</strong>
            </div>
            <div className="period-row">
              <span>Cash Sales</span>
              <strong>{formatINR(periods.daily.cashSales)}</strong>
            </div>
            <div className="period-row">
              <span>Total Sales</span>
              <strong>{formatINR(periods.daily.totalSales)}</strong>
            </div>
            <div className="period-row">
              <span>Expenses</span>
              <strong>{formatINR(periods.daily.totalExpenses)}</strong>
            </div>
            <div className="period-row" style={{ borderTop: '1px solid #e2e8f0', marginTop: 4, paddingTop: 6 }}>
              <span>Net Balance</span>
              <strong className={periods.daily.netBalance >= 0 ? 'text-positive' : 'text-negative'}>
                {formatINR(periods.daily.netBalance)}
              </strong>
            </div>
          </div>

          <div className="period-card">
            <div className="period-card-head">
              <span className="period-card-title">Weekly</span>
              <span className="period-card-range">{periods.weekly.label}</span>
            </div>
            <div className="period-row">
              <span>QR Sales</span>
              <strong>{formatINR(periods.weekly.qrSales)}</strong>
            </div>
            <div className="period-row">
              <span>Cash Sales</span>
              <strong>{formatINR(periods.weekly.cashSales)}</strong>
            </div>
            <div className="period-row">
              <span>Total Sales</span>
              <strong>{formatINR(periods.weekly.totalSales)}</strong>
            </div>
            <div className="period-row">
              <span>Expenses</span>
              <strong>{formatINR(periods.weekly.totalExpenses)}</strong>
            </div>
            <div className="period-row" style={{ borderTop: '1px solid #e2e8f0', marginTop: 4, paddingTop: 6 }}>
              <span>Net Balance</span>
              <strong className={periods.weekly.netBalance >= 0 ? 'text-positive' : 'text-negative'}>
                {formatINR(periods.weekly.netBalance)}
              </strong>
            </div>
          </div>

          <div className="period-card">
            <div className="period-card-head">
              <span className="period-card-title">Monthly</span>
              <span className="period-card-range">{periods.monthly.label}</span>
            </div>
            <div className="period-row">
              <span>QR Sales</span>
              <strong>{formatINR(periods.monthly.qrSales)}</strong>
            </div>
            <div className="period-row">
              <span>Cash Sales</span>
              <strong>{formatINR(periods.monthly.cashSales)}</strong>
            </div>
            <div className="period-row">
              <span>Total Sales</span>
              <strong>{formatINR(periods.monthly.totalSales)}</strong>
            </div>
            <div className="period-row">
              <span>Expenses</span>
              <strong>{formatINR(periods.monthly.totalExpenses)}</strong>
            </div>
            <div className="period-row" style={{ borderTop: '1px solid #e2e8f0', marginTop: 4, paddingTop: 6 }}>
              <span>Net Balance</span>
              <strong className={periods.monthly.netBalance >= 0 ? 'text-positive' : 'text-negative'}>
                {formatINR(periods.monthly.netBalance)}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* Employee-wise Records Summary */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Manager-Wise Records Summary</h2>
            <p className="card-subtitle">Cumulative submissions grouped by manager</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/admin/sales" className="btn btn-secondary">
              <TrendingUp size={15} />
              Sales Overview
            </Link>
            <Link to="/admin/reports" className="btn btn-primary">
              <FileSpreadsheet size={15} />
              Reports &amp; CSV
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="card-body" style={{ textAlign: 'center', padding: 36 }}>
            <div className="spinner" style={{ margin: '0 auto 10px' }} />
            <span>Loading summary...</span>
          </div>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            <p>No manager accounts found yet.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Manager</th>
                  <th>Username</th>
                  <th className="num">Sales Days</th>
                  <th className="num">QR Sales</th>
                  <th className="num">Cash Sales</th>
                  <th className="num">Total Sales</th>
                  <th className="num">Expenses Count</th>
                  <th className="num">Total Expenses</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <strong>{emp.name}</strong>
                    </td>
                    <td style={{ color: '#64748b' }}>
                      {emp.username?.includes('@') ? emp.username : `@${emp.username}`}
                    </td>
                    <td className="num">{emp.salesDays}</td>
                    <td className="num">{formatINR(emp.qrSales)}</td>
                    <td className="num">{formatINR(emp.cashSales)}</td>
                    <td className="num">
                      <strong>{formatINR(emp.totalSales)}</strong>
                    </td>
                    <td className="num">{emp.expenseCount}</td>
                    <td className="num">{formatINR(emp.totalExpenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
