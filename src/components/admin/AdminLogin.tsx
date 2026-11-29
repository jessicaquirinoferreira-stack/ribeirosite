import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';

interface AdminLoginProps {
  onBack: () => void;
  onSuccessNotice?: (msg: string) => void;
}

type AuthViewMode = 'login' | 'setup' | 'reset';

export function AdminLogin({ onBack, onSuccessNotice }: AdminLoginProps) {
  const {
    config,
    loginWithEmailPassword,
    setupInitialAdmin,
    loginWithGoogle,
    requestPasswordReset,
  } = useTenant();

  const [mode, setMode] = useState<AuthViewMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [canClaimFirstAdmin, setCanClaimFirstAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);

    fetch('/api/auth/status', { signal: controller.signal })
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) return null;
        return r.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setCanClaimFirstAdmin(Boolean(data.canClaimFirstAdmin));
        if (data.setupRequired) {
          setMode('setup');
        }
      })
      .catch(() => {
        // ignore status check error
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (mode === 'setup') {
      if (password.length < 6) {
        setError('A senha deve ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('A confirmação de senha não confere.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        const res = await requestPasswordReset(email);
        if (res.ok) setFeedback(res.message);
        else setError(res.message);
      } else if (mode === 'setup') {
        const res = await setupInitialAdmin(email, password);
        if (!res.ok) {
          setError(res.error || 'Não foi possível criar o acesso administrativo.');
        } else if (onSuccessNotice) {
          onSuccessNotice('Conta administrativa configurada com sucesso.');
        }
      } else {
        const res = await loginWithEmailPassword(email, password);
        if (!res.ok) {
          if (res.code === 'SETUP_REQUIRED') {
            setCanClaimFirstAdmin(true);
            setConfirmPassword('');
            setMode('setup');
          }
          setError(res.error || 'Falha ao autenticar.');
        } else if (res.notice && onSuccessNotice) {
          onSuccessNotice(res.notice);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res.ok) {
        setError(res.error || 'Falha ao autenticar com Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 sm:p-10 space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar ao site público
        </button>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--accent-color)]">
            {config.commercialTitle}
          </p>
          <h1 className="font-display text-3xl font-medium text-[var(--text-primary)]">
            {mode === 'setup'
              ? 'Configurar Acesso Admin'
              : mode === 'reset'
              ? 'Recuperar Acesso'
              : 'Painel Administrativo'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {mode === 'setup'
              ? 'Defina o e-mail e a senha do administrador principal para proteger e gerenciar todo o site.'
              : mode === 'reset'
              ? 'Informe seu e-mail cadastrado para receber instruções de redefinição via Firebase Authentication.'
              : 'Entre com seu e-mail e senha para gerenciar imóveis, IA, leads, backups e configurações.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              E-mail de Acesso
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                {mode === 'setup' ? 'Defina a Senha (mín. 6 caracteres)' : 'Senha'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'setup' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Confirmar Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {feedback && (
            <div className="border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              {feedback}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading
              ? 'Processando...'
              : mode === 'setup'
              ? 'Salvar Acesso e Abrir Painel'
              : mode === 'reset'
              ? 'Enviar link de recuperação'
              : 'Entrar no Painel'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'reset' ? 'login' : 'reset');
              setError('');
              setFeedback('');
            }}
            className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {mode === 'reset' ? 'Voltar ao login' : 'Esqueci minha senha'}
          </button>

          {canClaimFirstAdmin && (
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'setup' ? 'login' : 'setup');
                setError('');
                setFeedback('');
              }}
              className="inline-flex items-center gap-1.5 text-[var(--accent-color)] hover:underline"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {mode === 'setup' ? 'Já tenho acesso' : 'Definir meu e-mail e senha'}
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full py-2.5 px-4 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            Entrar com Google (Firebase Auth)
          </button>
        </div>
      </div>
    </div>
  );
}
