import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { viralSampling } from "./viral-sampling.ts";

export const viralSamplingI18n = defineFamilyI18n(viralSampling, {
  en: {
    name: "Viral Sampling",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nContract - You are contracted to hit an infected opposing hero. Whenever you complete this contract, create a Silver token.",
  },
});
export const {
  red: viralSamplingRedI18n,
  yellow: viralSamplingYellowI18n,
  blue: viralSamplingBlueI18n,
} = viralSamplingI18n.cards;
