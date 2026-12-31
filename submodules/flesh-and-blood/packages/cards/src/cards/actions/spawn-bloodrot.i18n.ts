import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { spawnBloodrot } from "./spawn-bloodrot.ts";

export const spawnBloodrotI18n = defineFamilyI18n(spawnBloodrot, {
  en: {
    name: "Spawn Bloodrot",
    typeText: "Assassin Action - Attack",
    text: "When this hits an Assassin hero, create a Bloodrot Pox token under their control.",
  },
});
export const { red: spawnBloodrotRedI18n } = spawnBloodrotI18n.cards;
