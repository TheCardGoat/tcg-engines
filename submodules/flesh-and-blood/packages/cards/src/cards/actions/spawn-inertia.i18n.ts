import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { spawnInertia } from "./spawn-inertia.ts";

export const spawnInertiaI18n = defineFamilyI18n(spawnInertia, {
  en: {
    name: "Spawn Inertia",
    typeText: "Assassin Action - Attack",
    text: "When this hits an Assassin hero, create an Inertia token under their control.",
  },
});
export const { red: spawnInertiaRedI18n } = spawnInertiaI18n.cards;
