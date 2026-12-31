import type { GearCardDefinition } from "@tcg/cyberpunk-types";
import { defineCyberpunkCard } from "../../define.ts";
import { edgerunneropens1GutsRebeccaSCarnageI18n } from "./guts-rebecca-s-carnage.i18n.ts";

export const edgerunneropens1GutsRebeccaSCarnage = defineCyberpunkCard(
  {
    id: "3210cb61-516e-4636-9537-d8c67ddf71f3",
    canonicalId: "guts-rebecca-s-carnage",
    slug: "guts-rebecca-s-carnage",
    color: "red",
    set: { code: "edgerunneropens1", name: "Edgerunner Open S 1" },
    printNumber: "055",
    artist: "Divebound Studio",
    imageUrl: "https://cdn.tcg.online/public/cyberpunk/cards/edgerunneropens1/055.webp",
    rarity: "Nova Rare",
    legality: "legal",
    hasSellTag: true,
    ram: null,
    type: "gear",
    cost: 2,
    power: 2,
    attachment: {
      text: "Equip to a unit or face-up legend.",
      target: {
        selector: "card",
        controller: "friendly",
        zones: ["field", "legendArea"],
        cardTypes: ["unit", "legend"],
        face: "faceUp",
      },
    },
  },
  edgerunneropens1GutsRebeccaSCarnageI18n,
) satisfies GearCardDefinition;
