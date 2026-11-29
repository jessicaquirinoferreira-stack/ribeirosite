import React, { useState } from 'react';
import { Palette, Plus, Trash2, Upload } from 'lucide-react';
import { THEME_PRESETS } from '../../lib/themes';
import type { TenantSiteConfig, ThemePresetId } from '../../types/domain';

interface AdminSettingsTabProps {
  configDraft: TenantSiteConfig;
  setConfigDraft: React.Dispatch<React.SetStateAction<TenantSiteConfig>>;
  regionsInput: string;
  setRegionsInput: (v: string) => void;
  uploadingImage: boolean;
  onUploadFile: (file: File, onDone: (url: string) => void) => Promise<void>;
  onSave: () => Promise<void>;
}

export function AdminSettingsTab({
  configDraft,
  setConfigDraft,
  regionsInput,
  setRegionsInput,
  uploadingImage,
  onUploadFile,
  onSave,
}: AdminSettingsTabProps) {
  const [newDiff, setNewDiff] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div>
          <h2 className="font-display text-3xl font-medium">
            Identidade, Banner Cinematográfico & Temas
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Administre contatos oficiais, CRECI, regiões, mídia do banner principal, diferenciais e sistema de temas sem editar código.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving || uploadingImage}
          className="px-6 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] whitespace-nowrap disabled:opacity-60"
        >
          {saving ? 'Salvando no banco...' : 'Salvar & Publicar Tudo'}
        </button>
      </div>

      {/* 1. Dados Institucionais */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Dados Oficiais do Corretor
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Nome do Corretor
            </label>
            <input
              type="text"
              value={configDraft.brokerName ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, brokerName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Título Comercial
            </label>
            <input
              type="text"
              value={configDraft.commercialTitle ?? ''}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, commercialTitle: e.target.value })
              }
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              CRECI (opcional até preencher)
            </label>
            <input
              type="text"
              value={configDraft.creci ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, creci: e.target.value })}
              placeholder="Ex: 00000-F"
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              WhatsApp (DDI + DDD + Número)
            </label>
            <input
              type="text"
              value={configDraft.whatsapp ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, whatsapp: e.target.value })}
              placeholder="5511999999999"
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">Telefone</label>
            <input
              type="text"
              value={configDraft.phone ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, phone: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              E-mail Profissional
            </label>
            <input
              type="email"
              value={configDraft.email ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, email: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Cidade Principal
            </label>
            <input
              type="text"
              value={configDraft.city ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, city: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Endereço / Escritório
            </label>
            <input
              type="text"
              value={configDraft.address ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, address: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Regiões Atendidas (separadas por vírgula)
            </label>
            <input
              type="text"
              value={regionsInput}
              onChange={(e) => setRegionsInput(e.target.value)}
              placeholder="Bairro 1, Bairro 2, Região..."
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Instagram (@usuario)
            </label>
            <input
              type="text"
              value={configDraft.instagramHandle ?? ''}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, instagramHandle: e.target.value })
              }
              placeholder="@ribeiro.corretorimoveis"
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Instagram URL
            </label>
            <input
              type="text"
              value={configDraft.instagramUrl ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, instagramUrl: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[var(--text-secondary)] mb-1">
            Subtítulo / Assinatura da Marca (Tagline)
          </label>
          <input
            type="text"
            value={configDraft.tagline ?? ''}
            onChange={(e) => setConfigDraft({ ...configDraft, tagline: e.target.value })}
            placeholder="Ex: Consultoria Imobiliária de Alto Padrão"
            className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
        </div>

        <div>
          <label className="block text-xs text-[var(--text-secondary)] mb-1">
            Texto Institucional ("Sobre o Corretor")
          </label>
          <textarea
            rows={3}
            value={configDraft.bio ?? ''}
            onChange={(e) => setConfigDraft({ ...configDraft, bio: e.target.value })}
            className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
        </div>
      </div>

      {/* 2. Banner Principal Cinematográfico & Fotos de Marca */}
      <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Banner Principal Cinematográfico & Mídia Oficial
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Headline do Banner Principal
            </label>
            <input
              type="text"
              value={configDraft.heroHeadline ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, heroHeadline: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Subheadline do Banner
            </label>
            <input
              type="text"
              value={configDraft.heroSubheadline ?? ''}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, heroSubheadline: e.target.value })
              }
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Tipo de Mídia do Banner
            </label>
            <select
              value={configDraft.heroMediaType || 'image'}
              onChange={(e) =>
                setConfigDraft({
                  ...configDraft,
                  heroMediaType: e.target.value as 'image' | 'video',
                })
              }
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            >
              <option value="image">Fotografia Cinematográfica</option>
              <option value="video">Vídeo MP4 em Loop</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              URL da Mídia do Banner
            </label>
            <input
              type="text"
              value={configDraft.heroMediaUrl ?? ''}
              onChange={(e) => setConfigDraft({ ...configDraft, heroMediaUrl: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--accent-color)]">
            <Upload className="w-3.5 h-3.5" />
            {uploadingImage ? 'Enviando...' : 'Upload Fundo do Banner (JPG/MP4)'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  onUploadFile(f, (url) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      heroMediaUrl: url,
                      heroMediaType: f.type === 'video/mp4' ? 'video' : 'image',
                    }))
                  );
                }
              }}
            />
          </label>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Em modo fotografia, as fotos dos imóveis cadastrados e publicados passam automaticamente no fundo do banner com transição cinematográfica (a URL acima atua como reserva caso não haja imóveis publicados).
        </p>

        {/* Broker Photo & Logo with previews */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {configDraft.brokerPhotoUrl ? (
                <img
                  src={configDraft.brokerPhotoUrl}
                  alt="Corretor"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-cover border border-[var(--border-hairline)]"
                />
              ) : (
                <div className="w-14 h-14 border border-dashed border-[var(--border-hairline)] flex items-center justify-center text-[11px] text-[var(--text-secondary)]">
                  Sem foto
                </div>
              )}
              <div className="text-xs">
                <p className="font-medium">Foto Oficial do Corretor</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Exibida na seção Sobre o Corretor
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--accent-color)]">
                Enviar
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      onUploadFile(f, (url) =>
                        setConfigDraft((prev) => ({ ...prev, brokerPhotoUrl: url }))
                      );
                    }
                  }}
                />
              </label>
              {configDraft.brokerPhotoUrl && (
                <button
                  type="button"
                  onClick={() => setConfigDraft({ ...configDraft, brokerPhotoUrl: '' })}
                  className="p-1.5 text-red-600"
                  title="Remover foto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {configDraft.logoUrl ? (
                <img
                  src={configDraft.logoUrl}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="h-12 w-auto max-w-[90px] object-contain"
                />
              ) : (
                <div className="px-2.5 py-2 border border-dashed border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)]">
                  Logo Livre Padrão
                </div>
              )}
              <div className="text-xs">
                <p className="font-medium">Logotipo Customizado (Opcional)</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Substitui a logo arquitetônica padrão
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--accent-color)]">
                Enviar
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      onUploadFile(f, (url) =>
                        setConfigDraft((prev) => ({ ...prev, logoUrl: url }))
                      );
                    }
                  }}
                />
              </label>
              {configDraft.logoUrl && (
                <button
                  type="button"
                  onClick={() => setConfigDraft({ ...configDraft, logoUrl: '' })}
                  className="p-1.5 text-red-600"
                  title="Restaurar logo arquitetônica padrão"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Diferenciais Dinâmicos */}
      <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Diferenciais da Consultoria ({(configDraft.differentials || []).length})
        </h3>

        <div className="space-y-2">
          {(configDraft.differentials || []).map((diff, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="font-mono text-xs text-[var(--text-secondary)] w-7 tabular-nums">
                0{idx + 1}.
              </span>
              <input
                type="text"
                value={diff}
                onChange={(e) => {
                  const next = [...(configDraft.differentials || [])];
                  next[idx] = e.target.value;
                  setConfigDraft({ ...configDraft, differentials: next });
                }}
                className="flex-1 px-3 py-1.5 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
              <button
                type="button"
                onClick={() =>
                  setConfigDraft({
                    ...configDraft,
                    differentials: (configDraft.differentials || []).filter((_, i) => i !== idx),
                  })
                }
                className="p-1.5 text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newDiff}
            onChange={(e) => setNewDiff(e.target.value)}
            placeholder="Adicionar novo diferencial do atendimento..."
            className="flex-1 px-3 py-2 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
          <button
            type="button"
            onClick={() => {
              if (!newDiff.trim()) return;
              setConfigDraft({
                ...configDraft,
                differentials: [...(configDraft.differentials || []), newDiff.trim()],
              });
              setNewDiff('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs border border-[var(--border-hairline)] hover:border-[var(--accent-color)]"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar
          </button>
        </div>
      </div>

      {/* 4. Sistema de Temas Profissionais */}
      <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[var(--accent-color)]" />
          <h3 className="font-display text-2xl">Sistema de Temas Profissionais</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((presetKey) => {
            const preset = THEME_PRESETS[presetKey];
            const selected = configDraft.themePreset === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() => setConfigDraft({ ...configDraft, themePreset: presetKey })}
                className={`p-4 text-left border transition-colors ${
                  selected
                    ? 'border-[var(--accent-color)] bg-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/60'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="w-4 h-4 border border-black/15"
                    style={{ backgroundColor: preset.light.canvas }}
                  />
                  <span className="w-4 h-4" style={{ backgroundColor: preset.light.accent }} />
                </div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">{preset.name}</p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Cor de Destaque Customizada (Hex)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={configDraft.accentColor || '#8f6f42'}
                onChange={(e) => setConfigDraft({ ...configDraft, accentColor: e.target.value })}
                className="w-10 h-9 p-0.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] cursor-pointer"
              />
              <input
                type="text"
                value={configDraft.accentColor}
                onChange={(e) => setConfigDraft({ ...configDraft, accentColor: e.target.value })}
                placeholder="#8f6f42 (padrão do tema)"
                className="flex-1 px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Google Analytics 4 (Measurement ID)
            </label>
            <input
              type="text"
              value={configDraft.ga4MeasurementId}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, ga4MeasurementId: e.target.value })
              }
              placeholder="G-XXXXXXXXXX"
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Google Tag Manager ID
            </label>
            <input
              type="text"
              value={configDraft.gtmContainerId}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, gtmContainerId: e.target.value })
              }
              placeholder="GTM-XXXXXXX"
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
        </div>
        <div className="pt-2">
          <label className="inline-flex items-center gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(configDraft.darkModeDefault)}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, darkModeDefault: e.target.checked })
              }
            />
            Ativar Modo Escuro como tema padrão do site público
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving || uploadingImage}
        className="px-6 py-3 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] disabled:opacity-60"
      >
        {saving ? 'Salvando alterações no banco...' : 'Salvar & Publicar Alterações no Site'}
      </button>
    </form>
  );
}
