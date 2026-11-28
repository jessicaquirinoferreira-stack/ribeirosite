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
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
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
} from '../lib/firebase';
import {
  DEFAULT_TENANT_ID,
  INITIAL_DEVELOPMENTS,
  INITIAL_LANDING_PAGES,
  INITIAL_PORTFOLIO_TEMPLATES,
  INITIAL_TENANT_CONFIG,
  INITIAL_TESTIMONIALS,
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
  loginWithEmailPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string; notice?: string }>;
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

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.email) {
        setAdminEmail(user.email);
        setAuthMode('firebase');
        try {
          const resp = await fetch('/api/auth/firebase-bridge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid: user.uid, email: user.email, tenantId }),
          });
          if (resp.ok) {
            const data = await resp.json();
            setAdminToken(data.token);
          }
        } catch {
          // ignore bridge error when offline
        }
      }
    });
    return () => unsub();
  }, [tenantId]);

  // Load tenant data from server preview store + Firestore public/admin listeners
  useEffect(() => {
    let active = true;
    setLoading(true);

    async function loadPreviewBundle() {
      try {
        if (adminToken) {
          const resp = await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/admin-bundle`, {
            headers: { Authorization: `Bearer ${adminToken}` },
          });
          if (resp.ok) {
            const data = await resp.json();
            if (active && data.exists) {
              if (data.config?.tenantId) setConfig(data.config);
              if (Array.isArray(data.properties)) setProperties(data.properties);
              if (Array.isArray(data.developments)) setDevelopments(data.developments);
              if (Array.isArray(data.landingPages)) setLandingPages(data.landingPages);
              if (Array.isArray(data.testimonials)) setTestimonials(data.testimonials);
              if (Array.isArray(data.leads)) setLeads(data.leads);
              setLoading(false);
              return;
            }
          }
        }
        const pubResp = await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/public`);
        if (pubResp.ok) {
          const pubData = await pubResp.json();
          if (active && pubData.exists) {
            if (pubData.config?.tenantId) setConfig(pubData.config);
            if (Array.isArray(pubData.properties)) setProperties(pubData.properties);
            if (Array.isArray(pubData.developments)) setDevelopments(pubData.developments);
            if (Array.isArray(pubData.landingPages)) setLandingPages(pubData.landingPages);
            if (Array.isArray(pubData.testimonials)) setTestimonials(pubData.testimonials);
          } else if (active && tenantId === DEFAULT_TENANT_ID) {
            setConfig(INITIAL_TENANT_CONFIG);
            setProperties(INITIAL_PORTFOLIO_TEMPLATES);
            setDevelopments(INITIAL_DEVELOPMENTS);
            setLandingPages(INITIAL_LANDING_PAGES);
            setTestimonials(INITIAL_TESTIMONIALS);
          }
        }
      } catch {
        // fallback to initial defaults
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPreviewBundle();
    return () => {
      active = false;
    };
  }, [tenantId, adminToken]);

  // Firestore real-time listeners (when Firebase config doc exists and user is authenticated)
  useEffect(() => {
    const tenantDocRef = doc(db, 'tenants', tenantId);
    let unsubProps: (() => void) | undefined;
    let unsubDevs: (() => void) | undefined;
    let unsubLps: (() => void) | undefined;
    let unsubTestimonials: (() => void) | undefined;
    let unsubLeads: (() => void) | undefined;

    const unsubConfig = onSnapshot(
      tenantDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as TenantSiteConfig;
          setConfig((prev) => ({ ...prev, ...data }));
          setIsDark(Boolean(data.darkModeDefault));
        }
      },
      () => {
        // Public config read failure falls back cleanly to local/preview bundle
      }
    );

    const propsCol = collection(db, 'tenants', tenantId, 'properties');
    const propsQuery = firebaseSyncActive
      ? query(propsCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(propsCol, where('status', '==', 'publicado'));

    unsubProps = onSnapshot(
      propsQuery,
      (snap) => {
        if (!snap.empty) {
          setProperties(snap.docs.map((d) => ({ ...(d.data() as Property), id: d.id })));
        }
      },
      () => {
        // fallback cleanly
      }
    );

    const devsCol = collection(db, 'tenants', tenantId, 'developments');
    const devsQuery = firebaseSyncActive
      ? query(devsCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(devsCol, where('published', '==', true));

    unsubDevs = onSnapshot(
      devsQuery,
      (snap) => {
        if (!snap.empty) {
          setDevelopments(snap.docs.map((d) => ({ ...(d.data() as Development), id: d.id })));
        }
      },
      () => {}
    );

    const lpsCol = collection(db, 'tenants', tenantId, 'landingPages');
    const lpsQuery = firebaseSyncActive
      ? query(lpsCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(lpsCol, where('published', '==', true));

    unsubLps = onSnapshot(
      lpsQuery,
      (snap) => {
        if (!snap.empty) {
          setLandingPages(snap.docs.map((d) => ({ ...(d.data() as LandingPage), id: d.id })));
        }
      },
      () => {}
    );

    const testCol = collection(db, 'tenants', tenantId, 'testimonials');
    const testQuery = firebaseSyncActive
      ? query(testCol, where('ownerUid', '==', firebaseUser!.uid))
      : query(testCol, where('published', '==', true));

    unsubTestimonials = onSnapshot(
      testQuery,
      (snap) => {
        if (!snap.empty) {
          setTestimonials(snap.docs.map((d) => ({ ...(d.data() as Testimonial), id: d.id })));
        }
      },
      () => {}
    );

    if (firebaseSyncActive && firebaseUser) {
      const leadsCol = collection(db, 'tenants', tenantId, 'leads');
      const leadsQuery =
        firebaseUser.email === 'jonasweb2rj@gmail.com'
          ? leadsCol
          : query(leadsCol, where('tenantOwnerUid', '==', firebaseUser.uid));

      unsubLeads = onSnapshot(
        leadsQuery,
        (snap) => {
          setLeads(snap.docs.map((d) => ({ ...(d.data() as Lead), id: d.id })));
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
  }, [tenantId, firebaseSyncActive, firebaseUser]);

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
      await fetch(`/api/tenant/${encodeURIComponent(tenantId)}/admin-bundle`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          config: override.config ?? config,
          properties: override.properties ?? properties,
          developments: override.developments ?? developments,
          landingPages: override.landingPages ?? landingPages,
          testimonials: override.testimonials ?? testimonials,
          leads: override.leads ?? leads,
        }),
      });
    },
    [tenantId, config, properties, developments, landingPages, testimonials, leads]
  );

  // Bootstrap tenant doc in Firestore when verified Firebase user signs in
  const ensureFirestoreTenantSeeded = useCallback(
    async (uid: string) => {
      try {
        const ref = doc(db, 'tenants', tenantId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            ...config,
            tenantId,
            ownerUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Seed tenant doc skipped:', err);
      }
    },
    [tenantId, config]
  );

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      // 1. Try real Firebase Email/Password auth
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const resp = await fetch('/api/auth/firebase-bridge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: cred.user.uid, email: cleanEmail, tenantId }),
        });
        const bridge = resp.ok ? await resp.json() : null;
        if (bridge?.token) setAdminToken(bridge.token);
        setAdminEmail(cleanEmail);
        setAuthMode('firebase');
        if (cred.user.emailVerified) {
          await ensureFirestoreTenantSeeded(cred.user.uid);
        }
        return { ok: true };
      } catch (fbErr: unknown) {
        const code = (fbErr as { code?: string })?.code || '';

        // Auto-provision first admin in Firebase if Email/Password is enabled and user doesn't exist yet
        if (code === 'auth/user-not-found') {
          try {
            const created = await createUserWithEmailAndPassword(auth, cleanEmail, password);
            const resp = await fetch('/api/auth/firebase-bridge', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ uid: created.user.uid, email: cleanEmail, tenantId }),
            });
            const bridge = resp.ok ? await resp.json() : null;
            if (bridge?.token) setAdminToken(bridge.token);
            setAdminEmail(cleanEmail);
            setAuthMode('firebase');
            return {
              ok: true,
              notice:
                'Conta criada no Firebase Authentication. Verifique o e-mail no Console do Firebase para gravação direta em nuvem.',
            };
          } catch {
            // fall through to server verification
          }
        }

        // 2. Fallback to secure scrypt server-verified admin session (handles dev/demo login seamlessly even if Firebase Email/Password provider isn't toggled on yet)
        try {
          const resp = await fetch('/api/auth/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, password, tenantId }),
          });
          if (resp.ok) {
            const data = await resp.json();
            setAdminToken(data.token);
            setAdminEmail(data.session.email);
            setAuthMode('server-session');
            return {
              ok: true,
              notice:
                code === 'auth/operation-not-allowed'
                  ? 'Sessão administrativa iniciada. Para habilitar login por e-mail/senha também no Firebase Console, ative o provedor E-mail/Senha em Authentication > Sign-in method.'
                  : undefined,
            };
          }
          const errBody = await resp.json().catch(() => ({}));
          return {
            ok: false,
            error: errBody.error || 'E-mail ou senha inválidos.',
          };
        } catch {
          return { ok: false, error: 'Erro ao conectar com o servidor de autenticação.' };
        }
      }
    },
    [tenantId, ensureFirestoreTenantSeeded]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email || '';
      const resp = await fetch('/api/auth/firebase-bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: cred.user.uid, email, tenantId }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setAdminToken(data.token);
      }
      setAdminEmail(email);
      setAuthMode('firebase');
      if (cred.user.emailVerified) {
        await ensureFirestoreTenantSeeded(cred.user.uid);
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Não foi possível autenticar com Google.',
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
      const updated: TenantSiteConfig = {
        ...config,
        ...next,
        tenantId,
        ownerUid: firebaseUser?.uid || config.ownerUid,
        updatedAt: new Date().toISOString(),
      };
      setConfig(updated);
      await syncServerBundle(adminToken, { config: updated });

      if (firebaseSyncActive && firebaseUser) {
        const pathStr = `tenants/${tenantId}`;
        try {
          await setDoc(doc(db, 'tenants', tenantId), {
            ...updated,
            ownerUid: firebaseUser.uid,
            createdAt: config.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, pathStr);
        }
      }
    },
    [config, tenantId, firebaseUser, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const saveProperty = useCallback(
    async (prop: Property) => {
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || prop.ownerUid || config.ownerUid;
      const clean: Property = {
        ...prop,
        tenantId,
        ownerUid,
        createdAt: prop.createdAt || now,
        updatedAt: now,
      };
      const exists = properties.some((p) => p.id === clean.id);
      const nextList = exists
        ? properties.map((p) => (p.id === clean.id ? clean : p))
        : [clean, ...properties];
      setProperties(nextList);
      await syncServerBundle(adminToken, { properties: nextList });

      if (firebaseSyncActive && firebaseUser) {
        const pathStr = `tenants/${tenantId}/properties/${clean.id}`;
        try {
          await setDoc(doc(db, 'tenants', tenantId, 'properties', clean.id), {
            ...clean,
            ownerUid: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, pathStr);
        }
      }
    },
    [properties, tenantId, firebaseUser, config.ownerUid, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const deleteProperty = useCallback(
    async (id: string) => {
      const nextList = properties.filter((p) => p.id !== id);
      setProperties(nextList);
      await syncServerBundle(adminToken, { properties: nextList });

      if (firebaseSyncActive) {
        const pathStr = `tenants/${tenantId}/properties/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', tenantId, 'properties', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, pathStr);
        }
      }
    },
    [properties, tenantId, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const saveDevelopment = useCallback(
    async (dev: Development) => {
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || dev.ownerUid || config.ownerUid;
      const clean: Development = {
        ...dev,
        tenantId,
        ownerUid,
        createdAt: dev.createdAt || now,
        updatedAt: now,
      };
      const exists = developments.some((d) => d.id === clean.id);
      const nextList = exists
        ? developments.map((d) => (d.id === clean.id ? clean : d))
        : [clean, ...developments];
      setDevelopments(nextList);
      await syncServerBundle(adminToken, { developments: nextList });

      if (firebaseSyncActive && firebaseUser) {
        const pathStr = `tenants/${tenantId}/developments/${clean.id}`;
        try {
          await setDoc(doc(db, 'tenants', tenantId, 'developments', clean.id), {
            ...clean,
            ownerUid: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, pathStr);
        }
      }
    },
    [developments, tenantId, firebaseUser, config.ownerUid, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const deleteDevelopment = useCallback(
    async (id: string) => {
      const nextList = developments.filter((d) => d.id !== id);
      setDevelopments(nextList);
      await syncServerBundle(adminToken, { developments: nextList });

      if (firebaseSyncActive) {
        const pathStr = `tenants/${tenantId}/developments/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', tenantId, 'developments', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, pathStr);
        }
      }
    },
    [developments, tenantId, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const saveLandingPage = useCallback(
    async (lp: LandingPage) => {
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || lp.ownerUid || config.ownerUid;
      const clean: LandingPage = {
        ...lp,
        tenantId,
        ownerUid,
        createdAt: lp.createdAt || now,
        updatedAt: now,
      };
      const exists = landingPages.some((l) => l.id === clean.id);
      const nextList = exists
        ? landingPages.map((l) => (l.id === clean.id ? clean : l))
        : [clean, ...landingPages];
      setLandingPages(nextList);
      await syncServerBundle(adminToken, { landingPages: nextList });

      if (firebaseSyncActive && firebaseUser) {
        const pathStr = `tenants/${tenantId}/landingPages/${clean.id}`;
        try {
          await setDoc(doc(db, 'tenants', tenantId, 'landingPages', clean.id), {
            ...clean,
            ownerUid: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, pathStr);
        }
      }
    },
    [landingPages, tenantId, firebaseUser, config.ownerUid, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const deleteLandingPage = useCallback(
    async (id: string) => {
      const nextList = landingPages.filter((l) => l.id !== id);
      setLandingPages(nextList);
      await syncServerBundle(adminToken, { landingPages: nextList });

      if (firebaseSyncActive) {
        const pathStr = `tenants/${tenantId}/landingPages/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', tenantId, 'landingPages', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, pathStr);
        }
      }
    },
    [landingPages, tenantId, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const saveTestimonial = useCallback(
    async (t: Testimonial) => {
      const now = new Date().toISOString();
      const ownerUid = firebaseUser?.uid || t.ownerUid || config.ownerUid;
      const clean: Testimonial = {
        ...t,
        tenantId,
        ownerUid,
        createdAt: t.createdAt || now,
        updatedAt: now,
      };
      const exists = testimonials.some((item) => item.id === clean.id);
      const nextList = exists
        ? testimonials.map((item) => (item.id === clean.id ? clean : item))
        : [clean, ...testimonials];
      setTestimonials(nextList);
      await syncServerBundle(adminToken, { testimonials: nextList });

      if (firebaseSyncActive && firebaseUser) {
        const pathStr = `tenants/${tenantId}/testimonials/${clean.id}`;
        try {
          await setDoc(doc(db, 'tenants', tenantId, 'testimonials', clean.id), {
            ...clean,
            ownerUid: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, pathStr);
        }
      }
    },
    [testimonials, tenantId, firebaseUser, config.ownerUid, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const deleteTestimonial = useCallback(
    async (id: string) => {
      const nextList = testimonials.filter((t) => t.id !== id);
      setTestimonials(nextList);
      await syncServerBundle(adminToken, { testimonials: nextList });

      if (firebaseSyncActive) {
        const pathStr = `tenants/${tenantId}/testimonials/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', tenantId, 'testimonials', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, pathStr);
        }
      }
    },
    [testimonials, tenantId, adminToken, firebaseSyncActive, syncServerBundle]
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
      const nextLeads = leads.map((l) =>
        l.id === id ? { ...l, status, updatedAt: new Date().toISOString() } : l
      );
      setLeads(nextLeads);
      await syncServerBundle(adminToken, { leads: nextLeads });

      if (firebaseSyncActive) {
        const pathStr = `tenants/${tenantId}/leads/${id}`;
        try {
          const target = nextLeads.find((l) => l.id === id);
          if (target) {
            await setDoc(
              doc(db, 'tenants', tenantId, 'leads', id),
              { status, updatedAt: serverTimestamp() },
              { merge: true }
            );
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, pathStr);
        }
      }
    },
    [leads, tenantId, adminToken, firebaseSyncActive, syncServerBundle]
  );

  const deleteLead = useCallback(
    async (id: string) => {
      const nextLeads = leads.filter((l) => l.id !== id);
      setLeads(nextLeads);
      await syncServerBundle(adminToken, { leads: nextLeads });

      if (firebaseSyncActive) {
        const pathStr = `tenants/${tenantId}/leads/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', tenantId, 'leads', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, pathStr);
        }
      }
    },
    [leads, tenantId, adminToken, firebaseSyncActive, syncServerBundle]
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
    ]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error('useTenant must be used within TenantProvider');
  return ctx;
}
