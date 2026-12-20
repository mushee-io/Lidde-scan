import { unstable_cache } from "next/cache";
import initialSnapshot from "../../../data/native-holders.json";
import { validateSnapshot } from "../../../lib/native-holder-snapshot.mjs";
const load = unstable_cache(
  async () => {
    const r = await fetch(
      "https://raw.githubusercontent.com/mushee-io/Lidde-scan/data/native-holders/native-holders.json",
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!r.ok) throw Error("Snapshot unavailable");
    return validateSnapshot(await r.json());
  },
  ["complete-holder-snapshot-v2"],
  { revalidate: 300 },
);
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(validateSnapshot(await load()), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    });
  } catch {
    try {
      return Response.json(
        { ...validateSnapshot(initialSnapshot), source_status: "fallback" },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      return Response.json(
        { total_holders: null, error: "No complete snapshot is available" },
        { status: 503 },
      );
    }
  }
}
