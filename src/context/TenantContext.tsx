import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  createUserWithEmailAndPassword,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  testFirestoreConnection,
  updatePassword,
} from '../lib/firebase';
import {
  DEFAULT_TENANT_ID,
  INITIAL_DEVELOPMENTS,
  INITIAL_LANDING_PAGES,
  INITIAL_PORTFOLIO_TEMPLATES,
  INITIAL_TENANT_CONFIG,
  INITIAL_TESTIMONIALS,
  isDefaultStockPropertyImage,
} from '../lib/seedData';
import { applyThemeToDocument } from '../lib/themes';
import type {
  Development,
  LandingPage,
  Lead,
  LeadStatus,
  Property,
  TenantSiteConfig,
  Testimonial,
} from '../types/domain';

function toIsoTimestamp(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    const maybe = val as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') {
      return maybe.toDate().toISOString();
    }
    if (typeof maybe.seconds === 'number') {
      return new Date(maybe.seconds * 1000).toISOString();
    }
  }
  return undefined;
}

function parseMs(val: unknown): number {
  const iso = toIsoTimestamp(val);
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function normalizeSlug(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150);
  if (cleaned.length >= 3) return cleaned;
  const padded = `${fallbackPrefix}-${cleaned || Date.now().toString(36)}`;
  return padded.slice(0, 150);
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max?: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  const floored = Math.max(min, n);
  return typeof max === 'number' ? Math.min(max, floored) : floored;
}

function sanitizeConfigForFirestore(
  cfg: TenantSiteConfig,
  tenantId: string,
  ownerUid: string
) {
  const validPresets = new Set([
    'luxo-contemporaneo',
    'minimalista-premium',
    'imobiliario-moderno',
    'elegancia-classica',
    'arquitetura-editorial',
  ]);
  const brokerName = clampStr(cfg.brokerName, 120);
  const commercialTitle = clampStr(cfg.commercialTitle, 160);
  return {
    tenantId,
    ownerUid: clampStr(ownerUid, 128) || 'tenant-owner',
    brokerName: brokerName.length >= 2 ? brokerName : 'Corretor',
    commercialTitle: commercialTitle.length >= 2 ? commercialTitle : 'Consultoria Imobiliária',
    tagline: clampStr(cfg.tagline, 240),
    instagramHandle: clampStr(cfg.instagramHandle, 80),
    instagramUrl: clampStr(cfg.instagramUrl, 300),
    creci: clampStr(cfg.creci, 60),
    phone: clampStr(cfg.phone, 40),
    whatsapp: clampStr(cfg.whatsapp, 40),
    email: clampStr(cfg.email, 140),
    city: clampStr(cfg.city, 120),
    address: clampStr(cfg.address, 240),
    regions: (Array.isArray(cfg.regions) ? cfg.regions : [])
      .map((r) => clampStr(r, 80))
      .filter(Boolean)
      .slice(0, 20),
    differentials: (Array.isArray(cfg.differentials) ? cfg.differentials : [])
      .map((d) => clampStr(d, 240))
      .filter(Boolean)
      .slice(0, 12),
    bio: clampStr(cfg.bio, 3000),
    brokerPhotoUrl: clampStr(cfg.brokerPhotoUrl, 2000),
    logoUrl: clampStr(cfg.logoUrl, 2000),
    heroHeadline: clampStr(cfg.heroHeadline, 180),
    heroSubheadline: clampStr(cfg.heroSubheadline, 400),
    heroMediaUrl: isDefaultStockPropertyImage(cfg.heroMediaUrl)
      ? ''
      : clampStr(cfg.heroMediaUrl, 2000),
    heroMediaType: cfg.heroMediaType === 'video' ? ('video' as const) : ('image' as const),
    themePreset: validPresets.has(cfg.themePreset)
      ? cfg.themePreset
      : 'luxo-contemporaneo',
    accentColor: clampStr(cfg.accentColor, 24),
    darkModeDefault: Boolean(cfg.darkModeDefault),
    ga4MeasurementId: clampStr(cfg.ga4MeasurementId, 40),
    gtmContainerId: clampStr(cfg.gtmContainerId, 40),
  };
}

function sanitizePropertyForFirestore(
  prop: Property,
  tenantId: string,
  ownerUid: string
) {
  const title = clampStr(prop.title, 180);
  const safeTitle = title.length >= 3 ? title : `${title || 'Imóvel'} Residencial`;
  const validPurposes = new Set(['Venda', 'Aluguel', 'Lançamento']);
  const validTypes = new Set([
    'Casa',
    'Apartamento',
    'Cobertura',
    'Terreno',
    'Comercial',
    'Empreendimento',
  ]);
  const validStatuses = new Set([
    'rascunho',
    'publicado',
    'reservado',
    'vendido',
    'arquivado',
  ]);
  return {
    id: clampStr(prop.id, 128),
    tenantId,
    ownerUid: clampStr(ownerUid, 128) || 'tenant-owner',
    title: safeTitle,
    slug: normalizeSlug(prop.slug || safeTitle, 'imovel'),
    purpose: validPurposes.has(prop.purpose) ? prop.purpose : 'Venda',
    propertyType: validTypes.has(prop.propertyType) ? prop.propertyType : 'Casa',
    status: validStatuses.has(prop.status) ? prop.status : 'rascunho',
    featured: Boolean(prop.featured),
    isLaunch: Boolean(prop.isLaunch),
    isDemoTemplate: Boolean(prop.isDemoTemplate),
    price: clampNum(prop.price, 0),
    priceOnRequest: Boolean(prop.priceOnRequest),
    areaSqm: clampNum(prop.areaSqm, 0),
    bedrooms: clampNum(prop.bedrooms, 0, 50),
    suites: clampNum(prop.suites, 0, 50),
    bathrooms: clampNum(prop.bathrooms, 0, 50),
    parkingSpaces: clampNum(prop.parkingSpaces, 0, 100),
    neighborhood: clampStr(prop.neighborhood, 120),
    city: clampStr(prop.city, 120),
    state: clampStr(prop.state, 40),
    shortDescription: clampStr(prop.shortDescription, 400),
    description: clampStr(prop.description, 6000),
    seoTitle: clampStr(prop.seoTitle, 160),
    seoDescription: clampStr(prop.seoDescription, 320),
    coverImage: clampStr(prop.coverImage, 2000),
    gallery: (Array.isArray(prop.gallery) ? prop.gallery : [])
      .map((u) => clampStr(u, 2000))
      .filter(Boolean)
      .slice(0, 20),
    virtualTourEnabled: Boolean(prop.virtualTourEnabled),
    cinematicVideoUrl: clampStr(prop.cinematicVideoUrl, 2000),
    aiAnalysisSummary: clampStr(prop.aiAnalysisSummary, 2000),
  };
}

function sanitizeDevelopmentForFirestore(
  dev: Development,
  tenantId: string,
  ownerUid: string
) {
  const name = clampStr(dev.name, 160);
  const safeName = name.length >= 2 ? name : 'Empreendimento';
  const validStages = new Set(['Pré-lançamento', 'Lançamento', 'Em Obras', 'Pronto']);
  return {
    id: clampStr(dev.id, 128),
    tenantId,
    ownerUid: clampStr(ownerUid, 128) || 'tenant-owner',
    name: safeName,
    slug: normalizeSlug(dev.slug || safeName, 'emp'),
    stage: validStages.has(dev.stage) ? dev.stage : 'Lançamento',
    deliveryForecast: clampStr(dev.deliveryForecast, 80),
    description: clampStr(dev.description, 4000),
    heroImage: clampStr(dev.heroImage, 2000),
    gallery: (Array.isArray(dev.gallery) ? dev.gallery : [])
      .map((u) => clampStr(u, 2000))
      .filter(Boolean)
      .slice(0, 20),
    highlights: (Array.isArray(dev.highlights) ? dev.highlights : [])
      .map((h) => clampStr(h, 200))
      .filter(Boolean)
      .slice(0, 12),
    published: Boolean(dev.published),
  };
}

