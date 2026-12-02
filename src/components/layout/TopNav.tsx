import { UiText, ui } from '../../i18n/UiText';
import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  LogOut,
  Mail,
  Menu,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import type {
  MedicalReport,
  NavRoute,
  NotificationItem,
  WorkspaceSettings,
} from '../../types/medical';
import { formatReportDate } from '../../utils/formatters';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import { useLanguage } from '../../context/LanguageContext';
import { BrandLogo } from '../branding/BrandLogo';

interface TopNavProps {
  activeRoute: NavRoute;
  reports: MedicalReport[];
  activeReport: MedicalReport | null;
  onSelectReport: (id: string) => void;
  onNavigate: (route: NavRoute) => void;
  onOpenMobileMenu: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  notifications: NotificationItem[];
  onMarkAllNotificationsRead: () => void;
  settings: WorkspaceSettings;
}

const ROUTE_TITLES: Record<NavRoute, string> = {
  landing: 'Public Landing Page',
  auth: 'Sign In',
  overview: 'Your Health Overview',
  upload: 'Upload & Extract Medical Report',
  analysis: 'AI Laboratory Analysis',
  anatomy: '3D Anatomy Explorer',
  insights: 'Health Insights & Questions',
  assistant: 'Clinical AI Assistant',
  trends: 'Longitudinal Health Trends',
  compare: 'Compare Reports',
  vault: 'My Reports',
  settings: 'Settings',
  privacy: 'Privacy Policy & Data Security',
  terms: 'Terms of Use & Medical Safety',
};

