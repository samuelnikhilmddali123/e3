import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  Banknote,
  IndianRupee,
  ReceiptIndianRupee,
  CalendarDays,
  Plus,
  History,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import GraceWindowBanner from '../components/GraceWindowBanner';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatTimeIST } from '../services/formatters';

export default function EmployeeDashboard() {
  const { serverDate: authServerDate, refreshAuth } = useAuth();
  const [salesData, setSalesData] = useState(null);
  const [expensesData, setExpensesData] = useState(null);
  const [shopRentData, setShopRentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [salesRes, expRes, rentRes] = await Promise.all([
        api.get('/sales/today'),
        api.get('/expenses/today'),
        api.get('/shop-rents/today'),
      ]);
      setSalesData(salesRes.data);
      setExpensesData(expRes.data);
      setShopRentData(rentRes.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load today\'s records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  const handleRollover = useCallback(() => {
    refreshAuth();
    loadToday();
  }, [refreshAuth, loadToday]);

  const effectiveServerDate = salesData?.serverDate || authServerDate;
  const isGracePeriod = Boolean(effectiveServerDate?.isGracePeriod);
  const sale = salesData?.sale || null;
  const displayDate = salesData?.displayDate || expensesData?.displayDate || '—';
  const expenses = expensesData?.expenses || [];
  const totalExpenses = expensesData?.totalExpenses || 0;
  const shopRents = shopRentData?.shopRents || [];
  const totalShopRent = shopRentData?.totalShopRent || 0;

  return (
    <AppLayout
      title="Manager Dashboard"
      subtitle={
        isGracePeriod
          ? `Add yesterday's records (${displayDate}) — Open until 3:00 AM IST`
          : `Today's Funzone sales & expenses summary (${displayDate})`
      }
    >
      <AlertMessage type="danger" message={error} />

      <GraceWindowBanner
        serverDate={effectiveServerDate}
        hasSales={Boolean(sale)}
        showActions
        onRollover={handleRollover}
      />

      {/* Summary KPI Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{isGracePeriod ? "Active Date (Yesterday)" : "Today's Date"}</span>
            <span className="stat-icon">
              <CalendarDays size={18} />
            </span>
          </div>
          <div className="stat-value" style={{ fontSize: 21 }}>
            {loading ? '...' : displayDate}
          </div>
          <div className="stat-hint">
            {isGracePeriod ? 'Open until 3:00 AM IST' : 'Asia/Kolkata (IST)'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Today&apos;s Funzone QR + Train QR</span>
            <span className="stat-icon">
              <QrCode size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(sale?.qrAmount || 0)}</div>
          <div className="stat-hint">
            {sale
              ? `Funzone ${formatINR(sale.funzoneQrAmount ?? sale.qrAmount)} • Train ${formatINR(sale.trainQrAmount ?? 0)}`
              : 'Not submitted yet'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Today&apos;s Funzone Cash + Train Cash</span>
            <span className="stat-icon">
              <Banknote size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(sale?.cashAmount || 0)}</div>
          <div className="stat-hint">{sale ? 'Submitted' : 'Not submitted yet'}</div>
        </div>

        <div className="stat-card highlight">
          <div className="stat-top">
            <span className="stat-label">Today&apos;s Total Sales</span>
            <span className="stat-icon">
              <IndianRupee size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(sale?.totalAmount || 0)}</div>
          <div className="stat-hint">
            {sale ? `By ${sale.employee?.name || 'Manager'}` : 'QR + Cash'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Today&apos;s Total Expenses</span>
            <span className="stat-icon">
              <ReceiptIndianRupee size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '...' : formatINR(totalExpenses)}</div>
          <div className="stat-hint">
            {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'} recorded
          </div>
        </div>
      </div>

      {/* Two Main Action Buttons */}
      <div className="action-grid">
        <div className="action-card">
          <div>
            <h2 className="action-card-title">1. Funzone Sales</h2>
            <p className="action-card-desc">
              {sale
                ? `Already submitted today (${formatINR(sale.totalAmount)}). View details.`
                : 'Enter today\'s QR and Cash sales (one submission per day).'}
            </p>
          </div>
          <Link
            to="/employee/sales"
            className={`btn ${sale ? 'btn-secondary' : 'btn-primary'}`}
          >
            {sale ? <CheckCircle2 size={16} /> : <Plus size={16} />}
            {sale ? 'VIEW / EDIT SALES' : 'ADD FUNZONE SALES'}
          </Link>
        </div>

        <div className="action-card">
          <div>
            <h2 className="action-card-title">2. Shop Rent (Cash)</h2>
            <p className="action-card-desc">
              Record cash rent paid by ETHREE shopkeepers ({formatINR(totalShopRent)} today).
            </p>
          </div>
          <Link to="/employee/shop-rent" className="btn btn-primary">
            <Plus size={16} />
            ADD SHOP RENT
          </Link>
        </div>

        <div className="action-card">
          <div>
            <h2 className="action-card-title">3. Expenses</h2>
            <p className="action-card-desc">
              Add today&apos;s expense items (paid from cash only). Multiple entries allowed.
            </p>
          </div>
          <Link to="/employee/expenses" className="btn btn-primary">
            <Plus size={16} />
            ADD EXPENSE
          </Link>
        </div>
      </div>

      {/* Daily Cash Balance Summary */}
      {!loading && (
        <DailyCashSummary
          title={`Daily Cash Balance Summary (${displayDate})`}
          subtitle="Clear split between physical Cash Drawer and online QR payments"
          openingBalance={salesData?.cashBalance?.openingBalance ?? 0}
          cashAmount={sale?.cashAmount ?? 0}
          qrAmount={sale?.qrAmount ?? 0}
          funzoneQrAmount={sale ? (sale.funzoneQrAmount ?? sale.qrAmount) : 0}
          trainQrAmount={sale?.trainQrAmount ?? 0}
          shopRentCash={totalShopRent}
          totalExpenses={totalExpenses}
          previousDayClosingBalance={salesData?.cashBalance?.previousDayClosingBalance}
          hasData={Boolean(sale) || shopRents.length > 0 || expenses.length > 0}
        />
      )}

      {/* Today's Records */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Today&apos;s Records ({displayDate})</h2>
            <p className="card-subtitle">All submitted sales and expenses for today</p>
          </div>
          <Link to="/employee/history" className="btn btn-secondary">
            <History size={15} />
            Previous Records
          </Link>
        </div>

        <div className="card-body">
          <h3 style={{ margin: '0 0 10px', fontSize: 13.5, color: '#334155' }}>Funzone Sales</h3>
          {sale ? (
            <div className="table-wrap" style={{ marginBottom: 24 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="num">Funzone QR</th>
                    <th className="num">Train QR</th>
                    <th className="num">Funzone Cash + Train Cash</th>
                    <th className="num">Total Sales</th>
                    <th>Submitted By</th>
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
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#64748b' }}>
                        <Clock size={13} />
                        {formatTimeIST(sale.createdAt)}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="alert alert-info" style={{ marginBottom: 24 }}>
              <span>Today&apos;s Funzone sales have not been submitted yet.</span>
            </div>
          )}

          <h3 style={{ margin: '0 0 10px', fontSize: 13.5, color: '#334155' }}>Shop Rent (Cash)</h3>
          {shopRents.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 16px', marginBottom: 24 }}>
              <p>No shop rent cash recorded yet for today.</p>
            </div>
          ) : (
            <div className="table-wrap" style={{ marginBottom: 24 }}>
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

          <h3 style={{ margin: '0 0 10px', fontSize: 13.5, color: '#334155' }}>Expenses</h3>
          {expenses.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 16px' }}>
              <p>No expenses recorded yet for today.</p>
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
                    <td>Total Today&apos;s Expenses</td>
                    <td className="num">{formatINR(totalExpenses)}</td>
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
