/**
 * Authoring entrypoint for Alpha Clash card definitions.
 *
 * Authored card modules are the executable specification of a card: the
 * rules-facing behavior (abilities, effects, keywords) lives here and
 * nowhere else. Printed data (name, text, costs, stats, printings) stays in
 * the generated record the module imports; `defineCard` joins both planes
 * into the runtime `AcCardDefinition`.
 *
 * Printing metadata is banned from the rules plane: the rules parameter only
 * admits behavior keys, at the type level and again at runtime.
 */

import type { AcCardType, AcPrintedCard, AcRulesFor } from "@tcg/alpha-clash-types";

const rulesKeysByCardType: Readonly<Record<AcCardType, readonly string[]>> = {
  contender: [
    "affinity",
    "openingEffects",
    "abilities",
    "symbols",
    "otherFaceId",
    "startingFaceId",
  ],
  clash: [
    "additionalDiscard",
    "abilities",
    "keywords",
    "keywordValues",
    "symbols",
    "selfCostReduction",
    "alternateCost",
    "replay",
    "cannotPutIntoPlay",
    "ambushCost",
    "counterTags",
    "responseCondition",
    "playCondition",
  ],
  clashground: ["abilities", "keywords", "symbols", "playCondition", "selfCostReduction"],
  // The subtype-specific rules shapes are enforced by `AcRulesFor`; the
  // runtime check only rejects printed metadata and unknown keys.
  accessory: [
    "cannotPutIntoPlay",
    "onlyEnterFromHand",
    "entersEngagedUnless",
    "ambush",
    "effectAttachOnly",
    "conditionalAttachCost",
    "counterEffects",
    "modes",
    "selfCostReduction",
    "abilities",
    "effects",
    "symbols",
    "attachRestriction",
    "keywords",
    "responseCondition",
    "sacrificeCostReduction",
    "activationDiscard",
    "additionalDiscard",
  ],
  action: [
    "modeCount",
    "additionalModeIf",
    "additionalSend",
    "selfCostIncrease",
    "modes",
    "symbols",
    "keywords",
    "selfCostReduction",
    "effects",
    "abilities",
    "responseCondition",
    "playCondition",
    "healthCostReduction",
    "distinctColorPayment",
    "sacrificeCostReduction",
    "discardCostReduction",
    "additionalDiscard",
    "targetDeclaration",
  ],
};

/**
 * Joins a generated printed record with hand-authored behavior into the
 * runtime card definition. The behavior keys are checked twice: `AcRulesFor`
 * rejects foreign keys on any object literal, and this runtime guard rejects
 * them when rules are built dynamically.
 */
export function defineCard<const Printed extends AcPrintedCard>(
  printed: Printed,
  rules: AcRulesFor<Printed>,
): Printed & AcRulesFor<Printed> {
  const allowed = [...rulesKeysByCardType[printed.cardType], "deckRestrictions", "manifestCost"];
  for (const key of Object.keys(rules)) {
    if (!allowed.includes(key)) {
      throw new Error(
        `defineCard(${printed.id}): "${key}" is not an authored rule key for ` +
          `${printed.cardType}; printed metadata never enters the rules plane.`,
      );
    }
  }
  return { ...printed, ...rules };
}
