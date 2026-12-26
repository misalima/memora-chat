import { useEffect, useState } from 'react';
import { logout } from '../../services/auth/authService';
import { readApiError } from '../../services/auth/readApiError';
import {
  changePassword,
  deleteAllConversations,
  updateProfile,
  type AuthUser,
} from '../../services/users/userService';

interface AccountSettingsProps {
  user: AuthUser;
  onUserChange: (user: AuthUser) => void;
  onAllConversationsDeleted: () => void;
}

export function AccountSettings({
  user,
  onUserChange,
  onAllConversationsDeleted,
}: AccountSettingsProps) {
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState('');
  const [profileError, setProfileError] = useState('');

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deleteAllError, setDeleteAllError] = useState('');

  useEffect(() => {
    if (!profileFeedback && !passwordFeedback) return;
    const timer = window.setTimeout(() => {
      setProfileFeedback('');
      setPasswordFeedback('');
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [profileFeedback, passwordFeedback]);

  const saveProfile = async () => {
    const nextFirst = firstName.trim();
    const nextLast = lastName.trim();
    if (!nextFirst || !nextLast) {
      setProfileError('Preencha nome e sobrenome.');
      return;
    }
    setProfileError('');
    setSavingProfile(true);
    try {
      const updated = await updateProfile({
        firstName: nextFirst,
        lastName: nextLast,
      });
      onUserChange(updated);
      setProfileFeedback('Salvo');
    } catch (error) {
      setProfileError(readApiError(error, 'Não foi possível salvar o perfil.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async () => {
    setPasswordError('');
    if (newPassword.length < 6) {
      setPasswordError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('A confirmação não bate com a nova senha.');
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback('Senha alterada');
      setPasswordOpen(false);
    } catch (error) {
      setPasswordError(
        error instanceof Error
          ? error.message
          : 'Não foi possível alterar a senha.',
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const confirmClearConversations = async () => {
    setDeleteAllError('');
    setDeletingAll(true);
    try {
      await deleteAllConversations();
      setConfirmDeleteAll(false);
      onAllConversationsDeleted();
    } catch (error) {
      setDeleteAllError(
        readApiError(error, 'Não foi possível apagar as conversas.'),
      );
    } finally {
      setDeletingAll(false);
    }
  };

  const fieldClass =
    'mt-1 w-full rounded-xl border border-teal-100 bg-white px-3 py-2 text-sm text-teal-950 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50';

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Perfil
        </h3>
        <div className="mt-3 space-y-3">
          <div>
            <label
              htmlFor="account-email"
              className="text-sm text-teal-800/80 dark:text-teal-300/70"
            >
              E-mail
            </label>
            <input
              id="account-email"
              type="email"
              value={user.email}
              readOnly
              className={`${fieldClass} cursor-default bg-teal-50/50 text-teal-800/80 dark:bg-white/[0.03] dark:text-teal-300/70`}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="account-first-name"
                className="text-sm text-teal-800/80 dark:text-teal-300/70"
              >
                Nome
              </label>
              <input
                id="account-first-name"
                type="text"
                value={firstName}
                maxLength={80}
                onChange={(event) => setFirstName(event.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label
                htmlFor="account-last-name"
                className="text-sm text-teal-800/80 dark:text-teal-300/70"
              >
                Sobrenome
              </label>
              <input
                id="account-last-name"
                type="text"
                value={lastName}
                maxLength={80}
                onChange={(event) => setLastName(event.target.value)}
                className={fieldClass}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {profileFeedback && (
              <span className="text-sm text-teal-700 dark:text-teal-300">
                {profileFeedback}
              </span>
            )}
            <button
              type="button"
              disabled={savingProfile}
              onClick={() => void saveProfile()}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white transition hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600"
            >
              {savingProfile ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
          {profileError && (
            <p className="text-sm text-rose-700 dark:text-rose-400">
              {profileError}
            </p>
          )}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Alterar senha
        </h3>
        {!passwordOpen ? (
          <button
            type="button"
            onClick={() => {
              setPasswordOpen(true);
              setPasswordError('');
            }}
            className="mt-3 rounded-lg border border-teal-100 px-3 py-1.5 text-sm text-teal-900 transition hover:bg-teal-50 dark:border-white/10 dark:text-teal-100 dark:hover:bg-white/[0.06]"
          >
            Trocar senha
          </button>
        ) : (
          <div className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="current-password"
                className="text-sm text-teal-800/80 dark:text-teal-300/70"
              >
                Senha atual
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label
                htmlFor="new-password"
                className="text-sm text-teal-800/80 dark:text-teal-300/70"
              >
                Nova senha
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label
                htmlFor="confirm-password"
                className="text-sm text-teal-800/80 dark:text-teal-300/70"
              >
                Confirmar nova senha
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className={fieldClass}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={savingPassword}
                onClick={() => void savePassword()}
                className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white transition hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600"
              >
                {savingPassword ? 'Salvando...' : 'Salvar senha'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPasswordOpen(false);
                  setPasswordError('');
                }}
                className="rounded-lg px-3 py-1.5 text-sm text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
              >
                Cancelar
              </button>
            </div>
            {passwordError && (
              <p className="text-sm text-rose-700 dark:text-rose-400">
                {passwordError}
              </p>
            )}
          </div>
        )}
        {passwordFeedback && (
          <p className="mt-2 text-sm text-teal-700 dark:text-teal-300">
            {passwordFeedback}
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Conversas
        </h3>
        <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
          Apaga todas as conversas e mensagens. As memórias em Personalização
          continuam salvas.
        </p>
        {!confirmDeleteAll ? (
          <button
            type="button"
            onClick={() => {
              setConfirmDeleteAll(true);
              setDeleteAllError('');
            }}
            className="mt-3 rounded-lg px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            Apagar todas as conversas
          </button>
        ) : (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-500/20 dark:bg-rose-950/30">
            <p className="text-sm text-rose-900 dark:text-rose-100">
              Tem certeza? Isso apaga o histórico de conversas de forma
              permanente. As memórias salvas em Personalização não são
              removidas.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => void confirmClearConversations()}
                className="rounded-lg bg-rose-700 px-3 py-1.5 text-sm text-white disabled:opacity-50"
              >
                {deletingAll ? 'Apagando...' : 'Sim, apagar tudo'}
              </button>
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => setConfirmDeleteAll(false)}
                className="rounded-lg px-3 py-1.5 text-sm text-teal-800 hover:bg-white/60 dark:text-teal-200"
              >
                Cancelar
              </button>
            </div>
            {deleteAllError && (
              <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">
                {deleteAllError}
              </p>
            )}
          </div>
        )}
      </section>

      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Sessão
        </h3>
        <button
          type="button"
          onClick={logout}
          className="mt-3 rounded-lg border border-teal-100 px-3 py-1.5 text-sm text-teal-900 transition hover:bg-teal-50 dark:border-white/10 dark:text-teal-100 dark:hover:bg-white/[0.06]"
        >
          Sair da conta
        </button>
      </section>
    </div>
  );
}
