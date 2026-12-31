import type { AcClashgroundRules } from "@tcg/alpha-clash-types";
// Both AC1-049 and VTD2-002 put the revealed card into the player's hand.
export const grantPark: AcClashgroundRules = {
  abilities: [
    {
      kind: "static",
      text: "Alpha and Rogue Clash cards get +0/+2.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha", "rogue"],
        },
        attack: 0,
        defense: 2,
      },
    },
    {
      kind: "triggered",
      text: "You may search for a Clash card that costs up to five. Reveal it, shuffle, then add it to your hand.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["deck"],
            costAtMost: 5,
          },
          min: 0,
          max: 1,
          then: [
            { type: "revealCards", target: { type: "selected" } },
            { type: "shuffleDeck", controller: "friendly" },
            {
              type: "tutor",
              target: { type: "selected", zones: ["deck"] },
              controller: "friendly",
              destination: "hand",
            },
          ],
        },
      ],
    },
  ],
};
