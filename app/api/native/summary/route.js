import initialSnapshot from "../../../data/native-holders.json";
import { validateSnapshot } from "../../../lib/native-holder-snapshot.mjs";
export const revalidate = 300;
const url =
  "https://raw.githubusercontent.com/mushee-io/Lidde-scan/data/native-holders/native-holders.json";
export async function GET() {
  try {
    const r = await fetch(url, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error("Snapshot not ready");
    const snapshot = validateSnapshot(await r.json());
    return Response.json(snapshot, {
      headers: {
        "Cache-Control":
          "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch {
    try {
      return Response.json(
        { ...validateSnapshot(initialSnapshot), source_status: "fallback" },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {}
    return Response.json(
      {
        total_holders: null,
        status: "pending",
        error: "The holder index is preparing its first complete snapshot.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
