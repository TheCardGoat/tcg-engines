import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/adaptive-breed.generated.ts";

export const AdaptiveBreed = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "The attached card gets +2/+2.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 2, defense: 2 },
    },
    {
      kind: "activated",
      text: "Counter - Play: Move this to another card you control and change the play's target.",
      counter: "play",
      condition: { type: "answeredPlayTargetsHost" },
      effects: [{ type: "changeTarget", reattachSource: true }],
    },
    {
      kind: "triggered",
      text: "Detach at the start of your turn.",
      trigger: { event: "startOfTurn" },
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
