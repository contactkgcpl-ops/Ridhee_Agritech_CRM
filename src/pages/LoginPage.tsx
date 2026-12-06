import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Eye,
  EyeOff,
  User,
  Globe,
  Upload,
  X,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { readAndOptimizeLogoFile } from '../utils/imageUpload';

interface SetupCompanyInfo {
  id?: string;
  name: string;
  website?: string;
  logoUrl?: string;
}

export const LoginPage: React.FC = () => {
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [isInitialized, setIsInitialized] = useState(true);
  const [setupStep, setSetupStep] = useState<1 | 2>(1);
  const [companyInfo, setCompanyInfo] = useState<SetupCompanyInfo | null>(null);

  // Login State (zero autofill / zero hardcoded credentials)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 1: Company Creation Form
  const [companyForm, setCompanyForm] = useState({
    companyName: '',
    website: '',
    logoUrl: ''
  });

  // Step 2: Master Admin Form
  const [adminForm, setAdminForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showSetupPass, setShowSetupPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
      return;
    }

    let mounted = true;
    async function checkSetup() {
      try {
        const res = await api.get('/auth/setup-status');
        if (mounted && res.data?.success) {
          const data = res.data.data || {};
          const initialized = Boolean(data.isInitialized);
          setIsInitialized(initialized);

          if (data.company?.name) {
            const loadedCompany: SetupCompanyInfo = {
              id: data.company.id,
              name: data.company.name,
              website: data.company.website || '',
              logoUrl: data.company.logoUrl || ''
            };
            setCompanyInfo(loadedCompany);
            setCompanyForm({
              companyName: loadedCompany.name,
              website: loadedCompany.website || '',
              logoUrl: loadedCompany.logoUrl || ''
            });
            document.title = loadedCompany.name;
            if (!initialized) {
              setSetupStep(2);
            }
          } else {
            setCompanyInfo(null);
            setSetupStep(1);
          }
        }
      } catch {
        if (mounted) setIsInitialized(true);
      } finally {
        if (mounted) setCheckingSetup(false);
      }
    }
    checkSetup();
    return () => {
      mounted = false;
    };
  }, [user, navigate]);

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const optimizedLogo = await readAndOptimizeLogoFile(file);
      setCompanyForm((prev) => ({ ...prev, logoUrl: optimizedLogo }));
    } catch (err: any) {
      setError(err.message || 'Could not process logo image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleStep1CompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!companyForm.companyName.trim()) {
      setError('Company name is required.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/setup-company', {
        companyName: companyForm.companyName.trim(),
        website: companyForm.website.trim() || undefined,
        logoUrl: companyForm.logoUrl || undefined
      });
      if (res.data?.success) {
        const saved = res.data.data;
        const savedInfo: SetupCompanyInfo = {
          id: saved.id,
          name: saved.name,
          website: saved.website || '',
          logoUrl: saved.logoUrl || ''
        };
        setCompanyInfo(savedInfo);
        document.title = savedInfo.name;
        setSetupStep(2);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save company profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleStep2AdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!adminForm.name.trim()) {
      setError('Administrator name is required.');
      return;
    }
    if (adminForm.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Za-z]/.test(adminForm.password) || !/[0-9]/.test(adminForm.password)) {
      setError('Password must include at least one letter and one number.');
      return;
    }
    if (adminForm.password !== adminForm.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/setup-admin', {
        name: adminForm.name.trim(),
        email: adminForm.email.trim(),
        password: adminForm.password
      });
      if (res.data?.success) {
        login(res.data.data.accessToken, res.data.data.user);
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create Master Admin account.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.post('/auth/login', {
        email: email.trim(),
        password
      });
      if (res.data.success) {
        login(res.data.data.accessToken, res.data.data.user);
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          'Authentication failed. Please verify your email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const activeLogo = isInitialized
    ? companyInfo?.logoUrl
    : setupStep === 1
      ? companyForm.logoUrl
      : companyInfo?.logoUrl || companyForm.logoUrl;

  const activeHeading = isInitialized
    ? companyInfo?.name || 'Workspace Sign In'
    : setupStep === 1
      ? companyForm.companyName.trim() || 'Create Your Company'
      : companyInfo?.name || 'Master Admin Setup';

  const activeSubtitle = isInitialized
    ? 'Sign in with your authorized account'
    : setupStep === 1
      ? 'Step 1 of 2 — Set up your company profile & brand logo'
      : 'Step 2 of 2 — Create your Master Administrator account';

  if (checkingSetup) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center space-y-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <span className="text-xs font-medium text-slate-500">Checking workspace setup...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-50 via-white to-teal-50/60 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      {/* Subtle Light Ambient Accents */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-teal-100/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-sky-100/50 blur-3xl" />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          {activeLogo ? (
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-lg shadow-slate-200/80 border border-slate-200 flex items-center justify-center overflow-hidden">
              <img
                src={activeLogo}
                alt="Company Logo"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-lg shadow-teal-500/25">
              <Building2 className="w-7 h-7" />
            </div>
          )}
        </div>

        <h1 className="mt-4 text-center text-2xl font-bold tracking-tight text-slate-900">
          {activeHeading}
        </h1>
        <p className="mt-1.5 text-center text-xs text-slate-500">
          {activeSubtitle}
        </p>

        {companyInfo?.website && (isInitialized || setupStep === 2) && (
          <div className="mt-2.5 flex justify-center">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[11px] font-medium text-teal-700">
              <Globe className="w-3 h-3" />
              <span>{companyInfo.website}</span>
            </span>
          </div>
        )}
      </div>

      <div className="relative z-10 mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 shadow-xl shadow-slate-200/70 rounded-2xl border border-slate-200/90 sm:px-8">
          {/* 2-Step Stepper during Initial Setup */}
          {!isInitialized && (
            <div className="mb-6 flex items-center justify-between bg-slate-100/90 p-1.5 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSetupStep(1);
                }}
                className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                  setupStep === 1
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200/70'
                    : 'text-teal-700 hover:text-teal-800'
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  setupStep === 1 ? 'bg-teal-600 text-white' : 'bg-teal-100 text-teal-700'
                }`}>
                  {setupStep === 2 ? '✓' : '1'}
                </span>
                <span>Create Company</span>
              </button>

              <div className="w-2" />

              <div
                className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                  setupStep === 2
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200/70'
                    : 'text-slate-500'
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  setupStep === 2 ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-600'
                }`}>
                  2
                </span>
                <span>Master Admin</span>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start space-x-2">
              <span className="font-bold text-rose-600 shrink-0">Error:</span>
              <span>{error}</span>
            </div>
          )}

          {isInitialized ? (
            /* ============================================================ */
            /* LOGIN FORM                                                   */
            /* ============================================================ */
            <form className="space-y-4" onSubmit={handleLoginSubmit} autoComplete="off">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500 transition-all"
                    placeholder="Enter your registered email"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500 transition-all"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                    tabIndex={-1}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 shadow-md shadow-teal-600/20 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </button>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-center space-x-2 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Protected by Role-Based Access Control</span>
              </div>
            </form>
          ) : setupStep === 1 ? (
            /* ============================================================ */
            /* STEP 1: CREATE COMPANY (NAME, WEBSITE, LOGO UPLOAD)          */
            /* ============================================================ */
            <form className="space-y-4" onSubmit={handleStep1CompanySubmit} autoComplete="off">
              {/* Company Logo Upload */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Company Logo
                </label>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />

                {companyForm.logoUrl ? (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden shrink-0">
                        <img
                          src={companyForm.logoUrl}
                          alt="Logo Preview"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">Logo ready</p>
                        <p className="text-[11px] text-slate-500">Shown on login & sidebar</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompanyForm((prev) => ({ ...prev, logoUrl: '' }))}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                        title="Remove logo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center py-5 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50/70 hover:bg-teal-50/30 transition-all group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 group-hover:border-teal-300 group-hover:bg-teal-50 flex items-center justify-center text-slate-500 group-hover:text-teal-600 mb-2 shadow-xs transition-colors">
                      <Upload className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-slate-700">
                      Click to upload company logo
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      PNG, JPG, WEBP or SVG (max 5MB)
                    </span>
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Company Name *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={companyForm.companyName}
                    onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    placeholder="Enter your company name"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Company Website
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={companyForm.website}
                    onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    placeholder="https://yourcompany.com"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md shadow-teal-600/20 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <>
                    <span>Save Company & Continue</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </button>
            </form>
          ) : (
            /* ============================================================ */
            /* STEP 2: MASTER ADMIN SETUP (NAME, EMAIL, PASSWORD, CONFIRM)  */
            /* ============================================================ */
            <form className="space-y-3.5" onSubmit={handleStep2AdminSubmit} autoComplete="off">
              <div className="p-3 rounded-xl bg-teal-50/80 border border-teal-200/80 flex items-center justify-between">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {companyInfo?.name || companyForm.companyName}
                    </p>
                    <p className="text-[11px] text-teal-700">
                      Company saved • Create Master Admin
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSetupStep(1);
                  }}
                  className="inline-flex items-center space-x-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800 shrink-0 ml-2"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Master Admin Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={adminForm.name}
                    onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    placeholder="Enter full name"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Admin Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={adminForm.email}
                    onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    placeholder="admin@yourcompany.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showSetupPass ? 'text' : 'password'}
                    required
                    value={adminForm.password}
                    onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                    className="w-full pl-9 pr-9 py-2.5 text-xs bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    placeholder="Min 8 chars (letters + numbers)"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPass(!showSetupPass)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 p-0.5"
                    tabIndex={-1}
                  >
                    {showSetupPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <CheckCircle2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showSetupPass ? 'text' : 'password'}
                    required
                    value={adminForm.confirmPassword}
                    onChange={(e) => setAdminForm({ ...adminForm, confirmPassword: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50/60 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    placeholder="Re-enter password"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md shadow-teal-600/20 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <>
                    <span>Complete Setup & Sign In</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
