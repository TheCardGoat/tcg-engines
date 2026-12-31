// Reviewed against the printed faces and the card-specific rulings.
import type { SwuLeaderCard } from "@tcg/star-wars-unlimited-types";

export const swuGroguCharmingCompanion = {
  title: "Grogu",
  subtitle: "Charming Companion",
  cost: 4,
  hp: 3,
  power: 0,
  deployBox:
    "While another friendly unit is defending, it gets +1/+0.\nWhile another friendly unit is attacking, the defending unit gets –1/–0.",
  epicAction:
    "When you play a <uq> unit that costs 4 or more: If this leader is ready, you may deploy him.",
  unique: true,
  id: "2168426335",
  rarity: "rare",
  aspects: ["cunning", "heroism"],
  traits: ["force"],
  arena: "ground",
  types: ["leader"],
  setId: {
    set: "ASH",
    number: 18,
  },
  setCodes: [
    {
      set: "ASH",
      number: 18,
    },
  ],
  internalName: "grogu#charming-companion",
  cardType: "leader",
  canonicalId: "grogu#charming-companion",
  slug: "grogu-charming-companion",
  name: "Grogu",
  printings: [
    {
      id: "ASH_018",
      artId: "51772",
      setCode: "ASH",
      collectorNumber: "18",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//08010018_EN_Grogu_Leader_d7224ac11c.png",
    },
    {
      id: "4111292120",
      artId: "swu-db:4111292120",
      setCode: "ASH",
      collectorNumber: "282",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/282.png",
    },
    {
      id: "6626143497",
      artId: "swu-db:6626143497",
      setCode: "ASH",
      collectorNumber: "784",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/784.png",
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "When you play a <uq> unit that costs 4 or more: If this leader is ready, you may deploy him.",
      trigger: { event: "played" },
      effects: [{ type: "optional", effects: [{ type: "deployLeader" }] }],
      face: "leader",
      watch: {
        type: "card",
        zones: ["groundArena", "spaceArena"],
        cardTypes: ["unit", "token", "leader"],
        controller: "friendly",
        unique: true,
        cost: { operator: "gte", value: 4 },
      },
      conditions: [{ type: "sourceStatus", exhausted: false }],
    },
    {
      kind: "constant",
      text: "While another friendly unit is defending, it gets +1/+0.",
      face: "leaderUnit",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            combat: "defending",
            excludeSelf: true,
            controller: "friendly",
          },
          power: 1,
          hp: 0,
        },
      ],
    },
    {
      kind: "constant",
      text: "While another friendly unit is attacking, the defending unit gets –1/–0.",
      face: "leaderUnit",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            combat: "defending",
            controller: "opponent",
          },
          power: -1,
          hp: 0,
        },
      ],
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            combat: "attacking",
            controller: "friendly",
            excludeSelf: true,
          },
        },
      ],
    },
  ],
} satisfies SwuLeaderCard;

export default swuGroguCharmingCompanion;
