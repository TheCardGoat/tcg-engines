//
// Nano-Tech Beacon (ac-ac6-139) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { createNanoshield, nanoshields, alphaHunterHost } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/nano-tech-beacon.generated.ts";

export const NanoTechBeacon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Clash cards with a Nanoshield get +2 attack.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          attachedTokenWeaponName: "Nanoshield",
        },
        attack: 2,
        defense: 0,
      },
    },
    {
      kind: "triggered",
      text: "Create a Nanoshield on entry.",
      trigger: { event: "enterPlay" },
      effects: [createNanoshield],
    },
    {
      kind: "triggered",
      text: "Attach your Nanoshield to target friendly Alpha Hunter.",
      trigger: { event: "endOfTurn" },
      effects: [{ type: "attach", weapon: nanoshields, host: alphaHunterHost }],
    },
  ],
});
