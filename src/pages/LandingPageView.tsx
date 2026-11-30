import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { LeadForm } from '../components/LeadForm';
import { isDefaultStockPropertyImage } from '../lib/seedData';

export function LandingPageView({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (path: string) => void;
}) {
  const { config, landingPages, properties } = useTenant();
  const lp = landingPages.find((item) => item.slug === slug && item.published);
  const linkedProperty = lp?.propertyId
    ? properties.find((p) => p.id === lp.propertyId)
    : undefined;

  useEffect(() => {
    if (lp) {
      document.title = `${lp.title} | ${config.commercialTitle}`;
    }
    return () => {
      document.title = config.commercialTitle;
    };
  }, [lp, config.commercialTitle]);

  if (!lp) {
    return (
      <div className="max-w-[1360px] mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl text-[var(--text-primary)]">
          Landing Page indisponível
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
        >
          Ir para Página Inicial
        </button>
      </div>
    );
  }

  const heroImg = [lp.heroImage, linkedProperty?.coverImage, config.heroMediaUrl].find(
    (u) => u && !isDefaultStockPropertyImage(u)
  );

  return (
    <div>
      <section className="relative min-h-[65vh] flex items-end bg-[#0b0d10] text-white overflow-hidden">
        {heroImg && (
          <img
            src={heroImg}
            alt={lp.headline}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/25" />
        <div className="relative z-10 max-w-[1360px] w-full mx-auto px-6 py-16">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs text-white/80 hover:text-white mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            {config.commercialTitle}
          </button>
          <h1 className="font-display text-4xl sm:text-5xl font-medium max-w-3xl text-balance">
            {lp.headline}
          </h1>
          {lp.subheadline && (
            <p className="text-base sm:text-lg text-white/85 max-w-2xl mt-4 leading-relaxed">
              {lp.subheadline}
            </p>
          )}
        </div>
      </section>

      <section className="max-w-[1360px] mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-medium text-[var(--accent-color)]">
            {lp.ctaText || 'Atendimento Exclusivo'}
          </p>
          <h2 className="font-display text-3xl text-[var(--text-primary)]">
            Receba apresentação e disponibilidade atualizada
          </h2>
          {linkedProperty && (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2">
              <p className="text-xs text-[var(--text-secondary)]">Imóvel vinculado</p>
              <p className="font-display text-xl text-[var(--text-primary)]">
                {linkedProperty.title}
              </p>
              <button
                type="button"
                onClick={() => onNavigate(`/imovel/${linkedProperty.slug}`)}
                className="text-xs font-medium underline underline-offset-4 text-[var(--accent-color)]"
              >
                Ver ficha técnica completa
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          <LeadForm
            source={`lp:${lp.slug}`}
            propertyId={linkedProperty?.id || ''}
            propertyTitle={linkedProperty?.title || lp.title}
          />
        </div>
      </section>
    </div>
  );
}
