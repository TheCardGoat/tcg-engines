import { voiceAbilities } from "../../authoring/voice-of-the-void.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/the-absence-voice-of-the-void.generated.ts";
export const TheAbsenceVoiceOfTheVoid = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: voiceAbilities,
});
