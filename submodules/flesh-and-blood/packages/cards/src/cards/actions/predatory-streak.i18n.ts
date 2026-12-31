import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { predatoryStreak } from "./predatory-streak.ts";

export const predatoryStreakI18n = defineFamilyI18n(predatoryStreak, {
  en: {
    name: "Predatory Streak",
    text: ({ count }) =>
      count === 1
        ? "Create a Crouching Tiger in your banished zone. You may play it this turn.\nGo again"
        : `Create ${count} Crouching Tigers in your banished zone. You may play them this turn.\nGo again`,
    typeText: "Ninja Action",
  },
});

export const {
  red: predatoryStreakRedI18n,
  yellow: predatoryStreakYellowI18n,
  blue: predatoryStreakBlueI18n,
} = predatoryStreakI18n.cards;
