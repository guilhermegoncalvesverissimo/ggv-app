export const metadata = { title: "Privacidade · GGV" };

/** Public page (no login) required to register the Open Banking app. */
export default function Privacidade() {
  return (
    <div className="space-y-4 pt-1 text-sm leading-relaxed text-ink">
      <h1 className="text-3xl font-semibold tracking-tight">Privacidade</h1>
      <p>
        A GGV é uma aplicação pessoal, usada apenas pelo seu dono, Guilherme Gonçalves Veríssimo. Não tem outros
        utilizadores.
      </p>
      <p>
        Quando ligada a uma conta bancária (através do Enable Banking), a aplicação lê apenas os movimentos e saldos
        das contas que o próprio dono autorizou, para os mostrar na sua carteira pessoal. Os dados ficam guardados numa
        base de dados privada (Supabase, UE), não são partilhados com terceiros nem usados para qualquer outro fim.
      </p>
      <p>A autorização pode ser revogada a qualquer momento no banco ou na própria aplicação, e os dados apagados a pedido.</p>
      <p>Contacto: it@av-group.pt</p>
    </div>
  );
}
