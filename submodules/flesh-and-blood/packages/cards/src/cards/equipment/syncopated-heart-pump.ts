import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/syncopated-heart-pump.generated.ts";
import { arcaneBarrier } from "../shared/keywords.ts";

export const syncopatedHeartPump = defineCard(
  fabCardIdentitiesByCanonicalId["FFkMR7qppMKkHnG8z6DNK"],
  {
    keywords: [arcaneBarrier(1)],
    abilities: {
      activate: {
        kind: "activated",
        abilityType: "instant",
        cost: { class: "effect", type: "tap-self" },
        effect: {
          type: "sequence",
          steps: [
            {
              type: "delayed-trigger",
              trigger: {
                kind: "event",
                event: {
                  name: "banish",
                  actor: { kind: "any" },
                  observes: {
                    kind: "event-object",
                    selector: "moved-object",
                    relationship: { kind: "zone-owner", player: "opponent" },
                  },
                  from: ["deck"],
                },
              },
              policy: { kind: "windowed", duration: "this-turn", matching: "every" },
              resolution: { kind: "effect", effect: { type: "gain-resources", amount: 1 } },
            },
            {
              type: "delayed-trigger",
              trigger: {
                kind: "event",
                event: { name: "end-phase", actor: { kind: "any" }, observes: { kind: "none" } },
              },
              policy: { kind: "windowed", duration: "this-turn", matching: "first" },
              resolution: {
                kind: "effect",
                effect: { type: "destroy", target: { selector: "self" } },
              },
            },
          ],
        },
      },
    },
  },
);
