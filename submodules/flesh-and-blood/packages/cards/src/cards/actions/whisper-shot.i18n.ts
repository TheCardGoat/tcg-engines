import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { whisperShot } from "./whisper-shot.ts";

export const whisperShotI18n = defineFamilyI18n(whisperShot, {
  en: { name: "Whisper Shot", typeText: "Assassin Ranger Action - Arrow Attack", text: "Stealth" },
});
export const {
  red: whisperShotRedI18n,
  yellow: whisperShotYellowI18n,
  blue: whisperShotBlueI18n,
} = whisperShotI18n.cards;
