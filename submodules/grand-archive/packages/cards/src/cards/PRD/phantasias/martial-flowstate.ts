import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const martialFlowstate: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "fekR8D4FpB",
  slug: "martial-flowstate",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "fekR8D4FpB:face:default",
      catalogId: "fekR8D4FpB",
      name: "Martial Flowstate",
      cost: {
        kind: "reserve",
        amount: 3,
      },
      typeLine: {
        supertypes: [],
        types: ["PHANTASIA"],
        classes: ["WARRIOR"],
        subtypes: ["WARRIOR", "SPELL"],
      },
      elements: ["WATER"],
      stats: {},
      rulesText:
        "[Class Bonus] Whenever your champion levels up, sacrifice Martial Flowstate, draw a card into your memory, and your champion's next attack this turn gets +2POWER.\n\n[Class Bonus] Floating Memory",
      abilities: [
        {
          id: "fekR8D4FpB-a1",
          kind: "triggered",
          text: "[Class Bonus] Whenever your champion levels up, sacrifice Martial Flowstate, draw a card into your memory, and your champion's next attack this turn gets +2POWER.",
          trigger: {
            kind: "event",
            event: {
              name: "champion-leveled-up",
              actor: "controller",
              subject: {
                kind: "event-object",
                controller: "controller",
                filter: {
                  kind: "type",
                  oneOf: ["CHAMPION"],
                },
              },
            },
          },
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
          effect: {
            kind: "sequence",
            effects: [
              {
                kind: "sacrifice",
                subject: {
                  kind: "source",
                },
              },
              {
                kind: "draw",
                player: "controller",
                amount: 1,
                to: "memory",
              },
              {
                kind: "continuous",
                subjects: {
                  kind: "attacks-by",
                  attacker: {
                    kind: "champion",
                    player: "controller",
                  },
                },
                affectedSet: "dynamic",
                duration: {
                  kind: "next-attack-this-turn",
                  attacker: {
                    kind: "champion",
                    player: "controller",
                  },
                },
                layer: {
                  layer: "E",
                  modifies: "stat",
                  sublayer: "modifier",
                },
                change: {
                  kind: "numeric",
                  property: "power",
                  operation: "add",
                  amount: 2,
                },
              },
            ],
          },
        },
        {
          id: "fekR8D4FpB-a2",
          kind: "static",
          staticKind: "intrinsic",
          text: "[Class Bonus] Floating Memory",
          keyword: {
            name: "floating-memory",
          },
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
        },
      ],
    },
  },
};

export default martialFlowstate;
