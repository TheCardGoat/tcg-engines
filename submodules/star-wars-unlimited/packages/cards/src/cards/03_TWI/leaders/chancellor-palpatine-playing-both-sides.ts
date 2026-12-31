// Reviewed against the printed faces and the card-specific rulings.
import type { SwuLeaderCard } from "@tcg/star-wars-unlimited-types";

export const swuChancellorPalpatinePlayingBothSides = {
  title: "Chancellor Palpatine",
  backSideTitle: "Darth Sidious",
  subtitle: "Playing Both Sides",
  text: "This leader starts the game with this side faceup.\nAction [Exhaust]: If a friendly Heroism unit was defeated this phase, draw a card, heal 2 damage from your base, then flip this leader.",
  deployBox:
    "Action [Exhaust]: If you played a Villainy card this phase, create a Clone Trooper token, deal 2 damage to each enemy base, then flip this leader.",
  unique: true,
  rules:
    "Palpatine's leader ability still can be used as an action even if no friendly Heroism unit was defeated this phase (but you don't resolve any of the listed effects). The same applies to Sidious's leader ability.\nWhen Chancellor Palpatine or Darth Sidious flip due to their leader ability, they remain exhausted.\n",
  id: "0026166404",
  rarity: "rare",
  aspects: ["cunning", "heroism"],
  traits: ["republic", "official"],
  types: ["leader"],
  setId: {
    set: "TWI",
    number: 17,
  },
  backSideAspects: ["cunning", "villainy"],
  backSideTraits: ["force", "separatist", "sith"],
  setCodes: [
    {
      set: "TWI",
      number: 17,
    },
  ],
  internalName: "chancellor-palpatine#playing-both-sides",
  cardType: "leader",
  canonicalId: "chancellor-palpatine#playing-both-sides",
  slug: "chancellor-palpatine-playing-both-sides",
  name: "Chancellor Palpatine",
  printings: [
    {
      id: "TWI_017",
      artId: "14286",
      setCode: "TWI",
      collectorNumber: "17",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0301017_EN_Chancellor_Palpatine_Leader_a8c545e662.png",
    },
    {
      id: "1954229614",
      artId: "14286",
      setCode: "TWI",
      collectorNumber: "274",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0303274_EN_Chancellor_Palpatine_Leader_60d645e558.png",
    },
    {
      id: "5178885370",
      artId: "14286",
      setCode: "TWI",
      collectorNumber: "292",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0302292_EN_Chancellor_Palpatine_Leader_52ded46c29.png",
    },
  ],
  abilities: [
    {
      kind: "action",
      text: "This leader starts the game with this side faceup.\nAction [Exhaust]: If a friendly Heroism unit was defeated this phase, draw a card, heal 2 damage from your base, then flip this leader.",
      face: "leader",
      trigger: { event: "action" },
      costs: [{ type: "exhaust", target: { type: "self" } }],
      conditions: [{ type: "heroDefeated" }],
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        { type: "heal", target: { type: "base", controller: "friendly" }, amount: 2 },
        { type: "flipLeader" },
      ],
    },
    {
      kind: "action",
      text: "Action [Exhaust]: If you played a Villainy card this phase, create a Clone Trooper token, deal 2 damage to each enemy base, then flip this leader.",
      face: "leaderBack",
      trigger: { event: "action" },
      costs: [{ type: "exhaust", target: { type: "self" } }],
      conditions: [{ type: "playedVillainy" }],
      effects: [
        { type: "createToken", token: "cloneTrooper" },
        { type: "damage", target: { type: "base", controller: "opponent" }, amount: 2 },
        { type: "flipLeader" },
      ],
    },
  ],
} satisfies SwuLeaderCard;

export default swuChancellorPalpatinePlayingBothSides;
