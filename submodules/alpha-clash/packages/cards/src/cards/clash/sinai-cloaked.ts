//
// Sinai, Cloaked (ac-ac7-156) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { createNanoshield, nanoshields } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-cloaked.generated.ts";

export const SinaiCloaked = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Create a Nanoshield on entry, then attach a Nanoshield to this.",
      trigger: { event: "enterPlay" },
      effects: [
        createNanoshield,
        { type: "attach", weapon: nanoshields, host: { type: "source" } },
      ],
    },
  ],
});
