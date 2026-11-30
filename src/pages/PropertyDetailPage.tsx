import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Maximize2,
  X,
} from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { LeadForm } from '../components/LeadForm';
import { formatPropertyPrice } from '../components/PropertyCard';
import { isDefaultStockPropertyImage } from '../lib/seedData';
import type { Property } from '../types/domain';

interface PropertyDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
  onOpenTour: (property: Property) => void;
  onOpenCinematic: (property: Property) => void;
}

export function PropertyDetailPage({
  slug,
  onNavigate,
  onOpenTour,
  onOpenCinematic,
}: PropertyDetailPageProps) {
  const { config, properties, publishedProperties, isAdminAuthenticated } = useTenant();
  const visibleList = isAdminAuthenticated ? properties : publishedProperties;
  const property = visibleList.find((p) => p.slug === slug);
  const [activePhoto, setActivePhoto] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const gallery = useMemo(() => {
    if (!property) return [];
    const raw = [property.coverImage, ...(property.gallery || [])]
      .filter(
        (u): u is string =>
          typeof u === 'string' && u.trim().length > 0 && !isDefaultStockPropertyImage(u)
      )
      .map((u) => u.trim());
    return Array.from(new Set(raw));
  }, [property]);

  useEffect(() => {
    setActivePhoto(0);
  }, [property?.id, gallery.length]);

  useEffect(() => {
    if (!lightboxOpen || gallery.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') {
        setActivePhoto((prev) => (prev + 1) % gallery.length);
      }
      if (e.key === 'ArrowLeft') {
        setActivePhoto((prev) => (prev - 1 + gallery.length) % gallery.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, gallery.length]);

  useEffect(() => {
    if (!property) return;
    document.title = property.seoTitle || `${property.title} | ${config.commercialTitle}`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && (property.seoDescription || property.shortDescription)) {
      metaDesc.setAttribute(
        'content',
        property.seoDescription || property.shortDescription
      );
    }

    const ldId = 'property-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'RealEstateListing',
      name: property.title,
      description: property.seoDescription || property.shortDescription,
      url: window.location.href,
      image: property.coverImage,
    });

    return () => {
      document.title = config.commercialTitle;
    };
  }, [property, config.commercialTitle]);

  if (!property) {
    return (
      <div className="max-w-[1360px] mx-auto px-6 py-24 text-center">
        <h1 className="font-display text-3xl text-[var(--text-primary)] mb-3">
          Imóvel não encontrado
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mb-6">
          Este imóvel pode ter sido arquivado ou teve o endereço atualizado.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
        >
          Voltar ao Catálogo
        </button>
      </div>
    );
  }

  const safePhotoIndex = gallery.length > 0 ? activePhoto % gallery.length : 0;
  const activePhotoUrl = gallery[safePhotoIndex] || '';
  const hasMultiplePhotos = gallery.length > 1;

  const goPrevPhoto = () => {
    if (!hasMultiplePhotos) return;
    setActivePhoto((prev) => (prev - 1 + gallery.length) % gallery.length);
  };

  const goNextPhoto = () => {
    if (!hasMultiplePhotos) return;
    setActivePhoto((prev) => (prev + 1) % gallery.length);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-10">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar ao acervo
      </button>

      {/* Header Info */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span>{property.purpose}</span>
            <span aria-hidden="true">·</span>
            <span>{property.propertyType}</span>
            {property.neighborhood && (
              <>
                <span aria-hidden="true">·</span>
                <span>{property.neighborhood}</span>
              </>
            )}
            {property.city && (
              <>
                <span aria-hidden="true">·</span>
                <span>{property.city}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-[var(--text-primary)] text-balance">
            {property.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(property.virtualTourEnabled ?? true) && (
            <button
              type="button"
              onClick={() => onOpenTour(property)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              Visita Virtual 360° & 3D
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenCinematic(property)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)] transition-colors whitespace-nowrap"
          >
            <Film className="w-4 h-4" />
            Apresentação Cinematográfica
          </button>
        </div>
      </div>

      {/* Full Interactive Gallery Carousel + All Thumbnails */}
      <div className="space-y-4 mb-12">
        <div
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (!hasMultiplePhotos || touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const delta = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(delta) > 40) {
              if (delta < 0) goNextPhoto();
              else goPrevPhoto();
            }
          }}
          className="relative aspect-[16/9] max-h-[620px] w-full bg-[var(--bg-subtle)] overflow-hidden group select-none"
        >
          {activePhotoUrl ? (
            <img
              key={activePhotoUrl}
              src={activePhotoUrl}
              alt={`${property.title} — foto ${safePhotoIndex + 1}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[var(--bg-subtle)] to-[var(--bg-canvas)]">
              <p className="font-display text-2xl text-[var(--text-primary)]">
                {property.title}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-2">
                Adicione as fotos reais deste imóvel no Painel Administrativo.
              </p>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />

          {hasMultiplePhotos && (
            <>
              <button
                type="button"
                onClick={goPrevPhoto}
                aria-label="Foto anterior"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 text-[#141619] shadow-lg flex items-center justify-center hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNextPhoto}
                aria-label="Próxima foto"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 text-[#141619] shadow-lg flex items-center justify-center hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-4 left-4 z-10 px-2.5 py-1 text-xs font-medium bg-black/70 text-white tabular-nums">
                {safePhotoIndex + 1} / {gallery.length}
              </div>

              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-1.5 max-w-[60%] overflow-x-auto">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-dot-${idx}`}
                    type="button"
                    onClick={() => setActivePhoto(idx)}
                    aria-label={`Ir para foto ${idx + 1}`}
                    className={`h-2 rounded-full transition-all shrink-0 ${
                      safePhotoIndex === idx
                        ? 'w-6 bg-[var(--accent-color)]'
                        : 'w-2 bg-white/60 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
            {(property.virtualTourEnabled ?? true) && (
              <button
                type="button"
                onClick={() => onOpenTour(property)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-95 transition-opacity"
              >
                <Compass className="w-3.5 h-3.5" />
                Tour 360°
              </button>
            )}
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Ampliar fotografia"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-black/75 text-white hover:bg-black transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Tela Cheia
            </button>
          </div>
        </div>

        {/* All Photos Thumbnail Strip (no artificial 4-photo cutoff) */}
        {hasMultiplePhotos && (
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {gallery.map((url, idx) => (
              <button
                key={`${url}-thumb-${idx}`}
                type="button"
                onClick={() => setActivePhoto(idx)}
                className={`relative w-28 sm:w-36 aspect-[16/10] shrink-0 overflow-hidden border-2 transition-all ${
                  safePhotoIndex === idx
                    ? 'border-[var(--accent-color)] opacity-100'
                    : 'border-[var(--border-hairline)] opacity-65 hover:opacity-100'
                }`}
              >
                <img
                  src={url}
                  alt={`${property.title} - foto ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content + Lead Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-10">
          {/* Technical Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 border-y border-[var(--border-hairline)] py-6 tabular-nums">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Valor</p>
              <p className="text-base font-semibold text-[var(--text-primary)] mt-1">
                {formatPropertyPrice(property)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Área</p>
              <p className="text-base font-semibold text-[var(--text-primary)] mt-1">
                {property.areaSqm > 0 ? `${property.areaSqm} m²` : 'Sob consulta'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Suítes</p>
              <p className="text-base font-semibold text-[var(--text-primary)] mt-1">
                {property.suites || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Dormitórios</p>
              <p className="text-base font-semibold text-[var(--text-primary)] mt-1">
                {property.bedrooms || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Vagas</p>
              <p className="text-base font-semibold text-[var(--text-primary)] mt-1">
                {property.parkingSpaces || '—'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-2xl font-medium text-[var(--text-primary)]">
              Descrição do Imóvel
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
              {property.description}
            </p>
          </div>

          {property.aiAnalysisSummary && (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-2">
              <p className="text-xs font-semibold text-[var(--accent-color)]">
                Leitura Arquitetônica & Luminosa
              </p>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {property.aiAnalysisSummary}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="mb-2">
            <p className="text-xs font-medium text-[var(--accent-color)]">
              Atendimento Exclusivo
            </p>
            <h3 className="font-display text-2xl font-medium text-[var(--text-primary)]">
              Agendar visita ou solicitar dossiê
            </h3>
          </div>
          <LeadForm
            source={`imovel:${property.slug}`}
            propertyId={property.id}
            propertyTitle={property.title}
            compact
          />
        </div>
      </div>

      {/* Fullscreen Lightbox with Full Navigation */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 sm:p-6">
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-white">
            <span className="text-xs font-medium tabular-nums bg-white/10 px-3 py-1.5">
              {safePhotoIndex + 1} / {gallery.length} · {property.title}
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="p-2 text-white border border-white/25 hover:bg-white hover:text-black transition-colors"
              aria-label="Fechar tela cheia"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {hasMultiplePhotos && (
            <>
              <button
                type="button"
                onClick={goPrevPhoto}
                aria-label="Foto anterior"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/90 text-[#141619] flex items-center justify-center hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={goNextPhoto}
                aria-label="Próxima foto"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/90 text-[#141619] flex items-center justify-center hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)] transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <img
            src={activePhotoUrl}
            alt={`${property.title} — foto ${safePhotoIndex + 1}`}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[78vh] object-contain select-none"
          />

          {hasMultiplePhotos && (
            <div className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full px-2">
              {gallery.map((url, idx) => (
                <button
                  key={`${url}-lb-${idx}`}
                  type="button"
                  onClick={() => setActivePhoto(idx)}
                  className={`w-16 h-11 shrink-0 overflow-hidden border-2 transition-all ${
                    safePhotoIndex === idx
                      ? 'border-[var(--accent-color)] opacity-100'
                      : 'border-white/25 opacity-55 hover:opacity-100'
                  }`}
                >
                  <img
                    src={url}
                    alt={`Miniatura ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
