// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuLeaderCard } from "@tcg/star-wars-unlimited-types";

export const swuAhsokaTanoTrustInTheForce = {
  title: "Ahsoka Tano",
  subtitle: "Trust in the Force",
  cost: 6,
  hp: 6,
  power: 5,
  text: "Action [Exhaust]: Choose a unit with less power than a friendly unit. It gets +2/+0 for this phase.",
  deployBox:
    "Support (When you deploy this leader, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: You may give a unit with less power than this unit +2/+0 for this phase.",
  epicAction: "Epic Action: If you control 6 or more resources, deploy this leader.",
  unique: true,
  id: "3086126864",
  rarity: "common",
  aspects: ["command", "heroism"],
  traits: ["force", "jedi"],
  arena: "ground",
  keywords: ["support"],
  types: ["leader"],
  setId: {
    set: "ASH",
    number: 9,
  },
  setCodes: [
    {
      set: "ASH",
      number: 9,
    },
  ],
  internalName: "ahsoka-tano#trust-in-the-force",
  cardType: "leader",
  canonicalId: "ahsoka-tano#trust-in-the-force",
  slug: "ahsoka-tano-trust-in-the-force",
  name: "Ahsoka Tano",
  printings: [
    {
      id: "ASH_009",
      artId: "51727",
      setCode: "ASH",
      collectorNumber: "9",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//08010009_EN_Ahsoka_Tano_Leader_d77ad232df.png",
    },
    {
      id: "8774852828",
      artId: "swu-db:8774852828",
      setCode: "ASH",
      collectorNumber: "775",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/775.png",
    },
    {
      id: "9584919361",
      artId: "swu-db:9584919361",
      setCode: "ASH",
      collectorNumber: "273",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/273.png",
    },
  ],
  abilities: [
    {
      kind: "action",
      text: "Action [Exhaust]: Choose a unit with less power than a friendly unit. It gets +2/+0 for this phase.",
      trigger: { event: "action" },
      face: "leader",
      costs: [{ type: "exhaust", target: { type: "self" } }],
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            select: true,
            limit: 1,
            powerBelow: "friendlyUnit",
          },
          power: 2,
          hp: 0,
          duration: "phase",
        },
      ],
    },
    { kind: "keyword", keyword: "support", text: "Support", face: "leaderUnit" },
    {
      kind: "triggered",
      text: "On Attack: You may give a unit with less power than this unit +2/+0 for this phase.",
      trigger: { event: "attack" },
      face: "leaderUnit",
      effects: [
        {
          type: "optional",
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                zones: ["groundArena", "spaceArena"],
                cardTypes: ["unit", "token", "leader"],
                select: true,
                limit: 1,
                powerBelow: "source",
              },
              power: 2,
              hp: 0,
              duration: "phase",
            },
          ],
        },
      ],
    },
    {
      kind: "action",
      trigger: { event: "epicAction" },
      text: "Epic Action: If you control 6 or more resources, deploy this leader.",
      conditions: [
        { type: "resources", controller: "friendly", comparison: { operator: "gte", value: 6 } },
      ],
      face: "leader",
      effects: [{ type: "move", target: { type: "self" }, to: "groundArena" }],
    },
  ],
} satisfies SwuLeaderCard;

export default swuAhsokaTanoTrustInTheForce;
