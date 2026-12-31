import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const mercenarysBlade: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "k0xhi5jnsl",
  slug: "mercenarys-blade",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "k0xhi5jnsl:face:default",
      catalogId: "k0xhi5jnsl",
      name: "Mercenary's Blade",
      cost: {
        kind: "memory",
        amount: 0,
      },
      typeLine: {
        supertypes: ["REGALIA"],
        types: ["WEAPON"],
        classes: ["ASSASSIN"],
        subtypes: ["ASSASSIN", "DAGGER"],
      },
      elements: ["NORM"],
      stats: {
        power: 1,
        durability: 1,
      },
      rulesText:
        "[Class Bonus] You may remove a preparation counter from your champion to activate this card from your material deck. (Apply this effect only if your champion’s class matches this card’s class.)",
      abilities: [
        {
          id: "k0xhi5jnsl-a1",
          kind: "static",
          staticKind: "effects",
          text: "[Class Bonus] You may remove a preparation counter from your champion to activate this card from your material deck. (Apply this effect only if your champion’s class matches this card’s class.)",
          functionalZones: ["material-deck"],
          restrictions: [
            {
              kind: "static",
              name: "class-bonus",
              condition: {
                kind: "champion-matches-source",
                characteristic: "class",
              },
            },
          ],
          effects: [
            {
              kind: "rule-modification",
              mode: "allow",
              action: "activate",
              subject: {
                kind: "source",
              },
              fromZone: "material-deck",
              cost: {
                kind: "remove-counter",
                subject: {
                  kind: "champion",
                  player: "controller",
                },
                counter: "preparation",
                amount: 1,
              },
              duration: {
                kind: "while-source-in-functional-zone",
              },
            },
          ],
        },
      ],
    },
  },
};

export default mercenarysBlade;
