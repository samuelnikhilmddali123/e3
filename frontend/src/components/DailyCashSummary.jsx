import React from 'react';
import {
  Wallet,
  Banknote,
  QrCode,
  IndianRupee,
  ReceiptIndianRupee,
  Calculator,
  ArrowRightCircle,
} from 'lucide-react';
import { formatINR } from '../services/formatters';

function roundINR(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export default function DailyCashSummary({
  title = 'Daily Cash Balance Summary',
  subtitle,
  openingBalance = 0,
  cashAmount = 0,
  qrAmount = 0,
  totalExpenses = 0,
  compact = false,
  previousDayClosingBalance,
  carryForwardNote,
}) {
  const opening = roundINR(openingBalance);
  const cash = roundINR(cashAmount);
  const qr = roundINR(qrAmount);
  const expenses = roundINR(totalExpenses);

  const totalSales = roundINR(cash + qr);
  const availableCash = roundINR(opening + cash);
  const closingBalance = roundINR(availableCash - expenses);

  const note =
    carryForwardNote ||
    (typeof previousDayClosingBalance === 'number'
      ? `Previous day closing balance: ${formatINR(previousDayClosingBalance)}`
      : null);

  return (
    <div className={`card cash-summary-card ${compact ? 'cash-summary-compact' : ''}`}>
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle">
            {subtitle || 'Physical cash balance excludes QR payments'}
          </p>
        </div>
        {note && <span className="cash-carry-pill">{note}</span>}
      </div>

      <div className="card-body">
        <div className="cash-summary-grid">
          <div className="cash-item">
            <div className="cash-item-head">
              <span className="cash-item-label">Opening Balance</span>
              <Wallet size={15} className="cash-item-icon" />
            </div>
            <div className="cash-item-value">{formatINR(opening)}</div>
            <div className="cash-item-formula">Carried forward</div>
          </div>

          <div className="cash-item">
            <div className="cash-item-head">
              <span className="cash-item-label">Funzone Cash</span>
              <Banknote size={15} className="cash-item-icon" />
            </div>
            <div className="cash-item-value">{formatINR(cash)}</div>
            <div className="cash-item-formula">Added to cash balance</div>
          </div>

          <div className="cash-item cash-item-qr">
            <div className="cash-item-head">
              <span className="cash-item-label">Funzone QR</span>
              <QrCode size={15} className="cash-item-icon" />
            </div>
            <div className="cash-item-value">{formatINR(qr)}</div>
            <div className="cash-item-formula">Digital only (not in cash)</div>
          </div>

          <div className="cash-item">
            <div className="cash-item-head">
              <span className="cash-item-label">Total Sales</span>
              <IndianRupee size={15} className="cash-item-icon" />
            </div>
            <div className="cash-item-value">{formatINR(totalSales)}</div>
            <div className="cash-item-formula">Cash + QR</div>
          </div>

          <div className="cash-item cash-item-expense">
            <div className="cash-item-head">
              <span className="cash-item-label">Total Expenses</span>
              <ReceiptIndianRupee size={15} className="cash-item-icon" />
            </div>
            <div className="cash-item-value">{formatINR(expenses)}</div>
            <div className="cash-item-formula">Deducted from cash</div>
          </div>

          <div className="cash-item cash-item-available">
            <div className="cash-item-head">
              <span className="cash-item-label">Available Cash</span>
              <Calculator size={15} className="cash-item-icon" />
            </div>
            <div className="cash-item-value">{formatINR(availableCash)}</div>
            <div className="cash-item-formula">Opening + Funzone Cash</div>
          </div>
        </div>

        <div
          className={`cash-closing-bar ${
            closingBalance >= 0 ? 'is-positive' : 'is-negative'
          }`}
        >
          <div>
            <div className="cash-closing-label">
              <ArrowRightCircle size={16} />
              Closing Balance
            </div>
            <div className="cash-closing-formula">
              Available Cash ({formatINR(availableCash)}) &minus; Total Expenses ({formatINR(expenses)})
            </div>
          </div>
          <div className="cash-closing-value">{formatINR(closingBalance)}</div>
        </div>
      </div>
    </div>
  );
}
