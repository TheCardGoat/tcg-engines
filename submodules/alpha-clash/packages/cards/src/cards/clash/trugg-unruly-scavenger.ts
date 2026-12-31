import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/trugg-unruly-scavenger.generated.ts";
const banishCandidate = {
  type: "card",
  controller: "friendly",
  zones: ["oblivion"],
  cardTypes: ["clash"],
} as const satisfies AcTarget;
const returned = {
  type: "declared",
  index: 0,
  selector: { ...banishCandidate, affiliations: ["discarded"] },
} as const satisfies AcTarget;
export const TruggUnrulyScavenger = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Each player diminishes one card.",
      trigger: { event: "defeated" },
      effects: [{ type: "diminish", controller: "any", amount: 1 }],
    },
    {
      kind: "activated",
      oncePerTurn: true,
      text: "Action: If the Portal is open, you may banish a Clash card from your Oblivion. If you do, return target Discarded Clash to hand. If that card has Ambush, you may set it facedown and ready one resource you control.",
      phase: "primary",
      condition: { type: "portal", open: true },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "conditional",
              condition: { type: "portal", open: true },
              then: [
                {
                  type: "optional",
                  prompt: "Banish a Clash card from your Oblivion?",
                  moveRequirement: { target: banishCandidate, destination: "banished" },
                  effects: [
                    {
                      type: "selectCards",
                      prompt: "Choose a Clash to banish from your Oblivion",
                      target: banishCandidate,
                      min: 1,
                      max: 1,
                      moveRequirement: "banished",
                      then: [
                        { type: "banish", target: { type: "selected", zones: ["oblivion"] } },
                        {
                          type: "conditional",
                          condition: { type: "movedCountAtLeast", value: 1 },
                          then: [
                            { type: "bindTarget", binding: "trugg-returned", target: returned },
                            { type: "returnToHand", target: returned },
                            {
                              type: "optionalSetAmbush",
                              target: { type: "bound", binding: "trugg-returned" },
                              then: [
                                {
                                  type: "chooseTarget",
                                  target: {
                                    type: "card",
                                    controller: "friendly",
                                    zones: ["resource"],
                                  },
                                  effects: [
                                    {
                                      type: "ready",
                                      target: {
                                        type: "card",
                                        controller: "friendly",
                                        zones: ["resource"],
                                        chosen: true,
                                      },
                                    },
                                  ],
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
