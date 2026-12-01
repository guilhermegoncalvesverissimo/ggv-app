import { createSign, randomUUID } from "node:crypto";

/**
 * Enable Banking (Open Banking aggregator) client. Server-only.
 * Auth is a short-lived JWT signed with the application's private RSA key,
 * with the application id as `kid`.
 * Env: ENABLE_BANKING_APP_ID, ENABLE_BANKING_PRIVATE_KEY (the .pem contents).
 */
const BASE = "https://api.enablebanking.com";

export class BankConfigError extends Error {}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

function privateKey(): string {
  const raw = process.env.ENABLE_BANKING_PRIVATE_KEY;
  if (!raw) throw new BankConfigError("Falta ENABLE_BANKING_PRIVATE_KEY na Vercel.");
  // Pasted into a one-line field, newlines often arrive as literal "\n".
  return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}

function jwt(): string {
  const kid = process.env.ENABLE_BANKING_APP_ID;
  if (!kid) throw new BankConfigError("Falta ENABLE_BANKING_APP_ID na Vercel.");
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ typ: "JWT", alg: "RS256", kid }));
  const body = b64url(
    JSON.stringify({ iss: "enablebanking.com", aud: "api.enablebanking.com", iat: now, exp: now + 3600, jti: randomUUID() })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${body}`);
  return `${head}.${body}.${signer.sign(privateKey()).toString("base64url")}`;
}

export async function eb<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(BASE + path, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${jwt()}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text.slice(0, 300);
    try {
      const j = JSON.parse(text) as { message?: string; detail?: unknown; error?: string };
      msg = j.message ?? j.error ?? (typeof j.detail === "string" ? j.detail : msg);
    } catch {
      /* not JSON */
    }
    throw new Error(`Enable Banking ${r.status}: ${msg}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

export type Aspsp = { name: string; country: string; logo?: string };

export type EbAccount = {
  uid: string;
  account_id?: { iban?: string };
  name?: string;
  details?: string;
  currency?: string;
};

export type EbTransaction = {
  entry_reference?: string | null;
  transaction_id?: string | null;
  transaction_amount: { currency: string; amount: string };
  credit_debit_indicator: "DBIT" | "CRDT";
  status?: string;
  booking_date?: string | null;
  value_date?: string | null;
  transaction_date?: string | null;
  creditor?: { name?: string | null } | null;
  debtor?: { name?: string | null } | null;
  remittance_information?: string[] | null;
  note?: string | null;
};
