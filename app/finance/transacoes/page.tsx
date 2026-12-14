import { redirect } from "next/navigation";

// The transaction list now lives on Despesas.
export default function TransacoesPage() {
  redirect("/finance/despesas#transacoes");
}
