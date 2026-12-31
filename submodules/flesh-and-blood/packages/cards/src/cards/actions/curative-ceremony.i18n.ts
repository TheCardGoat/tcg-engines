import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { curativeCeremony } from "./curative-ceremony.ts";

export const curativeCeremonyI18n = defineFamilyI18n(curativeCeremony, {
  en: {
    name: "Curative Ceremony",
    typeText: "Chaos Action - Attack",
    text: "As an additional cost to play this, each hero cures a disease they control if able. Choose a mode for each disease cured this way;\n\nThis gets +2{p}.\nThis gets go again.\nThis gets veil.",
  },
});
export const { red: curativeCeremonyRedI18n } = curativeCeremonyI18n.cards;
