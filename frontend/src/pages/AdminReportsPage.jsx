import React, { useEffect, useState, useCallback } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AlertMessage from '../components/AlertMessage';
import DailyCashSummary from '../components/DailyCashSummary';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { formatINR } from '../services/formatters';

const REPORT_TYPES = [
  { id: 'daily', label: 'Daily Report' },
  { id: 'weekly', label: 'Weekly Report' },
  { id: 'monthly', label: 'Monthly Report' },
  { id: 'qr', label: 'QR Collection' },
  { id: 'cash', label: 'Cash Collection' },
  { id: 'expense', label: 'Expense Report' },
  { id: 'net-balance', label: 'Net Balance' },
];

export default function AdminReportsPage() {
  const { serverDate } = useAuth();
  const [reportType, setReportType] = useState('daily');
  const [dateValue, setDateValue] = useState('');
  const [monthValue, setMonthValue] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (serverDate?.iso) {
      if (!dateValue) setDateValue(serverDate.iso);
      if (!monthValue) setMonthValue(serverDate.iso.slice(0, 7));
    }
  }, [serverDate, dateValue, monthValue]);

  const usesDatePicker = reportType === 'daily' || reportType === 'weekly';

  const buildParams = useCallback(() => {
    const params = { type: reportType };
    if (usesDatePicker && dateValue) params.date = dateValue;
    if (!usesDatePicker && monthValue) params.month = monthValue;
    return params;
  }, [reportType, usesDatePicker, dateValue, monthValue]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/reports', { params: buildParams() });
      setReport(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to generate report.'));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    if (serverDate?.iso) {
      fetchReport();
    }
  }, [reportType, dateValue, monthValue, serverDate, fetchReport]);

  const handleDownloadCSV = async () => {
    setExporting(true);
    setError('');
    try {
      const response = await api.get('/admin/reports/export', {
        params: buildParams(),
        responseType: 'blob',
      });
      const contentDisposition = response.headers['content-disposition'] || '';
      const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
      const filename = filenameMatch?.[1] || `ethree-${reportType}-report.csv`;

      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to export CSV file.'));
    } finally {
      setExporting(false);
    }
  };

  const summary = report?.summary;

  return (
    <AppLayout
      title="Reports & CSV Export"
      subtitle="Generate daily, weekly, monthly, collection, expense & net balance reports"
    >
      <AlertMessage type="danger" message={error} />

      <div className="card">
        <div className="card-header">
          <div className="tab-pills">
            {REPORT_TYPES.map((rt) => (
              <button
                key={rt.id}
                type="button"
                className={`tab-pill ${reportType === rt.id ? 'active' : ''}`}
                onClick={() => setReportType(rt.id)}
              >
                {rt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-bar">
          {usesDatePicker ? (
            <div className="filter-field">
              <label htmlFor="report-date">
                {reportType === 'weekly' ? 'Week Containing Date' : 'Select Date'}
              </label>
              <input
                id="report-date"
                type="date"
                className="form-control"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
              />
            </div>
          ) : (
            <div className="filter-field">
              <label htmlFor="report-month">Select Month</label>
              <input
                id="report-month"
                type="month"
                className="form-control"
                value={monthValue}
                onChange={(e) => setMonthValue(e.target.value)}
              />
            </div>
          )}

          <button type="button" className="btn btn-secondary" onClick={fetchReport} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>

          <button
            type="button"
            className="btn btn-success"
            onClick={handleDownloadCSV}
            disabled={exporting || loading || !report}
            style={{ marginLeft: 'auto' }}
          >
            <Download size={15} />
            {exporting ? 'Exporting...' : 'Download CSV'}
          </button>
        </div>
      </div>

      {/* Report Summary KPIs */}
      {reportType === 'daily' && summary && typeof summary.openingBalance === 'number' && (
        <DailyCashSummary
          title={`Daily Cash Balance Summary (${report.periodLabel})`}
          subtitle="Physical cash balance excludes QR payments"
          openingBalance={summary.openingBalance}
          cashAmount={summary.totalCash}
          qrAmount={summary.totalQR}
          funzoneQrAmount={summary.funzoneQrAmount}
          trainQrAmount={summary.trainQrAmount}
          shopRentCash={summary.shopRentCash ?? 0}
          totalExpenses={summary.totalExpenses}
          hasData={Boolean(summary.hasData)}
        />
      )}

      {summary && (
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">QR Collections</span>
            <div className="stat-value">{formatINR(summary.totalQR)}</div>
          </div>
          <div className="stat-card">
            <span className="stat-label">Cash Collections</span>
            <div className="stat-value">{formatINR(summary.totalCash)}</div>
          </div>
          <div className="stat-card highlight">
            <span className="stat-label">Total Sales</span>
            <div className="stat-value">{formatINR(summary.totalSales)}</div>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total Expenses</span>
            <div className="stat-value">{formatINR(summary.totalExpenses)}</div>
          </div>
          <div className="stat-card">
            <span className="stat-label">Net Balance</span>
            <div
              className={`stat-value ${
                summary.netBalance >= 0 ? 'text-positive' : 'text-negative'
              }`}
            >
              {formatINR(summary.netBalance)}
            </div>
          </div>
        </div>
      )}

      {/* Report Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{report?.title || 'Report Preview'}</h2>
            {report?.periodLabel && (
              <p className="card-subtitle">Period: {report.periodLabel}</p>
            )}
          </div>
        </div>

        {loading ? (
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <div className="spinner" style={{ margin: '0 auto 10px' }} />
            <span>Generating report...</span>
          </div>
        ) : !report || report.rows.length === 0 ? (
          <div className="empty-state">
            <p>No data available for the selected report period.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {report.columns.map((col, idx) => (
                    <th key={idx} className={col.includes('₹') ? 'num' : ''}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => {
                      const isCurrency = report.columns[cIdx]?.includes('₹');
                      return (
                        <td key={cIdx} className={isCurrency ? 'num' : ''}>
                          {isCurrency ? formatINR(cell) : cell}
                        </td>
                      );
                    })}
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
