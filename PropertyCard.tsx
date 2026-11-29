import React, { useState } from 'react';
import { ArrowUpRight, Compass } from 'lucide-react';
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
  const [imgError, setImgError] = useState(false);
  const secondaryImage =
    property.gallery && property.gallery.length > 1 && property.gallery[1] !== property.coverImage
      ? property.gallery[1]
      : '';

  const locationText = [property.neighborhood, property.city]
    .filter((v) => v && v.trim().length > 0)
    .join(' · ');

  return (
    <article className="group relative border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col justify-between transition-all duration-300 hover:border-[var(--accent-color)] hover:-translate-y-0.5">
      <div>
        <div
          onClick={() => onOpen(property.slug)}
          data-cursor="explore"
          className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-subtle)] cursor-pointer"
        >
          {!imgError && property.coverImage ? (
            <>
              <img
                src={property.coverImage}
                alt={property.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              {secondaryImage && (
                <img
                  src={secondaryImage}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-center bg-gradient-to-br from-[var(--bg-subtle)] to-[var(--bg-canvas)]">
              <span className="font-display text-lg text-[var(--text-secondary)]">
                {property.title}
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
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
            {property.virtualTourEnabled && onOpenTour && (
              <button
                type="button"
                onClick={() => onOpenTour(property)}
                title="Abrir Visita Virtual 3D"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)] transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                3D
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
