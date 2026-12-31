import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { freeOfBurdens } from "./free-of-burdens.ts";

export const freeOfBurdensI18n = defineFamilyI18n(freeOfBurdens, {
  en: {
    name: "Free of Burdens",
    typeText: "Generic Action - Attack",
    text: "Once per Turn Instant - Destroy an aura token you control: This gets +1{p}.",
  },
});
export const {
  red: freeOfBurdensRedI18n,
  yellow: freeOfBurdensYellowI18n,
  blue: freeOfBurdensBlueI18n,
} = freeOfBurdensI18n.cards;
