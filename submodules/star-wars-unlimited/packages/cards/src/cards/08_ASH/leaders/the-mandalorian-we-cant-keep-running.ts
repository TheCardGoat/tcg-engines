// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuLeaderCard } from "@tcg/star-wars-unlimited-types";

export const swuTheMandalorianWeCantKeepRunning = {
  title: "The Mandalorian",
  subtitle: "We Can't Keep Running",
  cost: 6,
  hp: 6,
  power: 4,
  text: "When you take the initiative: You may pay 1 resource. If you do, draw a card.",
  deployBox:
    "Support (When you deploy this leader, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: If you have the initiative, you may draw a card.",
  epicAction: "Epic Action: If you control 6 or more resources, deploy this leader.",
  unique: true,
  id: "8802018613",
  rarity: "rare",
  aspects: ["aggression", "heroism"],
  traits: ["mandalorian"],
  arena: "ground",
  keywords: ["support"],
  types: ["leader"],
  setId: {
    set: "ASH",
    number: 14,
  },
  setCodes: [
    {
      set: "ASH",
      number: 14,
    },
  ],
  internalName: "the-mandalorian#we-cant-keep-running",
  cardType: "leader",
  canonicalId: "the-mandalorian#we-cant-keep-running",
  slug: "the-mandalorian-we-cant-keep-running",
  name: "The Mandalorian",
  printings: [
    {
      id: "ASH_014",
      artId: "51752",
      setCode: "ASH",
      collectorNumber: "14",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//08010014_EN_The_Mandalorian_Leader_425f39b1be.png",
    },
    {
      id: "8980488771",
      artId: "swu-db:8980488771",
      setCode: "ASH",
      collectorNumber: "278",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/278.png",
    },
    {
      id: "9140170409",
      artId: "swu-db:9140170409",
      setCode: "ASH",
      collectorNumber: "780",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/780.png",
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "When you take the initiative: You may pay 1 resource. If you do, draw a card.",
      trigger: { event: "initiativeTaken" },
      face: "leader",
      conditions: [{ type: "readyResources", amount: 1 }],
      effects: [
        {
          type: "optional",
          effects: [
            { type: "payResources", amount: 1 },
            { type: "draw", controller: "friendly", amount: 1 },
          ],
        },
      ],
    },
    { kind: "keyword", keyword: "support", text: "Support", face: "leaderUnit" },
    {
      kind: "triggered",
      text: "On Attack: If you have the initiative, you may draw a card.",
      trigger: { event: "attack" },
      face: "leaderUnit",
      conditions: [{ type: "hasInitiative", controller: "friendly" }],
      effects: [
        { type: "optional", effects: [{ type: "draw", controller: "friendly", amount: 1 }] },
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

export default swuTheMandalorianWeCantKeepRunning;
