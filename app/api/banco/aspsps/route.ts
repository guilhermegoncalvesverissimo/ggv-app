import { NextResponse } from "next/server";
import { eb, type Aspsp } from "@/lib/banco/enable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Banks available through Enable Banking in Portugal (Revolut first). */
export async function GET() {
  try {
    const j = await eb<{ aspsps: Aspsp[] }>("/aspsps?country=PT");
    let all = j.aspsps ?? [];
    // Revolut is sometimes only listed under its Lithuanian licence.
    if (!all.some((a) => /revolut/i.test(a.name))) {
      const lt = await eb<{ aspsps: Aspsp[] }>("/aspsps?country=LT").catch(() => ({ aspsps: [] as Aspsp[] }));
      all = [...(lt.aspsps ?? []).filter((a) => /revolut/i.test(a.name)), ...all];
    }
    const list = all
      .map((a) => ({ name: a.name, country: a.country, logo: a.logo }))
      .sort((a, b) => Number(/revolut/i.test(b.name)) - Number(/revolut/i.test(a.name)) || a.name.localeCompare(b.name));
    return NextResponse.json({ aspsps: list });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