export const TopNav: React.FC<TopNavProps> = ({
  activeRoute,
  reports,
  activeReport,
  onSelectReport,
  onNavigate,
  onOpenMobileMenu,
  isDark,
  onToggleTheme,
  notifications,
  onMarkAllNotificationsRead,
  settings,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  const { user, signOutUser, sendVerificationEmail } = useFirebaseAuth();
  const { t } = useLanguage();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const displayName = user?.displayName || settings.clinicianName;
  const userEmail = user?.email || (user ? 'Authenticated User' : 'Synthetic Demo Session');
  const isEmailVerified = user?.emailVerified ?? false;

  const handleSignOut = async () => {
    setProfileOpen(false);
    await signOutUser();
    onNavigate('landing');
  };

  const handleResendVerification = async () => {
    setResendingVerification(true);
    setResendStatus(null);
    try {
      await sendVerificationEmail();
      setResendStatus('Verification link dispatched to your inbox.');
    } catch {
      setResendStatus('Failed to resend. Please try again later.');
    } finally {
      setResendingVerification(false);
    }
  };

  return (
    <header className="patient-topnav sticky top-0 z-30 flex min-h-14 sm:min-h-16 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 bg-white/95 px-3 sm:px-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#080E1C]/95 lg:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" onClick={onOpenMobileMenu} aria-label={ui("Open navigation menu")} className="rounded-lg p-2 lg:hidden shrink-0"><Menu className="h-5 w-5" /></button>
        <BrandLogo variant="icon" size="xs" className="lg:hidden shrink-0" />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold leading-snug"><UiText value={activeRoute === 'overview' ? 'Your Health Overview' : t(`nav.${activeRoute}`, ROUTE_TITLES[activeRoute])} /></h1>
          <p className="hidden sm:block truncate text-xs text-slate-500"><UiText value={activeRoute === 'overview' ? 'Understand your reports. Explore your health.' : activeReport ? `${activeReport.title} · ${formatReportDate(activeReport.reportDate)}` : t('common.workspaceDescription', 'Your personal health workspace')} /></p>
        </div>
      </div>
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {reports.length > 0 && <select aria-label={ui("Active medical report")} value={activeReport?.id || ''} onChange={event => onSelectReport(event.target.value)} className="hidden h-9 max-w-[140px] xl:max-w-48 truncate rounded-lg border border-slate-200 bg-transparent px-2.5 text-xs dark:border-slate-700 md:block">{reports.map(report => <option key={report.id} value={report.id}><UiText value={report.title} /></option>)}</select>}
        <button type="button" onClick={onToggleTheme} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} className="rounded-lg p-2">{isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
        <div className="relative">
          <button type="button" onClick={() => { setNotifOpen(value => !value); setProfileOpen(false); }} aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={notifOpen} className="relative rounded-lg p-2"><Bell className="h-4 w-4" />{unreadCount > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-cyan-500 px-1 text-[10px] text-slate-950"><UiText value={unreadCount} /></span>}</button>
          {notifOpen && <div className="absolute right-0 mt-3 max-h-96 w-[min(18rem,calc(100vw-1.5rem))] overflow-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold"><span><UiText value={t('common.notifications', 'Notifications')} /></span><button type="button" onClick={onMarkAllNotificationsRead} className="text-cyan-600"><UiText value={t('common.markAllRead', 'Mark all read')} /></button></div>
            {notifications.length === 0 ? <p className="p-3 text-xs text-slate-500"><UiText value={t('common.noNotifications', 'No notifications yet.')} /></p> : notifications.map(notification => <button type="button" key={notification.id} onClick={() => { if (notification.targetRoute) onNavigate(notification.targetRoute); setNotifOpen(false); }} className="mb-2 block w-full rounded-lg p-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"><strong className="block text-xs"><UiText value={notification.title} /></strong><span className="text-xs text-slate-500"><UiText value={notification.message} /></span></button>)}
          </div>}
        </div>
        <div className="relative">
          <button type="button" aria-label={ui("Account menu")} aria-expanded={profileOpen} onClick={() => { setProfileOpen(value => !value); setNotifOpen(false); }} className="flex items-center gap-1.5 sm:gap-2 rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-700"><User className="h-4 w-4 shrink-0" /><span className="hidden md:inline max-w-[110px] truncate"><UiText value={user?.displayName || 'My Account'} /></span><ChevronDown className="h-3 w-3 shrink-0" /></button>
          {profileOpen && <div className="absolute right-0 mt-3 w-[min(18rem,calc(100vw-1.5rem))] space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div><strong><UiText value={displayName} /></strong><p className="mt-1 break-all text-slate-500"><UiText value={userEmail} /></p></div>
            {user && <div className="space-y-2"><p className="flex items-center gap-1">{isEmailVerified ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : <ShieldAlert className="h-4 w-4 text-amber-500" />}<UiText value={isEmailVerified ? t('auth.emailVerified', 'Email verified') : t('auth.emailNotVerified', 'Email not verified')} /></p>{!isEmailVerified && <button type="button" disabled={resendingVerification} onClick={handleResendVerification} className="text-cyan-600 disabled:opacity-50"><UiText value={resendingVerification ? 'Sending…' : t('auth.resendVerification', 'Resend verification email')} /></button>}{resendStatus && <p role="status"><UiText value={resendStatus} /></p>}</div>}
            <button type="button" onClick={() => { onNavigate('settings'); setProfileOpen(false); }} className="block w-full text-left"><UiText value={t('nav.settings', 'Settings')} /></button>
            <button type="button" onClick={() => { onNavigate('settings'); setProfileOpen(false); }} className="block w-full text-left text-cyan-600 dark:text-cyan-400"><UiText value="Language & Region" /></button>
            <button type="button" onClick={() => { onNavigate('vault'); setProfileOpen(false); }} className="block w-full text-left"><UiText value={t('nav.vault', 'Open My Reports')} /></button>
            {user ? <button type="button" onClick={handleSignOut} className="flex items-center gap-2 text-rose-500"><LogOut className="h-4 w-4" /><UiText value={t('common.signOut', 'Sign out')} /></button> : <button type="button" onClick={() => { onNavigate('auth'); setProfileOpen(false); }} className="text-cyan-600"><UiText value={t('common.signIn', 'Sign in')} /></button>}
          </div>}
        </div>
      </div>
    </header>
  );
};
