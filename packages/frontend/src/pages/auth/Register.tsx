import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../../services/auth/authService';

const fieldClass =
  'mt-1 block w-full rounded-xl border border-teal-100 bg-white px-3 py-2.5 text-teal-950 shadow-none focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30';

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
      navigate('/login');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erro ao cadastrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-teal-50/40 px-4">
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-teal-100 bg-white p-8">
        <div className="flex flex-col items-center gap-3">
          <img src="/favicon.svg" alt="" width={48} height={48} className="h-12 w-12" />
          <h2 className="font-display text-center text-3xl font-semibold tracking-tight text-teal-900">
            Memora
          </h2>
          <p className="text-center text-sm text-gray-600">Crie sua conta</p>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-teal-900">Nome</label>
              <input
                type="text"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-teal-900">Sobrenome</label>
              <input
                type="text"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-teal-900">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-teal-900">Senha</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={fieldClass}
                required
                minLength={6}
              />
            </div>
          </div>

          {error && <div className="text-center text-sm text-red-600">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 disabled:opacity-50"
          >
            {loading ? 'Cadastrando...' : 'Cadastrar'}
          </button>

          <div className="text-center">
            <Link to="/login" className="text-sm text-teal-700 hover:text-teal-800">
              Já tem conta? Faça login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Register;
