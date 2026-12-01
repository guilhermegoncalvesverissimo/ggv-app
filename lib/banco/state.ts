import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The bank sends the user back to /api/banco/callback, often in a different
 * browser than the installed app (no session cookie there). So the consent
 * request carries its own proof: a `state` signed with APP_SECRET that holds
 * the bank chosen and an expiry. Nothing else about the callback is trusted.
 */
type Payload = { name: string; country: string; exp: number };

const key = () => {
  const s = process.env.APP_SECRET;
  if (!s) throw new Error("APP_SECRET não está definido.");
  return `bank-state:${s}`;
};

export function signState(name: string, country: string): string {
  const body = Buffer.from(JSON.stringify({ name, country, exp: Date.now() + 30 * 60_000 } satisfies Payload)).toString(
    "base64url"
  );
  const mac = createHmac("sha256", key()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyState(state: string | null): Payload | null {
  if (!state) return null;
  const [body, mac] = state.split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(createHmac("sha256", key()).update(body).digest("base64url"));
  const got = Buffer.from(mac);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}
