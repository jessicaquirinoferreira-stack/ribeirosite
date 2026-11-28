# Celio Ribeiro | Corretor de Imóveis oficial — Plataforma Imobiliária Multi-Tenant

Plataforma imobiliária completa com experiência cinematográfica, painel administrativo independente, arquitetura multi-tenant com Firebase Firestore e Firebase Authentication, armazenamento via Vercel Blob, tour virtual 3D com Three.js e estúdio de Inteligência Artificial com Gemini (`@google/genai`).

## Identidade Oficial Base
- **Nome**: Celio Ribeiro
- **Título comercial**: Celio Ribeiro | Corretor de Imóveis oficial
- **Instagram oficial**: `@ribeiro.corretorimoveis`
- **Dados configuráveis**: CRECI, WhatsApp, telefone, e-mail, cidade, regiões de atuação, logotipo, foto oficial, bio, 5 temas visuais, Google Analytics 4 e Google Tag Manager são gerenciados integralmente pelo Painel Administrativo.

## Arquitetura do Projeto
- `server.ts`: Servidor Express + Vite (dev) / arquivos estáticos (prod) na porta `3000`, rotas de autenticação segura (`scrypt` + HMAC Bearer), upload Vercel Blob (`/api/blob/upload`), persistência multi-tenant e endpoints server-side da API Gemini (`/api/ai/*`).
- `src/context/TenantContext.tsx`: Gerenciamento multi-tenant, autenticação Firebase + sessão administrativa, listeners em tempo real no Firestore e injeção dinâmica de temas.
- `src/components/VirtualTour3D.tsx`: Experiência Three.js com modo Panorâmico 360° e Maquete Espacial 3D + narração arquitetônica por IA.
- `src/components/CinematicReelModal.tsx`: AI Property Cinematic com storyboard gerado por IA e apresentação em tela cheia.
- `src/pages/AdminPage.tsx` & `src/components/admin/*`: Painel administrativo completo acessível pelo link discreto **Painel Admin** no rodapé (`/admin`).
- `firebase-blueprint.json` & `firestore.rules`: Schema formal e regras de segurança auditadas com isolamento estrito por `tenantId` e proteção de PII em `leads`.

## Variáveis de Ambiente (`.env.example`)
- `GEMINI_API_KEY`: Chave da API Gemini utilizada exclusivamente no servidor.
- `APP_URL`: URL pública da aplicação.
- `BLOB_READ_WRITE_TOKEN`: Token do Vercel Blob para uploads de mídia em produção.
- `ADMIN_PASSCODE`: Senha administrativa de produção (obrigatória em produção; em ambiente de desenvolvimento/demonstração local, o acesso `admin@x.com` / `admin4321` funciona com verificação `scrypt` no servidor).

## Acesso Administrativo (Desenvolvimento / Demonstração)
1. Clique em **Painel Admin** no rodapé do site (`/admin`).
2. Entre com **E-mail**: `admin@x.com` e **Senha**: `admin4321` (ou use **Entrar com Google** para sincronização direta com sua conta Firebase).
3. Para habilitar login por E-mail/Senha diretamente no Firebase Authentication em produção, ative o provedor **E-mail/Senha** em *Firebase Console > Authentication > Sign-in method* e configure `ADMIN_PASSCODE` nas variáveis de ambiente da Vercel.

## Scripts
- `npm run dev`: Inicia o servidor full-stack na porta `3000`.
- `npm run build`: Gera o build de produção em `dist/`.
- `npm run lint`: Verifica tipos TypeScript (`tsc --noEmit`).
- `npm run lint:rules`: Audita `firestore.rules` com `@firebase/eslint-plugin-security-rules`.
