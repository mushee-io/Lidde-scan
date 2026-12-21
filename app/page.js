import HomeClient from "./components/HomeClient";
import { networkOverview } from "./lib/network-server";
export const dynamic = "force-dynamic";
export default async function Page() {
  let initialData = null;
  let timer;
  try {
    initialData = await Promise.race([
      networkOverview(),
      new Promise(resolve => { timer = setTimeout(() => resolve(null), 1500); }),
    ]);
  } catch { /* No fabricated cold-start data. */ }
  finally { clearTimeout(timer); }
  return <HomeClient initialData={initialData} />;
}
