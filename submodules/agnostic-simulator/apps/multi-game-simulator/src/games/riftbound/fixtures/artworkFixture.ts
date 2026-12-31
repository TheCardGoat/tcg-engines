import { reduceRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { createFixtureState } from "./manual-fixture-state";

/** Visual comparison of reviewed standard, alternate, showcase, and token frames. */
export function createArtworkFixture() {
  let state = createFixtureState([
    {
      id: "ogn-066-298",
      definition: {
        name: "Ahri",
        cardType: "Unit",
        might: 4,
        energy: 5,
        domains: ["Calm"],
        imageUrl:
          "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fabbcc2f83f397cf07299236a702db05a151053b-744x1039.png?accountingTag=RB",
      },
    },
    {
      id: "ogn-066a-298",
      definition: {
        name: "Ahri",
        cardType: "Unit",
        might: 4,
        energy: 5,
        domains: ["Calm"],
        imageUrl:
          "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/933f5d58cc0e27d017982306b9ae0f581c9c8d27-744x1039.png?accountingTag=RB",
      },
    },
    {
      id: "sfd-227-star-221",
      definition: {
        name: "Ahri",
        cardType: "Unit",
        might: 3,
        energy: 3,
        domains: ["Mind"],
        imageUrl:
          "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/608f786c30a7e80db87d3c2d45bc0c26b0840c5e-744x1039.png?accountingTag=RB",
      },
    },
    {
      id: "ogn-136-298",
      definition: {
        name: "Pit Rookie",
        cardType: "Unit",
        might: 2,
        energy: 2,
        domains: ["Body"],
        imageUrl:
          "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ec19eeaee85c7e5669387a3f6ccb7718f5a0f570-744x1039.png?accountingTag=RB",
      },
    },
    {
      id: "ogn-219-298",
      definition: {
        name: "Vanguard Sergeant",
        cardType: "Unit",
        might: 4,
        energy: 4,
        domains: ["Order"],
        imageUrl:
          "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6bcff5c718cfcff1c2466bf5e1a2a1ea9a9cf09b-744x1039.png?accountingTag=RB",
      },
    },
    {
      id: "ven-t04",
      definition: {
        name: "Recruit",
        cardType: "Unit",
        might: 1,
        domains: ["Colorless"],
        imageUrl:
          "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/08b9ccf225fc2ae9eb9b5668e5361b09789210ee-744x1039.png?accountingTag=RB",
      },
    },
  ]);
  for (const player of ["p1", "p2"]) {
    for (let index = 0; index < 3; index++) {
      const cardId = `fixture-${player}-${index}`;
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "move_card",
        cardId,
        zone: "play",
        actorId: player,
        actionId: `artwork:${cardId}`,
        at: 0,
      });
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "set_face",
        cardId,
        face: "up",
        actorId: player,
        actionId: `artwork:reveal:${cardId}`,
        at: 0,
      });
    }
  }
  return state;
}
