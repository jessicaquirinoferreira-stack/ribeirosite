import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenContact: () => void;
}

export function Navbar({ currentPath, onNavigate, onOpenContact }: NavbarProps) {
  const { config } = useTenant();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Imóveis', path: '/#catalogo' },
    { label: 'Lançamentos', path: '/empreendimentos' },
    { label: 'Sobre', path: '/sobre' },
    { label: 'Tour 3D', path: '/#tour-destaque' },
    { label: 'Contato', path: '/#atendimento' },
  ];

  const handleNavClick = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
      <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Free-form architectural logo + single-line wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('/');
          }}
          className="whitespace-nowrap shrink-0"
        >
          <BrandLogo
            brokerName={config.brokerName}
            logoUrl={config.logoUrl}
            variant="navbar"
          />
        </a>

        {/* Zone 2: 5 single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-secondary)]">
          {navItems.map((item) => {
            const isActive =
              item.path === currentPath ||
              (item.path === '/#catalogo' && currentPath === '/');
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.path);
                }}
                className={`group relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] ${
                  isActive ? 'text-[var(--text-primary)]' : ''
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-px bg-[var(--accent-color)] origin-left transition-transform duration-300 ease-out ${
                    isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button + mobile menu trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenContact}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Atendimento
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            className="md:hidden p-2 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-5 flex flex-col gap-4">
          {navItems.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(item.path);
              }}
              className="text-base font-medium text-[var(--text-primary)] py-1"
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenContact();
            }}
            className="w-full py-3 text-sm font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
          >
            Solicitar Atendimento
          </button>
        </div>
      )}
    </header>
  );
}
