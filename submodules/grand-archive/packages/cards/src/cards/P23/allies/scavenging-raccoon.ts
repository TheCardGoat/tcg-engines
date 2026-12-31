import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";

export const scavengingRaccoon: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "fdt8ptrz1b",
  slug: "scavenging-raccoon",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "fdt8ptrz1b:face:default",
      catalogId: "fdt8ptrz1b",
      name: "Scavenging Raccoon",
      cost: {
        kind: "reserve",
        amount: 2,
      },
      typeLine: {
        supertypes: [],
        types: ["ALLY"],
        classes: ["TAMER"],
        subtypes: ["TAMER", "ANIMAL", "RACCOON"],
      },
      elements: ["NORM"],
      stats: {
        power: 1,
        life: 1,
      },
      rulesText: "On Enter: Banish up to two target cards from a single graveyard.",
      abilities: [
        {
          id: "fdt8ptrz1b-a1",
          kind: "triggered",
          text: "On Enter: Banish up to two target cards from a single graveyard.",
          trigger: {
            kind: "event",
            event: {
              name: "object-entered-field",
              subject: {
                kind: "source",
              },
            },
          },
          targets: [
            {
              id: "target-graveyard-cards",
              kind: "target",
              declared: "announcement",
              chooser: "controller",
              count: {
                kind: "up-to",
                amount: 2,
              },
              unique: true,
              singleZoneOwner: true,
              candidates: {
                kind: "card",
                zones: ["graveyard"],
              },
            },
          ],
          effect: {
            kind: "banish-object",
            subject: {
              kind: "bound",
              binding: "target-graveyard-cards",
            },
          },
        },
      ],
    },
  },
};

export default scavengingRaccoon;
