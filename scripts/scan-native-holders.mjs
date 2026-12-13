import { runRanges } from "./native-holder-ranges.mjs";
await runRanges({
  base: process.env.VERY_INDEXER_URL || "https://www.veryscan.io/api/v2",
  dir: process.env.HOLDER_OUTPUT_DIR || "work/native-index",
});
