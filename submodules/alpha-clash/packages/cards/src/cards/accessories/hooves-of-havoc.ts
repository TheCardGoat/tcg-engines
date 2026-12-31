import type { AcEffect } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/hooves-of-havoc.generated.ts";

const bottom: readonly AcEffect[] = [
  {
    type: "optional",
    prompt: "Put the revealed card on the bottom of your deck?",
    effects: [{ type: "returnToDeckBottom", target: { type: "bound", binding: "hooves-top" } }],
  },
];
// Comprehensive Rulebook v8.0, Appendix B: engage a Hooves, not its host.
export const HoovesOfHavoc = defineCard(acPrintedCard, {
  deckRestrictions: [{ names: ["Windhoof"] }],
  abilities: [
    {
      kind: "static",
      text: "Attached card gets +1/+0.",
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
    },
    {
      kind: "static",
      text: "Attached card gets Trigger - Victory: Reveal the top card of your deck. You may engage an attached Hooves of Havoc. If you do, put the revealed card into your hand. Otherwise, you may put it on the bottom of your deck.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Victory: Reveal the top card and optionally engage an attached Hooves of Havoc to take it.",
          trigger: { event: "victory" },
          effects: [
            { type: "lookTopCard", controller: "friendly", binding: "hooves-top" },
            { type: "revealCards", target: { type: "bound", binding: "hooves-top" } },
            {
              type: "conditional",
              condition: { type: "boundCardInZone", binding: "hooves-top", zone: "deck" },
              then: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["accessory", "clash"],
                    exactNames: ["Hooves of Havoc"],
                    attachedTo: { type: "self" },
                    status: "ready",
                  },
                  min: 0,
                  max: 1,
                  then: [
                    {
                      type: "conditional",
                      condition: { type: "targetIsLegal", target: { type: "selected" } },
                      then: [
                        {
                          type: "engage",
                          target: { type: "selected" },
                          thenIfEngaged: [
                            {
                              type: "returnToHand",
                              target: { type: "bound", binding: "hooves-top" },
                            },
                          ],
                        },
                      ],
                      otherwise: bottom,
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    ...(["cardPlayed", "trapActivated"] as const).map((event) => ({
      kind: "triggered" as const,
      text: "When you play or activate an Arrow, the attached card gets +1/+0 until the end of the next clash.",
      trigger: { event },
      observer: { controller: "friendly" as const, nameIncludes: "Arrow" },
      condition: { type: "selfAttached" as const },
      effects: [
        {
          type: "modifyStats" as const,
          target: { type: "self" as const },
          attack: 1,
          defense: 0,
          duration: "endOfNextClash" as const,
        },
      ],
    })),
  ],
});
