import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { put } from '@vercel/blob';
import { createServer as createViteServer } from 'vite';

const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : NaN;
const PORT = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral HMAC secret per process unless provided via environment
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Scrypt-hashed dev/demo admin credential (only active outside production or when ADMIN_PASSCODE is set)
const DEMO_ADMIN_EMAIL = (process.env.ADMIN_DEMO_EMAIL || 'admin@x.com').toLowerCase();
const DEMO_SALT = crypto.randomBytes(16).toString('hex');
const EFFECTIVE_PASSCODE =
  process.env.ADMIN_PASSCODE || (!IS_PROD ? 'admin4321' : '');
const DEMO_PASSCODE_HASH = EFFECTIVE_PASSCODE
  ? crypto.scryptSync(EFFECTIVE_PASSCODE, DEMO_SALT, 64)
  : null;

function verifyDemoPasscode(email: string, password: string): boolean {
  if (!DEMO_PASSCODE_HASH || !EFFECTIVE_PASSCODE) return false;
  if (email.trim().toLowerCase() !== DEMO_ADMIN_EMAIL) return false;
  const candidate = crypto.scryptSync(password, DEMO_SALT, 64);
  if (candidate.length !== DEMO_PASSCODE_HASH.length) return false;
  return crypto.timingSafeEqual(candidate, DEMO_PASSCODE_HASH);
}

