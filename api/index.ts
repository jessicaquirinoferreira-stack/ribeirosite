import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { get as getBlob, put } from '@vercel/blob';

const IS_PROD = process.env.NODE_ENV === 'production';
const IS_VERCEL = Boolean(process.env.VERCEL);

function resolveTokenSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const envSeed =
    process.env.ADMIN_PASSCODE ||
    process.env.GEMINI_API_KEY ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    '';
  if (envSeed) {
    return crypto
      .createHmac('sha256', envSeed)
      .update('celio-ribeiro-session-key-v1')
      .digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const TOKEN_SECRET = resolveTokenSecret();

// Persistent server-side scrypt admin credentials store
const ADMIN_AUTH_FILE = path.resolve('/tmp/celio-ribeiro-admin-auth.json');
const DEMO_ADMIN_EMAIL = (process.env.ADMIN_DEMO_EMAIL || 'admin@x.com').toLowerCase();
const DEMO_SALT = crypto.randomBytes(16).toString('hex');
const ENV_ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || '';
const DEV_FALLBACK_PASSCODE = !IS_PROD ? 'admin4321' : '';
const ENV_PASSCODE_HASH = ENV_ADMIN_PASSCODE
  ? crypto.scryptSync(ENV_ADMIN_PASSCODE, DEMO_SALT, 64)
  : null;
const DEV_FALLBACK_HASH = DEV_FALLBACK_PASSCODE
  ? crypto.scryptSync(DEV_FALLBACK_PASSCODE, DEMO_SALT, 64)
  : null;

interface StoredAdminCredential {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function deriveVaultKey(): Buffer {
  const seed =
    process.env.BLOB_READ_WRITE_TOKEN ||
    process.env.SESSION_SECRET ||
    process.env.ADMIN_PASSCODE ||
    TOKEN_SECRET;
  return crypto.createHash('sha256').update(`celio-ribeiro-vault-v1:${seed}`).digest();
}

function encryptVaultJson(data: unknown): string {
  const key = deriveVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    data: encrypted.toString('base64url'),
  });
}

function decryptVaultJson<T>(raw: string): T | null {
  try {
    const parsed = JSON.parse(raw) as { v?: number; iv?: string; tag?: string; data?: string };
    if (!parsed || parsed.v !== 1 || !parsed.iv || !parsed.tag || !parsed.data) return null;
    const key = deriveVaultKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(parsed.iv, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(parsed.tag, 'base64url'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'base64url')),
      decipher.final(),
    ]);
    return JSON.parse(dec.toString('utf8')) as T;
  } catch {
    return null;
  }
}

async function putBlobFlexible(
  pathname: string,
  body: string | Buffer,
  contentType: string,
  preferredAccess: 'public' | 'private',
  cacheControlMaxAge?: number
): Promise<{ url: string; pathname: string; access: 'public' | 'private' } | null> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return null;
  const order: ('public' | 'private')[] =
    preferredAccess === 'public' ? ['public', 'private'] : ['private', 'public'];

  for (const access of order) {
    try {
      const res = await withTimeout(
        put(pathname, body, {
          access,
          allowOverwrite: true,
          contentType,
          ...(typeof cacheControlMaxAge === 'number' ? { cacheControlMaxAge } : {}),
          token,
        }),
        3500,
        null
      );
      if (res?.url) {
        return { url: res.url, pathname: res.pathname, access };
      }
    } catch {
      // Try alternate store access mode
    }
  }
  return null;
}

async function getBlobFlexibleText(
  pathname: string,
  preferredAccess: 'public' | 'private'
): Promise<string | null> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return null;
  const order: ('public' | 'private')[] =
    preferredAccess === 'public' ? ['public', 'private'] : ['private', 'public'];

  for (const access of order) {
    try {
      const res = await withTimeout(
        getBlob(pathname, {
          access,
          useCache: false,
          token,
        }),
        2500,
        null
      );
      if (res && res.statusCode === 200 && res.stream) {
        const text = await withTimeout(new Response(res.stream).text(), 2500, '');
        if (text) return text;
      }
    } catch {
      // Try alternate store access mode
    }
  }
  return null;
}

async function readAdminCredentialAsync(): Promise<StoredAdminCredential | null> {
  const local = readAdminCredential();
  if (local) return local;

  if (IS_VERCEL && process.env.BLOB_READ_WRITE_TOKEN) {
    const encryptedText = await getBlobFlexibleText('system/admin-vault.json', 'private');
    if (encryptedText) {
      const decrypted = decryptVaultJson<StoredAdminCredential>(encryptedText);
      if (decrypted?.email && decrypted?.salt && decrypted?.hash) {
        fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(decrypted, null, 2), 'utf8');
        return decrypted;
      }
    }

    const legacyText = await getBlobFlexibleText('system/admin-auth.json', 'private');
    if (legacyText) {
      try {
        const parsed = JSON.parse(legacyText) as StoredAdminCredential;
        if (parsed?.email && parsed?.salt && parsed?.hash) {
          fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(parsed, null, 2), 'utf8');
          return parsed;
        }
      } catch {
        // ignore invalid legacy JSON
      }
    }
  }
  return null;
}

