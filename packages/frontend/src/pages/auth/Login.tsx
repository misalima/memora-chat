import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { login } from '../../services/auth/authService';
import { ThemeToggle } from '../../components/ThemeToggle';
import { AuthFooter } from '../../components/AuthFooter';

const fieldClass =
  'mt-1 block w-full rounded-xl border border-teal-100 bg-white px-3 py-2.5 text-teal-950 shadow-none focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50 dark:focus:border-teal-500 dark:focus:ring-teal-500/30';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    searchParams.get('expired') === '1'
      ? 'Sua sessão expirou. Entre novamente.'
      : '',
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login({ email, password });
      navigate('/chat');
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setError(message || 'Erro ao fazer login');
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
          <p className="text-center text-sm text-gray-600 dark:text-teal-300/70">
            Entre com sua conta
          </p>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-teal-900 dark:text-teal-100">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-teal-900 dark:text-teal-100">
                Senha
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={fieldClass}
                required
              />
            </div>
          </div>

          {error && (
            <div className="text-center text-sm text-red-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus:ring-offset-[#020808]"
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>

          <div className="text-center">
            <Link
              to="/register"
              className="text-sm text-teal-700 hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200"
            >
              Não tem conta? Cadastre-se
            </Link>
          </div>
        </form>
      </div>
      <AuthFooter />
    </div>
  );
};

export default Login;
