import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Compass } from 'lucide-react';
import { isDefaultStockPropertyImage } from '../lib/seedData';
import type { Property } from '../types/domain';

interface PropertyCardProps {
  property: Property;
  onOpen: (slug: string) => void;
  onOpenTour?: (property: Property) => void;
}

export function formatPropertyPrice(property: Property): string {
  if (property.priceOnRequest || !property.price) {
    return 'Valor sob consulta';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(property.price);
}

export function PropertyCard({ property, onOpen, onOpenTour }: PropertyCardProps) {
  const slides = useMemo(() => {
    const raw = [property.coverImage, ...(property.gallery || [])]
      .filter(
        (u): u is string =>
          typeof u === 'string' && u.trim().length > 0 && !isDefaultStockPropertyImage(u)
      )
      .map((u) => u.trim());
    return Array.from(new Set(raw));
  }, [property.coverImage, property.gallery]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setFailedUrls({});
  }, [property.id, slides.length]);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeUrl = slides[safeIndex] || '';
  const hasMultiple = slides.length > 1;

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const locationText = [property.neighborhood, property.city]
    .filter((v) => v && v.trim().length > 0)
    .join(' · ');

  return (
    <article className="group relative border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col justify-between transition-all duration-300 hover:border-[var(--accent-color)] hover:-translate-y-0.5">
      <div>
        <div
          onClick={() => onOpen(property.slug)}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (!hasMultiple || touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const delta = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(delta) > 40) {
              if (delta < 0) {
                setActiveIndex((prev) => (prev + 1) % slides.length);
              } else {
                setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
              }
            }
          }}
          data-cursor="explore"
          className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-subtle)] cursor-pointer select-none"
        >
          {activeUrl && !failedUrls[activeUrl] ? (
            <img
              key={activeUrl}
              src={activeUrl}
              alt={`${property.title} — foto ${safeIndex + 1}`}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedUrls((prev) => ({
                  ...prev,
                  [activeUrl]: true,
                }))
              }
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-center bg-gradient-to-br from-[var(--bg-subtle)] to-[var(--bg-canvas)]">
              <span className="font-display text-lg text-[var(--text-secondary)]">
                {property.title}
              </span>
            </div>
          )}

          {/* Contrast bottom scrim for pagination dots */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />

          {/* Top-right photo counter + quick 360 trigger */}
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
            {hasMultiple && (
              <span className="px-2 py-0.5 text-[11px] font-medium bg-black/65 text-white tabular-nums backdrop-blur-sm">
                {safeIndex + 1} / {slides.length}
              </span>
            )}
          </div>

          {/* Interactive Carousel Arrows */}
          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Foto anterior do imóvel"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 text-[#141619] shadow-md flex items-center justify-center hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Próxima foto do imóvel"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 text-[#141619] shadow-md flex items-center justify-center hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Bottom Pagination Dots */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 max-w-[85%] overflow-x-auto px-2 py-1"
              >
                {slides.map((url, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveIndex(idx);
                      }}
                      aria-label={`Ver foto ${idx + 1}`}
                      className={`h-2 rounded-full transition-all duration-300 shrink-0 ${
                        isActive
                          ? 'w-5 bg-[var(--accent-color)]'
                          : 'w-2 bg-white/60 hover:bg-white'
                      }`}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="p-6">
          {/* Zero-Pill Metadata Discipline: unboxed inline text with typographic separators */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] mb-2.5 tabular-nums">
            <span>{property.purpose}</span>
            <span aria-hidden="true">·</span>
            <span>{property.propertyType}</span>
            {property.isDemoTemplate && (
              <>
                <span aria-hidden="true">·</span>
                <span>Portfólio Editável</span>
              </>
            )}
          </div>

          <h3
            onClick={() => onOpen(property.slug)}
            className="font-display text-2xl font-medium text-[var(--text-primary)] leading-snug cursor-pointer group-hover:text-[var(--accent-color)] transition-colors text-balance"
          >
            {property.title}
          </h3>

          {locationText && (
            <p className="text-xs text-[var(--text-secondary)] mt-2">
              {locationText}
            </p>
          )}

          <p className="text-sm text-[var(--text-secondary)] mt-3 line-clamp-2 leading-relaxed">
            {property.shortDescription}
          </p>
        </div>
      </div>

      <div className="px-6 pb-6 pt-4 border-t border-[var(--border-hairline)] flex flex-col gap-4">
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
          <span>{property.areaSqm > 0 ? `${property.areaSqm} m²` : 'Área sob consulta'}</span>
          <span>
            {property.suites > 0
              ? `${property.suites} Suítes`
              : property.bedrooms > 0
              ? `${property.bedrooms} Dorms`
              : 'Consultivo'}
          </span>
          <span>
            {property.parkingSpaces > 0
              ? `${property.parkingSpaces} Vagas`
              : 'Atendimento'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-base font-semibold text-[var(--text-primary)] tabular-nums">
            {formatPropertyPrice(property)}
          </span>

          <div className="flex items-center gap-2">
            {onOpenTour && (property.virtualTourEnabled ?? true) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTour(property);
                }}
                title="Abrir Tour 360° e Maquete 3D"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                360°
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpen(property.slug)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-85 transition-opacity whitespace-nowrap"
            >
              Detalhes
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
