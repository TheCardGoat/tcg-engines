import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { easyPrey } from "./easy-prey.ts";

const textByColor = {
  red: "Target Assassin attack gets +3{p} while it's attacking an infected hero.",
  yellow: "Target Assassin attack gets +2{p} while it's attacking an infected hero.",
  blue: "Target Assassin attack gets +1{p} while it's attacking an infected hero.",
} as const;
export const easyPreyI18n = defineFamilyI18n(easyPrey, {
  en: {
    name: "Easy Prey",
    typeText: "Assassin Attack Reaction",
    text: (_parameter, color) => textByColor[color],
  },
});
export const {
  red: easyPreyRedI18n,
  yellow: easyPreyYellowI18n,
  blue: easyPreyBlueI18n,
} = easyPreyI18n.cards;
