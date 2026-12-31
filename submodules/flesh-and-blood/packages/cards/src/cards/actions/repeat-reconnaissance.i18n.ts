import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { repeatReconnaissance } from "./repeat-reconnaissance.ts";

export const repeatReconnaissanceI18n = defineFamilyI18n(repeatReconnaissance, {
  en: {
    name: "Repeat Reconnaissance",
    typeText: "Assassin Action - Attack",
    text: 'Stealth\nIf you are Uzuri, this gets "When this is defended by 2 or more cards, you may put an attack action card with cost 2 from your graveyard on the bottom of your deck."',
  },
});
export const {
  red: repeatReconnaissanceRedI18n,
  yellow: repeatReconnaissanceYellowI18n,
  blue: repeatReconnaissanceBlueI18n,
} = repeatReconnaissanceI18n.cards;
