import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  QrCode,
  ReceiptIndianRupee,
  Store,
  History,
  FileSpreadsheet,
  TrendingUp,
  LogOut,
  Menu,
  X,
  CalendarDays,
  Eye,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGraceCountdown } from './GraceWindowBanner';

export default function AppLayout({ title, subtitle, children }) {
  const { user, serverDate, logout, refreshAuth } = useAuth();
  const { isGracePeriod, formattedCountdown } = useGraceCountdown(serverDate, refreshAuth);
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const navItems = isAdmin
    ? [
        { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
        { to: '/admin/sales', label: 'Sales Overview', icon: TrendingUp },
        { to: '/admin/expenses', label: 'Expenses Overview', icon: ReceiptIndianRupee },
        { to: '/admin/reports', label: 'Reports & CSV', icon: FileSpreadsheet },
      ]
    : [
        { to: '/employee', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/employee/sales', label: 'Funzone Sales', icon: QrCode },
        { to: '/employee/shop-rent', label: 'Shop Rent (Cash)', icon: Store },
        { to: '/employee/expenses', label: 'Add Expense', icon: ReceiptIndianRupee },
        { to: '/employee/history', label: 'Previous Records', icon: History },
      ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-row">
            <div className="brand-badge">
              <img src="/logo.jpeg" alt="ETHREE" className="brand-logo-img" />
            </div>
            <div>
              <div className="brand-title">ETHREE Food Court</div>
              <div className="brand-subtitle">Funzone Management</div>
            </div>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">
            {isAdmin ? 'Admin Portal (Read-Only)' : 'Manager Portal'}
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="user-pill-name">{user?.name}</div>
            <div className="user-pill-meta">
              <span className={`role-chip ${user?.role}`}>{isAdmin ? 'admin' : 'manager'}</span>
              <span>{user?.username?.includes('@') ? user.username : `@${user?.username}`}</span>
            </div>
          </div>
          <button type="button" className="logout-btn" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="page-title">{title}</h1>
              {subtitle && <p className="page-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="topbar-right">
            {isAdmin && (
              <span className="readonly-badge">
                <Eye size={13} />
                Read-Only
              </span>
            )}
            {isGracePeriod && (
              <span
                className="date-badge is-grace"
                title="Late-night grace window for yesterday's records until 3:00 AM IST"
              >
                Yesterday Window &bull; {formattedCountdown}
              </span>
            )}
            {serverDate?.display && (
              <span className="date-badge" title="Active Business Date (Asia/Kolkata, rolls over at 3:00 AM IST)">
                <CalendarDays size={14} />
                {isGracePeriod ? `Yesterday: ${serverDate.display}` : serverDate.display}
              </span>
            )}
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
