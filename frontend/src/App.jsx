import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import EmployeeDashboard from './pages/EmployeeDashboard';
import EmployeeSalesPage from './pages/EmployeeSalesPage';
import EmployeeExpensesPage from './pages/EmployeeExpensesPage';
import EmployeeShopRentPage from './pages/EmployeeShopRentPage';
import EmployeeHistoryPage from './pages/EmployeeHistoryPage';
import AdminDashboard from './pages/AdminDashboard';
import AdminSalesPage from './pages/AdminSalesPage';
import AdminExpensesPage from './pages/AdminExpensesPage';
import AdminReportsPage from './pages/AdminReportsPage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="fullpage-loader">
        <div className="spinner" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/employee'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Employee Routes */}
      <Route
        path="/employee"
        element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/sales"
        element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeSalesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/expenses"
        element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeExpensesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/shop-rent"
        element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeShopRentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/history"
        element={
          <ProtectedRoute allowedRoles={['employee']}>
            <EmployeeHistoryPage />
          </ProtectedRoute>
        }
      />

      {/* Admin Routes (Strictly Read-Only) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/sales"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminSalesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/expenses"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminExpensesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminReportsPage />
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
