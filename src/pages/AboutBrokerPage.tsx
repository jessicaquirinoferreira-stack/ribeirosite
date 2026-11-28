import React from 'react';
import { ArrowLeft, Instagram, MapPin } from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { LeadForm } from '../components/LeadForm';
import { BrandLogo } from '../components/BrandLogo';

export function AboutBrokerPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { config } = useTenant();

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-12 space-y-16">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar à Página Inicial
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5">
          {config.brokerPhotoUrl ? (
            <img
              src={config.brokerPhotoUrl}
              alt={config.commercialTitle}
              referrerPolicy="no-referrer"
              className="w-full aspect-[3/4] object-cover"
            />
          ) : (
            <div className="py-10 flex flex-col justify-center space-y-6">
              <BrandLogo
                brokerName={config.brokerName}
                commercialSubtitle={config.tagline || 'Corretor de Imóveis oficial'}
                logoUrl={config.logoUrl}
                variant="showcase"
              />
              {config.creci && (
                <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                  CRECI {config.creci}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[var(--accent-color)]">
              Perfil Institucional
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-[var(--text-primary)] text-balance">
              {config.commercialTitle}
            </h1>
          </div>

          <p className="text-base text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
            {config.bio}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[var(--border-hairline)] pt-6">
            <div>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Instagram Oficial
              </p>
              <a
                href={config.instagramUrl || 'https://www.instagram.com/ribeiro.corretorimoveis/'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 mt-1 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-color)]"
              >
                <Instagram className="w-4 h-4" />
                {config.instagramHandle || '@ribeiro.corretorimoveis'}
              </a>
            </div>
            {config.creci && (
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  CRECI
                </p>
                <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                  {config.creci}
                </p>
              </div>
            )}
            {config.email && (
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  E-mail Profissional
                </p>
                <p className="mt-1 text-sm text-[var(--text-primary)]">{config.email}</p>
              </div>
            )}
            {config.phone && (
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Telefone
                </p>
                <p className="mt-1 text-sm text-[var(--text-primary)]">{config.phone}</p>
              </div>
            )}
          </div>

          {config.regions.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Regiões de Atuação
              </p>
              <div className="flex flex-wrap gap-3">
                {config.regions.map((region) => (
                  <span
                    key={region}
                    className="inline-flex items-center gap-1.5 text-sm text-[var(--text-primary)]"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                    {region}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4">
            <LeadForm source="sobre-corretor" compact />
          </div>
        </div>
      </div>
    </div>
  );
}
