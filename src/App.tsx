import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CRMPage } from './pages/CRMPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProductsPage } from './pages/ProductsPage';
import { PurchasePage } from './pages/PurchasePage';
import { InventoryPage } from './pages/InventoryPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { OrdersPage } from './modules/orders/OrdersPage';
import { OrderDetailPage } from './modules/orders/OrderDetailPage';
import { OrderAnalyticsPage } from './modules/orders/OrderAnalyticsPage';
import { Loader2 } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const PermissionRoute: React.FC<{ module: string; action?: string; children: React.ReactNode }> = ({
  module,
  action = 'VIEW',
  children
}) => {
  const { hasPermission } = useAuth();
  if (!hasPermission(module, action)) {
    return (
      <div className="p-10 text-center bg-white border border-slate-200 max-w-lg mx-auto mt-10">
        <h3 className="text-base font-bold text-rose-700">Access Restricted</h3>
        <p className="text-xs text-slate-500 mt-1">
          You do not have permission ({module}:{action}) to view this section. Please contact your Super Administrator.
        </p>
      </div>
    );
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PermissionRoute module="DASHBOARD"><DashboardPage /></PermissionRoute>} />
              <Route path="crm" element={<Navigate to="/leads" replace />} />
              <Route path="crm/leads" element={<Navigate to="/leads" replace />} />
              <Route path="crm/follow-ups" element={<Navigate to="/leads/follow-ups" replace />} />
              <Route path="crm/leads/:id" element={<PermissionRoute module="CRM"><CRMPage /></PermissionRoute>} />
              <Route path="leads" element={<PermissionRoute module="CRM"><CRMPage /></PermissionRoute>} />
              <Route path="leads/follow-ups" element={<PermissionRoute module="CRM"><CRMPage /></PermissionRoute>} />
              <Route path="leads/:id" element={<PermissionRoute module="CRM"><CRMPage /></PermissionRoute>} />
              <Route path="products" element={<PermissionRoute module="INVENTORY"><ProductsPage /></PermissionRoute>} />
              <Route path="products/new" element={<PermissionRoute module="INVENTORY" action="CREATE"><ProductsPage /></PermissionRoute>} />
              <Route path="products/categories" element={<PermissionRoute module="INVENTORY"><ProductsPage activeSection="categories" /></PermissionRoute>} />
              <Route path="products/units" element={<PermissionRoute module="INVENTORY"><ProductsPage activeSection="units" /></PermissionRoute>} />
              <Route path="products/brands" element={<PermissionRoute module="INVENTORY"><ProductsPage activeSection="brands" /></PermissionRoute>} />
              <Route path="products/skus" element={<PermissionRoute module="INVENTORY"><ProductsPage activeSection="skus" /></PermissionRoute>} />
              <Route path="products/pricing" element={<PermissionRoute module="INVENTORY"><ProductsPage activeSection="pricing" /></PermissionRoute>} />
              <Route path="products/recipes" element={<PermissionRoute module="INVENTORY"><ProductsPage activeSection="recipes" /></PermissionRoute>} />
              <Route path="products/:id" element={<PermissionRoute module="INVENTORY"><ProductsPage /></PermissionRoute>} />
              <Route path="orders" element={<PermissionRoute module="ORDERS"><OrdersPage /></PermissionRoute>} />
              <Route path="orders/analytics" element={<PermissionRoute module="ORDERS"><OrderAnalyticsPage /></PermissionRoute>} />
              <Route path="orders/dashboard" element={<PermissionRoute module="ORDERS"><OrderAnalyticsPage /></PermissionRoute>} />
              <Route path="orders/:id" element={<PermissionRoute module="ORDERS"><OrderDetailPage /></PermissionRoute>} />
              <Route path="sales" element={<Navigate to="/orders" replace />} />
              <Route path="purchase" element={<PermissionRoute module="PURCHASE"><PurchasePage /></PermissionRoute>} />
              <Route path="purchase/:tab" element={<PermissionRoute module="PURCHASE"><PurchasePage /></PermissionRoute>} />
              <Route path="vendors" element={<Navigate to="/purchase/vendors" replace />} />
              <Route path="suppliers" element={<Navigate to="/purchase/vendors" replace />} />
              <Route path="inventory" element={<PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute>} />
              <Route path="inventory/:tab" element={<PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute>} />
              <Route path="expenses" element={<PermissionRoute module="FINANCE"><ExpensesPage /></PermissionRoute>} />
              <Route path="settings" element={<PermissionRoute module="SETTINGS"><SettingsPage /></PermissionRoute>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};
