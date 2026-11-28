import React, { useEffect, useRef, useState } from 'react';

/**
 * Architectural scroll progress hairline + smooth GPU-composited cursor follower
 * active on desktop fine-pointer devices (respects prefers-reduced-motion).
 */
export function ArchitecturalCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [cursorLabel, setCursorLabel] = useState<string>('');
  const [cursorScale, setCursorScale] = useState<'default' | 'link' | 'card'>('default');
  const [enabled, setEnabled] = useState(false);

  // Scroll reading / architectural hairline progress bar
  useEffect(() => {
    const updateProgress = () => {
      if (!progressRef.current) return;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      progressRef.current.style.transform = `scaleX(${ratio})`;
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  // Desktop fine-pointer magnetic architectural reticle
  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let visible = false;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        currentX = targetX;
        currentY = targetY;
        visible = true;
      }

      const target = e.target as HTMLElement | null;
      const cursorZone = target?.closest<HTMLElement>('[data-cursor]');
      const interactive = target?.closest('a, button, select, input, textarea');

      if (cursorZone) {
        const type = cursorZone.dataset.cursor;
        setCursorScale('card');
        setCursorLabel(type === '3d' ? '3D' : type === 'tour' ? 'Tour' : 'Ver');
      } else if (interactive) {
        setCursorScale('link');
        setCursorLabel('');
      } else {
        setCursorScale('default');
        setCursorLabel('');
      }
    };

    const onLeave = () => {
      visible = false;
      if (cursorRef.current) cursorRef.current.style.opacity = '0';
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.18;
      currentY += (targetY - currentY) * 0.18;
      if (cursorRef.current && visible) {
        cursorRef.current.style.opacity = '1';
        cursorRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <>
      {/* Top architectural scroll progress hairline */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none"
      >
        <div
          ref={progressRef}
          className="h-full w-full origin-left bg-[var(--accent-color)] transition-transform duration-75 ease-out"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Desktop precision architectural reticle */}
      {enabled && (
        <div
          ref={cursorRef}
          aria-hidden="true"
          className="fixed top-0 left-0 z-[70] pointer-events-none opacity-0 transition-[width,height,background-color,border-color] duration-200 ease-out flex items-center justify-center rounded-full"
          style={{
            width: cursorScale === 'card' ? 54 : cursorScale === 'link' ? 38 : 22,
            height: cursorScale === 'card' ? 54 : cursorScale === 'link' ? 38 : 22,
            border:
              cursorScale === 'card'
                ? '1px solid var(--accent-color)'
                : '1px solid rgba(199, 163, 107, 0.55)',
            backgroundColor:
              cursorScale === 'card' ? 'rgba(11, 13, 16, 0.78)' : 'transparent',
            backdropFilter: cursorScale === 'card' ? 'blur(4px)' : undefined,
          }}
        >
          {cursorLabel && (
            <span className="text-[10px] tracking-[0.16em] uppercase font-medium text-[#f5efe4]">
              {cursorLabel}
            </span>
          )}
        </div>
      )}
    </>
  );
}
