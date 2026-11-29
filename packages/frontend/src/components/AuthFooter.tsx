import { Link } from 'react-router-dom';

export function AuthFooter() {
  return (
    <footer className="mt-10 text-center text-xs text-gray-500 dark:text-teal-400/50">
      <p>© {new Date().getFullYear()} Memora</p>
      <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <Link
          to="/termos"
          className="hover:text-teal-700 dark:hover:text-teal-300"
        >
          Termos de Uso
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          to="/privacidade"
          className="hover:text-teal-700 dark:hover:text-teal-300"
        >
          Política de Privacidade
        </Link>
      </p>
    </footer>
  );
}
