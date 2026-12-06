'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';

type InvodeMarkProps = {
  size?: number;
  className?: string;
  variant?: 'dark' | 'light';
};

export function InvodeMark({ size = 34, className, variant = 'dark' }: InvodeMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `invode-bg-${uid}`;
  const accentGradId = `invode-acc-${uid}`;
  const sparkGradId = `invode-spk-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgGradId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          {variant === 'dark' ? (
            <>
              <stop offset="0%" stopColor="#18181b" />
              <stop offset="100%" stopColor="#09090b" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f4f4f5" />
            </>
          )}
        </linearGradient>

        <linearGradient id={accentGradId} x1="10" y1="30" x2="30" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>

        <linearGradient id={sparkGradId} x1="22" y1="8" x2="32" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>

      {/* Rounded Squircle Container */}
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="11"
        fill={`url(#${bgGradId})`}
        stroke={variant === 'dark' ? '#27272a' : '#e4e4e7'}
        strokeWidth="1.5"
      />

      {/* Subtle Corner Glow Ring */}
      <path
        d="M11 29L18.5 16.5L23.5 21.5L29 11"
        stroke={`url(#${accentGradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Geometric 'I' Pillar / Anchor */}
      <rect
        x="11"
        y="11"
        width="4.5"
        height="18"
        rx="2.25"
        fill={variant === 'dark' ? '#ffffff' : '#09090b'}
      />

      {/* Creator Spark Node */}
      <circle cx="29" cy="11" r="3" fill={`url(#${sparkGradId})`} />
    </svg>
  );
}

type InvodeLogoProps = {
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
  className?: string;
};

export function InvodeLogo({
  theme = 'light',
  size = 'md',
  showText = true,
  subtitle,
  className,
}: InvodeLogoProps) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <InvodeMark size={iconSize} variant={theme === 'dark' ? 'light' : 'dark'} />
      {showText && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-black tracking-tight',
              textSize,
              theme === 'dark' ? 'text-white' : 'text-zinc-950'
            )}
          >
            Invode
          </span>
          {subtitle && (
            <span
              className={cn(
                'text-[10px] font-bold uppercase tracking-widest mt-0.5',
                theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
