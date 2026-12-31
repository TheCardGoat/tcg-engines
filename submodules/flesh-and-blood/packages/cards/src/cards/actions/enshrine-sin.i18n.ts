import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { enshrineSin } from "./enshrine-sin.ts";

const textByColor = {
  red: "You may play this from your banished zone. If you do, it costs an additional {r} to play.\nOpt 1, then create a Runechant token. Go again\nBlood Debt",
  yellow:
    "You may play this from your banished zone. If you do, it costs an additional {r}{r} to play.\nOpt 1, then create a Runechant token. Go again\nBlood Debt",
  blue: "You may play this from your banished zone. If you do, it costs an additional {r}{r}{r} to play.\nOpt 1, then create a Runechant token. Go again\nBlood Debt",
} as const;
export const enshrineSinI18n = defineFamilyI18n(enshrineSin, {
  en: {
    name: "Enshrine Sin",
    typeText: "Shadow Runeblade Action",
    text: (_parameter, color) => textByColor[color],
  },
});
export const {
  red: enshrineSinRedI18n,
  yellow: enshrineSinYellowI18n,
  blue: enshrineSinBlueI18n,
} = enshrineSinI18n.cards;
