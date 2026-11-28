import React, { useState } from 'react';
import { CheckCircle2, Instagram, MessageCircle } from 'lucide-react';
import { useTenant } from '../context/TenantContext';

interface LeadFormProps {
  source: string;
  propertyId?: string;
  propertyTitle?: string;
  compact?: boolean;
}

export function LeadForm({
  source,
  propertyId = '',
  propertyTitle = '',
  compact = false,
}: LeadFormProps) {
  const { config, submitPublicLead } = useTenant();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(
    propertyTitle
      ? `Olá, gostaria de receber mais informações sobre: ${propertyTitle}.`
      : ''
  );
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const whatsappDigits = config.whatsapp.replace(/\D/g, '');
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        propertyTitle
          ? `Olá ${config.brokerName}, tenho interesse no imóvel "${propertyTitle}".`
          : `Olá ${config.brokerName}, gostaria de atendimento imobiliário.`
      )}`
    : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Informe seu nome completo.');
      return;
    }
    if (phone.trim().length < 6) {
      setError('Informe um telefone ou WhatsApp válido.');
      return;
    }
    if (!lgpdConsent) {
      setError('Confirme o consentimento LGPD para prosseguir.');
      return;
    }

    setSubmitting(true);
    try {
      await submitPublicLead({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        message: message.trim(),
        source,
        propertyId,
        propertyTitle,
        lgpdConsent: true,
      });
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar sua solicitação.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[var(--accent-color)] shrink-0 mt-0.5" />
          <div>
            <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Solicitação registrada
            </h4>
            <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
              Seu contato foi encaminhado com segurança para {config.brokerName}.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-4 text-xs font-medium underline underline-offset-4 text-[var(--text-primary)]"
            >
              Enviar nova mensagem
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`border border-[var(--border-hairline)] bg-[var(--bg-surface)] ${
        compact ? 'p-6' : 'p-7 sm:p-8'
      } space-y-4`}
    >
      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Nome completo
        </label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome"
          className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            WhatsApp / Telefone
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(00) 00000-0000"
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            E-mail (opcional)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
          Mensagem
        </label>
        <textarea
          rows={compact ? 3 : 4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Descreva o perfil de imóvel desejado ou solicite uma visita..."
          className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)] resize-none"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={lgpdConsent}
          onChange={(e) => setLgpdConsent(e.target.checked)}
          className="mt-0.5 accent-[var(--accent-color)]"
        />
        <span>
          Concordo com o tratamento dos meus dados exclusivamente para atendimento
          imobiliário, conforme a LGPD.
        </span>
      </label>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 px-5 py-3 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity disabled:opacity-50 whitespace-nowrap"
        >
          {submitting ? 'Enviando...' : 'Solicitar Atendimento'}
        </button>

        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Direto
          </a>
        ) : (
          config.instagramUrl && (
            <a
              href={config.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap"
            >
              <Instagram className="w-4 h-4" />
              {config.instagramHandle || 'Instagram Oficial'}
            </a>
          )
        )}
      </div>
    </form>
  );
}
