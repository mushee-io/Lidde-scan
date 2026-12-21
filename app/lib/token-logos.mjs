// Local, contract-scoped branding for VeryChain mainnet (chain ID 4613).
const logos = new Map([
  ["0x39ceb3c9524e6ef59c556a4890e57c54c5bb2e52", "/brand/33lyde.webp"],
]);

export function localTokenLogo(token) {
  const address = token?.address_hash || token?.hash || token?.address;
  return typeof address === "string" ? logos.get(address.toLowerCase()) ?? null : null;
}
