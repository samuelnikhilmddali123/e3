import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

export default function AlertMessage({ type = 'info', message }) {
  if (!message) return null;

  const Icon =
    type === 'success'
      ? CheckCircle2
      : type === 'danger'
      ? AlertCircle
      : type === 'warning'
      ? AlertTriangle
      : Info;

  return (
    <div className={`alert alert-${type}`} role={type === 'danger' ? 'alert' : 'status'}>
      <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{message}</span>
    </div>
  );
}
