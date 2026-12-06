import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Shield,
  Building2,
  Plus,
  Search,
  Filter,
  CheckCircle,
  Loader2,
  X,
  Edit3,
  Key,
  Trash2,
  Power,
  CheckSquare,
  Square,
  Lock,
  CreditCard,
  FileText,
  AlertTriangle,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  Upload
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { readAndOptimizeLogoFile } from '../utils/imageUpload';

export const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'company'>('users');
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  // -------------------------------------------------------------
  // QUERIES
  // -------------------------------------------------------------
  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['systemUsers'],
    queryFn: async () => (await api.get('/auth/users')).data.data
  });

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['systemRoles'],
    queryFn: async () => (await api.get('/auth/roles')).data.data
  });

  const { data: permissionsData } = useQuery({
    queryKey: ['systemPermissions'],
    queryFn: async () => (await api.get('/auth/permissions')).data.data
  });

  const { data: companyProfile, isLoading: companyLoading } = useQuery({
    queryKey: ['systemCompany'],
    queryFn: async () => (await api.get('/auth/company')).data.data
  });

  // -------------------------------------------------------------
  // USER MANAGEMENT STATE
  // -------------------------------------------------------------
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  // Modals
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [resetPassModalOpen, setResetPassModalOpen] = useState(false);
  const [resetPassUser, setResetPassUser] = useState<any | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');

  // Form State: Add/Edit User
  const [userForm, setUserForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    roleIds: [] as string[]
  });

  // -------------------------------------------------------------
  // ROLE & PERMISSIONS STATE
  // -------------------------------------------------------------
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({
    name: '',
    code: '',
    description: ''
  });

  const [permMatrixRole, setPermMatrixRole] = useState<any | null>(null);
  const [selectedPermIds, setSelectedPermIds] = useState<string[]>([]);

  // -------------------------------------------------------------
  // COMPANY FORM STATE
  // -------------------------------------------------------------
  const [companyForm, setCompanyForm] = useState({
    name: '',
    taxNumber: '',
    panNumber: '',
    email: '',
    phone: '',
    website: '',
    logoUrl: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    currency: 'INR'
  });

  // Pre-fill company form when loaded
  React.useEffect(() => {
    if (companyProfile) {
      setCompanyForm({
        name: companyProfile.name || '',
        taxNumber: companyProfile.taxNumber || '',
        panNumber: companyProfile.panNumber || '',
        email: companyProfile.email || '',
        phone: companyProfile.phone || '',
        website: companyProfile.website || '',
        logoUrl: companyProfile.logoUrl || '',
        address: companyProfile.address || '',
        city: companyProfile.city || '',
        state: companyProfile.state || '',
        pincode: companyProfile.pincode || '',
        country: companyProfile.country || 'India',
        currency: companyProfile.currency || 'INR'
      });
    }
  }, [companyProfile]);

  // -------------------------------------------------------------
  // FILTERED USERS
  // -------------------------------------------------------------
  const filteredUsers = useMemo(() => {
    return users.filter((u: any) => {
      const matchSearch =
        userSearch.trim() === '' ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
        (u.phone && u.phone.includes(userSearch));

      const matchRole =
        userRoleFilter === 'ALL' || (u.roles && u.roles.includes(userRoleFilter));

      const matchStatus =
        userStatusFilter === 'ALL' ||
        (userStatusFilter === 'ACTIVE' && u.isActive) ||
        (userStatusFilter === 'DISABLED' && !u.isActive);

      return matchSearch && matchRole && matchStatus;
    });
  }, [users, userSearch, userRoleFilter, userStatusFilter]);

  // -------------------------------------------------------------
  // HANDLERS: USER CRUD
  // -------------------------------------------------------------
  const openAddUserModal = () => {
    setEditingUser(null);
    setUserForm({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      roleIds: roles[0] ? [roles[0].id] : []
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (u: any) => {
    setEditingUser(u);
    setUserForm({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      password: '',
      phone: u.phone || '',
      roleIds: u.roleIds || []
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        // Update user
        await api.put(`/auth/users/${editingUser.id}`, {
          firstName: userForm.firstName,
          lastName: userForm.lastName,
          email: userForm.email,
          phone: userForm.phone,
          roleIds: userForm.roleIds
        });
        alert('User details updated successfully!');
      } else {
        // Create user
        if (!userForm.password || userForm.password.length < 8 || !/[A-Za-z]/.test(userForm.password) || !/[0-9]/.test(userForm.password)) {
          alert('Password must be at least 8 characters and include at least one letter and one number.');
          return;
        }
        await api.post('/auth/users', userForm);
        alert('New user created successfully!');
      }
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
      setUserModalOpen(false);
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Operation failed');
    }
  };

  const handleToggleUserStatus = async (u: any) => {
    if (u.id === currentUser?.id) {
      alert('Security Protection: You cannot deactivate your own account.');
      return;
    }
    const actionName = u.isActive ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${actionName} user "${u.firstName} ${u.lastName}"?`)) {
      return;
    }
    try {
      await api.patch(`/auth/users/${u.id}/status`);
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const handleOpenResetPass = (u: any) => {
    setResetPassUser(u);
    setNewPasswordValue('');
    setResetPassModalOpen(true);
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPassUser) return;
    if (newPasswordValue.length < 8 || !/[A-Za-z]/.test(newPasswordValue) || !/[0-9]/.test(newPasswordValue)) {
      alert('New password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    try {
      await api.post(`/auth/users/${resetPassUser.id}/reset-password`, {
        newPassword: newPasswordValue
      });
      alert(`Password reset successfully for ${resetPassUser.firstName}!`);
      setResetPassModalOpen(false);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reset password');
    }
  };

  const handleDeleteUser = async (u: any) => {
    if (u.id === currentUser?.id) {
      alert('Security Protection: You cannot delete your own account.');
      return;
    }
    if (!confirm(`Delete user "${u.firstName} ${u.lastName}" (${u.email})? If this user has created orders or records, their account will be safely archived instead.`)) {
      return;
    }
    try {
      const res = await api.delete(`/auth/users/${u.id}`);
      alert(res.data.message || 'User deleted or archived.');
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: ROLES & PERMISSIONS
  // -------------------------------------------------------------
  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/roles', newRoleForm);
      alert('Role created successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
      setRoleModalOpen(false);
      setNewRoleForm({ name: '', code: '', description: '' });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create role');
    }
  };

  const openPermissionMatrix = (role: any) => {
    setPermMatrixRole(role);
    const existingPermIds = (role.rolePermissions || []).map((rp: any) => rp.permissionId);
    setSelectedPermIds(existingPermIds);
  };

  const togglePermission = (permId: string) => {
    setSelectedPermIds(prev =>
      prev.includes(permId) ? prev.filter(id => id !== permId) : [...prev, permId]
    );
  };

  const toggleModulePermissions = (modulePerms: any[], allSelected: boolean) => {
    const modulePermIds = modulePerms.map(p => p.id);
    if (allSelected) {
      // Unselect all in module
      setSelectedPermIds(prev => prev.filter(id => !modulePermIds.includes(id)));
    } else {
      // Select all in module
      setSelectedPermIds(prev => Array.from(new Set([...prev, ...modulePermIds])));
    }
  };

  const handleSavePermissions = async () => {
    if (!permMatrixRole) return;
    try {
      await api.put(`/auth/roles/${permMatrixRole.id}/permissions`, {
        permissionIds: selectedPermIds
      });
      alert(`Permissions updated successfully for "${permMatrixRole.name}"!`);
      queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
      setPermMatrixRole(null);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update permissions');
    }
  };

  const handleDeleteRole = async (role: any) => {
    if (role.isSystem) {
      alert('Protected: System standard roles cannot be deleted.');
      return;
    }
    if (!confirm(`Are you sure you want to delete role "${role.name}"?`)) return;
    try {
      await api.delete(`/auth/roles/${role.id}`);
      alert('Role deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete role');
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: COMPANY PROFILE
  // -------------------------------------------------------------
  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/company', companyForm);
      alert('Company profile & statutory details updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemCompany'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update company profile');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">System Settings & Governance</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Single-Company ERP: User Management, Roles & Granular Permissions & Business Identity
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            onClick={openAddUserModal}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add New User</span>
          </button>
        )}

        {activeTab === 'roles' && (
          <button
            onClick={() => setRoleModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create Custom Role</span>
          </button>
        )}
      </div>

      {/* 2. NAVIGATION TABS */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center space-x-2 py-3 border-b-2 transition-all ${
            activeTab === 'users' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>System Users ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('roles')}
          className={`flex items-center space-x-2 py-3 border-b-2 transition-all ${
            activeTab === 'roles' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Roles & Permissions Matrix ({roles.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('company')}
          className={`flex items-center space-x-2 py-3 border-b-2 transition-all ${
            activeTab === 'company' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Company & Legal Profile</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: USERS MANAGEMENT                                         */}
      {/* ============================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="bg-white p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-2 flex-1 min-w-[240px]">
              <div className="relative w-full max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search user by name, email or phone..."
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Role:</span>
              <select
                value={userRoleFilter}
                onChange={e => setUserRoleFilter(e.target.value)}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Roles</option>
                {roles.map((r: any) => (
                  <option key={r.id} value={r.name}>{r.name}</option>
                ))}
              </select>

              <span className="text-slate-500 font-medium ml-2">Status:</span>
              <select
                value={userStatusFilter}
                onChange={e => setUserStatusFilter(e.target.value)}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Only</option>
                <option value="DISABLED">Disabled Only</option>
              </select>
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Contact</th>
                    <th className="py-2.5 px-3">Assigned Roles</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Last Login</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersLoading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                        <span className="text-slate-500 text-xs">Loading authorized users...</span>
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No system users found matching the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u: any) => (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-7 h-7 bg-blue-100 text-blue-700 font-bold rounded-full flex items-center justify-center text-xs uppercase">
                              {u.firstName?.[0]}{u.lastName?.[0]}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">{u.firstName} {u.lastName}</p>
                              <p className="text-[11px] text-slate-500">{u.email}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-slate-600">
                          {u.phone ? (
                            <span className="flex items-center space-x-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{u.phone}</span>
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap gap-1">
                            {u.roles && u.roles.length > 0 ? (
                              u.roles.map((r: string, idx: number) => (
                                <span
                                  key={idx}
                                  className={`px-2 py-0.5 text-[10px] font-semibold border ${
                                    r === 'Super Administrator'
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : r === 'Administrator'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {r}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 text-[11px]">No Role</span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => handleToggleUserStatus(u)}
                            title="Click to toggle account status"
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] font-bold border transition-colors ${
                              u.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                            }`}
                          >
                            <Power className="w-2.5 h-2.5" />
                            <span>{u.isActive ? 'ACTIVE' : 'DISABLED'}</span>
                          </button>
                        </td>

                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                          {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : 'Never'}
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <button
                              onClick={() => openEditUserModal(u)}
                              title="Edit User Profile & Roles"
                              className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleOpenResetPass(u)}
                              title="Reset Password"
                              className="p-1 text-slate-500 hover:text-amber-600 hover:bg-amber-50 border border-slate-200 transition-colors"
                            >
                              <Key className="w-3.5 h-3.5" />
                            </button>

                            {u.id !== currentUser?.id && (
                              <button
                                onClick={() => handleDeleteUser(u)}
                                title="Delete / Deactivate User"
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: ROLES & PERMISSIONS MATRIX                               */}
      {/* ============================================================== */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800 flex items-start space-x-2">
            <Shield className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Role-Based Access Control (RBAC) Governance</p>
              <p className="text-[11px] text-blue-700 mt-0.5">
                Each role defines what operations users can perform across CRM, Orders, Inventory, Purchase, Production, Finance, and Settings.
                Click <strong>"Configure Permissions"</strong> on any role to customize its access matrix.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rolesLoading ? (
              <div className="col-span-3 py-12 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                <span className="text-slate-500 text-xs">Loading roles catalog...</span>
              </div>
            ) : (
              roles.map((r: any) => (
                <div key={r.id} className="bg-white border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-bold text-sm text-slate-900">{r.name}</h4>
                      <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 border border-slate-200">
                        {r.code}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 mb-3 min-h-[36px]">
                      {r.description || 'Custom company operational role'}
                    </p>

                    <div className="flex items-center space-x-3 text-xs text-slate-600 mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Assigned Users</span>
                        <span className="font-bold text-slate-800">{r.userCount || 0} Staff</span>
                      </div>
                      <div className="border-l border-slate-200 pl-3">
                        <span className="text-slate-400 block text-[10px] uppercase">Granted Perms</span>
                        <span className="font-bold text-blue-600">{r.rolePermissions?.length || 0} Actions</span>
                      </div>
                      {r.isSystem && (
                        <div className="ml-auto">
                          <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 font-semibold border border-blue-200">
                            System Role
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      onClick={() => openPermissionMatrix(r)}
                      className="px-3 py-1.5 bg-blue-50 border border-blue-300 hover:bg-blue-600 hover:text-white text-blue-700 font-semibold text-xs flex items-center space-x-1.5 transition-colors"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Configure Permissions</span>
                    </button>

                    {!r.isSystem && (
                      <button
                        onClick={() => handleDeleteRole(r)}
                        title="Delete custom role"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: COMPANY & LEGAL PROFILE                                  */}
      {/* ============================================================== */}
      {activeTab === 'company' && (
        <div className="bg-white border border-slate-200 p-6 shadow-xs max-w-4xl space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-bold text-base text-slate-900">Company Identity & Statutory Details</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              These details are automatically printed on Sales Orders, Quotations, Invoices, Delivery Challans and Inbound GRN documents.
            </p>
          </div>

          {companyLoading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
            </div>
          ) : (
            <form onSubmit={handleSaveCompany} className="space-y-4 text-xs">
              <div className="flex items-center space-x-4 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden shrink-0">
                  {companyForm.logoUrl ? (
                    <img src={companyForm.logoUrl} alt="Company Logo" className="w-full h-full object-contain" />
                  ) : (
                    <Building2 className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800">Company Brand Logo</p>
                  <p className="text-[11px] text-slate-500">PNG, JPG, WEBP or SVG (max 5MB)</p>
                </div>
                <div className="flex items-center space-x-2">
                  <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{companyForm.logoUrl ? 'Change' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const logoData = await readAndOptimizeLogoFile(file);
                          setCompanyForm(prev => ({ ...prev, logoUrl: logoData }));
                        } catch (err: any) {
                          alert(err.message || 'Invalid logo image');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {companyForm.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setCompanyForm(prev => ({ ...prev, logoUrl: '' }))}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company Legal Name *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.name}
                    onChange={e => setCompanyForm({ ...companyForm, name: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">GSTIN Tax Identifier</label>
                  <input
                    type="text"
                    placeholder="e.g. 24AAACA1234A1Z5"
                    value={companyForm.taxNumber}
                    onChange={e => setCompanyForm({ ...companyForm, taxNumber: e.target.value.toUpperCase() })}
                    className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PAN Card Number</label>
                  <input
                    type="text"
                    placeholder="e.g. AAACA1234A"
                    value={companyForm.panNumber}
                    onChange={e => setCompanyForm({ ...companyForm, panNumber: e.target.value.toUpperCase() })}
                    className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Email Address *</label>
                  <input
                    type="email"
                    required
                    value={companyForm.email}
                    onChange={e => setCompanyForm({ ...companyForm, email: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Contact Phone *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.phone}
                    onChange={e => setCompanyForm({ ...companyForm, phone: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Website</label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={companyForm.website}
                    onChange={e => setCompanyForm({ ...companyForm, website: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Registered Address (Factory / Premises) *</label>
                <textarea
                  rows={2}
                  required
                  value={companyForm.address}
                  onChange={e => setCompanyForm({ ...companyForm, address: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.city}
                    onChange={e => setCompanyForm({ ...companyForm, city: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.state}
                    onChange={e => setCompanyForm({ ...companyForm, state: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pincode *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.pincode}
                    onChange={e => setCompanyForm({ ...companyForm, pincode: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-none shadow-xs transition-colors"
                >
                  Save Business Profile
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ADD / EDIT USER                                          */}
      {/* ============================================================== */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                {editingUser ? `Edit User Profile: ${editingUser.firstName} ${editingUser.lastName}` : 'Add New System User'}
              </h3>
              <button onClick={() => setUserModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    required
                    value={userForm.firstName}
                    onChange={e => setUserForm({ ...userForm, firstName: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    required
                    value={userForm.lastName}
                    onChange={e => setUserForm({ ...userForm, lastName: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={userForm.email}
                    onChange={e => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Phone</label>
                  <input
                    type="text"
                    value={userForm.phone}
                    onChange={e => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+91..."
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {!editingUser && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Initial Password *</label>
                  <input
                    type="password"
                    required
                    value={userForm.password}
                    onChange={e => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="Min 8 chars (letters + numbers)"
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Roles (RBAC Access)</label>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 p-2.5 max-h-40 overflow-y-auto">
                  {roles.map((r: any) => {
                    const checked = userForm.roleIds.includes(r.id);
                    return (
                      <label key={r.id} className="flex items-center space-x-2 text-xs cursor-pointer hover:bg-slate-50 p-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (checked) {
                              setUserForm({
                                ...userForm,
                                roleIds: userForm.roleIds.filter(id => id !== r.id)
                              });
                            } else {
                              setUserForm({
                                ...userForm,
                                roleIds: [...userForm.roleIds, r.id]
                              });
                            }
                          }}
                          className="rounded-none border-slate-300 text-blue-600 focus:ring-0"
                        />
                        <span className="text-slate-800">{r.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: RESET PASSWORD                                           */}
      {/* ============================================================== */}
      {resetPassModalOpen && resetPassUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Reset Password</h3>
              <button onClick={() => setResetPassModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveResetPassword} className="space-y-4 text-xs">
              <p className="text-slate-600 text-xs">
                Set a new password for <span className="font-bold text-slate-900">{resetPassUser.firstName} {resetPassUser.lastName}</span> ({resetPassUser.email}).
                Their current session will be immediately revoked.
              </p>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  value={newPasswordValue}
                  onChange={e => setNewPasswordValue(e.target.value)}
                  placeholder="Min 8 chars (letters + numbers)"
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setResetPassModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CREATE CUSTOM ROLE                                       */}
      {/* ============================================================== */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Create Custom Organization Role</h3>
              <button onClick={() => setRoleModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleCreateRole} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Junior Sales Executive, Store Dispatcher"
                  value={newRoleForm.name}
                  onChange={e => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JR_SALES, STORE_DISPATCH"
                  value={newRoleForm.code}
                  onChange={e => setNewRoleForm({ ...newRoleForm, code: e.target.value.toUpperCase() })}
                  className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Description</label>
                <textarea
                  rows={2}
                  placeholder="Explain operational responsibilities of this role..."
                  value={newRoleForm.description}
                  onChange={e => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VISUAL PERMISSIONS MATRIX CHECKLIST                      */}
      {/* ============================================================== */}
      {permMatrixRole && permissionsData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center space-x-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-900">
                    Permissions Matrix: {permMatrixRole.name}
                  </h3>
                  <span className="font-mono text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5">
                    {permMatrixRole.code}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Check or uncheck the specific actions this role is authorized to perform in each module.
                </p>
              </div>

              <button onClick={() => setPermMatrixRole(null)}>
                <X className="w-5 h-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            {/* Matrix Body */}
            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              {Object.entries(permissionsData.grouped || {}).map(([moduleName, modulePerms]: [string, any]) => {
                const modulePermIds = modulePerms.map((p: any) => p.id);
                const allSelected = modulePermIds.every((id: string) => selectedPermIds.includes(id));
                const someSelected = modulePermIds.some((id: string) => selectedPermIds.includes(id)) && !allSelected;

                return (
                  <div key={moduleName} className="border border-slate-200 bg-white">
                    {/* Module Header Bar */}
                    <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => toggleModulePermissions(modulePerms, allSelected)}
                          className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 hover:text-blue-600"
                        >
                          {allSelected ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : someSelected ? (
                            <div className="w-4 h-4 border border-blue-600 bg-blue-100 flex items-center justify-center">
                              <div className="w-2 h-2 bg-blue-600" />
                            </div>
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                          <span className="uppercase tracking-wider text-[11px]">{moduleName}</span>
                        </button>
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({modulePerms.filter((p: any) => selectedPermIds.includes(p.id)).length} of {modulePerms.length} enabled)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleModulePermissions(modulePerms, allSelected)}
                        className="text-[10px] text-blue-600 hover:underline font-semibold"
                      >
                        {allSelected ? 'Deselect Module' : 'Select All'}
                      </button>
                    </div>

                    {/* Permissions Grid */}
                    <div className="p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {modulePerms.map((p: any) => {
                        const isChecked = selectedPermIds.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-start space-x-2 p-2 border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-blue-50/60 border-blue-200 text-blue-900'
                                : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => togglePermission(p.id)}
                              className="mt-0.5 rounded-none border-slate-300 text-blue-600 focus:ring-0"
                            />
                            <div>
                              <p className="font-semibold text-[11px] leading-tight">{p.action}</p>
                              {p.description && (
                                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{p.description}</p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-600 font-medium">
                Total <strong className="text-blue-600">{selectedPermIds.length}</strong> permissions assigned
              </span>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setPermMatrixRole(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs"
                >
                  Save Permissions Matrix
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
