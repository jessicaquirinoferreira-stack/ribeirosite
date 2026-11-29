import React from 'react';

interface BrandLogoProps {
  brokerName: string;
  commercialSubtitle?: string;
  logoUrl?: string;
  variant?: 'navbar' | 'footer' | 'showcase';
  className?: string;
}

/**
 * Free-form bespoke architectural emblem + wordmark using the broker's name.
 * Rendered completely free in negative space with zero enclosing squares or circles.
 */
export function BrandLogo({
  brokerName,
  commercialSubtitle = 'Corretor de Imóveis oficial',
  logoUrl,
  variant = 'navbar',
  className = '',
}: BrandLogoProps) {
  const cleanName = (brokerName || 'Celio Ribeiro').trim();

  if (logoUrl && variant === 'navbar') {
    return (
      <span className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 ${className}`}>
        <img
          src={logoUrl}
          alt={cleanName}
          referrerPolicy="no-referrer"
          className="h-8 w-auto object-contain"
        />
        <span className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {cleanName}
        </span>
      </span>
    );
  }

  if (variant === 'navbar') {
    return (
      <span className={`inline-flex items-center gap-3.5 whitespace-nowrap shrink-0 group ${className}`}>
        {/* Free-form cantilevered roofline architectural monogram */}
        <svg
          viewBox="0 0 112 40"
          fill="none"
          aria-hidden="true"
          className="h-8 w-auto text-[var(--accent-color)] transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        >
          <path
            d="M4 31 L36 8 L64 23 L88 10 L108 24"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M22 31 L96 31"
            stroke="var(--text-primary)"
            strokeOpacity="0.6"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <path
            d="M42 18 L42 31 M74 17 L74 31 M88 13 L88 31"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <path
            d="M12 36 L68 36"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        </svg>

        <span className="font-display text-2xl sm:text-[1.65rem] font-semibold tracking-tight text-[var(--text-primary)] leading-none">
          {cleanName}
        </span>
      </span>
    );
  }

  if (variant === 'footer') {
    return (
      <div className={`inline-flex flex-col items-start select-none ${className}`}>
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={cleanName}
            referrerPolicy="no-referrer"
            className="h-14 w-auto object-contain mb-3"
          />
        ) : (
          <svg
            viewBox="0 0 240 64"
            fill="none"
            aria-hidden="true"
            className="w-52 sm:w-60 h-auto mb-2 text-[var(--accent-color)]"
          >
            <path
              d="M6 48 L64 10 L114 34 L164 12 L226 42"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M38 48 L196 48"
              stroke="var(--text-primary)"
              strokeOpacity="0.55"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M74 26 L74 48 M142 23 L142 48 M168 18 L168 48"
              stroke="currentColor"
              strokeOpacity="0.7"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M20 56 L146 56"
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </svg>
        )}
        <div className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] leading-none">
          {cleanName}
        </div>
        <div className="mt-1.5 text-xs tracking-[0.2em] uppercase text-[var(--accent-color)] font-medium">
          {commercialSubtitle}
        </div>
      </div>
    );
  }

  // Showcase variant: large sculptural architectural logo completely free in open space
  return (
    <div className={`flex flex-col items-start justify-center py-6 select-none ${className}`}>
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={cleanName}
          referrerPolicy="no-referrer"
          className="h-24 sm:h-28 w-auto object-contain mb-5"
        />
      ) : (
        <svg
          viewBox="0 0 380 118"
          fill="none"
          aria-hidden="true"
          className="w-full max-w-[360px] h-auto mb-4 text-[var(--accent-color)]"
        >
          {/* Sweeping cantilevered architectural elevation without any enclosing shape */}
          <path
            d="M8 86 L102 18 L178 58 L256 14 L364 72"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 62 L104 28 L176 66"
            stroke="var(--text-primary)"
            strokeOpacity="0.3"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <path
            d="M52 86 L316 86"
            stroke="var(--text-primary)"
            strokeOpacity="0.65"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path
            d="M116 44 L116 86 M142 54 L142 86 M224 38 L224 86 M262 24 L262 86 M298 44 L298 86"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M196 64 L328 64"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <path
            d="M28 100 L248 100"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </svg>
      )}

      <div className="font-display text-5xl sm:text-6xl font-semibold tracking-tight text-[var(--text-primary)] leading-[0.98]">
        {cleanName}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="h-px w-10 bg-[var(--accent-color)]" aria-hidden="true" />
        <span className="text-xs tracking-[0.22em] uppercase text-[var(--accent-color)] font-medium">
          {commercialSubtitle}
        </span>
      </div>
    </div>
  );
}
