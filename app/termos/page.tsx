export const metadata = { title: "Termos · GGV" };

/** Public page (no login) required to register the Open Banking app. */
export default function Termos() {
  return (
    <div className="space-y-4 pt-1 text-sm leading-relaxed text-ink">
      <h1 className="text-3xl font-semibold tracking-tight">Termos de utilização</h1>
      <p>
        A GGV é uma aplicação de uso estritamente pessoal, do seu dono, Guilherme Gonçalves Veríssimo. Não é oferecida
        ao público nem a outros utilizadores.
      </p>
      <p>
        O acesso a dados bancários é apenas de leitura, limitado às contas autorizadas pelo dono, e serve unicamente
        para registar as suas próprias despesas e receitas. A aplicação não inicia pagamentos.
      </p>
      <p>Contacto: it@av-group.pt</p>
    </div>
  );
}
