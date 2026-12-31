import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-pendervick-hostile-intentions.generated.ts";
import { outnumbered } from "../../authoring/nexus.ts";
export const PercivalPendervickHostileIntentions = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Cannot attack unless you control fewer Accessories.",
      condition: { type: "not", condition: outnumbered },
      attackRestriction: { target: { type: "self" }, onlyCardTypes: [] },
    },
  ],
});
