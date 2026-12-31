//
// Windhoof, Tempest Draw (ac-ac7-093) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-tempest-draw.generated.ts";

export const WindhoofTempestDraw = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "You may activate the Portal.\nWhen you Play or Activate an [Arrow] card, you may attach a Weapon you control to target [Alpha Symbol] or [Rogue Symbol] card you control.\nAt the end of turn, you may detach a Weapon you control. If you do, ready two resources.",
    },
  ],
});
