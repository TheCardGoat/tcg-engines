import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/blocks/stand-tall.generated.ts";

export const standTall = definePitchFamily(fabPitchFamilies["stand-tall"], {
  abilities: () => ({
    gainDefenseForEachAttackingHeroReaction: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
        event: {
          kind: "any-of",
          patterns: [
            {
              name: "play",
              actor: { kind: "player", player: "attacking-hero" },
              observes: {
                kind: "event-object",
                selector: "played-card",
                relationship: { kind: "any" },
                filter: { typeBox: { subtypes: ["Reaction"] } },
              },
            },
            // An activated reaction can come from equipment or a weapon.
            // Test the ability type, independently of the source's type box.
            {
              name: "activate",
              abilityType: "attack-reaction",
              actor: { kind: "player", player: "attacking-hero" },
              observes: {
                kind: "event-object",
                selector: "activated-card",
                relationship: { kind: "any" },
              },
            },
            {
              name: "activate",
              abilityType: "defense-reaction",
              actor: { kind: "player", player: "attacking-hero" },
              observes: {
                kind: "event-object",
                selector: "activated-card",
                relationship: { kind: "any" },
              },
            },
          ],
        },
        state: { type: "has-status", status: "defending" },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "modify-numeric",
          property: "defense",
          op: "add",
          amount: 2,
          target: { selector: "self" },
          duration: "this-turn",
        },
      },
    },
  }),
});

export const { yellow: standTallYellow } = standTall.cards;
