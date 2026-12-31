import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { cutToShreds } from "./cut-to-shreds.ts";

export const cutToShredsI18n = defineFamilyI18n(cutToShreds, {
  en: {
    name: "Cut to Shreds",
    typeText: "Necromancer Action - Attack",
    text: "When this attacks, you may {t} a shears you control. If you do, this gets piercing 2.",
  },
});
export const { red: cutToShredsRedI18n } = cutToShredsI18n.cards;
