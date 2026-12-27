import type { Debtor, Transaction } from "./types";

/*
 * "Paguei eu": an expense you paid for several people keeps who owes you
 * (`debtors`). A person counts as paid once reimbursements linked to this
 * expense with their name (`covers[].person`) reach their part. Money linked
 * without a name fills the people still owing, in order.
 */

export const personKey = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Same person if one name is the start of the other ("Martim" / "Martim S Duarte"). */
export function samePerson(a: string, b: string): boolean {
  const x = personKey(a);
  const y = personKey(b);
  if (!x || !y) return false;
  return x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `);
}

export type DebtorStatus = Debtor & { paidCents: number; paid: boolean };

/** Where each person stands on a shared expense. */
export function debtStatus(expense: Transaction, all: Transaction[]): DebtorStatus[] {
  const debtors = expense.debtors ?? [];
  if (!debtors.length) return [];
  const paid = new Map<number, number>();
  let loose = 0;
  for (const t of all) {
    if (t.type !== "income") continue;
    for (const c of t.covers ?? []) {
      if (c.txId !== expense.id) continue;
      const i = c.person ? debtors.findIndex((d) => samePerson(d.name, c.person!)) : -1;
      if (i >= 0) paid.set(i, (paid.get(i) ?? 0) + c.amountCents);
      else loose += c.amountCents;
    }
  }
  return debtors.map((d, i) => {
    let p = paid.get(i) ?? 0;
    if (p < d.amountCents && loose > 0) {
      const take = Math.min(loose, d.amountCents - p);
      p += take;
      loose -= take;
    }
    return { ...d, paidCents: p, paid: p >= d.amountCents };
  });
}

/** Everyone who still owes you, across every shared expense. */
export function openDebts(all: Transaction[]) {
  const out: { person: string; cents: number; items: { tx: Transaction; cents: number }[] }[] = [];
  for (const t of all) {
    if (t.type !== "expense" || !t.debtors?.length) continue;
    for (const d of debtStatus(t, all)) {
      const left = d.amountCents - d.paidCents;
      if (left <= 0) continue;
      let row = out.find((r) => samePerson(r.person, d.name));
      if (!row) out.push((row = { person: d.name, cents: 0, items: [] }));
      row.cents += left;
      row.items.push({ tx: t, cents: left });
    }
  }
  return out.sort((a, b) => b.cents - a.cents);
}
