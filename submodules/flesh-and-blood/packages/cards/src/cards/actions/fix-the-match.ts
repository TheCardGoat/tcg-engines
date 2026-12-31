import { definePitchFamily } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/fix-the-match.generated.ts";

export const fixTheMatch = definePitchFamily(fabPitchFamilies["fix-the-match"], {
  abilities: () => ({
    whenAttacksSearchDeckThenShufflePutTop: {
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
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "search",
          shuffle: true,
          zones: ["deck"],
          filter: {},
          to: {
            zone: "deck",
            position: "top",
          },
        },
      },
      label: {
        name: "clash",
      },
    },
    wheneverDefendsClashDefendingHeroWinnerCreatesMightToken: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "defend",
          grouping: "individual",
          actor: {
            kind: "any",
          },
          observes: { kind: "source", selector: "defended-attack" },
          target: {
            kind: "any",
          },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "clash",
          with: {
            selector: "defending-hero",
          },
          prize: {
            type: "create-token",
            token: "might",
            creator: "token-controller",
            controller: "winner",
          },
        },
      },
      label: {
        name: "clash",
      },
    },
  }),
});
export const { yellow: fixTheMatchYellow } = fixTheMatch.cards;
