import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/one-click-pinpointer.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const oneClickPinpointer = defineCard(
  fabCardIdentitiesByCanonicalId["DGNGRqjMqnjM8cRHF9wKM"],
  {
    abilities: {
      activate: {
        kind: "activated",
        abilityType: "action",
        cost: { class: "effect", type: "tap-self" },
        effect: {
          type: "sequence",
          steps: [
            {
              type: "move-card",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["arsenal"],
                count: { type: "all" },
              },
              to: { zone: "deck", position: "bottom" },
            },
            {
              type: "move-card",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["hand"],
                count: 1,
                filter: { typeBox: { subtypes: ["Arrow"] } },
              },
              to: { zone: "arsenal", visibility: "face-up" },
            },
          ],
        },
        costIncrease: {
          amount: {
            type: "conditional",
            condition: {
              type: "control-object",
              player: "controller",
              filter: { typeBox: { subtypes: ["Bow"] }, hasStatus: "tapped" },
              zones: ["weapon"],
            },
            then: 1,
            else: 0,
          },
        },
        layerKeywords: [goAgain],
      },
    },
  },
);
