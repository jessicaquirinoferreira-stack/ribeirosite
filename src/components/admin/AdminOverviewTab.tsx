import React from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleAlert,
  Compass,
  Layers,
  MessageSquare,
} from 'lucide-react';
import { THEME_PRESETS } from '../../lib/themes';
import type {
  Development,
  LandingPage,
  Lead,
  LeadStatus,
  Property,
  TenantSiteConfig,
} from '../../types/domain';

interface AdminOverviewTabProps {
  config: TenantSiteConfig;
  properties: Property[];
  developments: Development[];
  landingPages: LandingPage[];
  leads: Lead[];
  onGoToTab: (
    tab:
      | 'properties'
      | 'ai'
      | 'developments'
      | 'leads'
      | 'testimonials'
      | 'settings'
      | 'tenants'
      | 'backup'
      | 'security'
  ) => void;
  onUpdateLeadStatus: (id: string, status: LeadStatus) => Promise<void>;
}

const LEAD_STAGES: { id: LeadStatus; label: string; colorClass: string }[] = [
  { id: 'novo', label: 'Novos', colorClass: 'bg-amber-500' },
  { id: 'em_atendimento', label: 'Em atendimento', colorClass: 'bg-sky-500' },
  { id: 'agendado', label: 'Visita agendada', colorClass: 'bg-indigo-500' },
  { id: 'concluido', label: 'Concluídos', colorClass: 'bg-emerald-600' },
  { id: 'arquivado', label: 'Arquivados', colorClass: 'bg-neutral-400' },
];

