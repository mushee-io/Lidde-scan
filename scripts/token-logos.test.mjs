import test from "node:test";
import assert from "node:assert/strict";
import { localTokenLogo } from "../app/lib/token-logos.mjs";

const contract = "0x39CEB3c9524E6ef59C556A4890e57c54c5BB2E52";
test("Lyde logo matches the contract, irrespective of address casing", () => {
  assert.equal(localTokenLogo({address_hash: contract}), "/brand/33lyde.webp");
  assert.equal(localTokenLogo({address: contract.toLowerCase()}), "/brand/33lyde.webp");
  assert.equal(localTokenLogo({hash: contract}), "/brand/33lyde.webp");
});
test("Unrelated tokens cannot obtain the Lyde logo by copying its symbol", () => {
  assert.equal(localTokenLogo({symbol: "LYE", address_hash: "0x" + "1".repeat(40)}), null);
  assert.equal(localTokenLogo({symbol: "LYE"}), null);
  assert.equal(localTokenLogo(null), null);
});
