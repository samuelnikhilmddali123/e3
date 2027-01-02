import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, Plus } from 'lucide-react';
import { shiftISODate } from '../services/formatters';

export function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

function getBoundaryTargetMs(serverDate) {
  if (!serverDate) return null;
  if (serverDate.isGracePeriod && serverDate.cutoffIso) {
    const t = Date.parse(serverDate.cutoffIso);
    return Number.isFinite(t) ? t : null;
  }
  if (!serverDate.isGracePeriod && serverDate.calendarIso) {
    const nextDay = shiftISODate(serverDate.calendarIso, 1);
    const t = Date.parse(`${nextDay}T00:00:00.000+05:30`);
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

/**
 * Tracks live remaining ms until 3:00 AM IST during the 12:00 AM – 3:00 AM grace window,
 * and invokes onBoundaryReached once when crossing 12:00 AM or 3:00 AM IST.
 */
export function useGraceCountdown(serverDate, onBoundaryReached) {
  const offsetMs = serverDate?.serverNowIso
    ? Date.parse(serverDate.serverNowIso) - Date.now()
    : 0;
  const targetMs = getBoundaryTargetMs(serverDate);

  const computeRemaining = () => {
    if (!serverDate?.isGracePeriod || !targetMs) return 0;
    return Math.max(0, targetMs - (Date.now() + offsetMs));
  };

  const [remainingMs, setRemainingMs] = useState(computeRemaining);
  const triggeredRef = useRef(false);

  useEffect(() => {
    triggeredRef.current = false;
    setRemainingMs(computeRemaining());
  }, [serverDate?.iso, serverDate?.isGracePeriod, serverDate?.cutoffIso, serverDate?.serverNowIso]);

  useEffect(() => {
    if (!targetMs) return undefined;

    const tick = () => {
      const estServerNow = Date.now() + offsetMs;
      if (serverDate?.isGracePeriod) {
        const left = Math.max(0, targetMs - estServerNow);
        setRemainingMs(left);
        if (left <= 0 && !triggeredRef.current) {
          triggeredRef.current = true;
          onBoundaryReached?.();
        }
      } else if (estServerNow >= targetMs && !triggeredRef.current) {
        triggeredRef.current = true;
        onBoundaryReached?.();
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [targetMs, offsetMs, serverDate?.isGracePeriod, onBoundaryReached]);

  return {
    isGracePeriod: Boolean(serverDate?.isGracePeriod),
    remainingMs,
    formattedCountdown: formatCountdown(remainingMs),
  };
}

export default function GraceWindowBanner({
  serverDate,
  hasSales = false,
  showActions = false,
  onRollover,
}) {
  const { isGracePeriod, formattedCountdown } = useGraceCountdown(serverDate, onRollover);

  if (!isGracePeriod || !serverDate) return null;

  const isUrgent = !hasSales;

  return (
    <div className={`grace-banner ${isUrgent ? 'is-urgent' : 'is-open'}`} role="status">
      <div className="grace-banner-main">
        <div className="grace-banner-title-row">
          {isUrgent ? <AlertTriangle size={18} /> : <Clock size={18} />}
          <strong>
            {isUrgent
              ? `Add Yesterday's Records (${serverDate.display})`
              : `Yesterday's Entry Window Open (${serverDate.display})`}
          </strong>
        </div>
        <p className="grace-banner-desc">
          {isUrgent
            ? `Yesterday's Funzone sales have not been entered yet. You can add yesterday's records until 3:00 AM IST — after 3:00 AM you will be unable to enter or edit records for ${serverDate.display}.`
            : `Yesterday's Funzone sales are recorded. You can still update yesterday's sales or add shop rent and expenses for ${serverDate.display} until 3:00 AM IST.`}
        </p>
        {showActions && (
          <div className="grace-banner-actions">
            {!hasSales && (
              <Link to="/employee/sales" className="btn btn-primary">
                <Plus size={15} />
                Add Yesterday&apos;s Funzone Sales
              </Link>
            )}
            <Link to="/employee/shop-rent" className="btn btn-secondary">
              <Plus size={15} />
              Add Shop Rent
            </Link>
            <Link to="/employee/expenses" className="btn btn-secondary">
              <Plus size={15} />
              Add Expense
            </Link>
          </div>
        )}
      </div>

      <div className="grace-countdown-box">
        <span className="grace-countdown-label">
          {isUrgent ? 'Closing in (3:00 AM IST)' : 'Locks at 3:00 AM IST'}
        </span>
        <span className="grace-countdown-timer">{formattedCountdown}</span>
      </div>
    </div>
  );
}
