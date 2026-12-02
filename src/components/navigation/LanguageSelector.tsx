import { UiText, ui } from '../../i18n/UiText';
import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { SupportedLanguage } from '../../i18n/translations';

interface LanguageOption {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  region: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', region: 'Global / Clinical Standard' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', region: 'Tamil Nadu & Puducherry' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', region: 'India' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', region: 'Andhra Pradesh & Telangana' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', region: 'Kerala' },
];

interface LanguageSelectorProps {
  variant?: 'header' | 'inline' | 'compact';
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelect = async (code: SupportedLanguage) => {
    setIsOpen(false);
    if (code !== language) {
      await setLanguage(code);
    }
  };

  if (variant === 'inline') {
    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 ${className}`}>
        {SUPPORTED_LANGUAGES.map((opt) => {
          const isSelected = opt.code === language;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => handleSelect(opt.code)}
              className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/30 text-cyan-900 dark:text-cyan-200 shadow-xs'
                  : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex w-full items-center justify-between mb-1">
                <span className="font-semibold text-sm"><UiText value={opt.nativeName} /></span>
                {isSelected && <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />}
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400"><UiText value={opt.englishName} /></span>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate w-full mt-0.5">
                <UiText value={opt.region} />
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={ui("Select application language")}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/90 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors shadow-2xs cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
      >
        <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
        <span className="font-semibold"><UiText value={activeOption.nativeName} /></span>
        {variant !== 'compact' && (
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 text-[11px]">
            (<UiText value={activeOption.code.toUpperCase()} />)
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2 w-56 max-w-[calc(100vw-24px)] rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-xl z-50 py-1.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <UiText value={t('settings.selectLanguage', 'Select Language')} />
            </p>
          </div>

          <div className="py-1">
            {SUPPORTED_LANGUAGES.map((opt) => {
              const isSelected = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelect(opt.code)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-900 dark:text-cyan-200 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-medium"><UiText value={opt.nativeName} /></span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      <UiText value={opt.englishName} />
                    </span>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="px-3 py-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight">
              <UiText value={"Biomarker names & units preserved in Latin script for safety."} /></p>
          </div>
        </div>
      )}
    </div>
  );
};
