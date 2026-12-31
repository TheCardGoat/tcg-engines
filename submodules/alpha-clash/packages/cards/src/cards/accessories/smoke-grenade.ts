//
// Smoke Grenade (ac-ac5-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { toss, enemyHost, disarm } from "../../authoring/grenades.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/smoke-grenade.generated.ts";

export const SmokeGrenade = defineCard(acPrintedCard, {
  abilities: [
    toss,
    {
      kind: "static",
      text: "The opposing host gets -2/-1 and cannot obstruct.",
      condition: enemyHost,
      statMod: { target: { type: "self" }, attack: -2, defense: -1 },
      obstructBan: { target: { type: "self" } },
    },
    {
      kind: "static",
      condition: enemyHost,
      text: "The host's controller can remove this Weapon.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          phase: "primary",
          text: "Discard a card to send Smoke Grenade to Oblivion.",
          discardCost: { min: 1, max: 1 },
          effects: [disarm],
        },
      },
    },
  ],
});
