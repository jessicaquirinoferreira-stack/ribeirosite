import React from 'react';
import { useTenant } from '../context/TenantContext';

interface FloatingSocialButtonsProps {
  onOpenContact: () => void;
}

/**
 * Right-side floating official Instagram & WhatsApp action buttons.
 * Uses authentic official SVG brand icons without altering configured contact data.
 */
export function FloatingSocialButtons({ onOpenContact }: FloatingSocialButtonsProps) {
  const { config } = useTenant();

  const instagramHref =
    config.instagramUrl || 'https://www.instagram.com/ribeiro.corretorimoveis/';
  const whatsappDigits = (config.whatsapp || '').replace(/\D/g, '');
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        `Olá ${config.brokerName}, vim pelo site oficial e gostaria de atendimento.`
      )}`
    : '';

  return (
    <div
      aria-label="Canais oficiais"
      className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3"
    >
      {/* Official Instagram Floating Button */}
      <a
        href={instagramHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Instagram Oficial ${config.instagramHandle || '@ribeiro.corretorimoveis'}`}
        title={`Instagram ${config.instagramHandle || '@ribeiro.corretorimoveis'}`}
        className="group relative w-12 h-12 rounded-full shadow-lg flex items-center justify-center text-white transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e1306c]"
        style={{
          background:
            'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)',
        }}
      >
        <span className="pointer-events-none hidden md:block absolute right-14 px-2.5 py-1 text-xs font-medium bg-[#141619] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
          Instagram Oficial
        </span>
        {/* Official Instagram glyph */}
        <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
          <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
        </svg>
      </a>

      {/* Official WhatsApp Floating Button */}
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Conversar pelo WhatsApp"
          title="Conversar pelo WhatsApp"
          className="group relative w-12 h-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
        >
          <span className="pointer-events-none hidden md:block absolute right-14 px-2.5 py-1 text-xs font-medium bg-[#141619] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
            WhatsApp Oficial
          </span>
          <WhatsAppOfficialGlyph />
        </a>
      ) : (
        <button
          type="button"
          onClick={onOpenContact}
          aria-label="Atendimento via WhatsApp ou Solicitação"
          title="Solicitar Atendimento / WhatsApp"
          className="group relative w-12 h-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
        >
          <span className="pointer-events-none hidden md:block absolute right-14 px-2.5 py-1 text-xs font-medium bg-[#141619] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
            WhatsApp / Atendimento
          </span>
          <WhatsAppOfficialGlyph />
        </button>
      )}
    </div>
  );
}

function WhatsAppOfficialGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.12c-.25.7-1.44 1.34-2 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38.2 0 .4 0 .58.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.11 1.17 1.04 2.16 1.36 2.46 1.51.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.77.83 2.07.98.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
    </svg>
  );
}
