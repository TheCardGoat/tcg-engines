import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shield-of-old.generated.ts";

export const ShieldOfOld = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "The holder has two more defense and Interception.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 0, defense: 2 },
      grantKeyword: { target: { type: "self" }, keyword: "interception" },
    },
    {
      kind: "triggered",
      text: "Obstruct with the holder to Temper this Shield.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor", target: { type: "self" } },
      optional: true,
      effects: [{ type: "addCounters", target: { type: "source" }, counter: "temper", amount: 1 }],
    },
  ],
});
