import type { AcAbility } from "@tcg/alpha-clash-types";
/** AC7-001 and SotV-051 have the same character, printed effects and thresholds. */
export const voiceAbilities: readonly AcAbility[] = [
  {
    kind: "triggered",
    text: "At the start of each opponent's turn, if the Portal is open, you may banish your top card. If you do, you may draw.",
    healthThreshold: 25,
    trigger: { event: "startOfTurn", opponentTurn: true },
    condition: {
      type: "allOf",
      conditions: [
        { type: "activeTurn", owner: "opponent" },
        { type: "portal", open: true },
      ],
    },
    recheckConditionOnResolution: true,
    effects: [
      {
        type: "banishTop",
        controller: "friendly",
        optional: true,
        thenIfMoved: [
          {
            type: "optional",
            prompt: "Draw a card?",
            effects: [{ type: "draw", controller: "friendly", amount: 1 }],
          },
        ],
      },
    ],
  },
  {
    kind: "triggered",
    text: "Trigger - Portal: Target [Absence] card you control gets +1/+0 until end of turn.",
    healthThreshold: 25,
    trigger: { event: "portalActivated" },
    effects: [
      {
        type: "modifyStats",
        target: {
          type: "card",
          controller: "friendly",
          characterName: "The Absence",
          chosen: true,
        },
        attack: 1,
        defense: 0,
        duration: "endOfTurn",
      },
    ],
  },
  {
    kind: "triggered",
    text: "Trigger - Challenge: You may activate the Portal.",
    healthThreshold: 25,
    trigger: { event: "dealtClashDamageToContender" },
    optional: true,
    effects: [{ type: "activatePortal" }],
  },
  {
    kind: "static",
    text: "Action: Play a Void card from your Banish Zone as though in hand; lose health equal to its specific resource cost.",
    healthThreshold: 20,
    allowVoidReplay: true,
  },
];
