import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../../services/auth/authService';
import { readApiError } from '../../services/auth/readApiError';
import { ThemeToggle } from '../../components/ThemeToggle';
import { AuthFooter } from '../../components/AuthFooter';
import { PasswordField } from '../../components/auth/PasswordField';

const fieldClass =
  'mt-1 block w-full rounded-xl border border-teal-100 bg-white px-3 py-2.5 text-teal-950 shadow-none focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50 dark:focus:border-teal-500 dark:focus:ring-teal-500/30';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await register(form);
      navigate('/chat');
    } catch (err: unknown) {
      setError(readApiError(err, 'Erro ao cadastrar'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-teal-50/40 px-4 py-10 dark:bg-[#020808]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-teal-100 bg-white p-8 dark:border-white/10 dark:bg-[#0a1414]">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/favicon.svg"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12"
          />
          <h2 className="font-display text-center text-3xl font-semibold tracking-tight text-teal-900 dark:text-teal-100">
            Memora
          </h2>
          <p className="text-center text-sm text-teal-800/80 dark:text-teal-300/70">
            Crie sua conta
          </p>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="register-first-name"
                className="block text-sm font-medium text-teal-900 dark:text-teal-100"
              >
                Nome
              </label>
              <input
                id="register-first-name"
                type="text"
                value={form.firstName}
                onChange={(e) =>
                  setForm({ ...form, firstName: e.target.value })
                }
                autoComplete="given-name"
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label
                htmlFor="register-last-name"
                className="block text-sm font-medium text-teal-900 dark:text-teal-100"
              >
                Sobrenome
              </label>
              <input
                id="register-last-name"
                type="text"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                autoComplete="family-name"
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="block text-sm font-medium text-teal-900 dark:text-teal-100"
              >
                Email
              </label>
              <input
                id="register-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
                className={fieldClass}
                required
              />
            </div>

            <PasswordField
              id="register-password"
              label="Senha"
              value={form.password}
              onChange={(password) => setForm({ ...form, password })}
              autoComplete="new-password"
              minLength={6}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="text-center text-sm text-red-600 dark:text-rose-400"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus:ring-offset-[#020808]"
          >
            {loading ? 'Cadastrando...' : 'Cadastrar'}
          </button>

          <div className="text-center">
            <Link
              to="/login"
              className="text-sm text-teal-700 hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200"
            >
              Já tem conta? Faça login
            </Link>
          </div>
        </form>
      </div>
      <AuthFooter />
    </div>
  );
};

export default Register;
