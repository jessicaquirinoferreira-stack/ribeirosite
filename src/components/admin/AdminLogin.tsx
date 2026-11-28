import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';

interface AdminLoginProps {
  onBack: () => void;
  onSuccessNotice?: (msg: string) => void;
}

export function AdminLogin({ onBack, onSuccessNotice }: AdminLoginProps) {
  const { config, loginWithEmailPassword, loginWithGoogle, requestPasswordReset } =
    useTenant();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setLoading(true);
    try {
      if (resetMode) {
        const res = await requestPasswordReset(email);
        if (res.ok) setFeedback(res.message);
        else setError(res.message);
      } else {
        const res = await loginWithEmailPassword(email, password);
        if (!res.ok) {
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
            {resetMode ? 'Recuperar Acesso' : 'Painel Administrativo'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {resetMode
              ? 'Informe seu e-mail cadastrado para receber instruções de redefinição via Firebase Authentication.'
              : 'Gerencie imóveis, inteligência artificial, leads, temas e configurações do site.'}
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              E-mail
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>
          </div>

          {!resetMode && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          {feedback && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading
              ? 'Processando...'
              : resetMode
              ? 'Enviar link de recuperação'
              : 'Entrar no Painel'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setResetMode((v) => !v);
              setError('');
              setFeedback('');
            }}
            className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {resetMode ? 'Voltar ao login' : 'Esqueci minha senha'}
          </button>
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