function readAdminCredential(): StoredAdminCredential | null {
  try {
    if (fs.existsSync(ADMIN_AUTH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as StoredAdminCredential;
      if (
        parsed &&
        typeof parsed.email === 'string' &&
        typeof parsed.salt === 'string' &&
        typeof parsed.hash === 'string'
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted credential file
  }
  return null;
}

async function writeAdminCredentialAsync(email: string, password: string): Promise<StoredAdminCredential> {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  const record: StoredAdminCredential = {
    email: email.trim().toLowerCase(),
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), 'utf8');

  if (IS_VERCEL && process.env.BLOB_READ_WRITE_TOKEN) {
    await putBlobFlexible(
      'system/admin-vault.json',
      encryptVaultJson(record),
      'application/json',
      'private',
      0
    );
  }
  return record;
}

function verifyScryptHex(password: string, salt: string, expectedHex: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

async function verifyAdminPasswordAsync(
  email: string,
  password: string
): Promise<{ ok: boolean; reason?: 'setup_required' | 'invalid' }> {
  const cleanEmail = email.trim().toLowerCase();
  const stored = await readAdminCredentialAsync();

  // 1. Configured process.env.ADMIN_PASSCODE always takes precedence when set
  if (ENV_PASSCODE_HASH && ENV_ADMIN_PASSCODE) {
    const allowedEmails = new Set<string>([DEMO_ADMIN_EMAIL, 'jonasweb2rj@gmail.com']);
    if (stored?.email) allowedEmails.add(stored.email.toLowerCase());
    if (!allowedEmails.has(cleanEmail)) return { ok: false, reason: 'invalid' };
    const candidate = crypto.scryptSync(password, DEMO_SALT, 64);
    const match =
      candidate.length === ENV_PASSCODE_HASH.length &&
      crypto.timingSafeEqual(candidate, ENV_PASSCODE_HASH);
    return match ? { ok: true } : { ok: false, reason: 'invalid' };
  }

  // 2. Stored custom admin credential (created via first-run setup or password change)
  if (stored) {
    if (cleanEmail !== stored.email.toLowerCase()) {
      return { ok: false, reason: 'invalid' };
    }
    return verifyScryptHex(password, stored.salt, stored.hash)
      ? { ok: true }
      : { ok: false, reason: 'invalid' };
  }

  // 3. Dev/Preview demo fallback (before user sets custom password)
  if (DEV_FALLBACK_HASH && DEV_FALLBACK_PASSCODE) {
    if (cleanEmail !== DEMO_ADMIN_EMAIL) return { ok: false, reason: 'invalid' };
    const candidate = crypto.scryptSync(password, DEMO_SALT, 64);
    const match =
      candidate.length === DEV_FALLBACK_HASH.length &&
      crypto.timingSafeEqual(candidate, DEV_FALLBACK_HASH);
    return match ? { ok: true } : { ok: false, reason: 'invalid' };
  }

  return { ok: false, reason: 'setup_required' };
}

interface SessionPayload {
  sub: string;
  email: string;
  tenantId: string;
  role: 'super-admin' | 'tenant-admin';
  authProvider?: 'password' | 'firebase';
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

let cachedFirebaseApiKey: string | null = null;
function getFirebaseWebApiKey(): string | null {
  if (cachedFirebaseApiKey) return cachedFirebaseApiKey;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      if (parsed.apiKey) {
        cachedFirebaseApiKey = parsed.apiKey;
        return cachedFirebaseApiKey;
      }
    }
  } catch {
    // ignore missing config
  }
  return null;
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey || !idToken) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: { localId?: string; email?: string; emailVerified?: boolean }[];
    };
    const u = data.users?.[0];
    if (!u?.localId || !u?.email) return null;
    return {
      uid: u.localId,
      email: u.email.toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no ambiente do servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Safe upload confinement directory (local / preview fallback when BLOB_READ_WRITE_TOKEN is unset)
const UPLOAD_DIR = path.resolve('/tmp/celio-ribeiro-uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const STORE_FILE = path.resolve('/tmp/celio-ribeiro-tenants.json');

interface TenantStoreBundle {
  config: Record<string, unknown>;
  properties: Record<string, unknown>[];
  developments: Record<string, unknown>[];
  landingPages: Record<string, unknown>[];
  testimonials: Record<string, unknown>[];
  leads: Record<string, unknown>[];
}

function readStore(): Record<string, TenantStoreBundle> {
  try {
    if (fs.existsSync(STORE_FILE)) {
      return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    }
  } catch {
    // ignore corrupted cache
  }
  return {};
}

function writeStore(store: Record<string, TenantStoreBundle>): void {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function buildPublicSnapshot(bundle: TenantStoreBundle) {
  return {
    config: bundle.config,
    properties: (bundle.properties || []).filter((p) => p.status === 'publicado'),
    developments: (bundle.developments || []).filter((d) => d.published === true),
    landingPages: (bundle.landingPages || []).filter((l) => l.published === true),
    testimonials: (bundle.testimonials || []).filter((t) => t.published === true),
  };
}

async function syncPublicSnapshotToBlob(tenantId: string, bundle: TenantStoreBundle): Promise<boolean> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false;
  const snapshot = buildPublicSnapshot(bundle);
  const res = await putBlobFlexible(
    `tenants/${tenantId}/public-snapshot.json`,
    JSON.stringify(snapshot),
    'application/json',
    'public',
    0
  );
  return Boolean(res);
}

async function readPublicSnapshotFromBlob(tenantId: string): Promise<ReturnType<typeof buildPublicSnapshot> | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  const text = await getBlobFlexibleText(`tenants/${tenantId}/public-snapshot.json`, 'public');
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as ReturnType<typeof buildPublicSnapshot>;
    if (parsed && typeof parsed === 'object' && parsed.config) {
      return parsed;
    }
  } catch {
    // ignore malformed snapshot
  }
  return null;
}

async function syncPrivateBundleToBlob(tenantId: string, bundle: TenantStoreBundle): Promise<boolean> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false;
  // Encrypt full bundle (drafts + leads PII) with AES-256-GCM so it stays protected on any Blob store type
  const res = await putBlobFlexible(
    `tenants/${tenantId}/vault-bundle.json`,
    encryptVaultJson(bundle),
    'application/json',
    'private',
    0
  );
  return Boolean(res);
}

async function readPrivateBundleFromBlob(tenantId: string): Promise<TenantStoreBundle | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;

  const vaultText = await getBlobFlexibleText(`tenants/${tenantId}/vault-bundle.json`, 'private');
  if (vaultText) {
    const decrypted = decryptVaultJson<TenantStoreBundle>(vaultText);
    if (decrypted && typeof decrypted === 'object' && decrypted.config) {
      return decrypted;
    }
  }

  const legacyText = await getBlobFlexibleText(`tenants/${tenantId}/private-bundle.json`, 'private');
  if (legacyText) {
    try {
      const parsed = JSON.parse(legacyText) as TenantStoreBundle;
      if (parsed && typeof parsed === 'object' && parsed.config) {
        return parsed;
      }
    } catch {
      // ignore invalid legacy JSON
    }
  }
  return null;
}

