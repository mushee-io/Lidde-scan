import { supply } from "../../data/supply.mjs";
export function GET() {
  return Response.json(supply, {
    headers: { "Cache-Control": "public, s-maxage=3600" },
  });
}