function sanitizeLandingPageForFirestore(
  lp: LandingPage,
  tenantId: string,
  ownerUid: string
) {
  const title = clampStr(lp.title, 160);
  const safeTitle = title.length >= 2 ? title : 'Campanha';
  const headline = clampStr(lp.headline, 200);
  return {
    id: clampStr(lp.id, 128),
    tenantId,
    ownerUid: clampStr(ownerUid, 128) || 'tenant-owner',
    title: safeTitle,
    slug: normalizeSlug(lp.slug || safeTitle, 'lp'),
    headline: headline.length >= 2 ? headline : safeTitle,
    subheadline: clampStr(lp.subheadline, 500),
    ctaText: clampStr(lp.ctaText, 80),
    heroImage: clampStr(lp.heroImage, 2000),
    propertyId: clampStr(lp.propertyId, 128),
    published: Boolean(lp.published),
  };
}

function sanitizeTestimonialForFirestore(
  t: Testimonial,
  tenantId: string,
  ownerUid: string
) {
  const authorName = clampStr(t.authorName, 120);
  const rawQuote = clampStr(t.quote, 1200);
  const safeQuote = rawQuote.length >= 10 ? rawQuote : `${rawQuote} Atendimento recomendado.`.trim();
  return {
    id: clampStr(t.id, 128),
    tenantId,
    ownerUid: clampStr(ownerUid, 128) || 'tenant-owner',
    authorName: authorName.length >= 2 ? authorName : 'Cliente',
    authorContext: clampStr(t.authorContext, 120),
    quote: safeQuote,
    published: Boolean(t.published),
  };
}

function normalizeConfig(
  raw: Partial<TenantSiteConfig> | undefined | null,
  fallbackTenantId = DEFAULT_TENANT_ID
): TenantSiteConfig {
  const src = raw || {};
  return {
    ...INITIAL_TENANT_CONFIG,
    ...src,
    tenantId: src.tenantId || fallbackTenantId,
    ownerUid: src.ownerUid || INITIAL_TENANT_CONFIG.ownerUid,
    brokerName: src.brokerName ?? INITIAL_TENANT_CONFIG.brokerName,
    commercialTitle: src.commercialTitle ?? INITIAL_TENANT_CONFIG.commercialTitle,
    tagline: src.tagline ?? INITIAL_TENANT_CONFIG.tagline,
    instagramHandle: src.instagramHandle ?? INITIAL_TENANT_CONFIG.instagramHandle,
    instagramUrl: src.instagramUrl ?? INITIAL_TENANT_CONFIG.instagramUrl,
    creci: src.creci ?? '',
    phone: src.phone ?? '',
    whatsapp: src.whatsapp ?? '',
    email: src.email ?? '',
    city: src.city ?? '',
    address: src.address ?? '',
    regions: Array.isArray(src.regions) ? src.regions : [],
    bio: src.bio ?? INITIAL_TENANT_CONFIG.bio,
    brokerPhotoUrl: src.brokerPhotoUrl ?? '',
    logoUrl: src.logoUrl ?? '',
    heroHeadline: src.heroHeadline ?? INITIAL_TENANT_CONFIG.heroHeadline,
    heroSubheadline: src.heroSubheadline ?? INITIAL_TENANT_CONFIG.heroSubheadline,
    heroMediaUrl: isDefaultStockPropertyImage(src.heroMediaUrl || INITIAL_TENANT_CONFIG.heroMediaUrl)
      ? ''
      : src.heroMediaUrl || INITIAL_TENANT_CONFIG.heroMediaUrl,
    heroMediaType: src.heroMediaType === 'video' ? 'video' : 'image',
    themePreset: src.themePreset || INITIAL_TENANT_CONFIG.themePreset,
    accentColor: src.accentColor ?? '',
    darkModeDefault: Boolean(src.darkModeDefault),
    ga4MeasurementId: src.ga4MeasurementId ?? '',
    gtmContainerId: src.gtmContainerId ?? '',
    differentials: Array.isArray(src.differentials)
      ? src.differentials
      : INITIAL_TENANT_CONFIG.differentials,
    createdAt: toIsoTimestamp(src.createdAt),
    updatedAt: toIsoTimestamp(src.updatedAt),
  };
}

function cleanPropertyPhotos(prop: Property): Property {
  const cleanGallery = Array.from(
    new Set(
      (Array.isArray(prop.gallery) ? prop.gallery : [])
        .filter(
          (u): u is string =>
            typeof u === 'string' && u.trim().length > 0 && !isDefaultStockPropertyImage(u)
        )
        .map((u) => u.trim())
    )
  );
  const rawCover = (prop.coverImage || '').trim();
  const cleanCover =
    rawCover && !isDefaultStockPropertyImage(rawCover) ? rawCover : cleanGallery[0] || '';
  return {
    ...prop,
    coverImage: cleanCover,
    gallery: cleanGallery,
  };
}

function filterRealProperties(list: Property[]): Property[] {
  return list
    .filter((p) => !p.isDemoTemplate && !String(p.id || '').startsWith('modelo-'))
    .map(cleanPropertyPhotos);
}

function cleanDevelopmentPhotos(dev: Development): Development {
  const cleanGallery = Array.from(
    new Set(
      (Array.isArray(dev.gallery) ? dev.gallery : [])
        .filter(
          (u): u is string =>
            typeof u === 'string' && u.trim().length > 0 && !isDefaultStockPropertyImage(u)
        )
        .map((u) => u.trim())
    )
  );
  const rawHero = (dev.heroImage || '').trim();
  return {
    ...dev,
    heroImage: rawHero && !isDefaultStockPropertyImage(rawHero) ? rawHero : cleanGallery[0] || '',
    gallery: cleanGallery,
  };
}

function cleanLandingPagePhotos(lp: LandingPage): LandingPage {
  const rawHero = (lp.heroImage || '').trim();
  return {
    ...lp,
    heroImage: rawHero && !isDefaultStockPropertyImage(rawHero) ? rawHero : '',
  };
}

export interface BackupImportResult {
  ok: boolean;
  activeTenantId: string;
  restoredTenants: string[];
  mediaRestoredCount: number;
  firestoreSynced: boolean;
  counts: {
    properties: number;
    developments: number;
    landingPages: number;
    testimonials: number;
    leads: number;
  };
}

