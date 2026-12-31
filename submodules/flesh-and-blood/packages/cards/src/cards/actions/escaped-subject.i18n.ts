import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { escapedSubject } from "./escaped-subject.ts";

export const escapedSubjectI18n = defineFamilyI18n(escapedSubject, {
  en: {
    name: "Escaped Subject",
    typeText: "Assassin Action - Attack",
    text: "If the defending hero is infected, this gets go again.",
  },
});
export const {
  red: escapedSubjectRedI18n,
  yellow: escapedSubjectYellowI18n,
  blue: escapedSubjectBlueI18n,
} = escapedSubjectI18n.cards;
