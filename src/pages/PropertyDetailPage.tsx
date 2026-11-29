import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Film,
  Maximize2,
  X,
} from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { LeadForm } from '../components/LeadForm';
import { formatPropertyPrice } from '../components/PropertyCard';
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

  const gallery =
    property.gallery.length > 0 ? property.gallery : [property.coverImage];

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
          {property.virtualTourEnabled && (
            <button
              type="button"
              onClick={() => onOpenTour(property)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              Visita Virtual 3D / 360°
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

      {/* Professional Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-12">
        <div className="lg:col-span-9 relative aspect-[16/9] bg-[var(--bg-subtle)] overflow-hidden group">
          <img
            src={gallery[activePhoto] || property.coverImage}
            alt={property.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Ampliar fotografia"
            className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-black/75 text-white hover:bg-black transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Tela Cheia
          </button>
        </div>

        <div className="lg:col-span-3 grid grid-cols-3 lg:grid-cols-1 gap-3">
          {gallery.slice(0, 4).map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => setActivePhoto(idx)}
              className={`relative aspect-[16/10] overflow-hidden border transition-all ${
                activePhoto === idx
                  ? 'border-[var(--accent-color)] opacity-100'
                  : 'border-[var(--border-hairline)] opacity-70 hover:opacity-100'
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

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-6">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-6 right-6 p-2 text-white border border-white/25 hover:bg-white hover:text-black transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={gallery[activePhoto] || property.coverImage}
            alt={property.title}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] object-contain"
          />
        </div>
      )}
    </div>
  );
}