function getBundleUpdatedAtMs(bundle?: { config?: Record<string, unknown> } | null): number {
  const raw = bundle?.config?.updatedAt;
  if (typeof raw !== 'string') return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{2,128}$/;

interface AuthedRequest extends Request {
  adminSession?: SessionPayload;
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Sessão expirada ou inválida.' });
    return;
  }
  req.adminSession = session;
  next();
}

function assertTenantAccess(session: SessionPayload, tenantId: string): boolean {
  if (!VALID_ID_RE.test(tenantId)) return false;
  if (session.role === 'super-admin') return true;
  return session.tenantId === tenantId;
}

function isAllowedVercelBlobUrl(rawUrl: string): URL | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (
      host.endsWith('.public.blob.vercel-storage.com') ||
      host.endsWith('.blob.vercel-storage.com')
    ) {
      return u;
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveAssetToBase64(
  urlOrPath: string,
  reqHost?: string
): Promise<{ data: string; mimeType: string } | null> {
  if (urlOrPath.startsWith('data:image/')) {
    const match = urlOrPath.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return null;
    return { mimeType: match[1], data: match[2] };
  }

  if (urlOrPath.startsWith('/src/assets/images/')) {
    const fileName = path.basename(urlOrPath);
    if (!/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(fileName)) return null;

    const candidateRoots = [
      path.resolve(process.cwd(), 'src/assets/images'),
      path.resolve(process.cwd(), 'dist/src/assets/images'),
    ];
    for (const assetsRoot of candidateRoots) {
      const resolved = path.resolve(assetsRoot, fileName);
      if (resolved.startsWith(assetsRoot + path.sep) && fs.existsSync(resolved)) {
        const ext = path.extname(resolved).toLowerCase();
        const mimeType =
          ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        return { mimeType, data: fs.readFileSync(resolved).toString('base64') };
      }
    }

    // In Vercel Serverless Functions, static dist assets live on the CDN host
    const safeVercelHost =
      process.env.VERCEL_URL ||
      (reqHost && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(reqHost) && !/^(localhost|127\.0\.0\.1|10\.|192\.168\.|169\.254\.)/.test(reqHost)
        ? reqHost
        : '');
    if (safeVercelHost) {
      try {
        const resp = await fetch(`https://${safeVercelHost}/src/assets/images/${encodeURIComponent(fileName)}`);
        if (resp.ok) {
          const buf = Buffer.from(await resp.arrayBuffer());
          const contentType = resp.headers.get('content-type') || 'image/jpeg';
          return { mimeType: contentType.split(';')[0], data: buf.toString('base64') };
        }
      } catch {
        // ignore fetch failure
      }
    }
    return null;
  }

  if (urlOrPath.startsWith('/api/media/')) {
    const fileName = path.basename(urlOrPath);
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(fileName)) return null;
    const resolved = path.resolve(UPLOAD_DIR, fileName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      return null;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { mimeType, data: fs.readFileSync(resolved).toString('base64') };
  }

  // Strictly allowlisted Vercel Blob HTTPS media URLs (prevents SSRF)
  const blobUrl = isAllowedVercelBlobUrl(urlOrPath);
  if (blobUrl) {
    try {
      const resp = await fetch(blobUrl.toString());
      if (!resp.ok) return null;
      const contentType = resp.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) return null;
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length > 12 * 1024 * 1024) return null;
      return { mimeType: contentType.split(';')[0], data: buf.toString('base64') };
    } catch {
      return null;
    }
  }

  return null;
}

