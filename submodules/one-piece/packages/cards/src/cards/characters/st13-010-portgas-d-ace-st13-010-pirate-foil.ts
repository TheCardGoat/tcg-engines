import type { CharacterCard } from "@tcg/op-types";
import { prb02PortgasDAceSt13010PirateFoil010I18n } from "./st13-010-portgas-d-ace-st13-010-pirate-foil.i18n.ts";

export const prb02PortgasDAceSt13010PirateFoil010: CharacterCard = {
  id: "ST13-010",
  canonicalId: "ST13-010",
  slug: "portgas-d-ace-st13-010-pirate-foil",
  name: "Portgas.D.Ace",
  alternateNames: ["Portgas.D.Ace"],
  printings: [
    {
      id: "ST13-010",
      artId: "ST13-010",
      setCode: "ST13",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST13-010_p2.jpg",
      label: "Portgas.D.Ace - ST13-010 (Pirate Foil)",
    },
    {
      id: "ST13-010_r1",
      artId: "ST13-010_r1",
      setCode: "ST13",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST13-010_r1.jpg",
      label: "Portgas.D.Ace - ST13-010 (Reprint)",
    },
    {
      id: "ST13-010_p1",
      artId: "ST13-010_p1",
      setCode: "ST13",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST13-010_p1.png",
    },
    {
      id: "ST13-010_p2",
      artId: "ST13-010_p2",
      setCode: "ST13",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST13-010_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "C",
  setId: "ST13",
  cost: 2,
  power: 2000,
  counter: 1000,
  traits: ["Goa Kingdom"],
  attribute: "strike",
  effect:
    "[Activate: Main] You may trash this Character: Reveal 1 card from the top of your Life cards. If that card is a [Portgas.D.Ace] with a cost of 5, you may play that card. If you do, up to 1 of your Leader gains +2000 power until the end of your opponent's next turn.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashThisCard",
          },
        ],
        actions: [
          {
            action: "revealFromLife",
            player: "self",
            conditionalPlay: {
              filters: [
                {
                  filter: "name",
                  value: "Portgas.D.Ace",
                },
                {
                  filter: "cost",
                  comparison: "eq",
                  value: 5,
                },
              ],
              thenActions: [
                {
                  action: "modifyPower",
                  target: {
                    player: "self",
                    zones: ["leader"],
                    count: {
                      amount: 1,
                      upTo: true,
                    },
                  },
                  value: 2000,
                  duration: "untilEndOfOpponentNextTurn",
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: prb02PortgasDAceSt13010PirateFoil010I18n,
};
