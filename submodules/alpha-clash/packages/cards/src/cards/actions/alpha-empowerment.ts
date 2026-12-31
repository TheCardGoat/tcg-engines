import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/alpha-empowerment.generated.ts";
const alone = {
  type: "cardCount",
  target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
  comparison: { operator: "eq", value: 0 },
} as const;
const enemy = {
  type: "card",
  zones: ["clash"],
  controller: "opponent",
  cardTypes: ["clash"],
  costAtMostResourceCount: "friendly",
} as const;
export const AlphaEmpowerment = defineCard(acPrintedCard, {
  keywords: ["rivaled"],
  playCondition: {
    text: "Your Contender must be Magnate or Khagan.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        zones: ["contender"],
        controller: "friendly",
        characterNames: ["Magnate", "Khagan"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  discardCostReduction: { amount: 2, reduction: 1, perCopy: "green" },
  targetDeclaration: { target: enemy, min: 1, max: 1, condition: alone },
  effects: [
    {
      type: "conditional",
      condition: alone,
      then: [
        { type: "engage", target: { type: "declared", index: 0, optional: true, selector: enemy } },
      ],
    },
    { type: "empower", target: { type: "contender", controller: "friendly" } },
  ],
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attached Contender gets +1/+0.",
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
    },
    {
      kind: "triggered",
      trigger: { event: "dealtClashDamageToContender" },
      observer: { controller: "opponent" },
      condition: { type: "eventCardIsHost" },
      text: "After the attached Contender takes clash damage, send this to Oblivion at the end of the phase.",
      effects: [{ type: "sendAfterClash", target: { type: "source" } }],
    },
    {
      kind: "triggered",
      trigger: { event: "cardPlayed", cardType: "action", firstActionThisTurn: true },
      observer: { controller: "friendly", cardTypes: ["action"] },
      condition: { type: "selfInZone", zone: "oblivion" },
      optional: true,
      text: "On your first Action this turn you may recover this card.",
      effects: [{ type: "returnToHand", target: { type: "source", zones: ["oblivion"] } }],
    },
  ],
});
