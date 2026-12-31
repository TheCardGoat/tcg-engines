import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";

/** Internal identities, not invented printing IDs. The gallery omits these rules-defined tokens. */
export const ruleTokenProvenance = {
  source: "riftbound-core-rules",
  rulesVersion: "2026-10-09",
  sourceUrl:
    "https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf",
  rules: {
    "token:sand-soldier": "187.3",
    "token:mech": "187.4",
    "token:tentacle": "187.10",
    "token:shadow-clone": "187.11",
    "token:bomb": "187.12",
  },
} as const;

const shadowClone: CardBehavior = {
  effects: [],
  triggers: [
    {
      event: "attack",
      optional: true,
      cardCosts: [{ type: "banish", amount: 1, kinds: ["unit"], from: "trash" }],
      effects: [{ type: "keyword", to: "self", keyword: "assault", amount: 4 }],
    },
  ],
};

const unitTokens: readonly GameplayCard[] = [
  { id: "token:sand-soldier", name: "Sand Soldier", might: 2, tags: ["Shurima"] },
  { id: "token:mech", name: "Mech", might: 3, tags: ["Mech"] },
  { id: "token:tentacle", name: "Tentacle", might: 1, tags: ["Bilgewater"] },
  { id: "token:shadow-clone", name: "Shadow Clone", might: 0, tags: [] },
].map((token) => ({
  ...token,
  kind: "unit",
  domains: [],
  champion: false,
  signature: false,
  token: true,
  cost: { energy: 0, power: 0, domains: [] },
  rulesText: "",
  sourceUrl: ruleTokenProvenance.sourceUrl,
  behavior: token.id === "token:shadow-clone" ? shadowClone : { effects: [] },
}));

export const ruleTokens: readonly GameplayCard[] = [
  ...unitTokens,
  {
    id: "token:bomb",
    name: "Bomb",
    kind: "gear",
    domains: [],
    tags: [],
    champion: false,
    signature: false,
    token: true,
    cost: { energy: 0, power: 0, domains: [] },
    rulesText: "",
    sourceUrl: ruleTokenProvenance.sourceUrl,
    behavior: {
      effects: [],
      keywords: { deploy: 1 },
      triggers: [
        {
          event: "death",
          deathknell: true,
          targets: [{ kind: "unit", relation: "enemy", here: true }],
          effects: [
            { type: "damage", amount: 2, to: { target: 0 } },
            {
              type: "kill",
              to: {
                all: { kind: "gear", name: "Bomb", relation: "friendly", here: true, other: true },
              },
            },
          ],
        },
      ],
    },
  },
];
