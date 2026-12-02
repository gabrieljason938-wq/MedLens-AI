import React, { memo, useEffect, useRef } from 'react';
import './CyberVisualEffects.css';

interface ElectricEnergyOverlayProps {
  variant?: 'body' | 'heart';
  intensity?: number;
  glowColour?: string;
  particleDensity?: number;
  /** 1 is the default pace; lower values slow the decoration down. */
  speed?: number;
  arcsVisible?: boolean;
  reducedMotion?: boolean;
}

const particles = [
  [10, 23, 12, -3], [88, 17, 15, -9], [6, 53, 11, -6],
  [94, 60, 14, -2], [18, 83, 16, -11], [82, 87, 13, -7],
  [24, 10, 14, -5], [78, 39, 12, -8], [8, 72, 15, -4],
  [92, 37, 16, -12], [33, 94, 11, -1], [71, 6, 13, -6],
];

/** Decoration only: the supplied artwork never receives a motion transform. */
export const ElectricEnergyOverlay = memo(function ElectricEnergyOverlay({
  variant = 'body', intensity = 0.6, glowColour = '#00E5FF', particleDensity = 6,
  speed = 1, arcsVisible = true, reducedMotion = false,
}: ElectricEnergyOverlayProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let inView = true;
    const update = () => { element.dataset.paused = String(document.hidden || !inView); };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer?.observe(element);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const pace = 1 / Math.max(0.25, Math.min(speed, 2));
  const style = {
    '--energy-colour': glowColour,
    '--energy-intensity': Math.max(0, Math.min(intensity, 1)),
    '--energy-glow-duration': `${6 * pace}s`,
    '--energy-trail-duration': `${10 * pace}s`,
    '--energy-sweep-duration': `${13 * pace}s`,
  } as React.CSSProperties;

  return (
    <div ref={root} className={`electric-energy electric-energy--${variant}`} style={style}
      data-reduced-motion={reducedMotion} aria-hidden="true">
      <div className="electric-energy__halo" />
      <svg className="electric-energy__paths" viewBox="0 0 100 120" fill="none" preserveAspectRatio="none">
        {variant === 'heart' && <>
          <ellipse className="electric-energy__orbit" cx="50" cy="62" rx="42" ry="47" />
          <ellipse className="electric-energy__wave" cx="50" cy="62" rx="39" ry="43" />
        </>}
        {arcsVisible && <>
          <path className="electric-energy__track" d="M 30 6 C 1 16, 5 48, 12 64 S 6 96, 29 111" />
          <path className="electric-energy__trail" pathLength="100" d="M 30 6 C 1 16, 5 48, 12 64 S 6 96, 29 111" />
          <path className="electric-energy__trail electric-energy__trail--second" pathLength="100" d="M 73 8 C 99 23, 86 43, 91 67 S 96 99, 75 113" />
          <path className="electric-energy__sweep" pathLength="100" d="M 21 111 C -2 82, 19 43, 12 28 C 8 13, 22 6, 34 4" />
        </>}
      </svg>
      <div className="electric-energy__particles">
        {particles.slice(0, Math.max(0, Math.min(12, Math.round(particleDensity)))).map(([x, y, duration, delay], i) => (
          <span key={i} className="electric-energy__particle" style={{
            left: `${x}%`, top: `${y}%`, '--particle-duration': `${duration * pace}s`,
            animationDelay: `${delay * pace}s`,
          } as React.CSSProperties} />
        ))}
      </div>
    </div>
  );
});
