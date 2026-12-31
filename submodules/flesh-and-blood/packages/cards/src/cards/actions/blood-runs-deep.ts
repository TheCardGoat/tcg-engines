import { definePitchFamily } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/blood-runs-deep.generated.ts";

import { goAgain } from "../shared/keywords.ts";

// These are subjects at resolution, not targets at declaration (HNT057).
const daggers = {
  selector: "object",
  declared: "at-resolution",
  player: "controller",
  zones: ["weapon", "permanent", "combat-chain"],
  filter: { typeBox: { subtypes: ["Dagger"] } },
  count: { type: "all" },
} as const;

export const bloodRunsDeep = definePitchFamily(fabPitchFamilies["blood-runs-deep"], {
  keywords: [goAgain],
  abilities: () => ({
    costsLessPlayEachDraconicChainLinkControl: {
      kind: "static",
      staticKind: "play",
      playEffect: {
        role: "cost-reduction",
        cost: {
          class: "asset",
          type: "resources",
          amount: {
            type: "count",
            what: "chain-links",
            player: "controller",
            filter: { typeBox: { supertypes: ["Draconic"] } },
          },
        },
      },
    },
    whenAttacksHeroEachDaggerControlDeals1Damage: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack",
          actor: {
            kind: "player",
            player: "ability-controller",
          },
          observes: {
            kind: "source",
            selector: "attack",
          },
          target: {
            kind: "hero",
          },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "for-each",
              target: { ...daggers, chooser: "controller" },
              effect: {
                type: "sequence",
                steps: [
                  {
                    type: "deal-damage",
                    sourceHitsIfDealt: true,
                    damageType: "generic",
                    amount: 1,
                    target: { selector: "attack-target" },
                    source: { selector: "binding", binding: "iteration-subject" },
                  },
                ],
              },
            },
            { type: "destroy", target: daggers },
          ],
        },
      },
    },
  }),
});
export const { red: bloodRunsDeepRed } = bloodRunsDeep.cards;
