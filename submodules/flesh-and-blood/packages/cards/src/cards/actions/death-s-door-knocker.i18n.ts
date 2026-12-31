import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { deathSDoorKnocker } from "./death-s-door-knocker.ts";

export const deathSDoorKnockerI18n = defineFamilyI18n(deathSDoorKnocker, {
  en: {
    name: "Death's Door Knocker",
    typeText: "Necromancer Action Equipment - Arms",
    text: "Equip this.\nAction - Destroy this: Your next attack this turn gets +3{p}. Go again\nBattleworn",
  },
});
export const { blue: deathSDoorKnockerBlueI18n } = deathSDoorKnockerI18n.cards;
