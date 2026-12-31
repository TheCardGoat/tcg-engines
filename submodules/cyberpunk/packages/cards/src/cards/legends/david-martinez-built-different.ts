import type { LegendCardDefinition } from "@tcg/cyberpunk-types";
import { defineCyberpunkCard } from "../../define.ts";
import { prm01DavidMartinezBuiltDifferentI18n } from "./david-martinez-built-different.i18n.ts";

export const prm01DavidMartinezBuiltDifferent = defineCyberpunkCard(
  {
    id: "7e82c8c5-4859-4c4f-8df3-aca1df3dc74e",
    canonicalId: "david-martinez-built-different",
    slug: "david-martinez-built-different",
    color: "blue",
    set: { code: "PRM01", name: "Set 1 Promos" },
    printNumber: "003",
    artist: "Pandart Studio",
    imageUrl: "https://cdn.tcg.online/public/cyberpunk/cards/PRM01/003.webp",
    rarity: "Nova Rare",
    legality: "legal",
    hasSellTag: false,
    ram: null,
    type: "legend",
    cost: null,
    power: null,
  },
  prm01DavidMartinezBuiltDifferentI18n,
) satisfies LegendCardDefinition;
