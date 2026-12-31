import type { CharacterCard } from "@tcg/op-types";
import { prb02MarshallDTeachSt17005PirateFoil005I18n } from "./st17-005-marshall-d-teach-st17-005-pirate-foil.i18n.ts";

export const prb02MarshallDTeachSt17005PirateFoil005: CharacterCard = {
  id: "ST17-005",
  canonicalId: "ST17-005",
  slug: "marshall-d-teach-st17-005-pirate-foil",
  name: "Marshall.D.Teach",
  printings: [
    {
      id: "ST17-005",
      artId: "ST17-005",
      setCode: "ST17",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST17-005_p1_rUiVDQR.jpg",
      label: "Marshall.D.Teach - ST17-005 (Pirate Foil)",
    },
    {
      id: "ST17-005_p1",
      artId: "ST17-005_p1",
      setCode: "ST17",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST17-005_p1.jpg",
    },
    {
      id: "ST17-005_p2",
      artId: "ST17-005_p2",
      setCode: "ST17",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST17-005_p2.png",
    },
    {
      id: "ST17-005_r1",
      artId: "ST17-005_r1",
      setCode: "ST17",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST17-005_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST17",
  cost: 2,
  power: 3000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Blackbeard Pirates"],
  attribute: "special",
  effect:
    "[Activate: Main] [Once Per Turn] You may place 1 card from your hand at the top of your deck: Give up to 2 rested DON!! cards to your Leader or 1 of your Characters.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnHandToDeck",
            amount: 1,
            position: "top",
          },
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: prb02MarshallDTeachSt17005PirateFoil005I18n,
};
