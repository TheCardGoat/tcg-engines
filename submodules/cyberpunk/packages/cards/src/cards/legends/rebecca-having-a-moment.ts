import type { LegendCardDefinition } from "@tcg/cyberpunk-types";
import { defineCyberpunkCard } from "../../define.ts";
import { prm01RebeccaHavingAMomentI18n } from "./rebecca-having-a-moment.i18n.ts";

export const prm01RebeccaHavingAMoment = defineCyberpunkCard(
  {
    id: "4acee220-f0ae-4bdc-85c9-f8e70ba99673",
    canonicalId: "rebecca-having-a-moment",
    slug: "rebecca-having-a-moment",
    color: "red",
    set: {
      code: "PRM01",
      name: "Set 1 Promos",
    },
    printNumber: "007",
    artist: "Pandart Studio",
    imageUrl: "https://cdn.tcg.online/public/cyberpunk/cards/PRM01/007.webp",
    rarity: "Nova Rare",
    legality: "not-legal",
    hasSellTag: false,
    ram: null,
    type: "legend",
    cost: null,
    power: null,
  },
  prm01RebeccaHavingAMomentI18n,
) satisfies LegendCardDefinition;
