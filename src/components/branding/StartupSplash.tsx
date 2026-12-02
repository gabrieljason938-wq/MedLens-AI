import React, { useEffect, useState } from 'react';
import './StartupSplash.css';

interface StartupSplashProps {
  ready: boolean;
  reducedMotion?: boolean;
}

/**
 * Single application-controlled startup splash screen displayed once during
 * cold initialization:
 * - Stage 1 (0-900ms): Official icon fade-in & scale (80% -> 100%)
 * - Stage 2 (600-2000ms): Left-to-right MedLens AI sliding reveal
 * - Stage 3 (1500-2300ms): Tagline fade-in & upward settle
 * - Stage 4: Smooth 2000ms-cycle cyan-to-emerald loading indicator
 * - Stage 5 (500ms): Smooth fade-out once app initialization is ready
 */
export const StartupSplash: React.FC<StartupSplashProps> = ({
  ready,
  reducedMotion = false,
}) => {
  const [minDelayElapsed, setMinDelayElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  const prefersReduced =
    reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (prefersReduced) {
      setMinDelayElapsed(true);
      return;
    }
    // ~2.5s branded cold-start window so the 2.3s cinematic sequence completes smoothly
    const timer = window.setTimeout(() => setMinDelayElapsed(true), 2500);
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  useEffect(() => {
    if (!ready || !minDelayElapsed) return;
    if (prefersReduced) {
      setUnmounted(true);
      return;
    }
    setExiting(true);
    const fadeTimer = window.setTimeout(() => setUnmounted(true), 500);
    return () => window.clearTimeout(fadeTimer);
  }, [ready, minDelayElapsed, prefersReduced]);

  if (unmounted) return null;

  return (
    <div
      role="status"
      aria-label="MedLens AI is starting"
      className={`fixed inset-0 z-[100] flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#040B14] px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition-opacity duration-500 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle radial cyan & emerald ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-64 w-64 sm:h-80 sm:w-80 rounded-full bg-radial from-cyan-500/20 via-emerald-500/10 to-transparent blur-3xl" />
      </div>

      <div className="relative z-10 flex max-w-full flex-col items-center text-center">
        {/* Icon-only emblem (no embedded wordmark) */}
        <img
          src="/branding/medlens-icon.png?v=4"
          alt="MedLens AI"
          decoding="async"
          className="medlens-splash-logo h-24 w-24 sm:h-28 sm:w-28 md:h-32 md:w-32 object-contain select-none"
        />

        {/* Left-to-right sliding wordmark inside overflow-hidden reveal container */}
        <div className="mt-5 overflow-hidden px-2">
          <div className="medlens-splash-wordmark font-display text-3xl sm:text-4xl font-bold tracking-tight whitespace-nowrap">
            <span className="text-white">MedLens </span>
            <span className="medlens-splash-ai-gradient">AI</span>
          </div>
        </div>

        {/* Tagline */}
        <p className="medlens-splash-tagline mt-2.5 text-[11px] sm:text-xs font-mono font-medium uppercase tracking-[0.22em] text-cyan-200/75">
          INTELLIGENT MEDICAL INSIGHTS
        </p>

        {/* Smooth cyan-to-emerald loading indicator */}
        <div
          aria-hidden="true"
          className="mt-6 h-0.5 w-36 sm:w-44 overflow-hidden rounded-full bg-slate-800/80"
        >
          <div className="medlens-splash-loader h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400" />
        </div>
      </div>
    </div>
  );
};
