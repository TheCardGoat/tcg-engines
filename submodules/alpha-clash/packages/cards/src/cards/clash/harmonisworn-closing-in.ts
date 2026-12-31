import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-closing-in.generated.ts";
import { graft } from "../../authoring/synthoria.ts";
export const HarmoniswornClosingIn = defineCard(acPrintedCard, {
  keywords: ["necrotic"],
  abilities: [graft("green", "black")],
});
