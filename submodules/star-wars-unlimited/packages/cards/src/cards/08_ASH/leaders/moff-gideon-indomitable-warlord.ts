// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuLeaderCard } from "@tcg/star-wars-unlimited-types";

export const swuMoffGideonIndomitableWarlord = {
  title: "Moff Gideon",
  subtitle: "Indomitable Warlord",
  cost: 7,
  hp: 8,
  power: 5,
  text: "Action [Exhaust]: If a friendly Imperial unit was defeated this phase, play a unit from your hand. It costs 1 resource less.",
  deployBox:
    "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
  epicAction: "Epic Action: If you control 7 or more resources, deploy this leader.",
  unique: true,
  id: "3621912835",
  rarity: "common",
  aspects: ["command", "villainy"],
  traits: ["imperial", "official"],
  arena: "ground",
  types: ["leader"],
  setId: {
    set: "ASH",
    number: 8,
  },
  setCodes: [
    {
      set: "ASH",
      number: 8,
    },
  ],
  internalName: "moff-gideon#indomitable-warlord",
  cardType: "leader",
  canonicalId: "moff-gideon#indomitable-warlord",
  slug: "moff-gideon-indomitable-warlord",
  name: "Moff Gideon",
  printings: [
    {
      id: "ASH_008",
      artId: "51722",
      setCode: "ASH",
      collectorNumber: "8",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//08010008_EN_Moff_Gideon_Leader_b939d8621a.png",
    },
    {
      id: "4361444460",
      artId: "swu-db:4361444460",
      setCode: "ASH",
      collectorNumber: "272",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/272.png",
    },
    {
      id: "6181266321",
      artId: "swu-db:6181266321",
      setCode: "ASH",
      collectorNumber: "774",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/774.png",
    },
  ],
  abilities: [
    {
      kind: "action",
      text: "Action [Exhaust]: If a friendly Imperial unit was defeated this phase, play a unit from your hand. It costs 1 resource less.",
      trigger: { event: "action" },
      face: "leader",
      costs: [{ type: "exhaust", target: { type: "self" } }],
      conditions: [{ type: "friendlyTraitDefeated", trait: "imperial" }],
      effects: [
        {
          type: "play",
          target: { type: "card", controller: "friendly", cardTypes: ["unit"], zones: ["hand"] },
          discount: 1,
        },
      ],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "ambush",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "ambush" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "grit",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "grit" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "hidden",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "hidden" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "overwhelm",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "overwhelm" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "saboteur",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "saboteur" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "sentinel",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "sentinel" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "shielded",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "shielded" }],
    },
    {
      kind: "constant",
      text: "This unit gains each of the following keywords if it is on an Imperial unit in your discard pile: Ambush, Grit, Hidden, Overwhelm, Saboteur, Sentinel, Shielded, Support.",
      face: "leaderUnit",
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["unit"],
            traits: ["imperial"],
            zones: ["discard"],
            printedKeyword: "support",
          },
        },
      ],
      effects: [{ type: "gainKeyword", target: { type: "self" }, keyword: "support" }],
    },
    {
      kind: "action",
      trigger: { event: "epicAction" },
      text: "Epic Action: If you control 7 or more resources, deploy this leader.",
      conditions: [
        { type: "resources", controller: "friendly", comparison: { operator: "gte", value: 7 } },
      ],
      face: "leader",
      effects: [{ type: "move", target: { type: "self" }, to: "groundArena" }],
    },
  ],
} satisfies SwuLeaderCard;

export default swuMoffGideonIndomitableWarlord;
