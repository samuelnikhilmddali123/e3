import React from 'react';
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
  funzoneQrAmount,
  trainQrAmount,
  shopRentCash = 0,
  totalExpenses = 0,
  compact = false,
  previousDayClosingBalance,
  carryForwardNote,
  hasData = true,
}) {
  const opening = roundINR(openingBalance);
  const cash = roundINR(cashAmount);
  const hasSplitQr = funzoneQrAmount !== undefined || trainQrAmount !== undefined;
  const fzQr = hasSplitQr ? roundINR(funzoneQrAmount || 0) : roundINR(qrAmount);
  const trQr = hasSplitQr ? roundINR(trainQrAmount || 0) : 0;
  const qr = hasSplitQr ? roundINR(fzQr + trQr) : roundINR(qrAmount);
  const rent = roundINR(shopRentCash);
  const expenses = roundINR(totalExpenses);

  const totalCash = roundINR(cash + rent);
  const availableCash = roundINR(opening + totalCash);
  const closingBalance = roundINR(availableCash - expenses);
  const todayCollection = roundINR(qr + cash + rent);

  const note =
    carryForwardNote ||
    (typeof previousDayClosingBalance === 'number'
      ? `Yesterday Closing: ${formatINR(previousDayClosingBalance)}`
      : null);

  return (
    <div className={`card cash-simple-card ${compact ? 'cash-summary-compact' : ''}`}>
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
        {note && <span className="cash-carry-pill">{note}</span>}
      </div>

      <div className="card-body">
        <div className="cash-simple-list">
          <div className="cash-simple-row is-opening">
            <span>Opening Cash</span>
            <strong>{formatINR(opening)}</strong>
          </div>

          {!hasData ? (
            <div className="cash-simple-empty">
              No entries added yet. Calculation will appear once sales, shop rent, or expenses are added.
            </div>
          ) : (
            <>
              <div className="cash-simple-gap" />

              <div className="cash-simple-row is-qr">
                <span>
                  Funzone QR
                  <small> (Online only — not in cash)</small>
                </span>
                <strong>{formatINR(fzQr)}</strong>
              </div>
              <div className="cash-simple-row is-qr">
                <span>
                  Train QR
                  <small> (Online only — not in cash)</small>
                </span>
                <strong>{formatINR(trQr)}</strong>
              </div>
              <div className="cash-simple-row">
                <span>Funzone Cash + Train Cash</span>
                <strong>{formatINR(cash)}</strong>
              </div>
              <div className="cash-simple-row">
                <span>Shop Rent (Cash)</span>
                <strong>{formatINR(rent)}</strong>
              </div>

              <div className="cash-simple-gap" />

              <div className="cash-simple-row">
                <span>Total Cash</span>
                <strong>{formatINR(totalCash)}</strong>
              </div>
              <div className="cash-simple-row is-expense">
                <span>Expenses (Cash Only)</span>
                <strong>&minus; {formatINR(expenses)}</strong>
              </div>

              <div className="cash-simple-gap" />

              <div
                className={`cash-simple-row is-closing ${
                  closingBalance >= 0 ? 'is-positive' : 'is-negative'
                }`}
              >
                <span>Closing Cash</span>
                <strong>{formatINR(closingBalance)}</strong>
              </div>

              <div className="cash-simple-row is-collection">
                <span>Today&apos;s Collection</span>
                <strong>{formatINR(todayCollection)}</strong>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