export function AdminOverviewTab({
  config,
  properties,
  developments,
  landingPages,
  leads,
  onGoToTab,
  onUpdateLeadStatus,
}: AdminOverviewTabProps) {
  const publishedCount = properties.filter((p) => p.status === 'publicado').length;
  const tourEnabledCount = properties.filter((p) => p.virtualTourEnabled).length;
  const activeLeadsCount = leads.filter(
    (l) => l.status === 'novo' || l.status === 'em_atendimento' || l.status === 'agendado'
  ).length;

  const totalPricedValue = properties
    .filter((p) => p.status === 'publicado' && !p.priceOnRequest && p.price > 0)
    .reduce((acc, p) => acc + p.price, 0);

  const formattedPortfolioValue =
    totalPricedValue > 0
      ? new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
          maximumFractionDigits: 0,
        }).format(totalPricedValue)
      : 'Sob consulta';

  const regionsList = Array.isArray(config.regions) ? config.regions : [];
  const setupItems = [
    {
      label: 'WhatsApp Oficial',
      ok: Boolean((config.whatsapp || '').trim()),
      detail: config.whatsapp || 'Pendente — configure na aba Identidade & Temas',
    },
    {
      label: 'Registro CRECI',
      ok: Boolean((config.creci || '').trim()),
      detail: config.creci ? `CRECI ${config.creci}` : 'Pendente de preenchimento',
    },
    {
      label: 'Cidade & Regiões',
      ok: Boolean((config.city || '').trim() || regionsList.length > 0),
      detail:
        regionsList.length > 0
          ? `${config.city ? `${config.city} · ` : ''}${regionsList.length} regiões`
          : config.city || 'Nenhuma região cadastrada',
    },
    {
      label: 'Foto Oficial do Corretor',
      ok: Boolean((config.brokerPhotoUrl || '').trim()),
      detail: config.brokerPhotoUrl ? 'Fotografia configurada' : 'Usando assinatura visual livre',
    },
    {
      label: 'Acervo Próprio (sem modelos)',
      ok: properties.some((p) => !p.isDemoTemplate),
      detail: properties.some((p) => !p.isDemoTemplate)
        ? `${properties.filter((p) => !p.isDemoTemplate).length} imóveis próprios cadastrados`
        : 'Portfólio usando modelos editáveis',
    },
    {
      label: 'Analytics (GA4 / GTM)',
      ok: Boolean(
        (config.ga4MeasurementId || '').trim() || (config.gtmContainerId || '').trim()
      ),
      detail: config.ga4MeasurementId || config.gtmContainerId || 'Opcional não configurado',
    },
  ];

  const completedSetup = setupItems.filter((i) => i.ok).length;

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Imóveis Publicados</span>
            <Building2 className="w-4 h-4 text-[var(--accent-color)]" />
          </div>
          <p className="font-display text-3xl font-semibold text-[var(--text-primary)]">
            {publishedCount}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {properties.length} totais · {tourEnabledCount} com Tour 3D
          </p>
        </div>

        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Carteira Publicada</span>
            <Compass className="w-4 h-4 text-[var(--accent-color)]" />
          </div>
          <p className="font-display text-3xl font-semibold text-[var(--text-primary)] truncate">
            {formattedPortfolioValue}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Tema: {THEME_PRESETS[config.themePreset]?.name}
          </p>
        </div>

        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Leads em Aberto</span>
            <MessageSquare className="w-4 h-4 text-[var(--accent-color)]" />
          </div>
          <p className="font-display text-3xl font-semibold text-[var(--text-primary)]">
            {activeLeadsCount}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {leads.length} solicitações registradas
          </p>
        </div>

        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Lançamentos & Campanhas</span>
            <Layers className="w-4 h-4 text-[var(--accent-color)]" />
          </div>
          <p className="font-display text-3xl font-semibold text-[var(--text-primary)]">
            {developments.length + landingPages.length}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {landingPages.filter((l) => l.published).length} landing pages ativas
          </p>
        </div>
      </div>

      {/* Analytics & Pipeline Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Funil de Leads */}
        <div className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-medium">Funil de Atendimento</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Distribuição real dos leads por estágio no CRM
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('leads')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-color)] hover:underline whitespace-nowrap"
            >
              Abrir CRM
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 tabular-nums">
            {LEAD_STAGES.map((stage) => {
              const count = leads.filter((l) => l.status === stage.id).length;
              const pct = leads.length > 0 ? Math.round((count / leads.length) * 100) : 0;
              return (
                <div key={stage.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-primary)] font-medium">{stage.label}</span>
                    <span className="text-[var(--text-secondary)]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className={`h-full ${stage.colorClass} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Setup Readiness Checklist */}
        <div className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-medium">
                Prontidão Institucional ({completedSetup}/{setupItems.length})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Status dos dados oficiais configuráveis sem código
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('settings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-color)] hover:underline whitespace-nowrap"
            >
              Configurar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
            {setupItems.map((item) => (
              <div key={item.label} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <CircleAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {item.label}
                  </span>
                </div>
                <span className="text-xs text-[var(--text-secondary)] truncate max-w-[55%]">
                  {item.detail}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Leads Table */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="font-display text-2xl font-medium">Últimas Solicitações Recebidas</h2>
          <button
            type="button"
            onClick={() => onGoToTab('leads')}
            className="text-xs font-medium text-[var(--accent-color)] hover:underline"
          >
            Ver todas ({leads.length})
          </button>
        </div>

        {leads.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-[var(--text-primary)] font-medium">
              Nenhum lead recebido ainda neste workspace
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Quando visitantes enviarem solicitações pelo site público ou landing pages, eles aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)] bg-[var(--bg-canvas)]">
                  <th className="py-3 px-6 font-medium">Cliente</th>
                  <th className="py-3 px-4 font-medium">Telefone / WhatsApp</th>
                  <th className="py-3 px-4 font-medium">Interesse</th>
                  <th className="py-3 px-4 font-medium">Origem</th>
                  <th className="py-3 px-6 font-medium text-right">Estágio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {leads.slice(0, 5).map((lead) => (
                  <tr key={lead.id} className="hover:bg-[var(--bg-canvas)]/60 transition-colors">
                    <td className="py-3 px-6 font-medium text-[var(--text-primary)]">
                      {lead.name}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[var(--text-secondary)]">
                      {lead.phone}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">
                      {lead.propertyTitle || 'Atendimento geral'}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">{lead.source}</td>
                    <td className="py-3 px-6 text-right">
                      <select
                        value={lead.status}
                        onChange={(e) =>
                          onUpdateLeadStatus(lead.id, e.target.value as LeadStatus)
                        }
                        className="px-2.5 py-1 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      >
                        <option value="novo">Novo</option>
                        <option value="em_atendimento">Em atendimento</option>
                        <option value="agendado">Visita agendada</option>
                        <option value="concluido">Concluído</option>
                        <option value="arquivado">Arquivado</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
