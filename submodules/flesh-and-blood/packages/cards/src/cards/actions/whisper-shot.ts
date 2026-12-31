import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/whisper-shot.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const whisperShot = definePitchFamily(fabPitchFamilies["whisper-shot"], {
  keywords: [stealth],
});
export const {
  red: whisperShotRed,
  yellow: whisperShotYellow,
  blue: whisperShotBlue,
} = whisperShot.cards;
