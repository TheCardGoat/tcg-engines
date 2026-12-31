import type { LegendCardDefinition } from "@tcg/cyberpunk-types";
import { defineCyberpunkCard } from "../../define.ts";
import { prm01LucynaKushinadaFreshBeginningsI18n } from "./lucyna-kushinada-fresh-beginnings.i18n.ts";

export const prm01LucynaKushinadaFreshBeginnings = defineCyberpunkCard(
  {
    id: "36d7419a-7bf3-4201-a6da-3eb14b1f2268",
    canonicalId: "lucyna-kushinada-fresh-beginnings",
    slug: "lucyna-kushinada-fresh-beginnings",
    color: "blue",
    set: { code: "PRM01", name: "Set 1 Promos" },
    printNumber: "004a",
    artist: "Pandart Studio",
    imageUrl: "https://cdn.tcg.online/public/cyberpunk/cards/PRM01/004a.webp",
    rarity: "Nova Rare",
    legality: "legal",
    hasSellTag: true,
    ram: 2,
    type: "legend",
    cost: null,
    power: null,
    classifications: ["Maine's Crew", "Merc", "Netrunner"],
    abilities: [
      {
        kind: "triggered",
        text: "Call: Draw 1. If you control 2 or more min Gigs, draw 2 instead.",
        trigger: { trigger: "call" },
        source: { selector: "self" },
        effects: [
          {
            effect: "draw",
            player: "friendly",
            amount: 1,
            conditions: [
              {
                condition: "hasGigCount",
                controller: "friendly",
                maxValue: 1,
                comparison: "lt",
                value: 2,
              },
            ],
          },
          {
            effect: "draw",
            player: "friendly",
            amount: 2,
            conditions: [
              {
                condition: "hasGigCount",
                controller: "friendly",
                maxValue: 1,
                comparison: "gte",
                value: 2,
              },
            ],
          },
        ],
      },
    ],
  },
  prm01LucynaKushinadaFreshBeginningsI18n,
) satisfies LegendCardDefinition;
