//
// Sonic Grenade (ac-ac4-141) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { toss, enemyHost, disarm } from "../../authoring/grenades.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sonic-grenade.generated.ts";

export const SonicGrenade = defineCard(acPrintedCard, {
  abilities: [
    toss,
    {
      kind: "static",
      text: "The opposing host cannot attack or obstruct.",
      condition: enemyHost,
      attackRestriction: { target: { type: "self" }, onlyCardTypes: [] },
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
          text: "Pay two to send Sonic Grenade to Oblivion. If you do, your Clash cards get -2/-0 until your next turn.",
          cost: { kind: "resources", cost: { total: 2 } },
          effects: [
            disarm,
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "modifyStats",
                  target: {
                    type: "card",
                    zones: ["clash"],
                    cardTypes: ["clash"],
                    controller: "friendly",
                  },
                  attack: -2,
                  duration: "startOfGrantedNextTurn",
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
