//
// Master Zephyrion, Serene and Dangerous (ac-ac6-081) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-serene-and-dangerous.generated.ts";

export const MasterZephyrionSereneAndDangerous = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Engage: If you have dealt clash damage to an opposing Contender this turn, engage target Clash card you don't control with an initial resource cost of three or less.",
    },
  ],
});
