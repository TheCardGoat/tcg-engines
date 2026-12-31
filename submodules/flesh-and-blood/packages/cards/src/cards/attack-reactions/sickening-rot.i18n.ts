import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sickeningRot } from "./sickening-rot.ts";

export const sickeningRotI18n = defineFamilyI18n(sickeningRot, {
  en: {
    name: "Sickening Rot",
    typeText: "Assassin Attack Reaction",
    text: "If the defending hero is infected, deal 2 damage to them unless they pay {r}{r}{r}.",
  },
});
export const { blue: sickeningRotBlueI18n } = sickeningRotI18n.cards;
