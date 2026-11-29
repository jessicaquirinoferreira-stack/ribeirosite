import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Quote,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import type { Development, LandingPage, Testimonial } from '../types/domain';
import { BrandLogo } from '../components/BrandLogo';
import { AdminLogin } from '../components/admin/AdminLogin';
import { AdminAIStudio } from '../components/admin/AdminAIStudio';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminPropertiesTab } from '../components/admin/AdminPropertiesTab';
import { AdminLeadsTab } from '../components/admin/AdminLeadsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminBackupTab } from '../components/admin/AdminBackupTab';
import { AdminSecurityTab } from '../components/admin/AdminSecurityTab';

type AdminTab =
  | 'dashboard'
  | 'properties'
  | 'ai'
  | 'developments'
  | 'leads'
  | 'testimonials'
  | 'settings'
  | 'backup'
  | 'security'
  | 'tenants';

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `item-${Date.now()}`
  );
}

const TAB_LABELS: Record<AdminTab, string> = {
  dashboard: 'Visão Geral',
  properties: 'Imóveis & Galeria',
  ai: 'Estúdio de IA',
  developments: 'Lançamentos & LPs',
  leads: 'CRM & Leads',
  testimonials: 'Depoimentos',
  settings: 'Identidade, Hero & Temas',
  backup: 'Backup & Migração',
  security: 'Segurança & Senha',
  tenants: 'Multi-Tenant & Cloud',
};