interface SessionPayload {
  sub: string;
  email: string;
  tenantId: string;
  role: 'super-admin' | 'tenant-admin';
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

// Gemini client (Server-Side Only)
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

// Safe upload confinement directory (fallback when BLOB_READ_WRITE_TOKEN is unset)
const UPLOAD_DIR = path.resolve('/tmp/celio-ribeiro-uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Multi-tenant server fallback store (used alongside Firestore for instant preview persistence)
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

function resolveLocalAssetToBase64(urlOrPath: string): { data: string; mimeType: string } | null {
  if (urlOrPath.startsWith('data:image/')) {
    const match = urlOrPath.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return null;
    return { mimeType: match[1], data: match[2] };
  }
  if (urlOrPath.startsWith('/src/assets/images/')) {
    const assetsRoot = path.resolve(process.cwd(), 'src/assets/images');
    const fileName = path.basename(urlOrPath);
    const resolved = path.resolve(assetsRoot, fileName);
    if (!resolved.startsWith(assetsRoot + path.sep) || !fs.existsSync(resolved)) {
      return null;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { mimeType, data: fs.readFileSync(resolved).toString('base64') };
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
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN) });
  });

  // 1. Admin Authentication (Dev/Demo + Firebase Bridge)
  app.post('/api/auth/admin-login', (req, res) => {
    const { email, password, tenantId } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
      return;
    }
    if (!verifyDemoPasscode(email, password)) {
      res.status(401).json({ error: 'Credenciais inválidas para acesso administrativo.' });
      return;
    }
    const targetTenant =
      typeof tenantId === 'string' && VALID_ID_RE.test(tenantId) ? tenantId : 'celio-ribeiro';
    const session: SessionPayload = {
      sub: 'admin-celio-ribeiro',
      email: email.trim().toLowerCase(),
      tenantId: targetTenant,
      role: 'super-admin',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(session);
    res.json({ token, session });
  });

  app.post('/api/auth/firebase-bridge', (req, res) => {
    const { uid, email, tenantId } = req.body || {};
    if (typeof uid !== 'string' || typeof email !== 'string' || !uid || !email) {
      res.status(400).json({ error: 'Dados de sessão inválidos.' });
      return;
    }
    const targetTenant =
      typeof tenantId === 'string' && VALID_ID_RE.test(tenantId) ? tenantId : 'celio-ribeiro';
    const session: SessionPayload = {
      sub: uid,
      email: email.toLowerCase(),
      tenantId: targetTenant,
      role: email.toLowerCase() === 'jonasweb2rj@gmail.com' ? 'super-admin' : 'tenant-admin',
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
        const blob = await put(`tenants/${activeTenant}/${uniqueName}`, buffer, {
          access: 'public',
          contentType,
          token: process.env.BLOB_READ_WRITE_TOKEN,
        });
        res.json({ url: blob.url, pathname: blob.pathname, provider: 'vercel-blob' });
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

  app.get('/api/media/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|mp4)$/.test(filename)) {
      res.status(400).send('Invalid file name');
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).send('Not found');
      return;
    }
    res.sendFile(resolved);
  });

  // 3. Multi-Tenant Preview State & Leads Routes
  app.get('/api/tenant/:tenantId/public', (req, res) => {
    const { tenantId } = req.params;
    if (!VALID_ID_RE.test(tenantId)) {
      res.status(400).json({ error: 'Tenant inválido.' });
      return;
    }
    const store = readStore();
    const bundle = store[tenantId];
    if (!bundle) {
      res.json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      config: bundle.config,
      properties: (bundle.properties || []).filter((p) => p.status === 'publicado'),
      developments: (bundle.developments || []).filter((d) => d.published === true),
      landingPages: (bundle.landingPages || []).filter((l) => l.published === true),
      testimonials: (bundle.testimonials || []).filter((t) => t.published === true),
    });
  });

  app.get('/api/tenant/:tenantId/admin-bundle', requireAdminAuth, (req: AuthedRequest, res) => {
    const { tenantId } = req.params;
    if (!assertTenantAccess(req.adminSession!, tenantId)) {
      res.status(403).json({ error: 'Isolamento multi-tenant: acesso negado.' });
      return;
    }
    const store = readStore();
    const bundle = store[tenantId];
    if (!bundle) {
      res.json({ exists: false });
      return;
    }
    res.json({ exists: true, ...bundle });
  });

  app.put('/api/tenant/:tenantId/admin-bundle', requireAdminAuth, (req: AuthedRequest, res) => {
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
    store[tenantId] = {
      config: body.config ?? existingBundle.config,
      properties: Array.isArray(body.properties) ? body.properties : existingBundle.properties,
      developments: Array.isArray(body.developments) ? body.developments : existingBundle.developments,
      landingPages: Array.isArray(body.landingPages) ? body.landingPages : existingBundle.landingPages,
      testimonials: Array.isArray(body.testimonials) ? body.testimonials : existingBundle.testimonials,
      leads: Array.isArray(body.leads) ? body.leads : existingBundle.leads,
    };
    writeStore(store);
    res.json({ ok: true, tenantId });
  });

  // Public Lead Submission (PII isolated: never returned publicly)
  app.post('/api/tenant/:tenantId/leads', (req, res) => {
    const { tenantId } = req.params;
    if (!VALID_ID_RE.test(tenantId)) {
      res.status(400).json({ error: 'Tenant inválido.' });
      return;
    }
    const { name, phone, email, message, source, propertyId, propertyTitle, lgpdConsent } = req.body || {};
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

      const resolvedImage = resolveLocalAssetToBase64(imageSource);
      if (!resolvedImage) {
        res.status(400).json({
          error: 'Envie uma imagem local/upload ou selecione uma foto da galeria do imóvel.',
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
      const brokerName = String((safeContext as { brokerName?: string }).brokerName || 'Celio Ribeiro');
      const instagramHandle = String(
        (safeContext as { instagramHandle?: string }).instagramHandle || '@ribeiro.corretorimoveis'
      );
      const hasWhatsapp = Boolean((safeContext as { hasWhatsapp?: boolean }).hasWhatsapp);
      const regions = Array.isArray((safeContext as { regions?: string[] }).regions)
        ? (safeContext as { regions: string[] }).regions.join(', ')
        : '';
      const propertySummaries = Array.isArray((safeContext as { properties?: unknown[] }).properties)
        ? (safeContext as { properties: { title?: string; purpose?: string; type?: string }[] }).properties
            .slice(0, 6)
            .map((p) => `${p.title} (${p.purpose} · ${p.type})`)
            .join('; ')
        : '';

      const chatHistory = Array.isArray(history)
        ? history
            .slice(-4)
            .map((h: { sender?: string; text?: string }) =>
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

  // 5. Vite Middleware (Dev) or Static Dist (Prod)
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
