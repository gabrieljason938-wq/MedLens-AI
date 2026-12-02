import { LanguageSelector } from '../navigation/LanguageSelector';
import { UiText, ui } from '../../i18n/UiText';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import { AuthVisual } from './AuthVisual';

export type AuthMode = 'login' | 'register' | 'forgot-password' | 'reset-password' | 'verify-email';

interface AuthViewProps {
  initialMode?: AuthMode;
  onSuccess: () => void;
  onBackToLanding: () => void;
  onContinueAsGuestDemo?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'login',
  onSuccess,
  onBackToLanding,
  onContinueAsGuestDemo,
}) => {
  const {
    user,
    loading,
    authError,
    verificationEmailSent,
    passwordResetSent,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendVerificationEmail,
    sendPasswordReset,
    confirmResetPassword,
    verifyResetCode,
    clearAuthError,
    resetAuthFeedbackState,
  } = useFirebaseAuth();

  // Mode state
  const [mode, setMode] = useState<AuthMode>(initialMode);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Reset Password Specific
  const [oobCode, setOobCode] = useState('');
  const [resetEmailTarget, setResetEmailTarget] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetCompleted, setResetCompleted] = useState(false);

  // Password Visibility Toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  // Field Touched / Validation States
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [resendCooldown, setResendCooldown] = useState(0);

  // Check URL params for Firebase action codes (e.g. ?mode=resetPassword&oobCode=XYZ)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get('mode');
      const code = params.get('oobCode');

      if (urlMode === 'resetPassword' && code) {
        setOobCode(code);
        setMode('reset-password');
        verifyResetCode(code)
          .then((targetEmail) => setResetEmailTarget(targetEmail))
          .catch(() => {
            // Error captured by authError in context
          });
      } else if (urlMode === 'verifyEmail' && code) {
        setMode('verify-email');
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, [verifyResetCode]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Mode switch handler with state reset
  const handleSwitchMode = (nextMode: AuthMode) => {
    clearAuthError();
    resetAuthFeedbackState();
    setTouched({});
    setMode(nextMode);
  };

  // Validation Logic
  const validationErrors = useMemo(() => {
    const errors: Record<string, string> = {};

    if (mode === 'register') {
      if (!fullName.trim()) {
        errors.fullName = 'Full name is required.';
      } else if (fullName.trim().length < 2) {
        errors.fullName = 'Full name must be at least 2 characters.';
      }
    }

    if (mode === 'login' || mode === 'register' || mode === 'forgot-password') {
      if (!email.trim()) {
        errors.email = 'Email address is required.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errors.email = 'Please provide a valid email format (e.g. user@domain.com).';
      }
    }

    if (mode === 'login') {
      if (!password) {
        errors.password = 'Password is required.';
      }
    }

    if (mode === 'register') {
      if (!password) {
        errors.password = 'Password is required.';
      } else if (password.length < 8) {
        errors.password = 'Password must contain at least 8 characters.';
      } else if (!/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        errors.password = 'Password must include at least one uppercase letter and one number.';
      }

      if (!confirmPassword) {
        errors.confirmPassword = 'Confirm your password.';
      } else if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }

      if (!acceptTerms) {
        errors.acceptTerms = 'You must accept the Privacy Policy and Terms of Use.';
      }
    }

    if (mode === 'reset-password') {
      if (!newPassword) {
        errors.newPassword = 'New password is required.';
      } else if (newPassword.length < 8) {
        errors.newPassword = 'Password must contain at least 8 characters.';
      } else if (!/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        errors.newPassword = 'Password must include at least one uppercase letter and one number.';
      }

      if (!confirmNewPassword) {
        errors.confirmNewPassword = 'Confirm your new password.';
      } else if (newPassword !== confirmNewPassword) {
        errors.confirmNewPassword = 'Passwords do not match.';
      }
    }

    return errors;
  }, [mode, fullName, email, password, confirmPassword, acceptTerms, newPassword, confirmNewPassword]);

  // Password Strength Calculation (for registration)
  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: 'None', color: 'bg-slate-700' };
    let score = 0;
    if (password.length >= 8) score += 1;
    if (password.length >= 12) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 2) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
    if (score <= 4) return { score: 2, label: 'Moderate', color: 'bg-amber-400' };
    return { score: 3, label: 'Strong', color: 'bg-emerald-400' };
  }, [password]);

  // Form Submissions
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (validationErrors.email || validationErrors.password) return;

    try {
      await signInWithEmail(email, password);
      onSuccess();
    } catch {
      // Error handled by context
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
      acceptTerms: true,
    });
    if (Object.keys(validationErrors).length > 0) return;

    try {
      await signUpWithEmail(email, password, fullName);
      setMode('verify-email');
    } catch {
      // Error handled by context
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true });
    if (validationErrors.email) return;

    try {
      await sendPasswordReset(email);
    } catch {
      // Error handled by context
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ newPassword: true, confirmNewPassword: true });
    if (validationErrors.newPassword || validationErrors.confirmNewPassword) return;

    try {
      await confirmResetPassword(oobCode, newPassword);
      setResetCompleted(true);
    } catch {
      // Error handled by context
    }
  };

  const handleGoogleSignInClick = async () => {
    clearAuthError();
    try {
      await signInWithGoogle();
      onSuccess();
    } catch {
      // Error handled by context
    }
  };

  const handleResendVerificationClick = async () => {
    if (resendCooldown > 0) return;
    try {
      await sendVerificationEmail();
      setResendCooldown(60);
    } catch {
      // Error handled by context
    }
  };

  return (
    <div className="public-auth min-h-screen w-full flex items-center justify-center p-3 sm:p-6 lg:p-10 font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Background Ambient Radial Glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-[500px] h-[500px] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute bottom-0 right-1/4 w-[460px] h-[460px] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      {/* Main Split-Screen Frame Card */}
      <div className="public-auth__shell relative w-full max-w-6xl rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[740px]">
        {/* =========================================================================
            LEFT COLUMN: 3D ANATOMICAL BODY RENDER
        ========================================================================= */}
        <div className="public-auth__visual lg:col-span-5 relative">
          <AuthVisual />
        </div>

        {/* =========================================================================
            RIGHT COLUMN: AUTHENTICATION FORM
        ========================================================================= */}
        <div className="public-auth__form lg:col-span-7 flex flex-col justify-between p-6 sm:p-8 lg:p-12 overflow-y-auto">
          {/* Top Header Actions */}
          <div className="flex items-center justify-between gap-3 pb-6 border-b border-slate-800/80">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span><UiText value={"Back to Portal"} /></span>
            </button>

            <div className="flex items-center gap-2">
              <LanguageSelector variant="compact" />
              {onContinueAsGuestDemo && (
                <button
                  type="button"
                  onClick={onContinueAsGuestDemo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span><UiText value={"Launch Guest Demo"} /></span>
                </button>
              )}
            </div>
          </div>

          {/* Form Content Area */}
          <div className="my-auto py-5 max-w-md w-full mx-auto space-y-5">
            {/* Brand Logo & Mode Title */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/30">
                  <Crosshair className="w-4 h-4" />
                </div>
                <span className="font-display text-base font-bold text-white tracking-tight">
                  <UiText value={"MedLens"} /><span className="text-cyan-400"><UiText value={"AI"} /></span>
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                <UiText value={mode === 'login' && 'Sign In to Your Health Account'} />
                <UiText value={mode === 'register' && 'Create Your Health Account'} />
                <UiText value={mode === 'forgot-password' && 'Reset Workstation Passcode'} />
                <UiText value={mode === 'reset-password' && 'Enter New Passcode'} />
                <UiText value={mode === 'verify-email' && 'Verify Your Email'} />
              </h1>

              <p className="mt-1 text-xs sm:text-sm text-slate-400">
                <UiText value={mode === 'login' && 'Access multimodal report analysis and 3D Z-Anatomy spatial synthesis.'} />
                <UiText value={mode === 'register' && 'Begin intelligent biomarker correlation with your personal medical records.'} />
                <UiText value={mode === 'forgot-password' && 'Enter your verified email to receive secure recovery instructions.'} />
                <UiText value={mode === 'reset-password' && 'Choose a strong new password for your authenticated clinical session.'} />
                <UiText value={mode === 'verify-email' && 'Check your inbox for your verification link.'} />
              </p>
            </div>

            {/* Mode Switcher Tabs for Login / Register */}
            {(mode === 'login' || mode === 'register') && (
              <div className="auth-mode-tabs grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('login')}
                  className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UiText value={"Sign In"} /></button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('register')}
                  className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UiText value={"Create Account"} /></button>
              </div>
            )}

            {/* Context Auth Error Banner */}
            {authError && (
              <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed"><UiText value={authError} /></div>
              </div>
            )}

            {/* =========================================================================
                1. MODE: LOGIN FORM
            ========================================================================= */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {/* Email Address */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    <UiText value={"Workstation Email"} /></label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      placeholder={ui("clinician@hospital.org")}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (touched.email) setTouched((p) => ({ ...p, email: false }));
                      }}
                      onBlur={() => setTouched((p) => ({ ...p, email: true }))}
                      className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                        touched.email && validationErrors.email
                          ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/30'
                          : 'border-slate-800 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                  {touched.email && validationErrors.email && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.email} /></p>
                  )}
                </div>

                {/* Password with Visibility Toggle */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-300">
                      <UiText value={"Passcode"} /></label>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('forgot-password')}
                      className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                    >
                      <UiText value={"Forgot passcode?"} /></button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder={ui("••••••••••••")}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (touched.password) setTouched((p) => ({ ...p, password: false }));
                      }}
                      onBlur={() => setTouched((p) => ({ ...p, password: true }))}
                      className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                        touched.password && validationErrors.password
                          ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/30'
                          : 'border-slate-800 focus:border-cyan-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {touched.password && validationErrors.password && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.password} /></p>
                  )}
                </div>

                {/* Primary Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-bold text-xs tracking-wide shadow-md shadow-cyan-500/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span><UiText value={"Signing in…"} /></span>
                    </>
                  ) : (
                    <>
                      <span><UiText value={"Sign In to Your Health Account"} /></span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Divider */}
                <div className="relative py-2 flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-800" />
                  </div>
                  <span className="auth-divider-label relative px-3 bg-[#070D1C] text-[11px] font-mono uppercase text-slate-500">
                    <UiText value={"or continue with"} /></span>
                </div>

                {/* Google Sign-In Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignInClick}
                  disabled={loading}
                  className="auth-social-button w-full py-2.5 rounded-xl border border-slate-700 bg-slate-900/80 hover:bg-slate-800/90 hover:border-slate-600 text-white font-semibold text-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.3 8.9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5.1 3.7-8.8z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.7c-.2-.7-.4-1.5-.4-2.4 0-.9.2-1.7.4-2.4L1.6 7C.6 9 0 10.9 0 13c0 2.1.6 4 1.6 6l3.7-2.9z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.3-6.7-5.3L1.6 16c1.9 3.8 5.8 7 10.4 7z"
                    />
                  </svg>
                  <span><UiText value={"Continue with Google"} /></span>
                </button>
              </form>
            )}

            {/* =========================================================================
                2. MODE: REGISTRATION FORM
            ========================================================================= */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    <UiText value={"Full Name"} /></label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      placeholder={ui("Dr. Jordan Mitchell or Alex Vance")}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (touched.fullName) setTouched((p) => ({ ...p, fullName: false }));
                      }}
                      onBlur={() => setTouched((p) => ({ ...p, fullName: true }))}
                      className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                        touched.fullName && validationErrors.fullName
                          ? 'border-rose-500 focus:border-rose-500'
                          : 'border-slate-800 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                  {touched.fullName && validationErrors.fullName && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.fullName} /></p>
                  )}
                </div>

                {/* Email Address */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    <UiText value={"Email Address"} /></label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      placeholder={ui("user@organization.org")}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (touched.email) setTouched((p) => ({ ...p, email: false }));
                      }}
                      onBlur={() => setTouched((p) => ({ ...p, email: true }))}
                      className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                        touched.email && validationErrors.email
                          ? 'border-rose-500 focus:border-rose-500'
                          : 'border-slate-800 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                  {touched.email && validationErrors.email && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.email} /></p>
                  )}
                </div>

                {/* Password with Strength Indicator */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-300">
                      <UiText value={"Create Passcode"} /></label>
                    {password && (
                      <span className="text-[10px] font-mono text-slate-400">
                        <UiText value={"Strength:"} /><strong className="text-white"><UiText value={passwordStrength.label} /></strong>
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder={ui("At least 8 chars, 1 uppercase, 1 number")}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (touched.password) setTouched((p) => ({ ...p, password: false }));
                      }}
                      onBlur={() => setTouched((p) => ({ ...p, password: true }))}
                      className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                        touched.password && validationErrors.password
                          ? 'border-rose-500 focus:border-rose-500'
                          : 'border-slate-800 focus:border-cyan-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {/* Password strength meter bar */}
                  {password && (
                    <div className="mt-1.5 grid grid-cols-3 gap-1">
                      <div
                        className={`h-1 rounded-full transition-colors ${
                          passwordStrength.score >= 1 ? passwordStrength.color : 'bg-slate-800'
                        }`}
                      />
                      <div
                        className={`h-1 rounded-full transition-colors ${
                          passwordStrength.score >= 2 ? passwordStrength.color : 'bg-slate-800'
                        }`}
                      />
                      <div
                        className={`h-1 rounded-full transition-colors ${
                          passwordStrength.score >= 3 ? passwordStrength.color : 'bg-slate-800'
                        }`}
                      />
                    </div>
                  )}
                  {touched.password && validationErrors.password && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.password} /></p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    <UiText value={"Confirm Passcode"} /></label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      placeholder={ui("Repeat passcode")}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (touched.confirmPassword) setTouched((p) => ({ ...p, confirmPassword: false }));
                      }}
                      onBlur={() => setTouched((p) => ({ ...p, confirmPassword: true }))}
                      className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                        touched.confirmPassword && validationErrors.confirmPassword
                          ? 'border-rose-500 focus:border-rose-500'
                          : 'border-slate-800 focus:border-cyan-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {touched.confirmPassword && validationErrors.confirmPassword && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.confirmPassword} /></p>
                  )}
                </div>

                {/* Terms of Use and Privacy Policy Checkbox */}
                <div className="pt-1">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => {
                        setAcceptTerms(e.target.checked);
                        if (touched.acceptTerms) setTouched((p) => ({ ...p, acceptTerms: false }));
                      }}
                      className="mt-0.5 rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500 h-4 w-4"
                    />
                    <span className="text-[11px] text-slate-400 leading-snug">
                      <UiText value={"I accept the"} /><UiText value={' '} />
                      <span className="text-cyan-400 font-semibold underline"><UiText value={"Privacy Policy"} /></span> <UiText value={"and"} /><UiText value={' '} />
                      <span className="text-cyan-400 font-semibold underline"><UiText value={"Terms of Use"} /></span>.
                    </span>
                  </label>
                  {touched.acceptTerms && validationErrors.acceptTerms && (
                    <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.acceptTerms} /></p>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-3 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-bold text-xs tracking-wide shadow-md shadow-cyan-500/25 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span><UiText value={"Creating your account…"} /></span>
                    </>
                  ) : (
                    <>
                      <span><UiText value={"Create Account"} /></span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Google Sign-Up Divider */}
                <div className="relative py-1 flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-800" />
                  </div>
                  <span className="auth-divider-label relative px-3 bg-[#070D1C] text-[11px] font-mono uppercase text-slate-500">
                    <UiText value={"or"} /></span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignInClick}
                  disabled={loading}
                  className="auth-social-button w-full py-2.5 rounded-xl border border-slate-700 bg-slate-900/80 hover:bg-slate-800/90 hover:border-slate-600 text-white font-semibold text-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.3 8.9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5.1 3.7-8.8z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.7c-.2-.7-.4-1.5-.4-2.4 0-.9.2-1.7.4-2.4L1.6 7C.6 9 0 10.9 0 13c0 2.1.6 4 1.6 6l3.7-2.9z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.3-6.7-5.3L1.6 16c1.9 3.8 5.8 7 10.4 7z"
                    />
                  </svg>
                  <span><UiText value={"Sign up with Google"} /></span>
                </button>
              </form>
            )}

            {/* =========================================================================
                3. MODE: FORGOT PASSWORD
            ========================================================================= */}
            {mode === 'forgot-password' && (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                {passwordResetSent ? (
                  <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-bold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span><UiText value={"Password Reset Link Dispatched"} /></span>
                    </div>
                    <p className="text-[11px] text-emerald-300/90 leading-relaxed">
                      <UiText value={"We sent a password reset email to"} /><UiText value={' '} />
                      <strong><UiText value={email} /></strong><UiText value={". Check your inbox and spam folder to complete the reset."} /></p>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      <UiText value={"Account Email Address"} /></label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        placeholder={ui("clinician@hospital.org")}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (touched.email) setTouched((p) => ({ ...p, email: false }));
                        }}
                        onBlur={() => setTouched((p) => ({ ...p, email: true }))}
                        className={`w-full rounded-xl border bg-slate-900/90 pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${
                          touched.email && validationErrors.email
                            ? 'border-rose-500 focus:border-rose-500'
                            : 'border-slate-800 focus:border-cyan-500'
                        }`}
                      />
                    </div>
                    {touched.email && validationErrors.email && (
                      <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.email} /></p>
                    )}
                  </div>
                )}

                {!passwordResetSent && (
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wide shadow-md shadow-cyan-500/25 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span><UiText value={"Sending Reset Instructions..."} /></span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span><UiText value={"Transmit Reset Link"} /></span>
                      </>
                    )}
                  </button>
                )}

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('login')}
                    className="text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
                  >
                    <UiText value={"Return to Sign In"} /></button>
                </div>
              </form>
            )}

            {/* =========================================================================
                4. MODE: RESET PASSWORD (CONFIRM NEW PASSWORD VIA OOBCODE)
            ========================================================================= */}
            {mode === 'reset-password' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                {resetCompleted ? (
                  <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs space-y-3">
                    <div className="flex items-center gap-2 font-bold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span><UiText value={"Password Updated Successfully"} /></span>
                    </div>
                    <p className="text-[11px] text-emerald-300/90 leading-relaxed">
                      <UiText value={"Your password has been updated. You may now sign in with your new credentials."} /></p>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('login')}
                      className="w-full py-2.5 rounded-lg bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer hover:bg-emerald-300 transition-colors"
                    >
                      <UiText value={"Sign In Now"} /></button>
                  </div>
                ) : (
                  <>
                    {resetEmailTarget && (
                      <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-300 flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>
                          <UiText value={"Updating passcode for:"} /><strong><UiText value={resetEmailTarget} /></strong>
                        </span>
                      </div>
                    )}

                    {/* New Password */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        <UiText value={"New Passcode"} /></label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          placeholder={ui("At least 8 chars with 1 uppercase and 1 number")}
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            if (touched.newPassword) setTouched((p) => ({ ...p, newPassword: false }));
                          }}
                          onBlur={() => setTouched((p) => ({ ...p, newPassword: true }))}
                          className="w-full rounded-xl border border-slate-800 bg-slate-900/90 pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {touched.newPassword && validationErrors.newPassword && (
                        <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.newPassword} /></p>
                      )}
                    </div>

                    {/* Confirm New Password */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        <UiText value={"Confirm New Passcode"} /></label>
                      <div className="relative">
                        <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showConfirmNewPassword ? 'text' : 'password'}
                          required
                          placeholder={ui("Repeat new passcode")}
                          value={confirmNewPassword}
                          onChange={(e) => {
                            setConfirmNewPassword(e.target.value);
                            if (touched.confirmNewPassword) setTouched((p) => ({ ...p, confirmNewPassword: false }));
                          }}
                          onBlur={() => setTouched((p) => ({ ...p, confirmNewPassword: true }))}
                          className="w-full rounded-xl border border-slate-800 bg-slate-900/90 pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmNewPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                        >
                          {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {touched.confirmNewPassword && validationErrors.confirmNewPassword && (
                        <p className="mt-1 text-[11px] text-rose-400"><UiText value={validationErrors.confirmNewPassword} /></p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wide shadow-md shadow-cyan-500/25 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span><UiText value={"Updating your password…"} /></span>
                        </>
                      ) : (
                        <span><UiText value={"Confirm and Save Passcode"} /></span>
                      )}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* =========================================================================
                5. MODE: EMAIL VERIFICATION NOTICE
            ========================================================================= */}
            {mode === 'verify-email' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-cyan-300">
                    <Mail className="w-4 h-4 text-cyan-400" />
                    <span><UiText value={"Email Verification Transmitted"} /></span>
                  </div>
                  <p className="text-[11px] text-cyan-300/90 leading-relaxed">
                    <UiText value={"We sent a verification email to"} /><UiText value={' '} />
                    <strong><UiText value={user?.email || email} /></strong><UiText value={". Please check your inbox and click the verification link to activate your clinical profile."} /></p>
                </div>

                <div className="pt-2 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={onSuccess}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-bold text-xs tracking-wide shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span><UiText value={"Proceed to Dashboard"} /></span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={loading || resendCooldown > 0}
                    onClick={handleResendVerificationClick}
                    className="auth-social-button w-full py-2.5 rounded-xl border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>
                      <UiText value={resendCooldown > 0
                        ? `Resend available in ${resendCooldown}s`
                        : 'Resend Verification Email'} />
                    </span>
                  </button>
                </div>

                {verificationEmailSent && (
                  <p className="text-center text-[11px] text-emerald-400 flex items-center justify-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span><UiText value={"Fresh verification link dispatched."} /></span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Bottom Security Assurance Tag */}
          <div className="pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-500" />
              <span><UiText value={"Your account is protected"} /></span>
            </span>
            <span><UiText value={"Non-Diagnostic Educational Platform"} /></span>
          </div>
        </div>
      </div>
    </div>
  );
};
