import { Link } from 'react-router-dom';
import { ThemeToggle } from '../../components/ThemeToggle';

export default function Terms() {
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
          Termos de Uso
        </h1>
        <p className="mt-2 text-sm text-gray-500 dark:text-teal-400/60">
          Última atualização: 28 de novembro de 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-gray-700 dark:text-teal-100/80">
          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              1. Aceitação
            </h2>
            <p className="mt-2">
              Ao criar uma conta ou usar o Memora, você concorda com estes Termos
              de Uso. Se não concordar, não utilize o serviço.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              2. Descrição do serviço
            </h2>
            <p className="mt-2">
              O Memora é um assistente de conversação com memória contextual. O
              serviço pode ser alterado, interrompido ou descontinuado a qualquer
              momento, com ou sem aviso prévio.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              3. Conta e responsabilidade
            </h2>
            <p className="mt-2">
              Você é responsável por manter a confidencialidade das suas
              credenciais e por toda atividade realizada na sua conta. Informe-nos
              imediatamente em caso de uso não autorizado.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              4. Uso aceitável
            </h2>
            <p className="mt-2">
              É proibido usar o Memora para atividades ilegais, abusivas,
              fraudulentas, que violem direitos de terceiros, ou que comprometam
              a segurança ou disponibilidade do serviço. Reservamo-nos o direito
              de suspender ou encerrar contas que violem estas regras.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              5. Conteúdo
            </h2>
            <p className="mt-2">
              Você mantém os direitos sobre o conteúdo que envia. Ao usar o
              serviço, autoriza o processamento desse conteúdo na medida
              necessária para operar e melhorar o Memora. As respostas geradas
              por IA podem conter imprecisões; use-as com julgamento próprio.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              6. Limitação de responsabilidade
            </h2>
            <p className="mt-2">
              O serviço é oferecido “como está”, sem garantias de
              disponibilidade, precisão ou adequação a um fim específico. Na
              máxima extensão permitida pela lei, não nos responsabilizamos por
              danos indiretos, lucros cessantes ou perda de dados decorrentes do
              uso do Memora.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              7. Alterações
            </h2>
            <p className="mt-2">
              Podemos atualizar estes termos periodicamente. O uso contínuo após
              a publicação de alterações constitui aceitação da versão
              atualizada.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
              8. Contato
            </h2>
            <p className="mt-2">
              Dúvidas sobre estes termos: use o canal de suporte indicado no
              produto ou o e-mail de contato da conta Memora.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
