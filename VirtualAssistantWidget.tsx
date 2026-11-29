import React, { useEffect, useRef, useState } from 'react';
import { Instagram, MessageCircle, Send, X } from 'lucide-react';
import { useTenant } from '../context/TenantContext';

interface VirtualAssistantWidgetProps {
  onOpenContact: () => void;
  onNavigate: (path: string) => void;
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  showSocialActions?: boolean;
}

const ASSISTANT_NAME = 'Camila';
const ASSISTANT_PHOTO = '/src/assets/images/virtual_assistant_portrait_1795886679945.jpg';

const QUICK_QUESTIONS = [
  'Quais imóveis estão disponíveis?',
  'Como agendar uma visita?',
  'Quero falar nas redes sociais',
  'Como funciona o Tour 3D?',
];

/**
 * Left-side humanized virtual assistant widget ("Camila") with portrait photo,
 * simple instant Q&A and consistent routing to Celio Ribeiro's official social networks.
 */
export function VirtualAssistantWidget({
  onOpenContact,
  onNavigate,
}: VirtualAssistantWidgetProps) {
  const { config, publishedProperties } = useTenant();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Olá! Eu sou a ${ASSISTANT_NAME}, assistente de atendimento de ${config.brokerName}. Posso responder dúvidas rápidas sobre o portfólio ou encaminhar você agora mesmo para as redes sociais oficiais.`,
      showSocialActions: true,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const instagramHref =
    config.instagramUrl || 'https://www.instagram.com/ribeiro.corretorimoveis/';
  const whatsappDigits = (config.whatsapp || '').replace(/\D/g, '');
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        `Olá ${config.brokerName}, fui encaminhado(a) pela assistente ${ASSISTANT_NAME} no site oficial.`
      )}`
    : '';

  const buildLocalQuickReply = (question: string): string | null => {
    const q = question.toLowerCase();
    if (q.includes('dispon') || q.includes('imóve') || q.includes('imove')) {
      const count = publishedProperties.length;
      const sample = publishedProperties
        .slice(0, 2)
        .map((p) => p.title)
        .join(' e ');
      return count > 0
        ? `Temos ${count} ${count === 1 ? 'imóvel selecionado' : 'imóveis selecionados'} em exibição no catálogo${sample ? `, incluindo ${sample}` : ''}. Para receber novidades em primeira mão e conversar sobre detalhes exclusivos, acompanhe nosso Instagram ${config.instagramHandle || '@ribeiro.corretorimoveis'} ou fale diretamente pelos canais abaixo.`
        : `Nosso acervo está em atualização contínua. Acompanhe os lançamentos e bastidores diretamente no Instagram ${config.instagramHandle || '@ribeiro.corretorimoveis'} ou solicite uma curadoria sob medida pelos botões abaixo.`;
    }
    if (q.includes('visita') || q.includes('agend')) {
      return `As visitas presenciais são agendadas com exclusividade diretamente com ${config.brokerName}. Clique abaixo para falar pelo ${whatsappHref ? 'WhatsApp oficial' : 'atendimento direto'} ou envie uma mensagem pelo Instagram ${config.instagramHandle || '@ribeiro.corretorimoveis'}.`;
    }
    if (q.includes('rede') || q.includes('social') || q.includes('instagram') || q.includes('whatsapp')) {
      return `Você pode falar com ${config.brokerName} agora mesmo pelo Instagram oficial ${config.instagramHandle || '@ribeiro.corretorimoveis'}${whatsappHref ? ' ou diretamente pelo WhatsApp oficial' : ' ou pelo formulário de atendimento direto'}. Basta escolher o canal abaixo!`;
    }
    if (q.includes('tour') || q.includes('3d') || q.includes('360')) {
      return `Nosso Tour Virtual 3D permite explorar cada imóvel em vista panorâmica 360° e maquete arquitetônica interativa antes da visita presencial. Para tirar dúvidas após o tour, chame ${config.brokerName} pelas redes sociais abaixo.`;
    }
    return null;
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!rawText) setInput('');

    // Fast deterministic response for standard simple FAQ questions
    const quickAnswer = buildLocalQuickReply(text);
    if (quickAnswer) {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now() + 1}`,
          sender: 'assistant',
          text: quickAnswer,
          showSocialActions: true,
        },
      ]);
      return;
    }

    setIsSending(true);
    try {
      const resp = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextHistory.slice(-4),
          context: {
            brokerName: config.brokerName,
            instagramHandle: config.instagramHandle,
            hasWhatsapp: Boolean(whatsappHref),
            regions: config.regions,
            properties: publishedProperties.slice(0, 6).map((p) => ({
              title: p.title,
              purpose: p.purpose,
              type: p.propertyType,
            })),
          },
        }),
      });

      const data = await resp.json();
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Não foi possível obter resposta agora.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now() + 1}`,
          sender: 'assistant',
          text: data.reply,
          showSocialActions: true,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now() + 1}`,
          sender: 'assistant',
          text: `Para responder sua solicitação com precisão e atendimento personalizado, encaminhe sua mensagem diretamente para ${config.brokerName} pelo Instagram ${config.instagramHandle || '@ribeiro.corretorimoveis'} ou canal de atendimento abaixo.`,
          showSocialActions: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={`Conversar com ${ASSISTANT_NAME}, assistente de ${config.brokerName}`}
          className="flex items-center gap-3 pr-4 pl-1.5 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-lg hover:border-[var(--accent-color)] transition-all duration-200 hover:-translate-y-0.5"
        >
          <img
            src={ASSISTANT_PHOTO}
            alt={ASSISTANT_NAME}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover object-top shrink-0"
          />
          <div className="text-left leading-tight">
            <span className="block text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
              {ASSISTANT_NAME}
            </span>
            <span className="block text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
              Assistente Virtual
            </span>
          </div>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label={`Atendimento com ${ASSISTANT_NAME}`}
          className="w-[min(calc(100vw-2.5rem),370px)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Humanized Assistant Header */}
          <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={ASSISTANT_PHOTO}
                alt={ASSISTANT_NAME}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover object-top shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {ASSISTANT_NAME}
                </p>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  Assistente · {config.brokerName}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar assistente virtual"
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Feed */}
          <div className="p-4 space-y-3.5 max-h-[310px] overflow-y-auto bg-[var(--bg-surface)]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {m.text}
                </div>

                {m.sender === 'assistant' && m.showSocialActions && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a
                      href={instagramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-color)] transition-colors whitespace-nowrap"
                    >
                      <Instagram className="w-3.5 h-3.5 text-[#d6249f]" />
                      Instagram {config.instagramHandle || '@ribeiro.corretorimoveis'}
                    </a>

                    {whatsappHref ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[#25D366] text-white hover:opacity-95 transition-opacity whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Chamar no WhatsApp
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onOpenContact();
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-95 transition-opacity whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Atendimento Direto
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="text-xs text-[var(--text-secondary)]">
                {ASSISTANT_NAME} está digitando...
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Quick Questions */}
          <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSend(q)}
                className="px-2.5 py-1 text-[11px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)] transition-colors"
              >
                {q}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onNavigate('/#catalogo');
              }}
              className="px-2.5 py-1 text-[11px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-color)] hover:border-[var(--accent-color)] transition-colors"
            >
              Ver imóveis
            </button>
          </div>

          {/* Text Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Pergunte algo para ${ASSISTANT_NAME}...`}
              className="flex-1 px-3 py-2 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Enviar mensagem"
              className="p-2 bg-[var(--accent-color)] text-[var(--accent-contrast)] disabled:opacity-50 transition-opacity"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
