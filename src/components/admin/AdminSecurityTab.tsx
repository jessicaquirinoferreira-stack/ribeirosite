import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';

interface AdminSecurityTabProps {
  onNotify: (msg: string) => void;
}

export function AdminSecurityTab({ onNotify }: AdminSecurityTabProps) {
  const { adminEmail, authMode, changeAdminPassword } = useTenant();

  const [newEmail, setNewEmail] = useState(adminEmail || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [hasCustomAdmin, setHasCustomAdmin] = useState(false);
  const [envPasscodeActive, setEnvPasscodeActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadStatus = () => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data) => {
        setHasCustomAdmin(Boolean(data?.hasCustomAdmin));
        setEnvPasscodeActive(Boolean(data?.envPasscodeActive));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadStatus();
  }, []);

  useEffect(() => {
    if (adminEmail && !newEmail) {
      setNewEmail(adminEmail);
    }
  }, [adminEmail, newEmail]);

  const requiresCurrentPassword = hasCustomAdmin || authMode === 'server-session';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação da nova senha não confere.');
      return;
    }
    if (requiresCurrentPassword && !currentPassword) {
      setError('Informe sua senha atual para confirmar a alteração.');
      return;
    }

    setSaving(true);
    try {
      const res = await changeAdminPassword({
        currentPassword: currentPassword || undefined,
        newEmail: newEmail.trim() || undefined,
        newPassword,
      });
      if (!res.ok) {
        setError(res.error || 'Não foi possível atualizar as credenciais.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      loadStatus();
      const msg = `Credenciais atualizadas. Novo acesso: ${res.email || newEmail}`;
      setSuccess(msg);
      onNotify('Senha administrativa atualizada com sucesso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <h2 className="font-display text-3xl font-medium">
              Segurança & Credenciais do Admin
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Altere o e-mail e a senha de acesso ao painel administrativo. A alteração entra em vigor imediatamente.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-color)]" />
            <span>
              {envPasscodeActive
                ? 'Gerenciado por ADMIN_PASSCODE'
                : hasCustomAdmin
                ? 'Senha personalizada ativa'
                : 'Acesso inicial / Google'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-[var(--text-secondary)]">E-mail conectado na sessão</p>
            <p className="text-sm font-semibold mt-1 text-[var(--text-primary)]">{adminEmail}</p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-[var(--text-secondary)]">Modo de autenticação</p>
            <p className="text-sm font-semibold mt-1 text-[var(--text-primary)]">
              {authMode === 'firebase' ? 'Firebase Authentication' : 'E-mail e Senha do Painel'}
            </p>
          </div>
        </div>

        {envPasscodeActive && (
          <div className="border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
            A variável de ambiente <span className="font-mono">ADMIN_PASSCODE</span> está definida no servidor. Para gerenciar a senha diretamente pelo painel, deixe <span className="font-mono">ADMIN_PASSCODE</span> vazia nas configurações do servidor.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 max-w-xl">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              E-mail de Login do Administrador
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>
          </div>

          {requiresCurrentPassword && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Senha Atual
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Digite sua senha atual"
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  aria-label={showPasswords ? 'Ocultar senhas' : 'Mostrar senhas'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Nova Senha (mín. 6 caracteres)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nova senha"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Confirmar Nova Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
            />
            Exibir senhas digitadas
          </label>

          {error && (
            <div className="border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {success && (
            <div className="border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={saving || envPasscodeActive}
              className="px-6 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Atualizando senha...' : 'Salvar Nova Senha e E-mail'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