export function AdminPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const {
    tenantId,
    setTenantId,
    config,
    properties,
    developments,
    landingPages,
    testimonials,
    leads,
    isDark,
    toggleDark,
    isAdminAuthenticated,
    adminEmail,
    adminToken,
    authMode,
    firebaseSyncActive,
    logout,
    saveConfig,
    saveProperty,
    deleteProperty,
    saveDevelopment,
    deleteDevelopment,
    saveLandingPage,
    deleteLandingPage,
    saveTestimonial,
    deleteTestimonial,
    updateLeadStatus,
    deleteLead,
    createNewTenantWorkspace,
    exportFullBackup,
  } = useTenant();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [saveToast, setSaveToast] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Settings local draft
  const [configDraft, setConfigDraft] = useState(config);
  const [regionsInput, setRegionsInput] = useState((config.regions || []).join(', '));
  const [newTenantSlug, setNewTenantSlug] = useState('');
  const [newTenantBroker, setNewTenantBroker] = useState('');

  // Development draft
  const [devName, setDevName] = useState('');
  const [devStage, setDevStage] = useState<Development['stage']>('Lançamento');
  const [devForecast, setDevForecast] = useState('');
  const [devHeroImage, setDevHeroImage] = useState(
    '/src/assets/images/penthouse_living_room_1795883438721.jpg'
  );
  const [devDesc, setDevDesc] = useState('');

  // Landing Page draft
  const [lpTitle, setLpTitle] = useState('');
  const [lpHeadline, setLpHeadline] = useState('');
  const [lpSub, setLpSub] = useState('');
  const [lpCtaText, setLpCtaText] = useState('Solicitar Dossiê Exclusivo');
  const [lpHeroImage, setLpHeroImage] = useState(
    '/src/assets/images/hero_luxury_villa_1795883437882.jpg'
  );
  const [lpPropertyId, setLpPropertyId] = useState('');

  // Testimonial draft
  const [testAuthor, setTestAuthor] = useState('');
  const [testContext, setTestContext] = useState('');
  const [testQuote, setTestQuote] = useState('');

  const [deploymentHealth, setDeploymentHealth] = useState<{
    ok: boolean;
    blobConfigured: boolean;
    geminiConfigured: boolean;
    envPasscodeConfigured: boolean;
    sessionSecretConfigured: boolean;
    isVercel: boolean;
  } | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const refreshDeploymentHealth = React.useCallback(async () => {
    setCheckingHealth(true);
    try {
      const resp = await fetch('/api/health');
      if (resp.ok) {
        const data = await resp.json();
        setDeploymentHealth(data);
      }
    } catch {
      // ignore transient check failure
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    setConfigDraft(config);
    setRegionsInput((config.regions || []).join(', '));
  }, [config]);

  useEffect(() => {
    if (isAdminAuthenticated && activeTab === 'tenants') {
      refreshDeploymentHealth();
    }
  }, [isAdminAuthenticated, activeTab, refreshDeploymentHealth]);

  if (!isAdminAuthenticated) {
    return (
      <AdminLogin
        onBack={() => onNavigate('/')}
        onSuccessNotice={(msg) => setAuthNotice(msg)}
      />
    );
  }

  const notify = (msg: string) => {
    setSaveToast(msg);
    window.setTimeout(() => setSaveToast(''), 3500);
  };

  const prepareUploadDataUrl = async (
    file: File
  ): Promise<{ base64: string; contentType: string }> => {
    const readRaw = () =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

    // Videos or compact images under 2.4MB upload directly without re-encoding
    if (!file.type.startsWith('image/') || file.size <= 2.4 * 1024 * 1024) {
      return { base64: await readRaw(), contentType: file.type };
    }

    // Optimize high-resolution photos so JSON payload stays below Vercel Serverless 4.5MB limit
    try {
      const rawUrl = await readRaw();
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = rawUrl;
      });
      const maxEdge = 2200;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return { base64: rawUrl, contentType: file.type };
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outType = file.type === 'image/png' ? 'image/webp' : file.type;
      return {
        base64: canvas.toDataURL(outType, 0.88),
        contentType: outType,
      };
    } catch {
      return { base64: await readRaw(), contentType: file.type };
    }
  };

  const handleFileUpload = async (file: File, onDone: (url: string) => void) => {
    setUploadingImage(true);
    try {
      const prepared = await prepareUploadDataUrl(file);
      const resp = await fetch('/api/blob/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: file.name.replace(/\.[^.]+$/, ''),
          contentType: prepared.contentType,
          base64Data: prepared.base64,
          tenantId,
        }),
      });
      if (resp.status === 413) {
        throw new Error('Arquivo excede o limite de 4.5MB por requisição na hospedagem.');
      }
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'Falha no upload.');
      onDone(data.url);
      notify('Mídia enviada com segurança.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro no upload.');
    } finally {
      setUploadingImage(false);
    }
  };

  const navGroups: {
    group: string;
    items: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[];
  }[] = [
    {
      group: 'Executivo',
      items: [
        { id: 'dashboard', label: 'Visão Geral', icon: <LayoutDashboard className="w-4 h-4" /> },
        {
          id: 'leads',
          label: 'CRM & Leads',
          icon: <MessageSquare className="w-4 h-4" />,
          badge: leads.filter((l) => l.status === 'novo').length,
        },
      ],
    },
    {
      group: 'Portfólio & Campanhas',
      items: [
        {
          id: 'properties',
          label: 'Imóveis & Galeria',
          icon: <Building2 className="w-4 h-4" />,
          badge: properties.length,
        },
        {
          id: 'developments',
          label: 'Lançamentos & LPs',
          icon: <Layers className="w-4 h-4" />,
        },
        { id: 'testimonials', label: 'Depoimentos', icon: <Quote className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Inteligência & Marca',
      items: [
        { id: 'ai', label: 'Estúdio de IA', icon: <Sparkles className="w-4 h-4" /> },
        {
          id: 'settings',
          label: 'Identidade & Temas',
          icon: <Settings className="w-4 h-4" />,
        },
      ],
    },
    {
      group: 'Sistema, Segurança & Backup',
      items: [
        {
          id: 'backup',
          label: 'Backup & Migração',
          icon: <HardDrive className="w-4 h-4" />,
        },
        {
          id: 'security',
          label: 'Segurança & Senha',
          icon: <KeyRound className="w-4 h-4" />,
        },
        {
          id: 'tenants',
          label: 'Multi-Tenant & Cloud',
          icon: <Database className="w-4 h-4" />,
        },
      ],
    },
  ];

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-5 bg-[var(--bg-surface)] border-r border-[var(--border-hairline)]">
      <div className="space-y-7">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-left"
          >
            <BrandLogo
              brokerName={config.brokerName}
              logoUrl={config.logoUrl}
              variant="navbar"
            />
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-[var(--text-secondary)]"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-6">
          {navGroups.map((g) => (
            <div key={g.group} className="space-y-1.5">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {g.group}
              </p>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]/50'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 truncate">
                        <span className={active ? 'text-[var(--accent-color)]' : ''}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="text-[11px] tabular-nums text-[var(--accent-color)] font-semibold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Account & Session Footer */}
      <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
        <div className="text-xs space-y-0.5">
          <p className="font-medium text-[var(--text-primary)] truncate">{adminEmail}</p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">
            Tenant: {tenantId} ·{' '}
            {firebaseSyncActive
              ? 'Firestore Cloud'
              : authMode === 'server-session'
              ? 'Sessão Segura'
              : 'Ativo'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--border-hairline)] hover:border-[var(--accent-color)] whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Site Público
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] h-full overflow-y-auto">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/55"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu administrativo"
              className="lg:hidden p-2 border border-[var(--border-hairline)]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] truncate">
              <span className="hidden sm:inline">{config.brokerName}</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden md:inline">Painel Administrativo</span>
              <span className="hidden md:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[var(--text-primary)] truncate">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleDark}
              aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="p-2 border border-[var(--border-hairline)] hover:border-[var(--accent-color)] transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] hover:border-[var(--accent-color)] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Ver Site
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {authNotice && (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5 text-xs text-[var(--text-secondary)]">
              {authNotice}
            </div>
          )}
          {saveToast && (
            <div className="border border-emerald-500/35 bg-emerald-500/10 px-5 py-3 text-xs text-emerald-800 dark:text-emerald-300">
              {saveToast}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <AdminOverviewTab
              config={config}
              properties={properties}
              developments={developments}
              landingPages={landingPages}
              leads={leads}
              onGoToTab={(tab) => selectTab(tab)}
              onUpdateLeadStatus={updateLeadStatus}
            />
          )}

          {activeTab === 'properties' && (
            <AdminPropertiesTab
              properties={properties}
              tenantId={tenantId}
              ownerUid={config.ownerUid}
              defaultCity={config.city}
              uploadingImage={uploadingImage}
              onUploadFile={handleFileUpload}
              onSaveProperty={saveProperty}
              onDeleteProperty={deleteProperty}
              onOpenPublicSlug={(slug) => onNavigate(`/imovel/${slug}`)}
              onNotify={notify}
            />
          )}

          {activeTab === 'ai' && <AdminAIStudio />}

          {activeTab === 'developments' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Empreendimentos */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
                <h2 className="font-display text-2xl font-medium">
                  Empreendimentos & Lançamentos
                </h2>

                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Nome do Empreendimento"
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={devStage}
                      onChange={(e) => setDevStage(e.target.value as Development['stage'])}
                      className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    >
                      <option value="Pré-lançamento">Pré-lançamento</option>
                      <option value="Lançamento">Lançamento</option>
                      <option value="Em Obras">Em Obras</option>
                      <option value="Pronto">Pronto</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Previsão (ex: 2027)"
                      value={devForecast}
                      onChange={(e) => setDevForecast(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={devHeroImage}
                      onChange={(e) => setDevHeroImage(e.target.value)}
                      placeholder="URL da imagem de destaque"
                      className="flex-1 px-3.5 py-2 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--accent-color)]">
                      <Upload className="w-3.5 h-3.5" />
                      Capa
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(f, (url) => setDevHeroImage(url));
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Descrição do empreendimento..."
                    value={devDesc}
                    onChange={(e) => setDevDesc(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!devName.trim()) return;
                      await saveDevelopment({
                        id: `dev-${Date.now()}`,
                        tenantId,
                        ownerUid: config.ownerUid,
                        name: devName.trim(),
                        slug: slugify(devName),
                        stage: devStage,
                        deliveryForecast: devForecast.trim(),
                        description: devDesc.trim(),
                        heroImage:
                          devHeroImage.trim() ||
                          '/src/assets/images/penthouse_living_room_1795883438721.jpg',
                        gallery: [],
                        highlights: [],
                        published: true,
                      });
                      setDevName('');
                      setDevForecast('');
                      setDevDesc('');
                      notify('Empreendimento publicado.');
                    }}
                    className="px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
                  >
                    Publicar Empreendimento
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-3">
                  {developments.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--text-secondary)]">
                      Nenhum empreendimento cadastrado ainda.
                    </p>
                  ) : (
                    developments.map((d) => (
                      <div key={d.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{d.name}</p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {d.stage} {d.deliveryForecast ? `· ${d.deliveryForecast}` : ''} ·{' '}
                            {d.published ? 'Publicado' : 'Oculto'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => saveDevelopment({ ...d, published: !d.published })}
                            className="px-2.5 py-1 text-xs border border-[var(--border-hairline)]"
                          >
                            {d.published ? 'Ocultar' : 'Publicar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDevelopment(d.id)}
                            className="p-1.5 text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Landing Pages */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
                <h2 className="font-display text-2xl font-medium">Landing Pages de Campanha</h2>

                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Título interno da campanha"
                    value={lpTitle}
                    onChange={(e) => setLpTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <input
                    type="text"
                    placeholder="Headline principal da página"
                    value={lpHeadline}
                    onChange={(e) => setLpHeadline(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <textarea
                    rows={2}
                    placeholder="Subheadline de apoio..."
                    value={lpSub}
                    onChange={(e) => setLpSub(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Texto do CTA"
                      value={lpCtaText}
                      onChange={(e) => setLpCtaText(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                    <select
                      value={lpPropertyId}
                      onChange={(e) => setLpPropertyId(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    >
                      <option value="">Vincular imóvel (opcional)</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={lpHeroImage}
                      onChange={(e) => setLpHeroImage(e.target.value)}
                      placeholder="URL da imagem hero da campanha"
                      className="flex-1 px-3.5 py-2 text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--accent-color)]">
                      <Upload className="w-3.5 h-3.5" />
                      Imagem
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(f, (url) => setLpHeroImage(url));
                        }}
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!lpTitle.trim() || !lpHeadline.trim()) return;
                      const lp: LandingPage = {
                        id: `lp-${Date.now()}`,
                        tenantId,
                        ownerUid: config.ownerUid,
                        title: lpTitle.trim(),
                        slug: slugify(lpTitle),
                        headline: lpHeadline.trim(),
                        subheadline: lpSub.trim(),
                        ctaText: lpCtaText.trim() || 'Solicitar Dossiê Exclusivo',
                        heroImage:
                          lpHeroImage.trim() ||
                          '/src/assets/images/hero_luxury_villa_1795883437882.jpg',
                        propertyId: lpPropertyId || properties[0]?.id || '',
                        published: true,
                      };
                      await saveLandingPage(lp);
                      setLpTitle('');
                      setLpHeadline('');
                      setLpSub('');
                      notify('Landing Page publicada.');
                    }}
                    className="px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
                  >
                    Criar e Publicar Landing Page
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-3">
                  {landingPages.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--text-secondary)]">
                      Nenhuma landing page publicada ainda.
                    </p>
                  ) : (
                    landingPages.map((lp) => (
                      <div key={lp.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{lp.title}</p>
                          <button
                            type="button"
                            onClick={() => onNavigate(`/lp/${lp.slug}`)}
                            className="text-xs text-[var(--accent-color)] underline"
                          >
                            /lp/{lp.slug}
                          </button>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => saveLandingPage({ ...lp, published: !lp.published })}
                            className="px-2.5 py-1 text-xs border border-[var(--border-hairline)]"
                          >
                            {lp.published ? 'Pausar' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteLandingPage(lp.id)}
                            className="p-1.5 text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'leads' && (
            <AdminLeadsTab
              leads={leads}
              tenantId={tenantId}
              onUpdateStatus={updateLeadStatus}
              onDelete={deleteLead}
              onNotify={notify}
            />
          )}

          {activeTab === 'testimonials' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="font-display text-2xl font-medium">Adicionar Depoimento Real</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  A seção de depoimentos no site público só aparece quando existir ao menos um depoimento publicado aqui.
                </p>
                <input
                  type="text"
                  placeholder="Nome do cliente"
                  value={testAuthor}
                  onChange={(e) => setTestAuthor(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                />
                <input
                  type="text"
                  placeholder="Contexto (ex: Compra residencial)"
                  value={testContext}
                  onChange={(e) => setTestContext(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                />
                <textarea
                  rows={4}
                  placeholder="Depoimento real do cliente..."
                  value={testQuote}
                  onChange={(e) => setTestQuote(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!testAuthor.trim() || testQuote.trim().length < 10) return;
                    const t: Testimonial = {
                      id: `test-${Date.now()}`,
                      tenantId,
                      ownerUid: config.ownerUid,
                      authorName: testAuthor.trim(),
                      authorContext: testContext.trim(),
                      quote: testQuote.trim(),
                      published: true,
                    };
                    await saveTestimonial(t);
                    setTestAuthor('');
                    setTestContext('');
                    setTestQuote('');
                    notify('Depoimento publicado.');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
                >
                  Publicar Depoimento
                </button>
              </div>

              <div className="lg:col-span-7 space-y-4">
                {testimonials.length === 0 ? (
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
                    Nenhum depoimento cadastrado.
                  </div>
                ) : (
                  testimonials.map((t) => (
                    <div
                      key={t.id}
                      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm">“{t.quote}”</p>
                        <p className="text-xs text-[var(--text-secondary)] mt-2">
                          {t.authorName} {t.authorContext ? `· ${t.authorContext}` : ''} ·{' '}
                          {t.published ? 'Publicado' : 'Oculto'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => saveTestimonial({ ...t, published: !t.published })}
                          className="px-2.5 py-1 text-xs border border-[var(--border-hairline)]"
                        >
                          {t.published ? 'Ocultar' : 'Publicar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTestimonial(t.id)}
                          className="p-1.5 text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <AdminSettingsTab
              configDraft={configDraft}
              setConfigDraft={setConfigDraft}
              regionsInput={regionsInput}
              setRegionsInput={setRegionsInput}
              uploadingImage={uploadingImage}
              onUploadFile={handleFileUpload}
              onSave={async () => {
                await saveConfig({
                  ...configDraft,
                  regions: regionsInput
                    .split(',')
                    .map((r) => r.trim())
                    .filter(Boolean),
                });
                notify('Identidade, banner e tema publicados no site.');
              }}
            />
          )}

          {activeTab === 'backup' && <AdminBackupTab onNotify={notify} />}

          {activeTab === 'security' && <AdminSecurityTab onNotify={notify} />}

          {activeTab === 'tenants' && (
            <div className="space-y-6">
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-3xl font-medium">
                      Arquitetura Multi-Tenant & Backup
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Cada corretor opera com seu próprio tenantId isolado no Firestore e no armazenamento de mídia.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => selectTab('backup')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] whitespace-nowrap"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      Central de Backup & Importação
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await exportFullBackup('all').catch((e) =>
                          notify(e instanceof Error ? e.message : 'Erro ao exportar.')
                        );
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[var(--border-hairline)] hover:border-[var(--accent-color)] whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar Backup JSON
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                    <p className="text-[var(--text-secondary)]">Tenant Ativo</p>
                    <p className="font-mono text-sm font-semibold mt-1">{tenantId}</p>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                    <p className="text-[var(--text-secondary)]">Sincronização em Nuvem</p>
                    <p className="text-sm font-semibold mt-1">
                      {firebaseSyncActive
                        ? 'Firebase Firestore Ativo'
                        : 'Sessão Preview (entre com Google para gravar direto no Firestore)'}
                    </p>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                    <p className="text-[var(--text-secondary)]">Operador Autenticado</p>
                    <p className="text-sm font-semibold mt-1 truncate">{adminEmail}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTenantId('celio-ribeiro')}
                    className={`px-4 py-2 text-xs border ${
                      tenantId === 'celio-ribeiro'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    Tenant Principal: celio-ribeiro
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                  <input
                    type="text"
                    placeholder="ID do novo tenant (ex: outro-corretor)"
                    value={newTenantSlug}
                    onChange={(e) => setNewTenantSlug(e.target.value)}
                    className="px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <input
                    type="text"
                    placeholder="Nome comercial do corretor"
                    value={newTenantBroker}
                    onChange={(e) => setNewTenantBroker(e.target.value)}
                    className="px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newTenantSlug.trim() || !newTenantBroker.trim()) return;
                      await createNewTenantWorkspace(
                        newTenantSlug.trim(),
                        newTenantBroker.trim()
                      );
                      setNewTenantSlug('');
                      setNewTenantBroker('');
                      notify('Novo workspace multi-tenant criado e isolado.');
                    }}
                    className="px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
                  >
                    Provisionar Novo Tenant
                  </button>
                </div>
              </div>

              {/* Diagnóstico Vercel & Produção */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-medium">
                      Diagnóstico de Produção & Vercel
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Verifique em tempo real se armazenamento, IA, sessão segura e Firestore estão prontos no domínio atual ({typeof window !== 'undefined' ? window.location.hostname : ''}).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={refreshDeploymentHealth}
                    disabled={checkingHealth}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[var(--border-hairline)] hover:border-[var(--accent-color)] whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                    Verificar Serviços
                  </button>
                </div>

                {deploymentHealth && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            deploymentHealth.blobConfigured ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        />
                        Vercel Blob (Mídia)
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {deploymentHealth.blobConfigured
                          ? 'Conectado e persistente em CDN.'
                          : 'Pendente: conecte Storage > Blob na Vercel.'}
                      </p>
                    </div>

                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            deploymentHealth.geminiConfigured ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        />
                        Estúdio de IA & Camila
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {deploymentHealth.geminiConfigured
                          ? 'Chave de IA ativa no servidor.'
                          : 'Adicione GEMINI_API_KEY nas variáveis da Vercel.'}
                      </p>
                    </div>

                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            deploymentHealth.sessionSecretConfigured || deploymentHealth.envPasscodeConfigured
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }`}
                        />
                        Sessão & Senha Admin
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {deploymentHealth.envPasscodeConfigured
                          ? 'ADMIN_PASSCODE ativo em produção.'
                          : deploymentHealth.sessionSecretConfigured
                          ? 'SESSION_SECRET configurada para serverless.'
                          : 'Recomendado definir ADMIN_PASSCODE e SESSION_SECRET na Vercel.'}
                      </p>
                    </div>

                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            firebaseSyncActive ? 'text-emerald-600' : 'text-[var(--accent-color)]'
                          }`}
                        />
                        Firebase Cloud Sync
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {firebaseSyncActive
                          ? 'Firestore sincronizado em tempo real.'
                          : 'Para login Google na Vercel, autorize seu domínio .vercel.app no Firebase Authentication.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
