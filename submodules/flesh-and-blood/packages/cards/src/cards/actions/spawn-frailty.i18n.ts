import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { spawnFrailty } from "./spawn-frailty.ts";

export const spawnFrailtyI18n = defineFamilyI18n(spawnFrailty, {
  en: {
    name: "Spawn Frailty",
    typeText: "Assassin Action - Attack",
    text: "When this hits an Assassin hero, create a Frailty token under their control.",
  },
});
export const { red: spawnFrailtyRedI18n } = spawnFrailtyI18n.cards;
