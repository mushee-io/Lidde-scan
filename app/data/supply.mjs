export const supply = {
  chain_id: 4613,
  asset: "VERY",
  maximum_supply: "10000000000",
  reported_total_supply: "10000000000",
  onchain_total_supply: null,
  circulating_supply: null,
  circulation_percentage: null,
  non_circulating_supply: null,
  verified_excluded_addresses: [],
  reviewed_at: "2026-12-20",
  source_updated_at: "2026-10-12",
  sources: [
    {
      label: "Official tokenomics",
      url: "https://www.verylabs.io/whitepaper/en/tokenomics/",
    },
    {
      label: "Official supply policy",
      url: "https://verylabs.zendesk.com/hc/en-us/articles/48222915526809-What-is-the-total-supply-of-VERY-Coin",
    },
    {
      label: "Vesting and payout records",
      url: "https://www.verylabs.io/whitepaper/en/vesting/",
    },
    {
      label: "Burn methodology",
      url: "https://www.verylabs.io/whitepaper/en/economy/",
    },
  ],
  methodology:
    "The official policy establishes a fixed 10 billion issuance and cap. This is a project-reported figure, not an independently reconciled burn-adjusted on-chain total. Allocation percentages, unlocks and reported mining payouts are not circulating supply. A verified address registry covering locked, treasury, unspent allocations and burn execution is missing; circulating supply, its percentage and non-circulating supply therefore remain unavailable.",
  exclusions: [
    {
      category: "Team/advisors",
      status:
        "Recipient-specific vesting and post-listing lockup; address-level execution not verified.",
    },
    {
      category: "Treasury, grants, marketing and liquidity",
      status:
        "Allocation or unlock is not proof of circulation; current excluded balances not verified.",
    },
    {
      category: "Burns",
      status:
        "Policy percentages are not cumulative executed burns; no balances subtracted without verified records.",
    },
  ],
};
