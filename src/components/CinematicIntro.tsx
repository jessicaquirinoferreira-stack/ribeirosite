import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface CinematicIntroProps {
  brokerName: string;
  commercialSubtitle?: string;
  instagramHandle?: string;
  backdropImageUrl?: string;
  onComplete: () => void;
}

/**
 * 6-second ultra-cinematic architectural entrance:
 * Draws a large, free-form photorealistic residence perspective with warm interior illumination
 * and writes the broker/site name cleanly in open space without any enclosing box or circle.
 */
export function CinematicIntro({
  brokerName,
  commercialSubtitle = 'Corretor de Imóveis oficial',
  instagramHandle = '@ribeiro.corretorimoveis',
  backdropImageUrl = '',
  onComplete,
}: CinematicIntroProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const triggerComplete = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  // Atmospheric volumetric light dust particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 42 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.6 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.08 - Math.random() * 0.25,
      alpha: 0.12 + Math.random() * 0.45,
    }));

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Subtle architectural warm volumetric glow
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, Math.max(w, h) * 0.55);
      glow.addColorStop(0, 'rgba(212, 178, 131, 0.13)');
      glow.addColorStop(0.45, 'rgba(143, 111, 66, 0.05)');
      glow.addColorStop(1, 'rgba(6, 7, 10, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) p.y = h + 10;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(232, 204, 158, ${p.alpha})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Exact 6.0-second GSAP choreography
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const timer = window.setTimeout(triggerComplete, 350);
      return () => window.clearTimeout(timer);
    }

    const root = overlayRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      // Prepare stroke lengths for every SVG architectural line
      const primaryPaths = Array.from(root.querySelectorAll<SVGGeometryElement>('.arch-stroke-primary'));
      const detailPaths = Array.from(root.querySelectorAll<SVGGeometryElement>('.arch-stroke-detail'));
      const waterPaths = Array.from(root.querySelectorAll<SVGGeometryElement>('.arch-stroke-water'));

      [...primaryPaths, ...detailPaths, ...waterPaths].forEach((el) => {
        const len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 400;
        gsap.set(el, {
          strokeDasharray: len,
          strokeDashoffset: len,
        });
      });

      gsap.set('.intro-photo-layer', { opacity: 0, scale: 1.08 });
      gsap.set('.intro-window-glow', { opacity: 0 });
      gsap.set('.intro-name-write', { clipPath: 'inset(0 100% 0 0)', opacity: 0, y: 12 });
      gsap.set('.intro-name-sheen', { xPercent: -120, opacity: 0 });
      gsap.set('.intro-subtitle-line', { opacity: 0, y: 14 });
      gsap.set('.intro-horizon-rule', { scaleX: 0, transformOrigin: 'center center' });
      gsap.set('.intro-progress-bar', { scaleX: 0, transformOrigin: 'left center' });
      gsap.set('.intro-stage', { scale: 0.96 });

      const tl = gsap.timeline({
        onComplete: triggerComplete,
      });

      // Continuous 6.0s subtle progress indicator + gentle camera push-in
      tl.to('.intro-progress-bar', { scaleX: 1, duration: 5.8, ease: 'none' }, 0)
        .to('.intro-stage', { scale: 1.03, duration: 5.4, ease: 'power1.inOut' }, 0);

      // Phase 1 (0.0s - 1.9s): Primary cantilevered architectural roofline & ground plane draw
      tl.to(
        primaryPaths,
        {
          strokeDashoffset: 0,
          duration: 1.85,
          stagger: 0.1,
          ease: 'power2.inOut',
        },
        0.1
      );

      // Phase 2 (1.1s - 2.9s): Glass curtain walls, mullions, steps & foliage contours draw
      tl.to(
        detailPaths,
        {
          strokeDashoffset: 0,
          duration: 1.55,
          stagger: 0.045,
          ease: 'power2.out',
        },
        1.15
      );

      // Phase 3 (1.8s - 3.3s): Reflection pool ripples & warm realistic architectural illumination
      tl.to(
        waterPaths,
        {
          strokeDashoffset: 0,
          duration: 1.3,
          stagger: 0.09,
          ease: 'power2.out',
        },
        1.85
      )
        .to(
          '.intro-window-glow',
          {
            opacity: 1,
            duration: 1.4,
            stagger: 0.14,
            ease: 'power2.out',
          },
          2.05
        )
        .to(
          '.intro-photo-layer',
          {
            opacity: 0.44,
            scale: 1,
            duration: 1.8,
            ease: 'power2.out',
          },
          2.1
        );

      // Phase 4 (2.3s - 4.7s): Writing the site name large and free across open space
      tl.to(
        '.intro-horizon-rule',
        {
          scaleX: 1,
          duration: 1.0,
          ease: 'power3.out',
        },
        2.35
      )
        .to(
          '.intro-name-write',
          {
            clipPath: 'inset(0 0% 0 0)',
            opacity: 1,
            y: 0,
            duration: 1.65,
            ease: 'power3.inOut',
          },
          2.55
        )
        .to(
          '.intro-name-sheen',
          {
            xPercent: 180,
            opacity: 0.75,
            duration: 1.2,
            ease: 'power2.inOut',
          },
          3.25
        )
        .to(
          '.intro-subtitle-line',
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            stagger: 0.15,
            ease: 'power3.out',
          },
          3.65
        );

      // Phase 5 (5.15s - 6.0s): Smooth cinema curtain lift into the live Hero
      tl.to(
        root,
        {
          opacity: 0,
          scale: 1.04,
          duration: 0.85,
          ease: 'power3.inOut',
        },
        5.15
      );
    }, overlayRef);

    // Failsafe guarantee at 6.3s in case of background tab throttling
    const safety = window.setTimeout(triggerComplete, 6350);

    return () => {
      window.clearTimeout(safety);
      ctx.revert();
    };
  }, []);

  const handleSkip = () => {
    if (!overlayRef.current) {
      triggerComplete();
      return;
    }
    gsap.killTweensOf(overlayRef.current);
    gsap.to(overlayRef.current, {
      opacity: 0,
      duration: 0.4,
      ease: 'power2.out',
      onComplete: triggerComplete,
    });
  };

  const displayName = (brokerName || 'Celio Ribeiro').trim();

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-label={`Abertura cinematográfica ${displayName}`}
      className="fixed inset-0 z-[90] bg-[#06070a] text-[#f5efe4] overflow-hidden flex flex-col items-center justify-center select-none"
    >
      {/* Volumetric dust & architectural spotlight canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Free-form feathered architectural dusk backdrop using real registered photo if available */}
      {backdropImageUrl && (
        <div
          aria-hidden="true"
          className="intro-photo-layer absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 68% 54% at 50% 42%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,0) 78%)',
            maskImage:
              'radial-gradient(ellipse 68% 54% at 50% 42%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,0) 78%)',
          }}
        >
          <img
            src={backdropImageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover brightness-[0.65] contrast-[1.15] saturate-[0.85]"
          />
        </div>
      )}

      {/* Large free-form architectural residence stage + signature name writing */}
      <div className="intro-stage relative z-10 w-full max-w-[1160px] px-4 sm:px-8 flex flex-col items-center justify-center">
        {/* Large Free-Form 3D Perspective House Drawing (no enclosing box/circle) */}
        <svg
          viewBox="0 0 1000 360"
          fill="none"
          aria-hidden="true"
          className="w-full max-w-[980px] h-auto overflow-visible drop-shadow-[0_0_28px_rgba(212,178,131,0.18)]"
        >
          <defs>
            <linearGradient id="introGoldStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9d7b4b" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#e8cc9e" stopOpacity="1" />
              <stop offset="70%" stopColor="#f8edd8" stopOpacity="1" />
              <stop offset="100%" stopColor="#9d7b4b" stopOpacity="0.4" />
            </linearGradient>

            <linearGradient id="introWarmInterior" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffdfa8" stopOpacity="0.52" />
              <stop offset="55%" stopColor="#d49b4e" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1b140c" stopOpacity="0.06" />
            </linearGradient>

            <linearGradient id="introGlassSheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#d4b283" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Warm illuminated interior zones (fade in after structure lines draw) */}
          <polygon
            points="210,168 552,148 552,258 210,258"
            fill="url(#introWarmInterior)"
            className="intro-window-glow"
          />
          <polygon
            points="342,92 560,114 560,154 342,154"
            fill="url(#introWarmInterior)"
            className="intro-window-glow"
          />
          <polygon
            points="586,158 776,170 776,258 586,258"
            fill="url(#introWarmInterior)"
            className="intro-window-glow"
          />
          <polygon
            points="220,174 390,166 280,258 210,258"
            fill="url(#introGlassSheen)"
            className="intro-window-glow"
          />

          {/* Primary Architectural Structure: Sweeping roofline, upper cantilever & ground horizon */}
          <path
            d="M35 260 L965 260"
            stroke="url(#introGoldStroke)"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="arch-stroke-primary"
          />
          <path
            d="M118 158 L326 66 L596 112 L846 154"
            stroke="url(#introGoldStroke)"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="arch-stroke-primary"
          />
          <path
            d="M154 174 L584 146 L818 172"
            stroke="url(#introGoldStroke)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="arch-stroke-primary"
          />
          <path
            d="M274 102 L580 124 L748 144"
            stroke="#e8cc9e"
            strokeOpacity="0.82"
            strokeWidth="1.35"
            strokeLinecap="round"
            className="arch-stroke-primary"
          />

          {/* Perspective Architectural Glass Curtain Walls, Columns & Terraces */}
          <path
            d="M188 172 L188 260 M214 170 L214 260 M322 162 L322 260 M436 155 L436 260 M554 148 L554 260 M584 148 L584 260 M688 160 L688 260 M784 170 L784 260"
            stroke="#e8cc9e"
            strokeOpacity="0.85"
            strokeWidth="1.3"
            strokeLinecap="round"
            className="arch-stroke-detail"
          />
          <path
            d="M334 80 L334 156 M412 92 L412 152 M496 104 L496 149 M566 112 L566 147"
            stroke="#e8cc9e"
            strokeOpacity="0.72"
            strokeWidth="1.15"
            strokeLinecap="round"
            className="arch-stroke-detail"
          />
          {/* Mezzanine glass balustrade & cantilevered terrace */}
          <path
            d="M256 154 L592 135 M256 164 L592 145"
            stroke="#f5e6c8"
            strokeOpacity="0.6"
            strokeWidth="1"
            className="arch-stroke-detail"
          />
          {/* Floating interior stair silhouette */}
          <path
            d="M448 258 L466 244 L484 230 L502 216 L520 202 L538 188"
            stroke="#ffdca8"
            strokeOpacity="0.75"
            strokeWidth="1.25"
            strokeLinecap="round"
            className="arch-stroke-detail"
          />
          {/* Entry terrace steps & architectural pergola */}
          <path
            d="M554 246 L618 246 M548 253 L626 253 M608 164 L824 182"
            stroke="#e8cc9e"
            strokeOpacity="0.65"
            strokeWidth="1.1"
            className="arch-stroke-detail"
          />
          {/* Organic landscape cypress & botanical silhouettes flanking the villa */}
          <path
            d="M112 260 C110 218, 122 178, 126 146 C130 178, 142 218, 140 260"
            stroke="#c7a36b"
            strokeOpacity="0.52"
            strokeWidth="1.1"
            strokeLinecap="round"
            className="arch-stroke-detail"
          />
          <path
            d="M148 260 C147 232, 155 206, 158 186 C161 206, 169 232, 168 260"
            stroke="#c7a36b"
            strokeOpacity="0.4"
            strokeWidth="1"
            strokeLinecap="round"
            className="arch-stroke-detail"
          />
          <path
            d="M848 260 C845 212, 858 164, 864 134 C870 164, 883 212, 880 260"
            stroke="#c7a36b"
            strokeOpacity="0.5"
            strokeWidth="1.1"
            strokeLinecap="round"
            className="arch-stroke-detail"
          />

          {/* Infinity pool horizon & water light reflections */}
          <path
            d="M146 276 L792 276"
            stroke="#d4b283"
            strokeOpacity="0.58"
            strokeWidth="1.15"
            strokeLinecap="round"
            className="arch-stroke-water"
          />
          <path
            d="M214 292 L580 292 M276 306 L512 306 M340 318 L448 318"
            stroke="#d4b283"
            strokeOpacity="0.34"
            strokeWidth="1"
            strokeLinecap="round"
            className="arch-stroke-water"
          />
          <path
            d="M322 262 L322 308 M436 262 L436 312 M554 262 L554 296"
            stroke="#ffdfa8"
            strokeOpacity="0.22"
            strokeWidth="1.1"
            strokeDasharray="4 6"
            className="arch-stroke-water"
          />
        </svg>

        {/* Open-space horizon rule + Large free-form Site Name writing */}
        <div className="-mt-4 sm:-mt-6 w-full flex flex-col items-center text-center">
          <div
            className="intro-horizon-rule h-px w-full max-w-[640px] bg-gradient-to-r from-transparent via-[#d4b283]/75 to-transparent mb-5"
            aria-hidden="true"
          />

          <div className="relative overflow-hidden px-4">
            <h1 className="intro-name-write font-display text-5xl sm:text-7xl md:text-[5.5rem] font-medium tracking-tight text-[#f7f2e8] leading-[1.02] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
              {displayName}
            </h1>
            <div
              aria-hidden="true"
              className="intro-name-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#f8e6c2]/35 to-transparent skew-x-[-20deg]"
            />
          </div>

          <p className="intro-subtitle-line mt-3 text-xs sm:text-sm tracking-[0.34em] uppercase text-[#d4b283] font-medium">
            {commercialSubtitle}
          </p>

          <p className="intro-subtitle-line mt-2 text-xs tracking-[0.18em] text-white/55">
            {instagramHandle}
          </p>
        </div>
      </div>

      {/* Subtle bottom progress bar + discrete skip button */}
      <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white/10">
        <div className="intro-progress-bar h-full bg-[#d4b283]" />
      </div>

      <button
        type="button"
        onClick={handleSkip}
        className="absolute bottom-6 right-6 z-20 px-4 py-2 text-xs tracking-[0.16em] uppercase text-white/70 hover:text-[#d4b283] transition-colors"
      >
        Pular abertura →
      </button>
    </div>
  );
}