interface TenantContextValue {
  tenantId: string;
  setTenantId: (id: string) => void;
  config: TenantSiteConfig;
  properties: Property[];
  publishedProperties: Property[];
  developments: Development[];
  publishedDevelopments: Development[];
  landingPages: LandingPage[];
  publishedLandingPages: LandingPage[];
  testimonials: Testimonial[];
  publishedTestimonials: Testimonial[];
  leads: Lead[];
  isDark: boolean;
  toggleDark: () => void;
  loading: boolean;
  // Auth
  firebaseUser: User | null;
  adminToken: string | null;
  adminEmail: string | null;
  isAdminAuthenticated: boolean;
  authMode: 'firebase' | 'server-session' | null;
  firebaseSyncActive: boolean;
  loginWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; notice?: string; code?: string }>;
  setupInitialAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  changeAdminPassword: (payload: {
    currentPassword?: string;
    newEmail?: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string; email?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  logout: () => Promise<void>;
  // Mutations
  saveConfig: (next: Partial<TenantSiteConfig>) => Promise<void>;
  saveProperty: (prop: Property) => Promise<void>;
  deleteProperty: (id: string) => Promise<void>;
  saveDevelopment: (dev: Development) => Promise<void>;
  deleteDevelopment: (id: string) => Promise<void>;
  saveLandingPage: (lp: LandingPage) => Promise<void>;
  deleteLandingPage: (id: string) => Promise<void>;
  saveTestimonial: (t: Testimonial) => Promise<void>;
  deleteTestimonial: (id: string) => Promise<void>;
  submitPublicLead: (payload: {
    name: string;
    phone: string;
    email?: string;
    message?: string;
    source: string;
    propertyId?: string;
    propertyTitle?: string;
    lgpdConsent: boolean;
  }) => Promise<void>;
  updateLeadStatus: (id: string, status: LeadStatus) => Promise<void>;
  deleteLead: (id: string) => Promise<void>;
  createNewTenantWorkspace: (newTenantId: string, brokerName: string) => Promise<void>;
  syncWorkspaceToFirestore: () => Promise<void>;
  exportFullBackup: (scope?: 'all' | 'tenant') => Promise<{
    tenantsCount: number;
    mediaCount: number;
  }>;
  importFullBackup: (backupPayload: unknown) => Promise<BackupImportResult>;
}

const TenantContext = createContext<TenantContextValue | null>(null);

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [tenantId, setTenantId] = useState<string>(DEFAULT_TENANT_ID);
  const [config, setConfig] = useState<TenantSiteConfig>(INITIAL_TENANT_CONFIG);
  const [properties, setProperties] = useState<Property[]>(INITIAL_PORTFOLIO_TEMPLATES);
  const [developments, setDevelopments] = useState<Development[]>(INITIAL_DEVELOPMENTS);
  const [landingPages, setLandingPages] = useState<LandingPage[]>(INITIAL_LANDING_PAGES);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(INITIAL_TESTIMONIALS);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isDark, setIsDark] = useState<boolean>(false);

  // Auth state (Bearer token stored strictly in React memory)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'firebase' | 'server-session' | null>(null);

  const isAdminAuthenticated = Boolean(adminToken || (firebaseUser && firebaseUser.emailVerified));
  const firebaseSyncActive = Boolean(firebaseUser && firebaseUser.emailVerified);

  const serverUpdatedAtMsRef = React.useRef<number>(0);
  const firestoreTenantExistsRef = React.useRef<boolean>(false);
  const firestoreUpdatedAtMsRef = React.useRef<number>(0);
  const latestStateRef = React.useRef({
    config,
    properties,
    developments,
    landingPages,
    testimonials,
    leads,
  });

  useEffect(() => {
    latestStateRef.current = {
      config,
      properties,
      developments,
      landingPages,
      testimonials,
      leads,
    };
  }, [config, properties, developments, landingPages, testimonials, leads]);

  // Initial Firestore connectivity probe
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Apply active theme CSS variables + dark class
  useEffect(() => {
    applyThemeToDocument(config.themePreset, isDark, config.accentColor);
  }, [config.themePreset, config.accentColor, isDark]);

  // Inject optional GA4 / GTM if configured by the broker in Admin
  useEffect(() => {
    if (config.ga4MeasurementId && /^G-[A-Z0-9]+$/.test(config.ga4MeasurementId)) {
      const id = 'celio-ga4-script';
      if (!document.getElementById(id)) {
        const s = document.createElement('script');
        s.id = id;
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${config.ga4MeasurementId}`;
        document.head.appendChild(s);
      }
    }
  }, [config.ga4MeasurementId]);

  // Listen to Firebase Auth state (only bridges verified Firebase accounts)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.email && user.emailVerified) {
        setAdminEmail(user.email);
        setAuthMode('firebase');
        try {
          const idToken = await user.getIdToken();
          const resp = await fetch('/api/auth/firebase-bridge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken, tenantId }),
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data?.token) setAdminToken(data.token);
          }
        } catch {
          // ignore bridge error when offline
        }
      }
    });
    return () => unsub();
  }, [tenantId]);

  // Load tenant data from server / Vercel Blob store
  useEffect(() => {
    let active = true;
    setLoading(true);
    firestoreTenantExistsRef.current = false;
    firestoreUpdatedAtMsRef.current = 0;
    serverUpdatedAtMsRef.current = 0;

    async function loadPreviewBundle() {
      try {
        if (adminToken) {
          const resp = await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/admin-bundle`, {
            headers: { Authorization: `Bearer ${adminToken}` },
          });
          if (resp.ok) {
            const data = await resp.json();
            if (active && data.exists) {
              const normalized = normalizeConfig(data.config, tenantId);
              const srvMs = parseMs(normalized.updatedAt);
              serverUpdatedAtMsRef.current = srvMs;

              if (
                !firestoreTenantExistsRef.current ||
                srvMs >= firestoreUpdatedAtMsRef.current
              ) {
                if (data.config?.tenantId) {
                  setConfig(normalized);
                  setIsDark(Boolean(normalized.darkModeDefault));
                }
                if (Array.isArray(data.properties)) {
                  setProperties(filterRealProperties(data.properties));
                }
                if (Array.isArray(data.developments)) {
                  setDevelopments(data.developments.map(cleanDevelopmentPhotos));
                }
                if (Array.isArray(data.landingPages)) {
                  setLandingPages(data.landingPages.map(cleanLandingPagePhotos));
                }
                if (Array.isArray(data.testimonials)) setTestimonials(data.testimonials);
                if (Array.isArray(data.leads)) setLeads(data.leads);
              }
              setLoading(false);
              return;
            }
          }
        }

        const pubResp = await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/public`);
        if (pubResp.ok) {
          const pubData = await pubResp.json();
          if (active && pubData.exists) {
            const normalized = normalizeConfig(pubData.config, tenantId);
            const srvMs = parseMs(normalized.updatedAt);
            serverUpdatedAtMsRef.current = srvMs;

            if (
              !firestoreTenantExistsRef.current ||
              srvMs >= firestoreUpdatedAtMsRef.current
            ) {
              if (pubData.config?.tenantId) {
                setConfig(normalized);
                setIsDark(Boolean(normalized.darkModeDefault));
              }
              if (Array.isArray(pubData.properties)) {
                setProperties(filterRealProperties(pubData.properties));
              }
              if (Array.isArray(pubData.developments)) {
                setDevelopments(pubData.developments.map(cleanDevelopmentPhotos));
              }
              if (Array.isArray(pubData.landingPages)) {
                setLandingPages(pubData.landingPages.map(cleanLandingPagePhotos));
              }
              if (Array.isArray(pubData.testimonials)) setTestimonials(pubData.testimonials);
            }
          } else if (
            active &&
            tenantId === DEFAULT_TENANT_ID &&
            !firestoreTenantExistsRef.current
          ) {
            setConfig(INITIAL_TENANT_CONFIG);
            setProperties(INITIAL_PORTFOLIO_TEMPLATES);
            setDevelopments(INITIAL_DEVELOPMENTS);
            setLandingPages(INITIAL_LANDING_PAGES);
            setTestimonials(INITIAL_TESTIMONIALS);
          }
        }
      } catch {
        // fallback to Firestore / initial defaults
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPreviewBundle();
    return () => {
      active = false;
    };
  }, [tenantId, adminToken]);

  const isBootstrappedSuperAdmin = Boolean(
    firebaseSyncActive && firebaseUser?.email === 'jonasweb2rj@gmail.com'
  );

  // Firestore real-time listeners (public published items or full tenant inventory when authenticated)
  useEffect(() => {
    const tenantDocRef = doc(db, 'tenants', tenantId);
    let unsubProps: (() => void) | undefined;
    let unsubDevs: (() => void) | undefined;
    let unsubLps: (() => void) | undefined;
    let unsubTestimonials: (() => void) | undefined;
    let unsubLeads: (() => void) | undefined;

    const shouldAcceptFirestoreSnapshot = () => {
      const srvMs = serverUpdatedAtMsRef.current;
      const fsMs = firestoreUpdatedAtMsRef.current;
      if (srvMs > 0 && fsMs > 0 && srvMs > fsMs + 2000 && !firebaseSyncActive) {
        return false;
      }
      return true;
    };

    const unsubConfig = onSnapshot(
      tenantDocRef,
      (snap) => {
        if (snap.exists()) {
          firestoreTenantExistsRef.current = true;
          const raw = snap.data();
          const fsMs = parseMs(raw.updatedAt);
          firestoreUpdatedAtMsRef.current = fsMs;
          if (shouldAcceptFirestoreSnapshot()) {
            const normalized = normalizeConfig(raw as Partial<TenantSiteConfig>, tenantId);
            setConfig((prev) => normalizeConfig({ ...prev, ...normalized }, tenantId));
            setIsDark(Boolean(normalized.darkModeDefault));
          }
        } else {
          firestoreTenantExistsRef.current = false;
        }
      },
      () => {
        // Public config read failure falls back cleanly to server/preview bundle
      }
    );

    const propsCol = collection(db, 'tenants', tenantId, 'properties');
    const propsQuery = firebaseSyncActive
      ? isBootstrappedSuperAdmin
        ? propsCol
        : query(propsCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(propsCol, where('status', '==', 'publicado'));

    unsubProps = onSnapshot(
      propsQuery,
      (snap) => {
        if (!shouldAcceptFirestoreSnapshot()) return;
        if (!snap.empty || firestoreTenantExistsRef.current) {
          setProperties(
            filterRealProperties(
              snap.docs.map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as Property),
                  id: d.id,
                  createdAt: toIsoTimestamp(raw.createdAt),
                  updatedAt: toIsoTimestamp(raw.updatedAt),
                };
              })
            )
          );
        }
      },
      () => {
        // fallback cleanly
      }
    );

    const devsCol = collection(db, 'tenants', tenantId, 'developments');
    const devsQuery = firebaseSyncActive
      ? isBootstrappedSuperAdmin
        ? devsCol
        : query(devsCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(devsCol, where('published', '==', true));

    unsubDevs = onSnapshot(
      devsQuery,
      (snap) => {
        if (!shouldAcceptFirestoreSnapshot()) return;
        if (!snap.empty || firestoreTenantExistsRef.current) {
          setDevelopments(
            snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return cleanDevelopmentPhotos({
                ...(raw as unknown as Development),
                id: d.id,
                createdAt: toIsoTimestamp(raw.createdAt),
                updatedAt: toIsoTimestamp(raw.updatedAt),
              });
            })
          );
        }
      },
      () => {}
    );

    const lpsCol = collection(db, 'tenants', tenantId, 'landingPages');
    const lpsQuery = firebaseSyncActive
      ? isBootstrappedSuperAdmin
        ? lpsCol
        : query(lpsCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(lpsCol, where('published', '==', true));

    unsubLps = onSnapshot(
      lpsQuery,
      (snap) => {
        if (!shouldAcceptFirestoreSnapshot()) return;
        if (!snap.empty || firestoreTenantExistsRef.current) {
          setLandingPages(
            snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return cleanLandingPagePhotos({
                ...(raw as unknown as LandingPage),
                id: d.id,
                createdAt: toIsoTimestamp(raw.createdAt),
                updatedAt: toIsoTimestamp(raw.updatedAt),
              });
            })
          );
        }
      },
      () => {}
    );

    const testCol = collection(db, 'tenants', tenantId, 'testimonials');
    const testQuery = firebaseSyncActive
      ? isBootstrappedSuperAdmin
        ? testCol
        : query(testCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(testCol, where('published', '==', true));

    unsubTestimonials = onSnapshot(
      testQuery,
      (snap) => {
        if (!shouldAcceptFirestoreSnapshot()) return;
        if (!snap.empty || firestoreTenantExistsRef.current) {
          setTestimonials(
            snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Testimonial),
                id: d.id,
                createdAt: toIsoTimestamp(raw.createdAt),
                updatedAt: toIsoTimestamp(raw.updatedAt),
              };
            })
          );
        }
      },
      () => {}
    );

    if (firebaseSyncActive && firebaseUser) {
      const leadsCol = collection(db, 'tenants', tenantId, 'leads');
      const leadsQuery = isBootstrappedSuperAdmin
        ? leadsCol
        : query(leadsCol, where('tenantOwnerUid', '==', firebaseUser.uid));

      unsubLeads = onSnapshot(
        leadsQuery,
        (snap) => {
          setLeads(
            snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as Lead),
                id: d.id,
                createdAt: toIsoTimestamp(raw.createdAt),
                updatedAt: toIsoTimestamp(raw.updatedAt),
              };
            })
          );
        },
        (err) => {
          console.warn('Leads snapshot notice:', err.message);
        }
      );
    }

    return () => {
      unsubConfig();
      unsubProps?.();
      unsubDevs?.();
      unsubLps?.();
      unsubTestimonials?.();
      unsubLeads?.();
    };
  }, [tenantId, firebaseSyncActive, firebaseUser, isBootstrappedSuperAdmin]);

  const syncServerBundle = useCallback(
    async (
      token: string | null,
      override: Partial<{
        config: TenantSiteConfig;
        properties: Property[];
        developments: Development[];
        landingPages: LandingPage[];
        testimonials: Testimonial[];
        leads: Lead[];
      }>
    ) => {
      if (!token) return;
      const snapshot = latestStateRef.current;
      const cfg = override.config ?? snapshot.config;
      const resp = await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/admin-bundle`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          config: cfg,
          properties: override.properties ?? snapshot.properties,
          developments: override.developments ?? snapshot.developments,
          landingPages: override.landingPages ?? snapshot.landingPages,
          testimonials: override.testimonials ?? snapshot.testimonials,
          leads: override.leads ?? snapshot.leads,
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        if (resp.status === 401) {
          throw new Error(err.error || 'Sessão expirada. Faça login novamente no painel.');
        }
        throw new Error(err.error || 'Não foi possível salvar os dados no servidor.');
      }
      const result = await resp.json().catch(() => ({}));
      if (result?.updatedAt) {
        serverUpdatedAtMsRef.current = parseMs(result.updatedAt);
      } else {
        serverUpdatedAtMsRef.current = Date.now();
      }
    },
    [tenantId]
  );

  // Upsert helper preserving existing Firestore createdAt & ownerUid so allow update never fails
  const upsertFirestoreDoc = useCallback(
    async (
      docRef: ReturnType<typeof doc>,
      sanitizedFields: Record<string, unknown>,
      fallbackOwnerUid: string,
      pathStr: string
    ) => {
      try {
        const existingSnap = await getDoc(docRef);
        const existingData = existingSnap.exists()
          ? (existingSnap.data() as Record<string, unknown>)
          : null;
        await setDoc(docRef, {
          ...sanitizedFields,
          ownerUid: existingData?.ownerUid || fallbackOwnerUid,
          createdAt: existingData?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, pathStr);
      }
    },
    []
  );

  const touchFirestoreTenantUpdatedAt = useCallback(
    async (uid: string) => {
      const tenantRef = doc(db, 'tenants', tenantId);
      const snap = await getDoc(tenantRef);
      if (snap.exists()) {
        const existingData = snap.data() as Partial<TenantSiteConfig>;
        const sanitized = sanitizeConfigForFirestore(
          normalizeConfig({ ...latestStateRef.current.config, ...existingData }, tenantId),
          tenantId,
          String(existingData.ownerUid || uid)
        );
        await setDoc(tenantRef, {
          ...sanitized,
          createdAt: existingData.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    },
    [tenantId]
  );

  const syncWorkspaceToFirestore = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Entre com Google (Firebase Auth) para sincronizar com o Firestore.');
    }
    const uid = firebaseUser.uid;
    const snap = latestStateRef.current;
    const tenantRef = doc(db, 'tenants', tenantId);

    const existingTenant = await getDoc(tenantRef);
    const existingData = existingTenant.exists()
      ? (existingTenant.data() as Record<string, unknown>)
      : null;

    await setDoc(tenantRef, {
      ...sanitizeConfigForFirestore(snap.config, tenantId, String(existingData?.ownerUid || uid)),
      createdAt: existingData?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    firestoreTenantExistsRef.current = true;

    const syncCollection = async <T extends { id: string }>(
      colName: string,
      items: T[],
      sanitizer: (item: T, owner: string) => Record<string, unknown>
    ) => {
      const colRef = collection(db, 'tenants', tenantId, colName);
      const isSuperAdmin = firebaseUser.email === 'jonasweb2rj@gmail.com';
      const existingDocs = await getDocs(
        isSuperAdmin ? colRef : query(colRef, where('ownerUid', '==', uid))
      );
      const targetIds = new Set(items.map((i) => i.id));
      for (const d of existingDocs.docs) {
        if (!targetIds.has(d.id)) {
          await deleteDoc(doc(db, 'tenants', tenantId, colName, d.id));
        }
      }
      for (const item of items) {
        const ref = doc(db, 'tenants', tenantId, colName, item.id);
        await upsertFirestoreDoc(
          ref,
          sanitizer(item, uid),
          uid,
          `tenants/${tenantId}/${colName}/${item.id}`
        );
      }
    };

    await syncCollection('properties', snap.properties, (p, o) =>
      sanitizePropertyForFirestore(p, tenantId, o)
    );
    await syncCollection('developments', snap.developments, (d, o) =>
      sanitizeDevelopmentForFirestore(d, tenantId, o)
    );
    await syncCollection('landingPages', snap.landingPages, (l, o) =>
      sanitizeLandingPageForFirestore(l, tenantId, o)
    );
    await syncCollection('testimonials', snap.testimonials, (t, o) =>
      sanitizeTestimonialForFirestore(t, tenantId, o)
    );

    firestoreUpdatedAtMsRef.current = Date.now();
  }, [firebaseUser, tenantId, upsertFirestoreDoc]);

  // Bootstrap tenant & catalog in Firestore when verified Firebase user signs in
  const ensureFirestoreTenantSeeded = useCallback(
    async (uid: string) => {
      try {
        const ref = doc(db, 'tenants', tenantId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const cur = latestStateRef.current;
          await setDoc(ref, {
            ...sanitizeConfigForFirestore(cur.config, tenantId, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          firestoreTenantExistsRef.current = true;
          for (const p of cur.properties) {
            await upsertFirestoreDoc(
              doc(db, 'tenants', tenantId, 'properties', p.id),
              sanitizePropertyForFirestore(p, tenantId, uid),
              uid,
              `tenants/${tenantId}/properties/${p.id}`
            );
          }
          for (const d of cur.developments) {
            await upsertFirestoreDoc(
              doc(db, 'tenants', tenantId, 'developments', d.id),
              sanitizeDevelopmentForFirestore(d, tenantId, uid),
              uid,
              `tenants/${tenantId}/developments/${d.id}`
            );
          }
          for (const l of cur.landingPages) {
            await upsertFirestoreDoc(
              doc(db, 'tenants', tenantId, 'landingPages', l.id),
              sanitizeLandingPageForFirestore(l, tenantId, uid),
              uid,
              `tenants/${tenantId}/landingPages/${l.id}`
            );
          }
          for (const t of cur.testimonials) {
            await upsertFirestoreDoc(
              doc(db, 'tenants', tenantId, 'testimonials', t.id),
              sanitizeTestimonialForFirestore(t, tenantId, uid),
              uid,
              `tenants/${tenantId}/testimonials/${t.id}`
            );
          }
        } else {
          firestoreTenantExistsRef.current = true;
          const fsMs = parseMs((snap.data() as Record<string, unknown>).updatedAt);
          if (serverUpdatedAtMsRef.current > fsMs + 2000) {
            await syncWorkspaceToFirestore();
          }
        }
      } catch (err) {
        console.warn('Seed tenant doc skipped:', err);
      }
    },
    [tenantId, upsertFirestoreDoc, syncWorkspaceToFirestore]
  );

  const fetchWithTimeout = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit, timeoutMs = 8500) => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(input, {
          ...init,
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timer);
      }
    },
    []
  );

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      try {
        const resp = await fetchWithTimeout(
          '/api/auth/admin-login',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, password, tenantId }),
          },
          8500
        );

        const contentType = resp.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return {
            ok: false,
            error:
              'A API de autenticação não respondeu em JSON. Verifique se a rota /api está ativa nesta hospedagem.',
          };
        }

        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.token) {
          setAdminToken(data.token);
          setAdminEmail(data.session?.email || cleanEmail);
          setAuthMode('server-session');
          return { ok: true };
        }

        // If first-run admin setup is required in production, bubble clear instruction immediately
        if (data?.code === 'SETUP_REQUIRED') {
          return {
            ok: false,
            code: 'SETUP_REQUIRED',
            error:
              data.error ||
              'Primeiro acesso: confirme a senha abaixo para configurar seu acesso administrativo.',
          };
        }

        // Fast optional fallback for Firebase Email/Password users
        if (resp.status === 401 && data?.code === 'INVALID_CREDENTIALS') {
          try {
            const cred = await Promise.race([
              signInWithEmailAndPassword(auth, cleanEmail, password),
              new Promise<never>((_, reject) =>
                window.setTimeout(() => reject(new Error('auth/timeout')), 3000)
              ),
            ]);
            const idToken = await cred.user.getIdToken();
            const bridgeResp = await fetchWithTimeout(
              '/api/auth/firebase-bridge',
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken, tenantId }),
              },
              5000
            );
            const bridge = bridgeResp.ok ? await bridgeResp.json() : null;
            if (bridge?.token) {
              setAdminToken(bridge.token);
              setAdminEmail(cleanEmail);
              setAuthMode('firebase');
              if (cred.user.emailVerified) {
                ensureFirestoreTenantSeeded(cred.user.uid).catch(() => {});
              }
              return { ok: true };
            }
            if (cred.user.emailVerified) {
              setAdminEmail(cleanEmail);
              setAuthMode('firebase');
              ensureFirestoreTenantSeeded(cred.user.uid).catch(() => {});
              return { ok: true };
            }
          } catch {
            // Firebase Email/Password disabled or non-matching; keep server error message
          }
        }

        return {
          ok: false,
          code: data?.code,
          error: data?.error || 'E-mail ou senha inválidos.',
        };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return {
            ok: false,
            error: 'O servidor demorou para responder. Tente novamente em instantes.',
          };
        }
        return { ok: false, error: 'Erro ao conectar com o servidor de autenticação.' };
      }
    },
    [tenantId, ensureFirestoreTenantSeeded, fetchWithTimeout]
  );

  const setupInitialAdmin = useCallback(
    async (email: string, password: string) => {
      try {
        const resp = await fetchWithTimeout(
          '/api/auth/setup-admin',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim().toLowerCase(), password, tenantId }),
          },
          8500
        );
        const contentType = resp.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return {
            ok: false,
            error: 'A rota de configuração administrativa não respondeu corretamente.',
          };
        }
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.token) {
          return {
            ok: false,
            error: data?.error || 'Não foi possível salvar a conta administrativa.',
          };
        }
        setAdminToken(data.token);
        setAdminEmail(data.session?.email || email.trim().toLowerCase());
        setAuthMode('server-session');
        return { ok: true };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { ok: false, error: 'Tempo limite excedido ao salvar administrador.' };
        }
        return { ok: false, error: 'Falha ao conectar com o servidor.' };
      }
    },
    [tenantId, fetchWithTimeout]
  );

  const changeAdminPassword = useCallback(
    async (payload: { currentPassword?: string; newEmail?: string; newPassword: string }) => {
      if (!adminToken) {
        return { ok: false, error: 'Sessão administrativa não encontrada. Entre novamente.' };
      }
      try {
        const resp = await fetchWithTimeout(
          '/api/auth/change-password',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify(payload),
          },
          8500
        );
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.token) {
          return {
            ok: false,
            error: data?.error || 'Não foi possível alterar a senha administrativa.',
          };
        }
        setAdminToken(data.token);
        setAdminEmail(data.email || payload.newEmail || adminEmail);
        setAuthMode('server-session');

        // Best-effort sync with Firebase password user if signed in via Email/Password provider
        if (
          auth.currentUser &&
          auth.currentUser.providerData.some((p) => p.providerId === 'password')
        ) {
          try {
            await updatePassword(auth.currentUser, payload.newPassword);
          } catch {
            // Ignore if Firebase requires recent re-auth; server scrypt login already updated
          }
        }

        return { ok: true, email: data.email };
      } catch {
        return { ok: false, error: 'Erro de comunicação ao atualizar a senha.' };
      }
    },
    [adminToken, adminEmail]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email || '';
      const idToken = await cred.user.getIdToken();
      const resp = await fetch('/api/auth/firebase-bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, tenantId }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.token) setAdminToken(data.token);
      }
      setAdminEmail(email);
      setAuthMode('firebase');
      if (cred.user.emailVerified) {
        ensureFirestoreTenantSeeded(cred.user.uid).catch(() => {});
      }
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/unauthorized-domain')) {
        return {
          ok: false,
          error: `Domínio (${window.location.hostname}) não autorizado no Firebase Authentication. Adicione-o em Firebase Console > Authentication > Settings > Authorized domains ou entre com e-mail e senha.`,
        };
      }
      if (msg.includes('auth/popup-blocked')) {
        return {
          ok: false,
          error: 'O navegador bloqueou a janela do Google. Permita pop-ups ou entre com e-mail e senha.',
        };
      }
      if (msg.includes('auth/popup-closed-by-user')) {
        return {
          ok: false,
          error: 'Login com Google cancelado antes da conclusão.',
        };
      }
      return {
        ok: false,
        error: msg || 'Não foi possível autenticar com Google.',
      };
    }
  }, [tenantId, ensureFirestoreTenantSeeded]);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return {
        ok: true,
        message: 'E-mail de redefinição de senha enviado pelo Firebase Authentication.',
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? `Não foi possível enviar o e-mail de recuperação (${err.message}).`
            : 'Falha ao solicitar recuperação de senha.',
      };
    }
  }, []);

  const logout = useCallback(async () => {
    setAdminToken(null);
    setAdminEmail(null);
    setAuthMode(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const saveConfig = useCallback(
    async (next: Partial<TenantSiteConfig>) => {
      const prevConfig = latestStateRef.current.config;
      const updated: TenantSiteConfig = normalizeConfig(
        {
          ...prevConfig,
          ...next,
          tenantId,
          ownerUid: firebaseUser?.uid || prevConfig.ownerUid,
          updatedAt: new Date().toISOString(),
        },
        tenantId
      );
      setConfig(updated);
      setIsDark(Boolean(updated.darkModeDefault));
      try {
        await syncServerBundle(adminToken, { config: updated });

        if (firebaseSyncActive && firebaseUser) {
          const pathStr = `tenants/${tenantId}`;
          const tenantRef = doc(db, 'tenants', tenantId);
          await upsertFirestoreDoc(
            tenantRef,
            sanitizeConfigForFirestore(updated, tenantId, firebaseUser.uid),
            firebaseUser.uid,
            pathStr
          );
          firestoreTenantExistsRef.current = true;
          firestoreUpdatedAtMsRef.current = Date.now();
        }
      } catch (err) {
        setConfig(prevConfig);
        setIsDark(Boolean(prevConfig.darkModeDefault));
        throw err;
      }
    },
    [tenantId, firebaseUser, adminToken, firebaseSyncActive, syncServerBundle, upsertFirestoreDoc]
  );

  const saveProperty = useCallback(
    async (prop: Property) => {
      const prevList = latestStateRef.current.properties;
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || prop.ownerUid || config.ownerUid;
      const clean: Property = cleanPropertyPhotos({
        ...prop,
        tenantId,
        ownerUid,
        slug: normalizeSlug(prop.slug || prop.title, 'imovel'),
        createdAt: prop.createdAt || now,
        updatedAt: now,
      });
      const exists = prevList.some((p) => p.id === clean.id);
      const nextList = exists
        ? prevList.map((p) => (p.id === clean.id ? clean : p))
        : [clean, ...prevList];
      setProperties(nextList);

      try {
        await syncServerBundle(adminToken, { properties: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/properties/${clean.id}`;
          await upsertFirestoreDoc(
            doc(db, 'tenants', tenantId, 'properties', clean.id),
            sanitizePropertyForFirestore(clean, tenantId, firebaseUser.uid),
            firebaseUser.uid,
            pathStr
          );
          await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
          firestoreUpdatedAtMsRef.current = Date.now();
        }
      } catch (err) {
        setProperties(prevList);
        throw err;
      }
    },
    [
      tenantId,
      firebaseUser,
      config.ownerUid,
      adminToken,
      firebaseSyncActive,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      upsertFirestoreDoc,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const deleteProperty = useCallback(
    async (id: string) => {
      const prevList = latestStateRef.current.properties;
      const nextList = prevList.filter((p) => p.id !== id);
      setProperties(nextList);
      try {
        await syncServerBundle(adminToken, { properties: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/properties/${id}`;
          try {
            await deleteDoc(doc(db, 'tenants', tenantId, 'properties', id));
            await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
            firestoreUpdatedAtMsRef.current = Date.now();
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, pathStr);
          }
        }
      } catch (err) {
        setProperties(prevList);
        throw err;
      }
    },
    [
      tenantId,
      adminToken,
      firebaseSyncActive,
      firebaseUser,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const saveDevelopment = useCallback(
    async (dev: Development) => {
      const prevList = latestStateRef.current.developments;
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || dev.ownerUid || config.ownerUid;
      const clean: Development = cleanDevelopmentPhotos({
        ...dev,
        tenantId,
        ownerUid,
        slug: normalizeSlug(dev.slug || dev.name, 'emp'),
        createdAt: dev.createdAt || now,
        updatedAt: now,
      });
      const exists = prevList.some((d) => d.id === clean.id);
      const nextList = exists
        ? prevList.map((d) => (d.id === clean.id ? clean : d))
        : [clean, ...prevList];
      setDevelopments(nextList);
      try {
        await syncServerBundle(adminToken, { developments: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/developments/${clean.id}`;
          await upsertFirestoreDoc(
            doc(db, 'tenants', tenantId, 'developments', clean.id),
            sanitizeDevelopmentForFirestore(clean, tenantId, firebaseUser.uid),
            firebaseUser.uid,
            pathStr
          );
          await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
          firestoreUpdatedAtMsRef.current = Date.now();
        }
      } catch (err) {
        setDevelopments(prevList);
        throw err;
      }
    },
    [
      tenantId,
      firebaseUser,
      config.ownerUid,
      adminToken,
      firebaseSyncActive,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      upsertFirestoreDoc,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const deleteDevelopment = useCallback(
    async (id: string) => {
      const prevList = latestStateRef.current.developments;
      const nextList = prevList.filter((d) => d.id !== id);
      setDevelopments(nextList);
      try {
        await syncServerBundle(adminToken, { developments: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/developments/${id}`;
          try {
            await deleteDoc(doc(db, 'tenants', tenantId, 'developments', id));
            await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
            firestoreUpdatedAtMsRef.current = Date.now();
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, pathStr);
          }
        }
      } catch (err) {
        setDevelopments(prevList);
        throw err;
      }
    },
    [
      tenantId,
      adminToken,
      firebaseSyncActive,
      firebaseUser,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const saveLandingPage = useCallback(
    async (lp: LandingPage) => {
      const prevList = latestStateRef.current.landingPages;
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || lp.ownerUid || config.ownerUid;
      const clean: LandingPage = cleanLandingPagePhotos({
        ...lp,
        tenantId,
        ownerUid,
        slug: normalizeSlug(lp.slug || lp.title, 'lp'),
        createdAt: lp.createdAt || now,
        updatedAt: now,
      });
      const exists = prevList.some((l) => l.id === clean.id);
      const nextList = exists
        ? prevList.map((l) => (l.id === clean.id ? clean : l))
        : [clean, ...prevList];
      setLandingPages(nextList);
      try {
        await syncServerBundle(adminToken, { landingPages: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/landingPages/${clean.id}`;
          await upsertFirestoreDoc(
            doc(db, 'tenants', tenantId, 'landingPages', clean.id),
            sanitizeLandingPageForFirestore(clean, tenantId, firebaseUser.uid),
            firebaseUser.uid,
            pathStr
          );
          await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
          firestoreUpdatedAtMsRef.current = Date.now();
        }
      } catch (err) {
        setLandingPages(prevList);
        throw err;
      }
    },
    [
      tenantId,
      firebaseUser,
      config.ownerUid,
      adminToken,
      firebaseSyncActive,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      upsertFirestoreDoc,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const deleteLandingPage = useCallback(
    async (id: string) => {
      const prevList = latestStateRef.current.landingPages;
      const nextList = prevList.filter((l) => l.id !== id);
      setLandingPages(nextList);
      try {
        await syncServerBundle(adminToken, { landingPages: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/landingPages/${id}`;
          try {
            await deleteDoc(doc(db, 'tenants', tenantId, 'landingPages', id));
            await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
            firestoreUpdatedAtMsRef.current = Date.now();
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, pathStr);
          }
        }
      } catch (err) {
        setLandingPages(prevList);
        throw err;
      }
    },
    [
      tenantId,
      adminToken,
      firebaseSyncActive,
      firebaseUser,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const saveTestimonial = useCallback(
    async (t: Testimonial) => {
      const prevList = latestStateRef.current.testimonials;
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || t.ownerUid || config.ownerUid;
      const clean: Testimonial = {
        ...t,
        tenantId,
        ownerUid,
        createdAt: t.createdAt || now,
        updatedAt: now,
      };
      const exists = prevList.some((item) => item.id === clean.id);
      const nextList = exists
        ? prevList.map((item) => (item.id === clean.id ? clean : item))
        : [clean, ...prevList];
      setTestimonials(nextList);
      try {
        await syncServerBundle(adminToken, { testimonials: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/testimonials/${clean.id}`;
          await upsertFirestoreDoc(
            doc(db, 'tenants', tenantId, 'testimonials', clean.id),
            sanitizeTestimonialForFirestore(clean, tenantId, firebaseUser.uid),
            firebaseUser.uid,
            pathStr
          );
          await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
          firestoreUpdatedAtMsRef.current = Date.now();
        }
      } catch (err) {
        setTestimonials(prevList);
        throw err;
      }
    },
    [
      tenantId,
      firebaseUser,
      config.ownerUid,
      adminToken,
      firebaseSyncActive,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      upsertFirestoreDoc,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const deleteTestimonial = useCallback(
    async (id: string) => {
      const prevList = latestStateRef.current.testimonials;
      const nextList = prevList.filter((t) => t.id !== id);
      setTestimonials(nextList);
      try {
        await syncServerBundle(adminToken, { testimonials: nextList });

        if (firebaseSyncActive && firebaseUser) {
          await ensureFirestoreTenantSeeded(firebaseUser.uid);
          const pathStr = `tenants/${tenantId}/testimonials/${id}`;
          try {
            await deleteDoc(doc(db, 'tenants', tenantId, 'testimonials', id));
            await touchFirestoreTenantUpdatedAt(firebaseUser.uid);
            firestoreUpdatedAtMsRef.current = Date.now();
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, pathStr);
          }
        }
      } catch (err) {
        setTestimonials(prevList);
        throw err;
      }
    },
    [
      tenantId,
      adminToken,
      firebaseSyncActive,
      firebaseUser,
      syncServerBundle,
      ensureFirestoreTenantSeeded,
      touchFirestoreTenantUpdatedAt,
    ]
  );

  const submitPublicLead = useCallback(
    async (payload: {
      name: string;
      phone: string;
      email?: string;
      message?: string;
      source: string;
      propertyId?: string;
      propertyTitle?: string;
      lgpdConsent: boolean;
    }) => {
      const resp = await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao enviar contato.');
      }
      const { id } = await resp.json();

      if (isAdminAuthenticated) {
        const now = new Date().toISOString();
        setLeads((prev) => [
          {
            id,
            tenantId,
            tenantOwnerUid: config.ownerUid,
            name: payload.name,
            phone: payload.phone,
            email: payload.email || '',
            message: payload.message || '',
            source: payload.source,
            propertyId: payload.propertyId || '',
            propertyTitle: payload.propertyTitle || '',
            status: 'novo',
            lgpdConsent: true,
            createdAt: now,
            updatedAt: now,
          },
          ...prev,
        ]);
      }

      // Also write to Firestore if tenant doc exists in Firestore
      try {
        const tenantSnap = await getDoc(doc(db, 'tenants', tenantId));
        if (tenantSnap.exists()) {
          const ownerUid = (tenantSnap.data() as TenantSiteConfig).ownerUid;
          await setDoc(doc(db, 'tenants', tenantId, 'leads', id), {
            id,
            tenantId,
            tenantOwnerUid: ownerUid,
            name: payload.name,
            phone: payload.phone,
            email: payload.email || '',
            message: payload.message || '',
            source: payload.source,
            propertyId: payload.propertyId || '',
            propertyTitle: payload.propertyTitle || '',
            status: 'novo',
            lgpdConsent: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // server store already captured the lead safely
      }
    },
    [tenantId, config.ownerUid, isAdminAuthenticated]
  );

  const updateLeadStatus = useCallback(
    async (id: string, status: LeadStatus) => {
      const prevLeads = latestStateRef.current.leads;
      const nextLeads = prevLeads.map((l) =>
        l.id === id ? { ...l, status, updatedAt: new Date().toISOString() } : l
      );
      setLeads(nextLeads);
      try {
        await syncServerBundle(adminToken, { leads: nextLeads });

        if (firebaseSyncActive && firebaseUser) {
          const pathStr = `tenants/${tenantId}/leads/${id}`;
          try {
            const leadRef = doc(db, 'tenants', tenantId, 'leads', id);
            const snap = await getDoc(leadRef);
            if (snap.exists()) {
              await updateDoc(leadRef, { status, updatedAt: serverTimestamp() });
            } else {
              const target = nextLeads.find((l) => l.id === id);
              if (target) {
                await setDoc(leadRef, {
                  id: target.id,
                  tenantId,
                  tenantOwnerUid: config.ownerUid || firebaseUser.uid,
                  name: clampStr(target.name, 120) || 'Contato',
                  phone: clampStr(target.phone, 40) || '000000',
                  email: clampStr(target.email, 140),
                  message: clampStr(target.message, 2000),
                  source: clampStr(target.source, 80),
                  propertyId: clampStr(target.propertyId, 128),
                  propertyTitle: clampStr(target.propertyTitle, 180),
                  status,
                  lgpdConsent: true,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, pathStr);
          }
        }
      } catch (err) {
        setLeads(prevLeads);
        throw err;
      }
    },
    [tenantId, adminToken, firebaseSyncActive, firebaseUser, config.ownerUid, syncServerBundle]
  );

  const deleteLead = useCallback(
    async (id: string) => {
      const prevLeads = latestStateRef.current.leads;
      const nextLeads = prevLeads.filter((l) => l.id !== id);
      setLeads(nextLeads);
      try {
        await syncServerBundle(adminToken, { leads: nextLeads });

        if (firebaseSyncActive && firebaseUser) {
          const pathStr = `tenants/${tenantId}/leads/${id}`;
          try {
            await deleteDoc(doc(db, 'tenants', tenantId, 'leads', id));
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, pathStr);
          }
        }
      } catch (err) {
        setLeads(prevLeads);
        throw err;
      }
    },
    [tenantId, adminToken, firebaseSyncActive, firebaseUser, syncServerBundle]
  );

  const createNewTenantWorkspace = useCallback(
    async (newTenantId: string, brokerName: string) => {
      const cleanId = newTenantId
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-');
      const newConfig: TenantSiteConfig = {
        ...INITIAL_TENANT_CONFIG,
        tenantId: cleanId,
        ownerUid: firebaseUser?.uid || `owner-${cleanId}`,
        brokerName,
        commercialTitle: `${brokerName} | Corretor de Imóveis`,
        instagramHandle: '',
        instagramUrl: '',
        creci: '',
        phone: '',
        whatsapp: '',
        email: '',
        city: '',
        address: '',
        regions: [],
        bio: `Atendimento imobiliário personalizado conduzido por ${brokerName}. Configure sua biografia, CRECI e regiões de atuação no Painel Administrativo.`,
        heroHeadline: `${brokerName} · Consultoria Imobiliária`,
      };

      setTenantId(cleanId);
      setConfig(newConfig);
      setProperties([]);
      setDevelopments([]);
      setLandingPages([]);
      setTestimonials([]);
      setLeads([]);

      if (adminToken) {
        await fetch(`/api/tenant/${encodeURIComponent(cleanId)}/admin-bundle`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            config: newConfig,
            properties: [],
            developments: [],
            landingPages: [],
            testimonials: [],
            leads: [],
          }),
        });
      }
    },
    [firebaseUser, adminToken]
  );

  const exportFullBackup = useCallback(
    async (scope: 'all' | 'tenant' = 'all') => {
      if (!adminToken) {
        throw new Error('Autenticação administrativa necessária para exportar backup.');
      }
      const resp = await fetch('/api/backup/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          activeTenantId: tenantId,
          scope,
          clientBundle: {
            config,
            properties,
            developments,
            landingPages,
            testimonials,
            leads,
          },
        }),
      });
      const pkg = await resp.json();
      if (!resp.ok) {
        throw new Error(pkg.error || 'Falha ao exportar backup do site.');
      }
      const blob = new Blob([JSON.stringify(pkg, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download =
        scope === 'tenant'
          ? `backup-${tenantId}-${dateStr}.json`
          : `backup-geral-site-${dateStr}.json`;
      a.click();
      URL.revokeObjectURL(url);

      return {
        tenantsCount: Object.keys(pkg.tenants || {}).length,
        mediaCount: Array.isArray(pkg.mediaAssets) ? pkg.mediaAssets.length : 0,
      };
    },
    [adminToken, tenantId, config, properties, developments, landingPages, testimonials, leads]
  );

  const importFullBackup = useCallback(
    async (backupPayload: unknown): Promise<BackupImportResult> => {
      if (!adminToken) {
        throw new Error('Autenticação administrativa necessária para restaurar backup.');
      }
      const resp = await fetch('/api/backup/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ backup: backupPayload }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Falha ao importar backup.');
      }

      const nextTid = String(data.activeTenantId || tenantId);
      const b = data.restoredBundle || {};
      const nextConfig = normalizeConfig(
        { ...b.config, updatedAt: new Date().toISOString() },
        nextTid
      );
      const nextProperties: Property[] = filterRealProperties(
        (Array.isArray(b.properties) ? b.properties : []).map((p: Property) => ({
          ...p,
          tenantId: nextTid,
          slug: normalizeSlug(p.slug || p.title, 'imovel'),
        }))
      );
      const nextDevelopments: Development[] = (
        Array.isArray(b.developments) ? b.developments : []
      ).map((d: Development) =>
        cleanDevelopmentPhotos({
          ...d,
          tenantId: nextTid,
          slug: normalizeSlug(d.slug || d.name, 'emp'),
        })
      );
      const nextLandingPages: LandingPage[] = (
        Array.isArray(b.landingPages) ? b.landingPages : []
      ).map((lp: LandingPage) =>
        cleanLandingPagePhotos({
          ...lp,
          tenantId: nextTid,
          slug: normalizeSlug(lp.slug || lp.title, 'lp'),
        })
      );
      const nextTestimonials: Testimonial[] = (
        Array.isArray(b.testimonials) ? b.testimonials : []
      ).map((t: Testimonial) => ({
        ...t,
        tenantId: nextTid,
      }));
      const nextLeads: Lead[] = Array.isArray(b.leads) ? b.leads : [];

      setTenantId(nextTid);
      setConfig(nextConfig);
      setIsDark(Boolean(nextConfig.darkModeDefault));
      setProperties(nextProperties);
      setDevelopments(nextDevelopments);
      setLandingPages(nextLandingPages);
      setTestimonials(nextTestimonials);
      setLeads(nextLeads);
      serverUpdatedAtMsRef.current = Date.now();

      let firestoreSynced = false;
      if (firebaseSyncActive && firebaseUser) {
        try {
          const uid = firebaseUser.uid;
          const isSuperAdmin = firebaseUser.email === 'jonasweb2rj@gmail.com';
          await upsertFirestoreDoc(
            doc(db, 'tenants', nextTid),
            sanitizeConfigForFirestore(nextConfig, nextTid, uid),
            uid,
            `tenants/${nextTid}`
          );
          firestoreTenantExistsRef.current = true;

          const syncImportedCol = async <T extends { id: string }>(
            colName: string,
            items: T[],
            sanitizer: (item: T, owner: string) => Record<string, unknown>
          ) => {
            const colRef = collection(db, 'tenants', nextTid, colName);
            const existingDocs = await getDocs(
              isSuperAdmin ? colRef : query(colRef, where('ownerUid', '==', uid))
            );
            const targetIds = new Set(items.map((i) => i.id));
            for (const d of existingDocs.docs) {
              if (!targetIds.has(d.id)) {
                await deleteDoc(doc(db, 'tenants', nextTid, colName, d.id));
              }
            }
            for (const item of items) {
              await upsertFirestoreDoc(
                doc(db, 'tenants', nextTid, colName, item.id),
                sanitizer(item, uid),
                uid,
                `tenants/${nextTid}/${colName}/${item.id}`
              );
            }
          };

          await syncImportedCol('properties', nextProperties, (p, o) =>
            sanitizePropertyForFirestore(p, nextTid, o)
          );
          await syncImportedCol('developments', nextDevelopments, (d, o) =>
            sanitizeDevelopmentForFirestore(d, nextTid, o)
          );
          await syncImportedCol('landingPages', nextLandingPages, (lp, o) =>
            sanitizeLandingPageForFirestore(lp, nextTid, o)
          );
          await syncImportedCol('testimonials', nextTestimonials, (t, o) =>
            sanitizeTestimonialForFirestore(t, nextTid, o)
          );

          firestoreUpdatedAtMsRef.current = Date.now();
          firestoreSynced = true;
        } catch (err) {
          console.warn('Firestore sync partial after import:', err);
        }
      }

      return {
        ok: true,
        activeTenantId: nextTid,
        restoredTenants: Array.isArray(data.restoredTenants) ? data.restoredTenants : [nextTid],
        mediaRestoredCount: Number(data.mediaRestoredCount || 0),
        firestoreSynced,
        counts: {
          properties: nextProperties.length,
          developments: nextDevelopments.length,
          landingPages: nextLandingPages.length,
          testimonials: nextTestimonials.length,
          leads: nextLeads.length,
        },
      };
    },
    [adminToken, tenantId, firebaseSyncActive, firebaseUser]
  );

  const value = useMemo<TenantContextValue>(
    () => ({
      tenantId,
      setTenantId,
      config,
      properties,
      publishedProperties: properties.filter((p) => p.status === 'publicado'),
      developments,
      publishedDevelopments: developments.filter((d) => d.published),
      landingPages,
      publishedLandingPages: landingPages.filter((l) => l.published),
      testimonials,
      publishedTestimonials: testimonials.filter((t) => t.published),
      leads,
      isDark,
      toggleDark: () => setIsDark((prev) => !prev),
      loading,
      firebaseUser,
      adminToken,
      adminEmail,
      isAdminAuthenticated,
      authMode,
      firebaseSyncActive,
      loginWithEmailPassword,
      setupInitialAdmin,
      changeAdminPassword,
      loginWithGoogle,
      requestPasswordReset,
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
      submitPublicLead,
      updateLeadStatus,
      deleteLead,
      createNewTenantWorkspace,
      syncWorkspaceToFirestore,
      exportFullBackup,
      importFullBackup,
    }),
    [
      tenantId,
      config,
      properties,
      developments,
      landingPages,
      testimonials,
      leads,
      isDark,
      loading,
      firebaseUser,
      adminToken,
      adminEmail,
      isAdminAuthenticated,
      authMode,
      firebaseSyncActive,
      loginWithEmailPassword,
      setupInitialAdmin,
      changeAdminPassword,
      loginWithGoogle,
      requestPasswordReset,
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
      submitPublicLead,
      updateLeadStatus,
      deleteLead,
      createNewTenantWorkspace,
      syncWorkspaceToFirestore,
      exportFullBackup,
      importFullBackup,
    ]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error('useTenant must be used within TenantProvider');
  return ctx;
}