export function createApiApp() {
  const app = express();

  const defaultJson = express.json({ limit: '15mb' });
  const backupJson = express.json({ limit: '60mb' });
  app.use((req, res, next) => {
    // Serverless runtimes (e.g. @vercel/node) may pre-parse req.body or end the stream before Express runs
    if (typeof req.body === 'string' && req.body.trim().startsWith('{')) {
      try {
        req.body = JSON.parse(req.body);
      } catch {
        // let express/route reject invalid JSON
      }
    }
    if (
      req.body !== undefined &&
      req.body !== null &&
      typeof req.body === 'object' &&
      !Buffer.isBuffer(req.body)
    ) {
      next();
      return;
    }
    if (req.readableEnded || req.complete) {
      req.body = req.body ?? {};
      next();
      return;
    }
    if (req.path === '/api/backup/import' || req.path === '/api/backup/export') {
      backupJson(req, res, next);
    } else {
      defaultJson(req, res, next);
    }
  });

  // Health & Deployment Readiness Diagnostics (booleans only, never exposes secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      envPasscodeConfigured: Boolean(ENV_ADMIN_PASSCODE),
      sessionSecretConfigured: Boolean(process.env.SESSION_SECRET),
      isVercel: IS_VERCEL,
    });
  });

  // 1. Admin Authentication (Scrypt Persistent Store + First-Run Setup + Password Change + Firebase Bridge)
  app.get('/api/auth/status', async (_req, res) => {
    const stored = await readAdminCredentialAsync();
    const envActive = Boolean(ENV_ADMIN_PASSCODE);
    const hasCustomAdmin = Boolean(stored);
    const setupRequired = !envActive && !hasCustomAdmin && IS_PROD;
    res.json({
      hasCustomAdmin,
      envPasscodeActive: envActive,
      setupRequired,
      canClaimFirstAdmin: !envActive && !hasCustomAdmin,
      isDevPreview: !IS_PROD,
      isVercel: IS_VERCEL,
    });
  });

  app.post('/api/auth/setup-admin', async (req, res) => {
    if (ENV_ADMIN_PASSCODE) {
      res.status(409).json({
        error: 'A senha administrativa está configurada via variável de ambiente ADMIN_PASSCODE.',
      });
      return;
    }
    if (await readAdminCredentialAsync()) {
      res.status(409).json({
        error: 'Já existe um administrador configurado. Faça login para acessar ou alterar a senha.',
      });
      return;
    }

    const { email, password, tenantId } = req.body || {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const saved = await writeAdminCredentialAsync(email, password);
    const targetTenant =
      typeof tenantId === 'string' && VALID_ID_RE.test(tenantId) ? tenantId : 'celio-ribeiro';
    const session: SessionPayload = {
      sub: 'admin-celio-ribeiro',
      email: saved.email,
      tenantId: targetTenant,
      role: 'super-admin',
      authProvider: 'password',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(session);
    res.status(201).json({ token, session });
  });

  app.post('/api/auth/admin-login', async (req, res) => {
    const { email, password, tenantId } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
      return;
    }
    const check = await verifyAdminPasswordAsync(email, password);
    if (!check.ok) {
      if (check.reason === 'setup_required') {
        res.status(401).json({
          code: 'SETUP_REQUIRED',
          error: 'Defina o e-mail e a senha do primeiro acesso administrativo.',
        });
        return;
      }
      res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        error: 'E-mail ou senha inválidos para acesso administrativo.',
      });
      return;
    }
    const targetTenant =
      typeof tenantId === 'string' && VALID_ID_RE.test(tenantId) ? tenantId : 'celio-ribeiro';
    const session: SessionPayload = {
      sub: 'admin-celio-ribeiro',
      email: email.trim().toLowerCase(),
      tenantId: targetTenant,
      role: 'super-admin',
      authProvider: 'password',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(session);
    res.json({ token, session });
  });

  app.post('/api/auth/change-password', requireAdminAuth, async (req: AuthedRequest, res) => {
    if (ENV_ADMIN_PASSCODE) {
      res.status(400).json({
        error:
          'A senha está fixada pela variável de ambiente ADMIN_PASSCODE no servidor. Remova ou atualize ADMIN_PASSCODE nas configurações da hospedagem.',
      });
      return;
    }

    const { currentPassword, newEmail, newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha deve ter entre 6 e 128 caracteres.' });
      return;
    }

    const targetEmail =
      typeof newEmail === 'string' && newEmail.trim()
        ? newEmail.trim().toLowerCase()
        : req.adminSession!.email.toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      res.status(400).json({ error: 'Informe um e-mail válido para o administrador.' });
      return;
    }

    const existingCred = await readAdminCredentialAsync();
    const loggedViaFirebase = req.adminSession!.authProvider === 'firebase';

    if (existingCred) {
      if (typeof currentPassword !== 'string' || !currentPassword) {
        res.status(400).json({ error: 'Informe a senha atual para confirmar a alteração.' });
        return;
      }
      if (!verifyScryptHex(currentPassword, existingCred.salt, existingCred.hash)) {
        res.status(401).json({ error: 'A senha atual informada está incorreta.' });
        return;
      }
    } else if (!loggedViaFirebase && DEV_FALLBACK_PASSCODE) {
      if (typeof currentPassword !== 'string' || currentPassword !== DEV_FALLBACK_PASSCODE) {
        res.status(401).json({ error: 'A senha atual informada está incorreta.' });
        return;
      }
    }

    const saved = await writeAdminCredentialAsync(targetEmail, newPassword);
    const updatedSession: SessionPayload = {
      ...req.adminSession!,
      email: saved.email,
      authProvider: 'password',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(updatedSession);
    res.json({ ok: true, token, session: updatedSession, email: saved.email });
  });

  app.post('/api/auth/firebase-bridge', async (req, res) => {
    const { idToken, tenantId } = req.body || {};
    if (typeof idToken !== 'string' || !idToken.trim()) {
      res.status(400).json({ error: 'Token de autenticação ausente.' });
      return;
    }

    const verified = await verifyFirebaseIdToken(idToken.trim());
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Token Firebase inválido ou e-mail não verificado.' });
      return;
    }

    const targetTenant =
      typeof tenantId === 'string' && VALID_ID_RE.test(tenantId) ? tenantId : 'celio-ribeiro';
    const session: SessionPayload = {
      sub: verified.uid,
      email: verified.email,
      tenantId: targetTenant,
      role: verified.email === 'jonasweb2rj@gmail.com' ? 'super-admin' : 'tenant-admin',
      authProvider: 'firebase',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(session);
    res.json({ token, session });
  });

  app.get('/api/auth/session', requireAdminAuth, (req: AuthedRequest, res) => {
    res.json({ session: req.adminSession });
  });

  // 2. Secure Media Upload (Vercel Blob + Local Safe Fallback)
  app.post('/api/blob/upload', requireAdminAuth, async (req: AuthedRequest, res) => {
    try {
      const { filename, contentType, base64Data, tenantId } = req.body || {};
      const activeTenant =
        typeof tenantId === 'string' && VALID_ID_RE.test(tenantId)
          ? tenantId
          : req.adminSession!.tenantId;

      if (!assertTenantAccess(req.adminSession!, activeTenant)) {
        res.status(403).json({ error: 'Acesso negado para este tenant.' });
        return;
      }

      const allowedTypes: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'video/mp4': 'mp4',
      };

      if (typeof contentType !== 'string' || !allowedTypes[contentType]) {
        res.status(400).json({ error: 'Formato não suportado. Use JPG, PNG, WebP ou MP4.' });
        return;
      }
      if (typeof base64Data !== 'string' || !base64Data.length) {
        res.status(400).json({ error: 'Conteúdo do arquivo ausente.' });
        return;
      }

      const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length > 12 * 1024 * 1024) {
        res.status(413).json({ error: 'Arquivo excede o limite de 12MB.' });
        return;
      }

      const ext = allowedTypes[contentType];
      const safeStem = String(filename || 'midia')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 40);
      const uniqueName = `${activeTenant}-${safeStem}-${Date.now()}.${ext}`;

      if (process.env.BLOB_READ_WRITE_TOKEN) {
        const blobPath = `tenants/${activeTenant}/${uniqueName}`;
        const uploaded = await putBlobFlexible(blobPath, buffer, contentType, 'public', 31536000);
        if (!uploaded) {
          res.status(500).json({ error: 'Não foi possível gravar a mídia no Vercel Blob.' });
          return;
        }
        const finalUrl =
          uploaded.access === 'private'
            ? `/api/media/blob?path=${encodeURIComponent(blobPath)}`
            : uploaded.url;
        res.json({ url: finalUrl, pathname: uploaded.pathname, provider: 'vercel-blob' });
        return;
      }

      if (IS_VERCEL) {
        res.status(503).json({
          error:
            'Configure a variável BLOB_READ_WRITE_TOKEN na Vercel (Storage > Blob) para salvar imagens e vídeos permanentemente.',
        });
        return;
      }

      const targetPath = path.resolve(UPLOAD_DIR, uniqueName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Caminho de arquivo inválido.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      res.json({
        url: `/api/media/${uniqueName}`,
        pathname: uniqueName,
        provider: 'preview-storage',
      });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Falha ao processar upload de mídia.' });
    }
  });

  app.get('/api/media/blob', async (req, res) => {
    const blobPath = typeof req.query.path === 'string' ? req.query.path : '';
    if (
      !process.env.BLOB_READ_WRITE_TOKEN ||
      !/^(?:tenants|migrated)\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)?\.(jpg|jpeg|png|webp|mp4)$/.test(
        blobPath
      )
    ) {
      res.status(400).send('Invalid media path');
      return;
    }
    try {
      const result = await getBlob(blobPath, {
        access: 'private',
        useCache: true,
        token: process.env.BLOB_READ_WRITE_TOKEN,
      });
      if (!result || result.statusCode !== 200 || !result.stream) {
        res.status(404).send('Not found');
        return;
      }
      const buf = Buffer.from(await new Response(result.stream).arrayBuffer());
      res.setHeader('Content-Type', result.blob.contentType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.send(buf);
    } catch {
      res.status(404).send('Not found');
    }
  });

  app.get('/api/media/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp4)$/.test(filename)) {
      res.status(400).send('Invalid file name');
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.sendFile(resolved);
  });

  // 3. Multi-Tenant Preview State & Leads Routes
  app.get('/api/tenant/:tenantId/public', async (req, res) => {
    const { tenantId } = req.params;
    if (!VALID_ID_RE.test(tenantId)) {
      res.status(400).json({ error: 'Tenant inválido.' });
      return;
    }
    const store = readStore();
    const localBundle = store[tenantId];
    const localMs = getBundleUpdatedAtMs(localBundle);

    if (IS_VERCEL && process.env.BLOB_READ_WRITE_TOKEN) {
      const blobSnapshot = await readPublicSnapshotFromBlob(tenantId);
      const blobMs = getBundleUpdatedAtMs(blobSnapshot);
      if (blobSnapshot && (!localBundle || blobMs >= localMs)) {
        res.json({ exists: true, ...blobSnapshot });
        return;
      }
    }

    if (localBundle) {
      res.json({ exists: true, ...buildPublicSnapshot(localBundle) });
      return;
    }

    const blobSnapshot = await readPublicSnapshotFromBlob(tenantId);
    if (blobSnapshot) {
      res.json({ exists: true, ...blobSnapshot });
      return;
    }
    res.json({ exists: false });
  });

  app.get('/api/tenant/:tenantId/admin-bundle', requireAdminAuth, async (req: AuthedRequest, res) => {
    const { tenantId } = req.params;
    if (!assertTenantAccess(req.adminSession!, tenantId)) {
      res.status(403).json({ error: 'Isolamento multi-tenant: acesso negado.' });
      return;
    }
    const store = readStore();
    let bundle = store[tenantId];
    const localMs = getBundleUpdatedAtMs(bundle);

    if (process.env.BLOB_READ_WRITE_TOKEN && (IS_VERCEL || !bundle)) {
      const privateBlob = await readPrivateBundleFromBlob(tenantId);
      const blobMs = getBundleUpdatedAtMs(privateBlob);
      if (privateBlob && (!bundle || blobMs >= localMs)) {
        bundle = privateBlob;
        store[tenantId] = bundle;
        writeStore(store);
      } else if (!bundle) {
        const publicBlob = await readPublicSnapshotFromBlob(tenantId);
        if (publicBlob) {
          bundle = {
            ...publicBlob,
            leads: [],
          };
        }
      }
    }

    if (!bundle) {
      res.json({ exists: false });
      return;
    }
    res.json({ exists: true, ...bundle });
  });

  app.put('/api/tenant/:tenantId/admin-bundle', requireAdminAuth, async (req: AuthedRequest, res) => {
    const { tenantId } = req.params;
    if (!assertTenantAccess(req.adminSession!, tenantId)) {
      res.status(403).json({ error: 'Isolamento multi-tenant: acesso negado.' });
      return;
    }
    const store = readStore();
    const existingBundle = store[tenantId] || {
      config: {},
      properties: [],
      developments: [],
      landingPages: [],
      testimonials: [],
      leads: [],
    };
    const body = req.body || {};
    const rawConfig =
      body.config && typeof body.config === 'object' ? { ...body.config } : { ...existingBundle.config };
    rawConfig.tenantId = tenantId;
    rawConfig.updatedAt = new Date().toISOString();

    const nextBundle: TenantStoreBundle = {
      config: rawConfig,
      properties: Array.isArray(body.properties) ? body.properties : existingBundle.properties,
      developments: Array.isArray(body.developments) ? body.developments : existingBundle.developments,
      landingPages: Array.isArray(body.landingPages) ? body.landingPages : existingBundle.landingPages,
      testimonials: Array.isArray(body.testimonials) ? body.testimonials : existingBundle.testimonials,
      leads: Array.isArray(body.leads) ? body.leads : existingBundle.leads,
    };
    store[tenantId] = nextBundle;
    writeStore(store);

    const [publicSynced, privateSynced] = await Promise.all([
      syncPublicSnapshotToBlob(tenantId, nextBundle),
      syncPrivateBundleToBlob(tenantId, nextBundle),
    ]);

    res.json({
      ok: true,
      tenantId,
      blobSynced: Boolean(publicSynced || privateSynced),
      updatedAt: rawConfig.updatedAt,
    });
  });

  // Full Site Backup Export (All tenants or active tenant + embedded uploaded media files)
  app.post('/api/backup/export', requireAdminAuth, (req: AuthedRequest, res) => {
    try {
      const { activeTenantId, clientBundle, scope } = req.body || {};
      const store = readStore();
      const targetTenant =
        typeof activeTenantId === 'string' && VALID_ID_RE.test(activeTenantId)
          ? activeTenantId
          : req.adminSession!.tenantId;

      if (!assertTenantAccess(req.adminSession!, targetTenant)) {
        res.status(403).json({ error: 'Acesso negado para este tenant.' });
        return;
      }

      const mergedTenants: Record<string, TenantStoreBundle> =
        scope === 'tenant' ? {} : { ...store };

      if (clientBundle && typeof clientBundle === 'object') {
        const b = clientBundle as Partial<TenantStoreBundle>;
        mergedTenants[targetTenant] = {
          config:
            (b.config && typeof b.config === 'object' ? b.config : store[targetTenant]?.config) ||
            {},
          properties: Array.isArray(b.properties)
            ? b.properties
            : store[targetTenant]?.properties || [],
          developments: Array.isArray(b.developments)
            ? b.developments
            : store[targetTenant]?.developments || [],
          landingPages: Array.isArray(b.landingPages)
            ? b.landingPages
            : store[targetTenant]?.landingPages || [],
          testimonials: Array.isArray(b.testimonials)
            ? b.testimonials
            : store[targetTenant]?.testimonials || [],
          leads: Array.isArray(b.leads) ? b.leads : store[targetTenant]?.leads || [],
        };
      } else if (store[targetTenant]) {
        mergedTenants[targetTenant] = store[targetTenant];
      }

      const mediaAssets: { filename: string; contentType: string; base64: string }[] = [];
      const mimeByExt: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.mp4': 'video/mp4',
      };

      const rawSerialized = JSON.stringify(mergedTenants);
      const referencedMedia = new Set<string>();
      const matches = rawSerialized.matchAll(
        /\/api\/media\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp|mp4))/g
      );
      for (const m of matches) {
        referencedMedia.add(m[1]);
      }

      if (fs.existsSync(UPLOAD_DIR)) {
        const tenantPrefixes = Object.keys(mergedTenants).map((id) => `${id}-`);
        for (const f of fs.readdirSync(UPLOAD_DIR)) {
          if (tenantPrefixes.some((p) => f.startsWith(p))) {
            referencedMedia.add(f);
          }
        }
      }

      let totalMediaBytes = 0;
      for (const fileName of referencedMedia) {
        if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp4)$/.test(fileName)) continue;
        const resolved = path.resolve(UPLOAD_DIR, fileName);
        if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) continue;
        const stat = fs.statSync(resolved);
        if (totalMediaBytes + stat.size > 40 * 1024 * 1024) continue;
        totalMediaBytes += stat.size;
        const ext = path.extname(fileName).toLowerCase();
        mediaAssets.push({
          filename: fileName,
          contentType: mimeByExt[ext] || 'application/octet-stream',
          base64: fs.readFileSync(resolved).toString('base64'),
        });
      }

      res.json({
        format: 'celio-ribeiro-site-backup',
        version: 2,
        exportedAt: new Date().toISOString(),
        activeTenantId: targetTenant,
        tenants: mergedTenants,
        mediaAssets,
      });
    } catch (err) {
      console.error('Backup export error:', err);
      res.status(500).json({ error: 'Falha ao gerar pacote de backup do site.' });
    }
  });

  // Full Site Backup Import / Migration Restore (auto-promotes embedded media to Vercel Blob when configured)
  app.post('/api/backup/import', requireAdminAuth, async (req: AuthedRequest, res) => {
    try {
      const payload = req.body?.backup;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Arquivo de backup inválido ou vazio.' });
        return;
      }

      const incomingTenants: Record<string, TenantStoreBundle> = {};

      if (
        payload.tenants &&
        typeof payload.tenants === 'object' &&
        !Array.isArray(payload.tenants)
      ) {
        for (const [tid, bundle] of Object.entries(
          payload.tenants as Record<string, unknown>
        )) {
          if (!VALID_ID_RE.test(tid) || !bundle || typeof bundle !== 'object') continue;
          if (!assertTenantAccess(req.adminSession!, tid)) continue;
          const b = bundle as Partial<TenantStoreBundle>;
          incomingTenants[tid] = {
            config:
              b.config && typeof b.config === 'object'
                ? { ...b.config, tenantId: tid }
                : { tenantId: tid },
            properties: Array.isArray(b.properties) ? b.properties : [],
            developments: Array.isArray(b.developments) ? b.developments : [],
            landingPages: Array.isArray(b.landingPages) ? b.landingPages : [],
            testimonials: Array.isArray(b.testimonials) ? b.testimonials : [],
            leads: Array.isArray(b.leads) ? b.leads : [],
          };
        }
      } else if (typeof payload.tenantId === 'string' && VALID_ID_RE.test(payload.tenantId)) {
        const tid = payload.tenantId;
        if (!assertTenantAccess(req.adminSession!, tid)) {
          res.status(403).json({ error: 'Acesso negado para restaurar este tenant.' });
          return;
        }
        incomingTenants[tid] = {
          config:
            payload.config && typeof payload.config === 'object'
              ? { ...payload.config, tenantId: tid }
              : { tenantId: tid },
          properties: Array.isArray(payload.properties) ? payload.properties : [],
          developments: Array.isArray(payload.developments) ? payload.developments : [],
          landingPages: Array.isArray(payload.landingPages) ? payload.landingPages : [],
          testimonials: Array.isArray(payload.testimonials) ? payload.testimonials : [],
          leads: Array.isArray(payload.leads) ? payload.leads : [],
        };
      }

      const restoredIds = Object.keys(incomingTenants);
      if (restoredIds.length === 0) {
        res.status(400).json({
          error: 'Nenhum workspace válido encontrado neste arquivo de backup.',
        });
        return;
      }

      let mediaRestoredCount = 0;
      const blobRewrites: Record<string, string> = {};
      const mimeByExt: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.mp4': 'video/mp4',
      };

      if (Array.isArray(payload.mediaAssets)) {
        for (const item of payload.mediaAssets as {
          filename?: string;
          contentType?: string;
          base64?: string;
        }[]) {
          if (typeof item?.filename !== 'string' || typeof item?.base64 !== 'string') continue;
          const safeName = path.basename(item.filename);
          if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp4)$/.test(safeName)) continue;
          const buf = Buffer.from(item.base64, 'base64');
          if (buf.length === 0 || buf.length > 12 * 1024 * 1024) continue;

          if (process.env.BLOB_READ_WRITE_TOKEN) {
            const ext = path.extname(safeName).toLowerCase();
            const contentType = item.contentType || mimeByExt[ext] || 'image/jpeg';
            const blobPath = `migrated/${safeName}`;
            const uploaded = await putBlobFlexible(blobPath, buf, contentType, 'public', 31536000);
            if (uploaded) {
              blobRewrites[`/api/media/${safeName}`] =
                uploaded.access === 'private'
                  ? `/api/media/blob?path=${encodeURIComponent(blobPath)}`
                  : uploaded.url;
              mediaRestoredCount += 1;
            }
          } else {
            const targetPath = path.resolve(UPLOAD_DIR, safeName);
            if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) continue;
            fs.writeFileSync(targetPath, buf);
            mediaRestoredCount += 1;
          }
        }
      }

      // Rewrite /api/media/* URLs to permanent Vercel Blob URLs when migrated to Vercel
      const finalTenants: Record<string, TenantStoreBundle> =
        Object.keys(blobRewrites).length > 0
          ? (JSON.parse(
              Object.entries(blobRewrites).reduce(
                (acc, [oldUrl, newUrl]) => acc.split(oldUrl).join(newUrl),
                JSON.stringify(incomingTenants)
              )
            ) as Record<string, TenantStoreBundle>)
          : incomingTenants;

      const store = readStore();
      for (const tid of restoredIds) {
        store[tid] = finalTenants[tid];
      }
      writeStore(store);

      await Promise.all(
        restoredIds.flatMap((tid) => [
          syncPublicSnapshotToBlob(tid, finalTenants[tid]),
          syncPrivateBundleToBlob(tid, finalTenants[tid]),
        ])
      );

      const primaryId =
        typeof payload.activeTenantId === 'string' && finalTenants[payload.activeTenantId]
          ? payload.activeTenantId
          : restoredIds[0];

      res.json({
        ok: true,
        activeTenantId: primaryId,
        restoredTenants: restoredIds,
        restoredBundle: finalTenants[primaryId],
        mediaRestoredCount,
      });
    } catch (err) {
      console.error('Backup import error:', err);
      res.status(500).json({ error: 'Falha ao importar backup do site.' });
    }
  });

  // Public Lead Submission (PII isolated: never returned publicly)
  app.post('/api/tenant/:tenantId/leads', (req, res) => {
    const { tenantId } = req.params;
    if (!VALID_ID_RE.test(tenantId)) {
      res.status(400).json({ error: 'Tenant inválido.' });
      return;
    }
    const { name, phone, email, message, source, propertyId, propertyTitle, lgpdConsent } =
      req.body || {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Informe um nome válido.' });
      return;
    }
    if (typeof phone !== 'string' || phone.trim().length < 6 || phone.length > 40) {
      res.status(400).json({ error: 'Informe um telefone ou WhatsApp válido.' });
      return;
    }
    if (lgpdConsent !== true) {
      res.status(400).json({ error: 'O consentimento LGPD é obrigatório.' });
      return;
    }

    const store = readStore();
    const bundle: TenantStoreBundle = store[tenantId] || {
      config: { tenantId },
      properties: [],
      developments: [],
      landingPages: [],
      testimonials: [],
      leads: [],
    };

    const now = new Date().toISOString();
    const lead = {
      id: `lead_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      tenantId,
      tenantOwnerUid: String((bundle.config as { ownerUid?: string })?.ownerUid || 'tenant-owner'),
      name: name.trim(),
      phone: phone.trim(),
      email: typeof email === 'string' ? email.trim().slice(0, 140) : '',
      message: typeof message === 'string' ? message.trim().slice(0, 2000) : '',
      source: typeof source === 'string' ? source.slice(0, 80) : 'site-publico',
      propertyId: typeof propertyId === 'string' ? propertyId.slice(0, 128) : '',
      propertyTitle: typeof propertyTitle === 'string' ? propertyTitle.slice(0, 180) : '',
      status: 'novo',
      lgpdConsent: true,
      createdAt: now,
      updatedAt: now,
    };

    bundle.leads = [lead, ...(bundle.leads || [])];
    store[tenantId] = bundle;
    writeStore(store);

    res.status(201).json({ ok: true, id: lead.id });
  });

  // 4. Gemini AI Endpoints (Server-Side Only, model: gemini-4-hydrogen)
  app.post('/api/ai/analyze-photo', requireAdminAuth, async (req, res) => {
    try {
      const { imageSource, propertyContext } = req.body || {};
      if (typeof imageSource !== 'string' || !imageSource.trim()) {
        res.status(400).json({ error: 'Imagem não informada para análise.' });
        return;
      }

      const resolvedImage = await resolveAssetToBase64(imageSource, req.headers.host);
      if (!resolvedImage) {
        res.status(400).json({
          error:
            'Envie uma fotografia (Vercel Blob / upload local) ou selecione uma foto da galeria do imóvel.',
        });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: resolvedImage.mimeType,
                data: resolvedImage.data,
              },
            },
            {
              text: `Atue como diretor de arte imobiliário e fotógrafo de arquitetura. Analise esta fotografia de imóvel (${typeof propertyContext === 'string' ? propertyContext : 'portfólio residencial'}) e retorne diagnóstico técnico preciso em português do Brasil, além de parâmetros recomendados de correção visual (brilho, contraste, saturacao entre 80 e 135; temperatura entre -20 e 20; nitidez entre 0 e 100).`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ambiente: { type: Type.STRING },
              qualidadeGeral: { type: Type.STRING },
              iluminacao: { type: Type.STRING },
              enquadramento: { type: Type.STRING },
              pontosFortes: { type: Type.ARRAY, items: { type: Type.STRING } },
              sugestoesMelhoria: { type: Type.ARRAY, items: { type: Type.STRING } },
              parametrosSugeridos: {
                type: Type.OBJECT,
                properties: {
                  brilho: { type: Type.NUMBER },
                  contraste: { type: Type.NUMBER },
                  saturacao: { type: Type.NUMBER },
                  temperatura: { type: Type.NUMBER },
                  nitidez: { type: Type.NUMBER },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ analysis: parsed });
    } catch (err) {
      console.error('AI analyze-photo error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao analisar fotografia com Gemini.',
      });
    }
  });

  app.post('/api/ai/generate-description', requireAdminAuth, async (req, res) => {
    try {
      const { property, tone } = req.body || {};
      if (!property || typeof property !== 'object') {
        res.status(400).json({ error: 'Dados do imóvel são obrigatórios.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Você é redator sênior de mercado imobiliário para o corretor Celio Ribeiro.
Gere uma apresentação comercial completa para o imóvel abaixo no estilo "${typeof tone === 'string' ? tone : 'Luxuoso'}".
Regras absolutas: NÃO invente endereço, bairro, cidade ou preço que não estejam informados abaixo. Se um dado não existir, mantenha linguagem elegante sem inventar fatos.
Dados do imóvel: ${JSON.stringify(property)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              seoTitle: { type: Type.STRING },
              seoDescription: { type: Type.STRING },
              headline: { type: Type.STRING },
              shortDescription: { type: Type.STRING },
              fullDescription: { type: Type.STRING },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ copy: parsed });
    } catch (err) {
      console.error('AI generate-description error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao gerar descrição comercial.',
      });
    }
  });

  app.post('/api/ai/tour-narration', async (req, res) => {
    try {
      const { propertyTitle, scenesCount, notes } = req.body || {};
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Crie um roteiro curto e elegante de visita guiada arquitetônica em português para o tour virtual 3D/360° do imóvel "${String(propertyTitle || 'Imóvel Selecionado')}" com ${Number(scenesCount || 3)} ambientes. Notas do imóvel: ${String(notes || '')}. Retorne exatamente um array JSON de objetos com ambiente, destaque e falaGuia (máx 2 frases por ambiente).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                ambiente: { type: Type.STRING },
                destaque: { type: Type.STRING },
                falaGuia: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      res.json({ narration: parsed });
    } catch (err) {
      console.error('AI tour-narration error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao gerar guia do tour virtual.',
      });
    }
  });

  app.post('/api/ai/cinematic-storyboard', requireAdminAuth, async (req, res) => {
    try {
      const { propertyTitle, summary, imageCount } = req.body || {};
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Crie um storyboard cinematográfico de ${Math.max(3, Math.min(6, Number(imageCount || 4)))} cenas para apresentação em vídeo do imóvel "${String(propertyTitle || 'Imóvel')}", apresentando o portfólio de Celio Ribeiro | Corretor de Imóveis oficial. Contexto: ${String(summary || '')}. Descreva movimento de câmera (dolly, pan, tilt, drone reveal), duração em segundos (4 a 6) e narração sofisticada.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                ordem: { type: Type.INTEGER },
                cena: { type: Type.STRING },
                movimentoCamera: { type: Type.STRING },
                duracaoSegundos: { type: Type.INTEGER },
                narracao: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      res.json({ storyboard: parsed });
    } catch (err) {
      console.error('AI cinematic-storyboard error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao gerar roteiro cinematográfico.',
      });
    }
  });

  app.post('/api/ai/assistant', async (req, res) => {
    try {
      const { message, history, context } = req.body || {};
      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Mensagem vazia.' });
        return;
      }

      const safeContext = typeof context === 'object' && context ? context : {};
      const brokerName = String(
        (safeContext as { brokerName?: string }).brokerName || 'Celio Ribeiro'
      );
      const instagramHandle = String(
        (safeContext as { instagramHandle?: string }).instagramHandle || '@ribeiro.corretorimoveis'
      );
      const hasWhatsapp = Boolean((safeContext as { hasWhatsapp?: boolean }).hasWhatsapp);
      const regions = Array.isArray((safeContext as { regions?: string[] }).regions)
        ? (safeContext as { regions: string[] }).regions.join(', ')
        : '';
      const propertySummaries = Array.isArray(
        (safeContext as { properties?: unknown[] }).properties
      )
        ? (
            safeContext as { properties: { title?: string; purpose?: string; type?: string }[] }
          ).properties
            .slice(0, 6)
            .map((p) => `${p.title} (${p.purpose} · ${p.type})`)
            .join('; ')
        : '';

      const chatHistory = Array.isArray(history)
        ? history
            .slice(-4)
            .map(
              (h: { sender?: string; text?: string }) =>
                `${h.sender === 'user' ? 'Cliente' : 'Camila'}: ${String(h.text || '').slice(0, 240)}`
            )
            .join('\n')
        : '';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Você é Camila, assistente virtual humanizada de atendimento de ${brokerName} | Corretor de Imóveis oficial (${instagramHandle}).
Responda em português do Brasil, de forma cordial, direta e breve (2 a 3 frases curtas).
REGRAS OBRIGATÓRIAS:
1. Nunca invente número de CRECI, telefone, endereço, valores ou regiões que não estejam no contexto abaixo.
2. Sempre que responder, encaminhe o cliente para acompanhar novidades ou conversar diretamente pelas redes sociais oficiais (${instagramHandle}${hasWhatsapp ? ' e WhatsApp oficial' : ' e canal de atendimento direto'}).
Contexto real atual:
- Corretor: ${brokerName} | Instagram: ${instagramHandle} | WhatsApp configurado: ${hasWhatsapp ? 'Sim' : 'Use o formulário ou Instagram'}
- Regiões informadas: ${regions || 'Sob consulta com o corretor'}
- Imóveis disponíveis no catálogo: ${propertySummaries || 'Portfólio editável em atualização'}
${chatHistory ? `Histórico recente:\n${chatHistory}\n` : ''}Pergunta do cliente: ${message.trim().slice(0, 400)}`,
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Resposta vazia do serviço de atendimento.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      console.error('AI assistant error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao consultar assistente virtual.',
      });
    }
  });

  return app;
}

let cachedVercelApp: ReturnType<typeof createApiApp> | null = null;

export const config = {
  maxDuration: 60,
};

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
}

export default function handler(req: VercelLikeRequest, res: ServerResponse) {
  if (!cachedVercelApp) {
    cachedVercelApp = createApiApp();
  }

  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const vpath = parsed.searchParams.get('__vpath');
    if (vpath !== null) {
      parsed.searchParams.delete('__vpath');
      const qs = parsed.searchParams.toString();
      const cleanPath = vpath.replace(/^\/+/, '');
      req.url = `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
    } else if (req.url && !req.url.startsWith('/api')) {
      req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
    }
  } catch {
    // preserve req.url
  }

  return cachedVercelApp(
    req as Parameters<typeof cachedVercelApp>[0],
    res as Parameters<typeof cachedVercelApp>[1]
  );
}

