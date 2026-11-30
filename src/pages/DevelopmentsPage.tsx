import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { PropertyCard } from '../components/PropertyCard';
import { isDefaultStockPropertyImage } from '../lib/seedData';
import type { Property } from '../types/domain';

export function DevelopmentsPage({
  onNavigate,
  onOpenTour,
}: {
  onNavigate: (path: string) => void;
  onOpenTour: (property: Property) => void;
}) {
  const { publishedDevelopments, publishedProperties } = useTenant();
  const launchProps = publishedProperties.filter(
    (p) => p.isLaunch || p.purpose === 'Lançamento'
  );

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-12 space-y-12">
      <div>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar à Página Inicial
        </button>
        <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
          Empreendimentos & Lançamentos
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[var(--text-primary)]">
          Projetos & Lançamentos
        </h1>
      </div>

      {publishedDevelopments.length === 0 && launchProps.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-12 text-center space-y-4">
          <h2 className="font-display text-2xl text-[var(--text-primary)]">
            Nenhum lançamento publicado no momento
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
            Novos empreendimentos cadastrados e publicados no Painel Administrativo aparecerão automaticamente aqui.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
          >
            Explorar Catálogo Geral
          </button>
        </div>
      ) : (
        <div className="space-y-14">
          {publishedDevelopments.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {publishedDevelopments.map((dev) => (
                <article
                  key={dev.id}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
                >
                  {dev.heroImage && !isDefaultStockPropertyImage(dev.heroImage) && (
                    <div className="aspect-[16/9] overflow-hidden">
                      <img
                        src={dev.heroImage}
                        alt={dev.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-7 space-y-3">
                    <p className="text-xs text-[var(--accent-color)]">
                      {dev.stage}
                      {dev.deliveryForecast ? ` · ${dev.deliveryForecast}` : ''}
                    </p>
                    <h2 className="font-display text-3xl text-[var(--text-primary)]">
                      {dev.name}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {dev.description}
                    </p>
                    {(dev.highlights || []).length > 0 && (
                      <ul className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5 text-xs text-[var(--text-secondary)]">
                        {(dev.highlights || []).map((h, i) => (
                          <li key={i}>• {h}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {launchProps.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {launchProps.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  onOpen={(slug) => onNavigate(`/imovel/${slug}`)}
                  onOpenTour={onOpenTour}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
