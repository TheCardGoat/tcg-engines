import type { BaseCardDefinition } from "@tcg/card-model";
import type { CardDefinition as CyberpunkCard } from "@tcg/cyberpunk-types";
import type { Card as GundamCard } from "@tcg/gundam-types";
// The cards subpath avoids pulling unrelated game utilities into this strict check.
import type { LorcanaCardDefinition } from "@tcg/lorcana-types/cards";
import type { OPCard } from "@tcg/op-types";
import type { SwuCard } from "@tcg/star-wars-unlimited-types";

// Check every member of each game's card union during the workspace type check.
type Check<Card extends BaseCardDefinition> = Card;

export type NativeCards = {
  cyberpunk: Check<CyberpunkCard>;
  gundam: Check<GundamCard>;
  lorcana: Check<LorcanaCardDefinition>;
  onePiece: Check<OPCard>;
  starWarsUnlimited: Check<SwuCard>;
};
