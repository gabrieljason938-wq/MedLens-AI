import React, { useState } from 'react';
import {
  Bot,
  FileSearch,
  FolderLock,
  GitCompare,
  Home,
  Layers,
  Lightbulb,
  MoreHorizontal,
  Settings,
  Shield,
  TrendingUp,
  UploadCloud,
  X,
} from 'lucide-react';
import { UiText, ui } from '../../i18n/UiText';
import type { NavRoute } from '../../types/medical';

interface MobileBottomNavProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  reportCount: number;
}

const PRIMARY_ITEMS: Array<{ id: NavRoute; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'overview', label: 'Home', icon: Home },
  { id: 'upload', label: 'Upload', icon: UploadCloud },
  { id: 'anatomy', label: '3D Anatomy', icon: Layers },
  { id: 'vault', label: 'My Reports', icon: FolderLock },
];

const MORE_ITEMS: Array<{ id: NavRoute; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'analysis', label: 'My Analysis', icon: FileSearch },
  { id: 'insights', label: 'Health Insights', icon: Lightbulb },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'trends', label: 'Health Trends', icon: TrendingUp },
  { id: 'compare', label: 'Compare Reports', icon: GitCompare },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'privacy', label: 'Privacy & Terms', icon: Shield },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeRoute,
  onNavigate,
  reportCount,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = MORE_ITEMS.some((item) => item.id === activeRoute);

  const handleNav = (route: NavRoute) => {
    setMoreOpen(false);
    onNavigate(route);
  };

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div
          role="dialog"
          aria-label={ui('More navigation options')}
          className="fixed inset-x-0 bottom-[62px] z-50 mx-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-3 shadow-2xl lg:hidden pb-safe"
        >
          <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              <UiText value={'More Tools'} />
            </span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label={ui('Close menu')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {MORE_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-3 text-left text-xs font-medium border transition-colors cursor-pointer min-h-[44px] ${
                    active
                      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-semibold'
                      : 'border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-cyan-500/30'
                  }`}
                >
                  <Icon className="w-4 h-4 text-cyan-500 shrink-0" />
                  <span className="truncate"><UiText value={item.label} /></span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <nav
        aria-label={ui('Mobile primary navigation')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#080E1C]/95 backdrop-blur-md lg:hidden pb-safe"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {PRIMARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.id === 'vault' && reportCount > 0 && (
                    <span className="absolute -right-2 -top-1.5 min-w-[16px] h-4 px-1 rounded-full bg-cyan-500 text-slate-950 text-[9px] font-bold flex items-center justify-center">
                      {reportCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full"><UiText value={item.label} /></span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={`flex flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors cursor-pointer ${
              moreOpen || isMoreActive
                ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="truncate max-w-full"><UiText value={'More'} /></span>
          </button>
        </div>
      </nav>
    </>
  );
};
