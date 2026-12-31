import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/throw-yourself-at-them.generated.ts";

export const throwYourselfAtThem = definePitchFamily(fabPitchFamilies["throw-yourself-at-them"], {
  supertypeSets: [["Assassin"], ["Ninja"]],
  keywords: [goAgain],

  abilities: () => ({
    createAgilityWhenAttackingHero: {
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
              type: "optional",
              effect: {
                type: "deal-damage",
                sourceHitsIfDealt: true,
                damageType: "generic",
                amount: 1,
                target: {
                  selector: "attack-target",
                },
                source: {
                  selector: "object",
                  declared: "on-stack",
                  player: "controller",
                  zones: ["weapon", "permanent", "combat-chain"],
                  filter: { typeBox: { subtypes: ["Dagger"] } },
                  count: 1,
                },
              },
            },
            {
              type: "destroy",
              target: {
                selector: "binding",
                binding: "it",
              },
            },
          ],
        },
      },
    },
  }),
});
export const {
  red: throwYourselfAtThemRed,
  yellow: throwYourselfAtThemYellow,
  blue: throwYourselfAtThemBlue,
} = throwYourselfAtThem.cards;
