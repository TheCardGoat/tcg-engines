import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/silver-talons.generated.ts";

export const silverTalons = definePitchFamily(fabPitchFamilies["silver-talons"], {
  abilities: () => ({
    triggeredStaticOnAttackEffect: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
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
        state: {
          type: "binding-matches",
          binding: "it",
          filter: {
            typeBox: {
              supertypes: ["Draconic"],
            },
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
  red: silverTalonsRed,
  yellow: silverTalonsYellow,
  blue: silverTalonsBlue,
} = silverTalons.cards;
