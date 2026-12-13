import { readFile } from "node:fs/promises";
import { validateSnapshot } from "../app/lib/native-holder-snapshot.mjs";
const snapshot = validateSnapshot(
  JSON.parse(
    await readFile(
      (process.env.HOLDER_OUTPUT_DIR || "work/native-index") +
        "/native-holders.json",
      "utf8",
    ),
  ),
);
const repo = process.env.GITHUB_REPOSITORY,
  token = process.env.GITHUB_TOKEN;
if (!repo || !token) throw Error("GitHub publishing credentials are missing");
const endpoint = "https://api.github.com/repos/" + repo;
const headers = {
  authorization: "Bearer " + token,
  accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "content-type": "application/json",
};
async function api(path, method = "GET", body) {
  const r = await fetch(endpoint + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw Error("GitHub publish HTTP " + r.status);
  return r.json();
}
const branch = "data/native-holders",
  path = "/contents/native-holders.json";
let existing;
try {
  existing = await api(path + "?ref=" + encodeURIComponent(branch));
} catch (e) {
  throw Error(
    "Snapshot branch must be bootstrapped before scheduled publishing: " +
      e.message,
  );
}
const previous = JSON.parse(
  Buffer.from(existing.content, "base64").toString("utf8"),
);
if (Date.parse(previous.completed_at) >= Date.parse(snapshot.completed_at)) {
  console.log("A newer snapshot is already published.");
  process.exit(0);
}
await api(path, "PUT", {
  message: "Refresh native VERY holder snapshot [skip ci]",
  branch,
  sha: existing.sha,
  content: Buffer.from(JSON.stringify(snapshot, null, 2) + "\n").toString(
    "base64",
  ),
});
console.log("Published " + snapshot.total_holders + " indexed VERY holders.");
