import React from 'react';
import { Instagram, Lock, Moon, Play, Sun } from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onNavigate: (path: string) => void;
  onReplayIntro?: () => void;
}

export function Footer({ onNavigate, onReplayIntro }: FooterProps) {
  const { config, publishedLandingPages, isDark, toggleDark } = useTenant();

  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
      <div className="max-w-[1360px] mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-12">
        {/* Brand Identity */}
        <div className="md:col-span-2 space-y-5">
          <BrandLogo
            brokerName={config.brokerName}
            commercialSubtitle={config.tagline || 'Corretor de Imóveis oficial'}
            logoUrl={config.logoUrl}
            variant="footer"
          />
          <p className="text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">
            {config.bio}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[var(--text-secondary)]">
            {config.creci && <span>CRECI {config.creci}</span>}
            {config.city && <span>{config.city}</span>}
            {config.instagramUrl && (
              <a
                href={config.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors"
              >
                <Instagram className="w-3.5 h-3.5" />
                {config.instagramHandle || '@ribeiro.corretorimoveis'}
              </a>
            )}
          </div>
        </div>

        {/* Navigation */}
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-wider text-[var(--text-secondary)]">
            Navegação
          </p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Página Inicial
              </a>
            </li>
            <li>
              <a
                href="/#catalogo"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/#catalogo');
                }}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Catálogo de Imóveis
              </a>
            </li>
            <li>
              <a
                href="/empreendimentos"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/empreendimentos');
                }}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Empreendimentos & Lançamentos
              </a>
            </li>
            <li>
              <a
                href="/sobre"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/sobre');
                }}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Sobre {config.brokerName}
              </a>
            </li>
          </ul>
        </div>

        {/* Contact & Admin */}
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-wider text-[var(--text-secondary)]">
            Atendimento
          </p>
          <div className="space-y-2 text-sm text-[var(--text-secondary)]">
            {config.phone && <p>{config.phone}</p>}
            {config.email && <p>{config.email}</p>}
            {config.address && <p>{config.address}</p>}
            {!config.phone && !config.email && (
              <p>Atendimento direto pelo formulário ou Instagram oficial.</p>
            )}
          </div>

          {publishedLandingPages.length > 0 && (
            <div className="pt-3 space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Campanhas
              </p>
              {publishedLandingPages.map((lp) => (
                <a
                  key={lp.id}
                  href={`/lp/${lp.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/lp/${lp.slug}`);
                  }}
                  className="block text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {lp.title}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Legal & Discrete Admin Access */}
      <div className="border-t border-[var(--border-hairline)]">
        <div className="max-w-[1360px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <span>
            © {new Date().getFullYear()} {config.commercialTitle}. Todos os direitos
            reservados.
          </span>

          <div className="flex flex-wrap items-center gap-5">
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <Play className="w-3 h-3" />
                Rever Abertura
              </button>
            )}

            <button
              type="button"
              onClick={toggleDark}
              className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Modo Claro' : 'Modo Escuro'}
            </button>

            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/admin');
              }}
              className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3 h-3" />
              Painel Admin
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
