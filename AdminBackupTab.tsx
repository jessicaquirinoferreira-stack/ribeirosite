import React, { useState } from 'react';
import {
  ArchiveRestore,
  CheckCircle2,
  CircleAlert,
  Download,
  FileJson,
  HardDriveDownload,
  Upload,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';

interface AdminBackupTabProps {
  onNotify: (msg: string) => void;
}

interface ParsedBackupPreview {
  raw: Record<string, unknown>;
  fileName: string;
  exportedAt: string;
  tenantIds: string[];
  totalProperties: number;
  totalDevelopments: number;
  totalLandingPages: number;
  totalTestimonials: number;
  totalLeads: number;
  mediaCount: number;
}

function summarizeBackupFile(raw: Record<string, unknown>, fileName: string): ParsedBackupPreview {
  const exportedAt = typeof raw.exportedAt === 'string' ? raw.exportedAt : '';
  const mediaCount = Array.isArray(raw.mediaAssets) ? raw.mediaAssets.length : 0;

  let tenantIds: string[] = [];
  let totalProperties = 0;
  let totalDevelopments = 0;
  let totalLandingPages = 0;
  let totalTestimonials = 0;
  let totalLeads = 0;

  if (raw.tenants && typeof raw.tenants === 'object' && !Array.isArray(raw.tenants)) {
    const entries = Object.entries(raw.tenants as Record<string, Record<string, unknown>>);
    tenantIds = entries.map(([id]) => id);
    for (const [, bundle] of entries) {
      if (!bundle || typeof bundle !== 'object') continue;
      if (Array.isArray(bundle.properties)) totalProperties += bundle.properties.length;
      if (Array.isArray(bundle.developments)) totalDevelopments += bundle.developments.length;
      if (Array.isArray(bundle.landingPages)) totalLandingPages += bundle.landingPages.length;
      if (Array.isArray(bundle.testimonials)) totalTestimonials += bundle.testimonials.length;
      if (Array.isArray(bundle.leads)) totalLeads += bundle.leads.length;
    }
  } else if (typeof raw.tenantId === 'string') {
    tenantIds = [raw.tenantId];
    totalProperties = Array.isArray(raw.properties) ? raw.properties.length : 0;
    totalDevelopments = Array.isArray(raw.developments) ? raw.developments.length : 0;
    totalLandingPages = Array.isArray(raw.landingPages) ? raw.landingPages.length : 0;
    totalTestimonials = Array.isArray(raw.testimonials) ? raw.testimonials.length : 0;
    totalLeads = Array.isArray(raw.leads) ? raw.leads.length : 0;
  }

  return {
    raw,
    fileName,
    exportedAt,
    tenantIds,
    totalProperties,
    totalDevelopments,
    totalLandingPages,
    totalTestimonials,
    totalLeads,
    mediaCount,
  };
}

export function AdminBackupTab({ onNotify }: AdminBackupTabProps) {
  const {
    tenantId,
    properties,
    developments,
    landingPages,
    testimonials,
    leads,
    firebaseSyncActive,
    exportFullBackup,
    importFullBackup,
  } = useTenant();

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<ParsedBackupPreview | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleExport = async (scope: 'all' | 'tenant') => {
    setError('');
    setSuccess('');
    setExporting(true);
    try {
      const info = await exportFullBackup(scope);
      const msg = `Backup exportado com sucesso (${info.tenantsCount} workspace(s) e ${info.mediaCount} mídia(s) incorporada(s)).`;
      setSuccess(msg);
      onNotify('Backup completo gerado e baixado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao exportar backup.');
    } finally {
      setExporting(false);
    }
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    setSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const summary = summarizeBackupFile(parsed, file.name);
      if (summary.tenantIds.length === 0) {
        setError('Este arquivo JSON não possui estrutura válida de backup do site.');
        setPreview(null);
        return;
      }
      setPreview(summary);
    } catch {
      setError('Não foi possível ler o arquivo. Certifique-se de selecionar um arquivo .json válido.');
      setPreview(null);
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    setError('');
    setSuccess('');
    setImporting(true);
    try {
      const result = await importFullBackup(preview.raw);
      const msg = `Site restaurado com sucesso! ${result.counts.properties} imóveis, ${result.counts.developments} lançamentos, ${result.counts.landingPages} landing pages, ${result.counts.leads} leads e ${result.mediaRestoredCount} mídia(s) restaurada(s).${
        result.firestoreSynced ? ' Sincronizado também com Firebase Firestore.' : ''
      }`;
      setSuccess(msg);
      setPreview(null);
      onNotify('Backup importado e aplicado ao site.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao restaurar backup.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Current Snapshot Summary */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
        <div className="border-b border-[var(--border-hairline)] pb-5">
          <h2 className="font-display text-3xl font-medium">
            Backup Geral & Migração de Hospedagem
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl">
            Exporte um pacote completo contendo configurações visuais, temas, logotipo, imóveis, galerias, mídias enviadas, lançamentos, landing pages, depoimentos e leads do CRM para transferir o site para qualquer outra hospedagem com 1 clique.
          </p>
        </div>

        {/* Live Site Data Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">Workspace</p>
            <p className="font-mono text-xs font-semibold mt-1 truncate">{tenantId}</p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">Imóveis</p>
            <p className="font-display text-2xl font-semibold mt-0.5">{properties.length}</p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">Lançamentos</p>
            <p className="font-display text-2xl font-semibold mt-0.5">{developments.length}</p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">Landing Pages</p>
            <p className="font-display text-2xl font-semibold mt-0.5">{landingPages.length}</p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">Depoimentos</p>
            <p className="font-display text-2xl font-semibold mt-0.5">{testimonials.length}</p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">Leads CRM</p>
            <p className="font-display text-2xl font-semibold mt-0.5">{leads.length}</p>
          </div>
        </div>

        {error && (
          <div className="border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <CircleAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Export & Import Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Export */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <HardDriveDownload className="w-5 h-5 text-[var(--accent-color)]" />
              <h3 className="font-display text-2xl font-medium">Exportar Backup Geral</h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Gera um arquivo <span className="font-mono">.json</span> portátil com todos os dados e imagens enviadas para o servidor, pronto para salvar no seu computador ou migrar para uma nova hospedagem.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('all')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {exporting ? 'Gerando Backup...' : 'Baixar Backup Completo do Site'}
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('tenant')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-color)] disabled:opacity-50"
              >
                <FileJson className="w-4 h-4" />
                Apenas Tenant Atual ({tenantId})
              </button>
            </div>
          </div>

          {/* Import */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ArchiveRestore className="w-5 h-5 text-[var(--accent-color)]" />
              <h3 className="font-display text-2xl font-medium">Importar / Transferir Site</h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Carregue um arquivo <span className="font-mono">.json</span> gerado anteriormente para restaurar todo o site, mídias e dados{firebaseSyncActive ? ' (sincronizando automaticamente com o Firebase Firestore)' : ''}.
            </p>

            <label className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium border border-dashed border-[var(--accent-color)] bg-[var(--bg-surface)] cursor-pointer hover:bg-[var(--bg-subtle)] transition-colors">
              <Upload className="w-4 h-4 text-[var(--accent-color)]" />
              Selecionar Arquivo de Backup (.json)
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleSelectFile}
              />
            </label>

            {preview && (
              <div className="border border-[var(--accent-color)] bg-[var(--bg-surface)] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {preview.fileName}
                  </span>
                  {preview.exportedAt && (
                    <span className="text-[11px] text-[var(--text-secondary)] tabular-nums shrink-0">
                      {new Date(preview.exportedAt).toLocaleString('pt-BR')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 tabular-nums text-[11px]">
                  <p>Workspaces: <strong>{preview.tenantIds.join(', ')}</strong></p>
                  <p>Imóveis: <strong>{preview.totalProperties}</strong></p>
                  <p>Lançamentos: <strong>{preview.totalDevelopments}</strong></p>
                  <p>Landing Pages: <strong>{preview.totalLandingPages}</strong></p>
                  <p>Leads CRM: <strong>{preview.totalLeads}</strong></p>
                  <p>Mídias anexadas: <strong>{preview.mediaCount}</strong></p>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={importing}
                    onClick={handleConfirmImport}
                    className="px-5 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
                  >
                    {importing ? 'Restaurando...' : 'Confirmar e Restaurar Site Agora'}
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => setPreview(null)}
                    className="px-4 py-2 text-xs border border-[var(--border-hairline)]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
