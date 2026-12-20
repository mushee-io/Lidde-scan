import { unstable_cache } from "next/cache";
import { supply } from "../../data/supply.mjs";
const check = unstable_cache(
  async () => {
    const urls = supply.sources.slice(0, 2).map((x) => x.url);
    const texts = await Promise.all(
      urls.map(async (url) => {
        const r = await fetch(url, {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) throw Error("Official source unavailable");
        return r.text();
      }),
    );
    if (
      !texts.every((s) => s.includes("10,000,000,000")) ||
      !texts[1].toLowerCase().includes("fixed")
    )
      throw Error("Supply policy needs review");
    return {
      source_checked_at: new Date().toISOString(),
      source_check_status:
        "Expected reported issuance policy still present; independent circulation remains unverified",
    };
  },
  ["official-supply-policy-v1"],
  { revalidate: 86400 },
);
export const dynamic = "force-dynamic";
export async function GET() {
  let status;
  try {
    status = await check();
  } catch {
    status = {
      source_checked_at: null,
      source_check_status:
        "Official source check unavailable or policy changed. Last manually reviewed figures retained.",
    };
  }
  return Response.json(
    { ...supply, ...status },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=300" } },
  );
}
