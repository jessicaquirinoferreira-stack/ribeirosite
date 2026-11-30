import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatPropertyPrice } from '../PropertyCard';
import { isDefaultStockPropertyImage } from '../../lib/seedData';
import type {
  Property,
  PropertyPurpose,
  PropertyStatus,
  PropertyType,
} from '../../types/domain';

interface AdminPropertiesTabProps {
  properties: Property[];
  tenantId: string;
  ownerUid: string;
  defaultCity: string;
  uploadingImage: boolean;
  onUploadFile: (file: File, onDone: (url: string) => void) => Promise<void>;
  onSaveProperty: (prop: Property) => Promise<void>;
  onDeleteProperty: (id: string) => Promise<void>;
  onOpenPublicSlug: (slug: string) => void;
  onNotify: (msg: string) => void;
}

function slugify(str: string): string {
  const base = str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length >= 3) return base.slice(0, 140);
  if (base.length > 0) return `${base}-${Date.now().toString().slice(-4)}`;
  return `imovel-${Date.now()}`;
}

export function AdminPropertiesTab({
  properties,
  tenantId,
  ownerUid,
  defaultCity,
  uploadingImage,
  onUploadFile,
  onSaveProperty,
  onDeleteProperty,
  onOpenPublicSlug,
  onNotify,
}: AdminPropertiesTabProps) {
  const [editing, setEditing] = useState<Property | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | PropertyStatus>('todos');
  const [purposeFilter, setPurposeFilter] = useState<'todos' | PropertyPurpose>('todos');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(
    null
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return properties.filter((p) => {
      if (statusFilter !== 'todos' && p.status !== statusFilter) return false;
      if (purposeFilter !== 'todos' && p.purpose !== purposeFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.neighborhood} ${p.city} ${p.propertyType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [properties, search, statusFilter, purposeFilter]);

  const startNew = () => {
    setEditing({
      id: `prop-${Date.now()}`,
      tenantId,
      ownerUid,
      title: '',
      slug: '',
      purpose: 'Venda',
      propertyType: 'Casa',
      status: 'rascunho',
      featured: false,
      isLaunch: false,
      isDemoTemplate: false,
      price: 0,
      priceOnRequest: true,
      areaSqm: 0,
      bedrooms: 0,
      suites: 0,
      bathrooms: 0,
      parkingSpaces: 0,
      neighborhood: '',
      city: defaultCity || '',
      state: '',
      shortDescription: '',
      description: '',
      seoTitle: '',
      seoDescription: '',
      coverImage: '',
      gallery: [],
      virtualTourEnabled: true,
      cinematicVideoUrl: '',
      aiAnalysisSummary: '',
    });
  };

  const handleDuplicate = async (prop: Property) => {
    setBusyId(prop.id);
    try {
      const copy: Property = {
        ...prop,
        id: `prop-${Date.now()}`,
        title: `${prop.title} (Cópia)`,
        slug: slugify(`${prop.slug || prop.title}-copia-${Date.now().toString().slice(-4)}`),
        status: 'rascunho',
        isDemoTemplate: false,
      };
      await onSaveProperty(copy);
      onNotify('Imóvel duplicado como rascunho e salvo no banco.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao duplicar imóvel.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePublish = async (prop: Property) => {
    setBusyId(prop.id);
    try {
      const nextStatus: PropertyStatus =
        prop.status === 'publicado' ? 'rascunho' : 'publicado';
      await onSaveProperty({
        ...prop,
        status: nextStatus,
        isDemoTemplate: false,
      });
      onNotify(
        nextStatus === 'publicado'
          ? 'Imóvel publicado permanentemente no site.'
          : 'Imóvel pausado (movido para rascunho) no banco e no site.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao alterar status do imóvel.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirmed = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteProperty(id);
      if (editing?.id === id) setEditing(null);
      setConfirmDeleteId(null);
      onNotify('Imóvel removido permanentemente do site e do banco de dados.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao remover imóvel.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.title.trim().length < 3) {
      onNotify('Informe um título com pelo menos 3 caracteres.');
      return;
    }
    const cleanGallery = (editing.gallery || []).filter(
      (u) => Boolean(u) && !isDefaultStockPropertyImage(u)
    );
    const rawCover = (editing.coverImage || '').trim();
    const cover =
      (rawCover && !isDefaultStockPropertyImage(rawCover) ? rawCover : '') ||
      cleanGallery[0] ||
      '';
    const nextGallery = cover
      ? cleanGallery.includes(cover)
        ? cleanGallery
        : [cover, ...cleanGallery]
      : cleanGallery;

    setSaving(true);
    try {
      await onSaveProperty({
        ...editing,
        title: editing.title.trim(),
        slug: slugify((editing.slug || '').trim() || editing.title),
        coverImage: cover,
        gallery: nextGallery,
        isDemoTemplate: false,
      });
      setEditing(null);
      onNotify('Imóvel salvo e sincronizado permanentemente no banco e no site.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Não foi possível salvar o imóvel.');
    } finally {
      setSaving(false);
    }
  };

  const moveGalleryItem = (index: number, dir: -1 | 1) => {
    if (!editing) return;
    const next = [...(editing.gallery || [])];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setEditing({ ...editing, gallery: next });
  };

  const removeGalleryItem = (url: string) => {
    if (!editing) return;
    const next = (editing.gallery || []).filter((g) => g !== url);
    setEditing({
      ...editing,
      gallery: next,
      coverImage: editing.coverImage === url ? next[0] || '' : editing.coverImage,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-medium">Acervo & Gestão de Imóveis</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Cadastre imóveis, gerencie galerias, habilite Tour Virtual 3D e controle SEO individual.
          </p>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Cadastrar Novo Imóvel
        </button>
      </div>

      {/* Property Editor Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
            <h3 className="font-display text-2xl font-medium">
              {editing.title || 'Novo Cadastro de Imóvel'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
            >
              Fechar editor
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Título do Imóvel
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Slug URL
              </label>
              <input
                type="text"
                value={editing.slug}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    slug: e.target.value
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-z0-9-]+/g, '-'),
                  })
                }
                placeholder="gerado-automaticamente"
                className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Finalidade</label>
              <select
                value={editing.purpose}
                onChange={(e) =>
                  setEditing({ ...editing, purpose: e.target.value as PropertyPurpose })
                }
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                <option value="Venda">Venda</option>
                <option value="Aluguel">Aluguel</option>
                <option value="Lançamento">Lançamento</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Categoria</label>
              <select
                value={editing.propertyType}
                onChange={(e) =>
                  setEditing({ ...editing, propertyType: e.target.value as PropertyType })
                }
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                <option value="Casa">Casa</option>
                <option value="Apartamento">Apartamento</option>
                <option value="Cobertura">Cobertura</option>
                <option value="Terreno">Terreno</option>
                <option value="Comercial">Comercial</option>
                <option value="Empreendimento">Empreendimento</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Status</label>
              <select
                value={editing.status}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value as PropertyStatus })
                }
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                <option value="rascunho">Rascunho</option>
                <option value="publicado">Publicado</option>
                <option value="reservado">Reservado</option>
                <option value="vendido">Vendido</option>
                <option value="arquivado">Arquivado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Valor (R$)</label>
              <input
                type="number"
                min={0}
                value={editing.price}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    price: Number(e.target.value),
                    priceOnRequest: Number(e.target.value) === 0,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Área (m²)</label>
              <input
                type="number"
                min={0}
                value={editing.areaSqm}
                onChange={(e) => setEditing({ ...editing, areaSqm: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Dormitórios</label>
              <input
                type="number"
                min={0}
                value={editing.bedrooms}
                onChange={(e) => setEditing({ ...editing, bedrooms: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Suítes</label>
              <input
                type="number"
                min={0}
                value={editing.suites}
                onChange={(e) => setEditing({ ...editing, suites: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Banheiros</label>
              <input
                type="number"
                min={0}
                value={editing.bathrooms}
                onChange={(e) => setEditing({ ...editing, bathrooms: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Vagas</label>
              <input
                type="number"
                min={0}
                value={editing.parkingSpaces}
                onChange={(e) =>
                  setEditing({ ...editing, parkingSpaces: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Bairro</label>
              <input
                type="text"
                value={editing.neighborhood}
                onChange={(e) => setEditing({ ...editing, neighborhood: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">Cidade</label>
              <input
                type="text"
                value={editing.city}
                onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Resumo Editorial
              </label>
              <input
                type="text"
                value={editing.shortDescription}
                onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                URL Vídeo Cinematográfico (MP4 opcional)
              </label>
              <input
                type="text"
                value={editing.cinematicVideoUrl}
                onChange={(e) => setEditing({ ...editing, cinematicVideoUrl: e.target.value })}
                placeholder="https://... ou /api/media/..."
                className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Descrição Completa
            </label>
            <textarea
              rows={4}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>

          {/* Visual Gallery Manager */}
          <div className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[var(--accent-color)]" />
                  Gerenciador Visual da Galeria ({(editing.gallery || []).length} fotos)
                </span>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Clique em "Definir Capa" para escolher a imagem principal ou reorganize a ordem.
                </p>
              </div>

              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--accent-color)]">
                <Upload className="w-3.5 h-3.5" />
                {uploadProgress
                  ? `Enviando (${uploadProgress.current}/${uploadProgress.total})...`
                  : uploadingImage
                  ? 'Enviando...'
                  : 'Upload de Fotografias'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length === 0) return;
                    for (let i = 0; i < files.length; i++) {
                      setUploadProgress({ current: i + 1, total: files.length });
                      await onUploadFile(files[i], (url) =>
                        setEditing((prev) => {
                          if (!prev) return null;
                          const existing = prev.gallery || [];
                          const nextGallery = existing.includes(url)
                            ? existing
                            : [...existing, url];
                          return {
                            ...prev,
                            coverImage: prev.coverImage || url,
                            gallery: nextGallery,
                          };
                        })
                      );
                    }
                    setUploadProgress(null);
                  }}
                />
              </label>
            </div>

            {/* Add URL manually */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newPhotoUrl}
                onChange={(e) => setNewPhotoUrl(e.target.value)}
                placeholder="Ou adicione URL de imagem externa/blob..."
                className="flex-1 px-3 py-1.5 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
              <button
                type="button"
                onClick={() => {
                  const cleanUrl = newPhotoUrl.trim();
                  if (!cleanUrl) return;
                  setEditing((prev) => {
                    if (!prev) return null;
                    const existing = prev.gallery || [];
                    const nextGallery = existing.includes(cleanUrl)
                      ? existing
                      : [...existing, cleanUrl];
                    return {
                      ...prev,
                      coverImage: prev.coverImage || cleanUrl,
                      gallery: nextGallery,
                    };
                  });
                  setNewPhotoUrl('');
                }}
                className="px-3.5 py-1.5 text-xs border border-[var(--border-hairline)] hover:border-[var(--accent-color)]"
              >
                Adicionar URL
              </button>
            </div>

            {(editing.gallery || []).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {(editing.gallery || []).map((url, idx) => {
                  const isCover = editing.coverImage === url;
                  return (
                    <div
                      key={`${url}-${idx}`}
                      className={`border p-1.5 bg-[var(--bg-canvas)] space-y-1.5 ${
                        isCover
                          ? 'border-[var(--accent-color)]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <img
                        src={url}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] object-cover"
                      />
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setEditing({ ...editing, coverImage: url })}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 ${
                            isCover
                              ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] font-semibold'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Star className="w-2.5 h-2.5" />
                          {isCover ? 'Capa' : 'Usar capa'}
                        </button>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveGalleryItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-0.5 disabled:opacity-30"
                            title="Mover para esquerda"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveGalleryItem(idx, 1)}
                            disabled={idx === (editing.gallery || []).length - 1}
                            className="p-0.5 disabled:opacity-30"
                            title="Mover para direita"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeGalleryItem(url)}
                            className="p-0.5 text-red-600"
                            title="Remover foto"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SEO Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[var(--border-hairline)] pt-5">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Título SEO (Google / OpenGraph)
              </label>
              <input
                type="text"
                value={editing.seoTitle}
                onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                placeholder="Título otimizado para buscadores"
                className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Meta Description SEO
              </label>
              <input
                type="text"
                value={editing.seoDescription}
                onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                placeholder="Descrição resumida para snippets de busca"
                className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
              />
              Destacar na Home
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.isLaunch)}
                onChange={(e) => setEditing({ ...editing, isLaunch: e.target.checked })}
              />
              Marcar como Lançamento
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.virtualTourEnabled}
                onChange={(e) =>
                  setEditing({ ...editing, virtualTourEnabled: e.target.checked })
                }
              />
              Habilitar Tour Virtual 360° & 3D
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.priceOnRequest}
                onChange={(e) =>
                  setEditing({ ...editing, priceOnRequest: e.target.checked })
                }
              />
              Exibir "Valor sob consulta"
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="px-6 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] disabled:opacity-60"
            >
              {saving ? 'Salvando no banco...' : 'Salvar Imóvel'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(null)}
              className="px-5 py-2.5 text-xs border border-[var(--border-hairline)] disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar imóvel por título, bairro, cidade ou tipo..."
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
          />
        </div>
        <select
          value={purposeFilter}
          onChange={(e) => setPurposeFilter(e.target.value as 'todos' | PropertyPurpose)}
          className="px-3.5 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
        >
          <option value="todos">Todas as finalidades</option>
          <option value="Venda">Venda</option>
          <option value="Aluguel">Aluguel</option>
          <option value="Lançamento">Lançamento</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'todos' | PropertyStatus)}
          className="px-3.5 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
        >
          <option value="todos">Todos os status ({properties.length})</option>
          <option value="publicado">Publicados</option>
          <option value="rascunho">Rascunhos</option>
          <option value="reservado">Reservados</option>
          <option value="vendido">Vendidos</option>
          <option value="arquivado">Arquivados</option>
        </select>
      </div>

      {/* High-Density Inventory Table */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)] bg-[var(--bg-canvas)]">
              <th className="py-3 px-5 font-medium">Imóvel</th>
              <th className="py-3 px-4 font-medium">Categoria</th>
              <th className="py-3 px-4 font-medium">Specs</th>
              <th className="py-3 px-4 font-medium">Valor</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-5 font-medium text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--text-secondary)]">
                  Nenhum imóvel corresponde aos filtros atuais.
                </td>
              </tr>
            ) : (
              filtered.map((prop) => (
                <tr key={prop.id} className="hover:bg-[var(--bg-canvas)]/55 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3.5">
                      {prop.coverImage && !isDefaultStockPropertyImage(prop.coverImage) ? (
                        <img
                          src={prop.coverImage}
                          alt={prop.title}
                          referrerPolicy="no-referrer"
                          className="w-16 h-11 object-cover border border-[var(--border-hairline)] shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-11 border border-dashed border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                          <ImageIcon className="w-4 h-4 opacity-60" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[var(--text-primary)] truncate max-w-[280px]">
                          {prop.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">
                          {[prop.neighborhood, prop.city].filter(Boolean).join(' · ') || 'Sem localização'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-[var(--text-secondary)]">
                    {prop.purpose} · {prop.propertyType}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap tabular-nums text-[var(--text-secondary)]">
                    {prop.areaSqm > 0 ? `${prop.areaSqm}m²` : '—'} · {prop.suites}S ·{' '}
                    {prop.parkingSpaces}V
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap tabular-nums font-medium text-[var(--text-primary)]">
                    {formatPropertyPrice(prop)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-block text-[11px] font-medium ${
                        prop.status === 'publicado'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : prop.status === 'reservado'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {prop.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={() => handleTogglePublish(prop)}
                        className="px-2.5 py-1 border border-[var(--border-hairline)] hover:border-[var(--accent-color)] disabled:opacity-50"
                      >
                        {prop.status === 'publicado' ? 'Pausar' : 'Publicar'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setEditing(prop);
                        }}
                        className="px-2.5 py-1 border border-[var(--border-hairline)] hover:border-[var(--accent-color)] disabled:opacity-50"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={() => handleDuplicate(prop)}
                        title="Duplicar imóvel"
                        className="p-1.5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)] disabled:opacity-50"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPublicSlug(prop.slug)}
                        title="Abrir página pública do imóvel"
                        className="p-1.5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === prop.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === prop.id}
                            onClick={() => handleDeleteConfirmed(prop.id)}
                            className="px-2 py-1 text-[11px] font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {busyId === prop.id ? '...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === prop.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] border border-[var(--border-hairline)]"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === prop.id}
                          onClick={() => setConfirmDeleteId(prop.id)}
                          aria-label="Excluir imóvel"
                          title="Excluir imóvel permanentemente"
                          className="p-1.5 text-red-600 hover:bg-red-500/10 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
