import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  Camera,
  Building2,
  ShieldCheck,
  Boxes,
  ShoppingBag,
  ShoppingCart,
  PackageCheck,
  Receipt,
  KeyRound
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { GlobalSearchModal } from '../components/common/GlobalSearchModal';
import { BarcodeScannerModal } from '../components/common/BarcodeScannerModal';

interface NavItem {
  name: string;
  path: string;
  icon: any;
  permissionModule: string;
}

export const AppLayout: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passLoading, setPassLoading] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Close mobile drawer on route transition
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (user?.company?.name) {
      document.title = user.company.name;
    }
  }, [user?.company?.name]);

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Main navigation items filtered strictly by user's RBAC permissions
  const allNavItems: NavItem[] = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, permissionModule: 'DASHBOARD' },
    { name: 'Leads', path: '/leads', icon: Users, permissionModule: 'CRM' },
    { name: 'Products', path: '/products', icon: Boxes, permissionModule: 'INVENTORY' },
    { name: 'Order', path: '/orders', icon: ShoppingBag, permissionModule: 'ORDERS' },
    { name: 'Purchase / Procurement', path: '/purchase', icon: ShoppingCart, permissionModule: 'PURCHASE' },
    { name: 'Inventory', path: '/inventory', icon: PackageCheck, permissionModule: 'INVENTORY' },
    { name: 'Other Expenses', path: '/expenses', icon: Receipt, permissionModule: 'FINANCE' },
    { name: 'System Settings', path: '/settings', icon: Settings, permissionModule: 'SETTINGS' }
  ];

  const navItems = allNavItems.filter((item) => hasPermission(item.permissionModule, 'VIEW'));

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    if (passForm.newPassword.length < 8 || !/[A-Za-z]/.test(passForm.newPassword) || !/[0-9]/.test(passForm.newPassword)) {
      setPassError('New password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (passForm.newPassword !== passForm.confirmPassword) {
      setPassError('New passwords do not match.');
      return;
    }
    setPassLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword
      });
      alert('Password changed successfully. Please sign in with your new password.');
      setChangePassOpen(false);
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      logout();
    } catch (err: any) {
      setPassError(err.response?.data?.message || 'Failed to update password');
    } finally {
      setPassLoading(false);
    }
  };

  const handleScanSuccess = (code: string) => {
    navigate(`/inventory?search=${encodeURIComponent(code)}`);
  };

  // Derive current active menu name from location.pathname
  const getCurrentMenuName = () => {
    const path = location.pathname;
    if (path.startsWith('/inventory')) return 'Inventory';
    if (path.startsWith('/expenses')) return 'Other Expenses';
    if (path.startsWith('/purchase') || path.startsWith('/vendors') || path.startsWith('/suppliers')) return 'Purchase / Procurement';
    if (path.startsWith('/orders')) return 'Order';
    if (path.startsWith('/products')) return 'Products';
    if (path.startsWith('/crm') || path.startsWith('/leads')) return 'Leads';
    if (path.startsWith('/settings')) return 'System Settings';
    return 'Dashboard';
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* ============================================================== */}
      {/* 1. DESKTOP SIDEBAR                                             */}
      {/* ============================================================== */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-30 shadow-sm">
        {/* Brand Header */}
        <div className="h-16 flex items-center px-6 border-b border-slate-100 space-x-3">
          {user?.company?.logoUrl ? (
            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={user.company.logoUrl}
                alt={user.company.name || 'Company Logo'}
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-bold text-sm tracking-tight text-slate-900 leading-none truncate">
              {user?.company?.name || 'Company ERP'}
            </h1>
            <p className="text-[10px] text-slate-500 font-medium tracking-wider mt-0.5 truncate">
              {user?.company?.website || 'Business Workspace'}
            </p>
          </div>
        </div>

        {/* Navigation Items (Single Menu Items - No Submenus) */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) => {
                  const isHighlighted = isActive || (item.path !== '/' && location.pathname.startsWith(item.path));
                  return `flex items-center px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                    isHighlighted
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`;
                }}
              >
                <Icon className="w-4 h-4 mr-3 flex-shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </div>

        {/* Active Company Indicator */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center space-x-2 text-xs text-slate-600 px-2 py-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="truncate font-medium">{user?.company?.name || 'Company Workspace'}</span>
          </div>
        </div>
      </aside>

      {/* ============================================================== */}
      {/* 2. MOBILE DRAWER NAVIGATION                                    */}
      {/* ============================================================== */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex flex-col w-72 max-w-xs bg-white shadow-2xl z-10">
            <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
              <div className="flex items-center space-x-3 min-w-0">
                {user?.company?.logoUrl ? (
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={user.company.logoUrl}
                      alt={user.company.name || 'Company Logo'}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                )}
                <span className="font-bold text-slate-800 text-sm truncate">
                  {user?.company?.name || 'Company ERP'}
                </span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) => {
                      const isHighlighted = isActive || (item.path !== '/' && location.pathname.startsWith(item.path));
                      return `flex items-center px-3.5 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                        isHighlighted
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`;
                    }}
                  >
                    <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. MAIN CONTENT CONTAINER & TOP NAVIGATION                     */}
      {/* ============================================================== */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 shadow-2xs">
          {/* Left: Mobile Toggle & Page Breadcrumb */}
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-semibold text-slate-900">
                {getCurrentMenuName()}
              </span>
            </div>
          </div>

          {/* Right: Search, Scanner, Profile & Quick Actions */}
          <div className="flex items-center space-x-3">
            {/* Global Search Trigger (Ctrl+K) */}
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center space-x-3 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors text-xs"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search anything...</span>
              <kbd className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-400 font-mono">
                ⌘K
              </kbd>
            </button>

            {/* Mobile Search Button */}
            <button
              onClick={() => setSearchOpen(true)}
              className="sm:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Barcode/QR Scanner Trigger */}
            <button
              onClick={() => setScannerOpen(true)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 relative group"
              title="Open Barcode / QR Scanner"
            >
              <Camera className="w-4 h-4" />
            </button>

            {/* Notification Bell */}
            <button className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 relative">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-blue-600 rounded-full" />
            </button>

            <div className="h-5 w-px bg-slate-200" />

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-semibold">
                  {user?.firstName ? user.firstName.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold text-slate-800 leading-none">
                    {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Administrator'}
                  </p>
                  <p className="text-[10px] text-slate-500 capitalize mt-0.5">
                    {user?.roles?.[0]?.toLowerCase() || 'Admin'}
                  </p>
                </div>
              </button>

              {/* Profile Menu Dropdown */}
              {profileDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setProfileDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900">
                        {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        setPassError(null);
                        setChangePassOpen(true);
                      }}
                      className="w-full flex items-center px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <KeyRound className="w-3.5 h-3.5 mr-2 text-slate-400" />
                      Change Password
                    </button>
                    {hasPermission('SETTINGS', 'VIEW') && (
                      <button
                        onClick={() => {
                          setProfileDropdownOpen(false);
                          navigate('/settings');
                        }}
                        className="w-full flex items-center px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <Settings className="w-3.5 h-3.5 mr-2 text-slate-400" />
                        Settings & Preferences
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center px-4 py-2 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="w-3.5 h-3.5 mr-2 text-rose-500" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content View Outlet */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1700px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Global Modals */}
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />

      {/* Change Password Modal */}
      {changePassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-sm w-full p-6 shadow-2xl border border-slate-200 rounded-xl">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Change My Password</h3>
              <button onClick={() => setChangePassOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            {passError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {passError}
              </div>
            )}
            <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Password *</label>
                <input
                  type="password"
                  required
                  value={passForm.currentPassword}
                  onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })}
                  className="w-full p-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  value={passForm.newPassword}
                  onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })}
                  placeholder="Min 8 chars (letters + numbers)"
                  className="w-full p-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirm New Password *</label>
                <input
                  type="password"
                  required
                  value={passForm.confirmPassword}
                  onChange={(e) => setPassForm({ ...passForm, confirmPassword: e.target.value })}
                  className="w-full p-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setChangePassOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passLoading}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {passLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
