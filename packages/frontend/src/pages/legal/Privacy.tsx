import { Link } from 'react-router-dom';
import { ThemeToggle } from '../../components/ThemeToggle';

export default function Privacy() {
  return (
    <div className="relative min-h-screen bg-teal-50/40 px-4 py-12 dark:bg-[#020808]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <article className="mx-auto w-full max-w-2xl rounded-2xl border border-teal-100 bg-white px-8 py-10 dark:border-white/10 dark:bg-[#0a1414]">
        <Link
          to="/login"
          className="text-sm text-teal-700 hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200"
        >
          ← Voltar
        </Link>
        <h1 className="font-display mt-6 text-3xl font-semibold tracking-tight text-teal-900 dark:text-teal-100">
          Política de Privacidade
        </h1>
        <p className="mt-2 text-sm text-gray-500 dark:text-teal-400/60">
          Última atualização: 28 de novembro de 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-gray-700 dark:text-teal-100/80">
          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              1. Introdução
            </h2>
            <p className="mt-2">
              Esta Política descreve como o Memora coleta, usa e protege
              informações pessoais quando você utiliza o serviço.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              2. Dados que coletamos
            </h2>
            <p className="mt-2">Podemos coletar:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                Dados de conta: nome, e-mail e senha (armazenada de forma
                segura).
              </li>
              <li>
                Conteúdo das conversas e metadados necessários ao funcionamento
                do chat.
              </li>
              <li>
                Dados técnicos básicos de uso (por exemplo, horário de acesso e
                erros).
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              3. Como usamos os dados
            </h2>
            <p className="mt-2">Utilizamos as informações para:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Autenticar sua conta e prestar o serviço de conversação.</li>
              <li>
                Manter contexto e memória das conversas, conforme o produto.
              </li>
              <li>Melhorar estabilidade, segurança e experiência de uso.</li>
              <li>Cumprir obrigações legais quando aplicável.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              4. Compartilhamento
            </h2>
            <p className="mt-2">
              Não vendemos seus dados pessoais. Podemos compartilhar informações
              com provedores de infraestrutura e modelos de IA estritamente
              necessários para operar o serviço, sujeitos a obrigações de
              confidencialidade, ou quando exigido por lei.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              5. Armazenamento e segurança
            </h2>
            <p className="mt-2">
              Adotamos medidas razoáveis para proteger seus dados. Nenhum método
              de transmissão ou armazenamento é totalmente seguro; use o serviço
              ciente desse risco residual.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              6. Retenção e exclusão
            </h2>
            <p className="mt-2">
              Mantemos os dados enquanto sua conta estiver ativa ou pelo tempo
              necessário às finalidades descritas. Você pode solicitar a
              exclusão da conta e dos dados associados, sujeitos a retenções
              legais mínimas.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              7. Seus direitos
            </h2>
            <p className="mt-2">
              Dependendo da legislação aplicável (incluindo a LGPD), você pode
              solicitar acesso, correção, portabilidade ou exclusão dos seus
              dados pessoais, bem como informações sobre o tratamento realizado.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              8. Cookies e armazenamento local
            </h2>
            <p className="mt-2">
              Usamos armazenamento local do navegador para sessão (token) e
              preferências (como tema claro/escuro). Não utilizamos cookies de
              publicidade de terceiros.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              9. Alterações
            </h2>
            <p className="mt-2">
              Esta política pode ser atualizada. A data no topo indica a versão
              vigente. O uso contínuo após alterações implica ciência da nova
              versão.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              10. Contato
            </h2>
            <p className="mt-2">
              Para exercer direitos ou tirar dúvidas sobre privacidade, entre em
              contato pelo canal de suporte do Memora.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
