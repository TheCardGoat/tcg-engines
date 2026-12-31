import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { tailoredTargeting } from "./tailored-targeting.ts";

export const tailoredTargetingI18n = defineFamilyI18n(tailoredTargeting, {
  en: {
    name: "Tailored Targeting",
    typeText: "Assassin Action - Attack",
    text: "When this attacks, name a card.\nContract - You are contracted to banish opponents' cards with the chosen name. Whenever you complete this contract, create a Silver token.\nWhenever you hit an opposing hero this chain link, banish the top card of their deck. If it's the named card, repeat this process.",
  },
});
export const { red: tailoredTargetingRedI18n } = tailoredTargetingI18n.cards;
