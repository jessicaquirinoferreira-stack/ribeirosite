import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Kanban,
  List,
  Search,
  Trash2,
} from 'lucide-react';
import type { Lead, LeadStatus } from '../../types/domain';

interface AdminLeadsTabProps {
  leads: Lead[];
  tenantId: string;
  onUpdateStatus: (id: string, status: LeadStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const COLUMNS: { status: LeadStatus; label: string }[] = [
  { status: 'novo', label: 'Novos' },
  { status: 'em_atendimento', label: 'Em atendimento' },
  { status: 'agendado', label: 'Visita agendada' },
  { status: 'concluido', label: 'Concluído' },
  { status: 'arquivado', label: 'Arquivado' },
];

export function AdminLeadsTab({
  leads,
  tenantId,
  onUpdateStatus,
  onDelete,
  onNotify,
}: AdminLeadsTabProps) {
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | LeadStatus>('todos');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== 'todos' && l.status !== statusFilter) return false;
      if (q) {
        const hay = `${l.name} ${l.phone} ${l.email} ${l.propertyTitle} ${l.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, search, statusFilter]);

  const handleExportCsv = () => {
    const header = 'Nome,Telefone,Email,Imovel,Status,Origem,Data\n';
    const rows = filtered
      .map((l) =>
        [
          `"${(l.name || '').replace(/"/g, '""')}"`,
          `"${l.phone || ''}"`,
          `"${l.email || ''}"`,
          `"${(l.propertyTitle || '').replace(/"/g, '""')}"`,
          `"${l.status || ''}"`,
          `"${l.source || ''}"`,
          `"${l.createdAt || ''}"`,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-${tenantId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Arquivo CSV exportado.');
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copiado.`);
    } catch {
      onNotify(text);
    }
  };

  const buildWhatsappLink = (lead: Lead) => {
    const digits = lead.phone.replace(/\D/g, '');
    if (!digits) return '';
    const fullDigits = digits.length <= 11 ? `55${digits}` : digits;
    return `https://wa.me/${fullDigits}?text=${encodeURIComponent(
      `Olá ${lead.name}, recebi seu contato${
        lead.propertyTitle ? ` sobre ${lead.propertyTitle}` : ''
      }. Como posso ajudar?`
    )}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-medium">CRM & Pipeline de Leads</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Acompanhe solicitações do site, landing pages e assistente virtual com registro LGPD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-[var(--bg-subtle)]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Tabela
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Pipeline
            </button>
          </div>

          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-color)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV ({filtered.length})
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone, e-mail ou imóvel..."
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'todos' | LeadStatus)}
          className="px-3.5 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
        >
          <option value="todos">Todos os estágios ({leads.length})</option>
          {COLUMNS.map((c) => (
            <option key={c.status} value={c.status}>
              {c.label} ({leads.filter((l) => l.status === c.status).length})
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-12 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Nenhum lead encontrado para os filtros aplicados
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Novos contatos enviados pelo site ou landing pages serão listados automaticamente aqui.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)] bg-[var(--bg-canvas)]">
                <th className="py-3 px-5 font-medium">Cliente</th>
                <th className="py-3 px-4 font-medium">Contato</th>
                <th className="py-3 px-4 font-medium">Imóvel / Mensagem</th>
                <th className="py-3 px-4 font-medium">Origem</th>
                <th className="py-3 px-4 font-medium">Estágio</th>
                <th className="py-3 px-5 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filtered.map((lead) => {
                const wa = buildWhatsappLink(lead);
                return (
                  <tr key={lead.id} className="hover:bg-[var(--bg-canvas)]/50">
                    <td className="py-3.5 px-5 align-top">
                      <p className="font-medium text-sm text-[var(--text-primary)]">{lead.name}</p>
                      {lead.createdAt && (
                        <p className="text-[11px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                          {new Date(lead.createdAt).toLocaleDateString('pt-BR')}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top space-y-1">
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <span>{lead.phone}</span>
                        <button
                          type="button"
                          onClick={() => copyText(lead.phone, 'Telefone')}
                          title="Copiar telefone"
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      {lead.email && (
                        <p className="text-[11px] text-[var(--text-secondary)]">{lead.email}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs space-y-1">
                      {lead.propertyTitle && (
                        <p className="font-medium text-[var(--accent-color)]">
                          {lead.propertyTitle}
                        </p>
                      )}
                      {lead.message && (
                        <p className="text-[var(--text-secondary)] line-clamp-2">{lead.message}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-secondary)]">
                      {lead.source}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <select
                        value={lead.status}
                        onChange={(e) =>
                          onUpdateStatus(lead.id, e.target.value as LeadStatus)
                        }
                        className="px-2.5 py-1.5 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.status} value={c.status}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-5 align-top text-right">
                      <div className="inline-flex items-center gap-2">
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir conversa no WhatsApp"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#25D366] text-white text-[11px] font-medium whitespace-nowrap"
                          >
                            WhatsApp
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(lead.id)}
                          aria-label="Excluir lead"
                          className="p-1.5 text-red-600 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colLeads = filtered.filter((l) => l.status === col.status);
            return (
              <div
                key={col.status}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {col.label}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {colLeads.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colLeads.length === 0 ? (
                    <p className="text-[11px] text-[var(--text-secondary)] py-4 text-center">
                      Vazio
                    </p>
                  ) : (
                    colLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2 text-xs"
                      >
                        <p className="font-medium text-[var(--text-primary)]">{lead.name}</p>
                        <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                          {lead.phone}
                        </p>
                        {lead.propertyTitle && (
                          <p className="text-[11px] text-[var(--accent-color)] line-clamp-1">
                            {lead.propertyTitle}
                          </p>
                        )}
                        <select
                          value={lead.status}
                          onChange={(e) =>
                            onUpdateStatus(lead.id, e.target.value as LeadStatus)
                          }
                          className="w-full px-2 py-1 text-[11px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.status} value={c.status}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
