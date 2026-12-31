import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/absence-voice-of-the-void.generated.ts";
import { voiceAbilities } from "../../authoring/voice-of-the-void.ts";
export const AbsenceVoiceOfTheVoid = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: voiceAbilities,
});
