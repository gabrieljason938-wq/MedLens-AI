import React from 'react';

export interface BrandLogoProps {
  variant?: 'full' | 'icon' | 'lockup';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  glow?: boolean;
  showSubtitle?: boolean;
  subtitle?: string;
  className?: string;
  alt?: string;
}

const ICON_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
};

const FULL_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-10 w-auto',
  sm: 'h-14 w-auto',
  md: 'h-20 w-auto',
  lg: 'h-28 w-auto',
  xl: 'h-36 w-auto',
};

const WORDMARK_TEXT_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'text-sm',
  sm: 'text-base sm:text-lg',
  md: 'text-lg sm:text-xl',
  lg: 'text-xl sm:text-2xl',
  xl: 'text-2xl sm:text-3xl',
};

/**
 * Reusable MedLens AI brand logo component supporting icon-only,
 * horizontal icon+wordmark lockup, and full emblem+wordmark variants.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'lockup',
  size = 'md',
  glow = true,
  showSubtitle = false,
  subtitle = '3D Diagnostic Lab',
  className = '',
  alt = 'MedLens AI',
}) => {
  const glowClass = glow
    ? 'drop-shadow-[0_0_10px_rgba(34,211,238,0.32)]'
    : '';

  if (variant === 'full') {
    return (
      <picture className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <source srcSet="/branding/medlens-logo.webp?v=3" type="image/webp" />
        <img
          src="/branding/medlens-logo.png?v=3"
          alt={alt}
          decoding="async"
          className={`${FULL_SIZE_CLASSES[size]} object-contain select-none ${glowClass}`}
        />
      </picture>
    );
  }

  if (variant === 'icon') {
    return (
      <img
        src="/branding/medlens-icon.png?v=3"
        alt={alt}
        decoding="async"
        className={`${ICON_SIZE_CLASSES[size]} object-contain shrink-0 select-none ${glowClass} ${className}`}
      />
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      <img
        src="/branding/medlens-icon.png?v=3"
        alt={alt}
        decoding="async"
        className={`${ICON_SIZE_CLASSES[size]} object-contain shrink-0 select-none ${glowClass}`}
      />
      <span className="flex flex-col min-w-0 leading-tight text-left">
        <span
          className={`font-bold tracking-tight text-slate-900 dark:text-white truncate ${WORDMARK_TEXT_CLASSES[size]}`}
        >
          MedLens{' '}
          <span className="bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 bg-clip-text text-transparent">
            AI
          </span>
        </span>
        {showSubtitle && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};
