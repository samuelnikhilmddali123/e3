import React from 'react';
import {
  Banknote,
  QrCode,
  ArrowRightCircle,
  Info,
  Store,
  ReceiptIndianRupee,
  Wallet,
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
  shopRentCash = 0,
  totalExpenses = 0,
  compact = false,
  previousDayClosingBalance,
  carryForwardNote,
}) {
  const opening = roundINR(openingBalance);
  const cash = roundINR(cashAmount);
  const qr = roundINR(qrAmount);
  const rent = roundINR(shopRentCash);
  const expenses = roundINR(totalExpenses);

  const totalSales = roundINR(cash + qr);
  const totalCashIn = roundINR(cash + rent);
  const availableCash = roundINR(opening + totalCashIn);
  const closingBalance = roundINR(availableCash - expenses);

  const note =
    carryForwardNote ||
    (typeof previousDayClosingBalance === 'number'
      ? `Yesterday's closing: ${formatINR(previousDayClosingBalance)}`
      : null);

  return (
    <div className={`card cash-summary-card ${compact ? 'cash-summary-compact' : ''}`}>
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle">
            {subtitle || 'Clear split between physical Cash Drawer and online QR payments'}
          </p>
        </div>
        {note && <span className="cash-carry-pill">{note}</span>}
      </div>

      <div className="card-body">
        <div className="cash-flow-layout">
          {/* LEFT: Physical Cash Ledger */}
          <div className="cash-ledger-box">
            <div className="cash-section-head">
              <span className="cash-section-title">
                <Banknote size={15} />
                Physical Cash (Drawer)
              </span>
              <span className="cash-section-tag is-cash">Expenses paid from cash only</span>
            </div>

            <div className="cash-ledger-rows">
              <div className="cash-ledger-row">
                <span className="cash-ledger-label">
                  <Wallet size={14} />
                  Opening Balance
                  <small>Carried forward from yesterday</small>
                </span>
                <span className="cash-ledger-val">{formatINR(opening)}</span>
              </div>

              <div className="cash-ledger-row">
                <span className="cash-ledger-label">
                  <span className="cash-op is-plus">+</span>
                  <Banknote size={14} />
                  Funzone Cash + Train Cash
                </span>
                <span className="cash-ledger-val">{formatINR(cash)}</span>
              </div>

              <div className="cash-ledger-row">
                <span className="cash-ledger-label">
                  <span className="cash-op is-plus">+</span>
                  <Store size={14} />
                  Shop Rent (Cash)
                </span>
                <span className="cash-ledger-val">{formatINR(rent)}</span>
              </div>

              <div className="cash-ledger-row is-subtotal">
                <span className="cash-ledger-label">
                  Total Cash Received
                  <small>(Funzone Cash + Train Cash) + Shop Rent</small>
                </span>
                <span className="cash-ledger-val">{formatINR(totalCashIn)}</span>
              </div>

              <div className="cash-ledger-row is-subtotal-strong">
                <span className="cash-ledger-label">
                  Total Available Cash
                  <small>Opening Balance + Total Cash Received</small>
                </span>
                <span className="cash-ledger-val">{formatINR(availableCash)}</span>
              </div>

              <div className="cash-ledger-row is-expense">
                <span className="cash-ledger-label">
                  <span className="cash-op is-minus">&minus;</span>
                  <ReceiptIndianRupee size={14} />
                  Total Expenses
                  <small>Deducted from cash only</small>
                </span>
                <span className="cash-ledger-val">&minus; {formatINR(expenses)}</span>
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
                  Closing Cash Balance
                </div>
                <div className="cash-closing-formula">
                  {formatINR(availableCash)} &minus; {formatINR(expenses)} (goes to tomorrow&apos;s opening)
                </div>
              </div>
              <div className="cash-closing-value">{formatINR(closingBalance)}</div>
            </div>
          </div>

          {/* RIGHT: Separate Online / QR Summary */}
          <div className="cash-qr-box">
            <div className="cash-section-head">
              <span className="cash-section-title">
                <QrCode size={15} />
                Online Payments (QR)
              </span>
              <span className="cash-section-tag is-qr">Separate from cash</span>
            </div>

            <div className="cash-qr-amount-card">
              <div className="cash-qr-label">Funzone QR + Train QR (Bank / UPI)</div>
              <div className="cash-qr-value">{formatINR(qr)}</div>
              <div className="cash-qr-note">
                <Info size={14} />
                <span>
                  Online payment — <strong>not added to cash</strong> and{' '}
                  <strong>cannot be used for expenses</strong>.
                </span>
              </div>
            </div>

            <div className="cash-qr-mini-stats">
              <div className="cash-qr-mini-row">
                <span>Funzone Total Sales</span>
                <strong>{formatINR(totalSales)}</strong>
              </div>
              <div className="cash-qr-mini-sub">
                Cash ({formatINR(cash)}) + QR ({formatINR(qr)})
              </div>

              <div className="cash-qr-divider" />

              <div className="cash-qr-mini-row">
                <span>Shop Rent Collected (Cash)</span>
                <strong>{formatINR(rent)}</strong>
              </div>

              <div className="cash-qr-divider" />

              <div className="cash-qr-mini-row is-total">
                <span>Total Collection (All)</span>
                <strong>{formatINR(roundINR(totalSales + rent))}</strong>
              </div>
              <div className="cash-qr-mini-sub">
                Funzone Sales + Shop Rent
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
