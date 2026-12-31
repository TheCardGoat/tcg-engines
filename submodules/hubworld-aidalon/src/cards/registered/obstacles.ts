import type { Printing } from "../printing";

export const obstacles: Printing[] = [
  {
    id: "PRC-035",
    name: "Detour Field",
    type: "obstacle",
    cost: 1,
    barrier: 0,
    scrap: 3,
    cipher: "Exhaust an Archives-path card.",
    abilities: [
      {
        timing: "confront",
        text: "Archive your top Network card to add 3 barrier for this engagement.",
      },
    ],
  },
  {
    id: "PRC-036",
    name: "Vulgrine Prowlers",
    type: "obstacle",
    cost: 2,
    barrier: 2,
    scrap: 3,
    abilities: [
      {
        timing: "discover",
        text: "If discovered from a district, pay 1 shard to stage this card forged.",
      },
    ],
  },
  {
    id: "PRC-037",
    name: "Echopomp Embracer",
    type: "obstacle",
    cost: 3,
    barrier: 2,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "Shuffle an Archives card into your Network and draw once.",
      },
      {
        timing: "discover",
        resolveConfront: true,
        text: "Use this card’s confrontation effect.",
      },
    ],
  },
  {
    id: "PRC-038",
    name: "Eye Enforcers",
    type: "obstacle",
    cost: 4,
    barrier: 3,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "Pay 1 shard to archive a random card from the attacker’s Council.",
      },
      {
        timing: "discover",
        text: "In the grid, pay 1 shard to archive two random cards from the attacker’s Council.",
      },
    ],
  },
  {
    id: "PRC-039",
    name: "Echothread Analyst",
    type: "obstacle",
    cost: 1,
    barrier: 2,
    scrap: 2,
    abilities: [
      {
        timing: "confront",
        text: "With at least three cards in your Archives, gain 2 shards.",
      },
      {
        timing: "discover",
        text: "Archive your top Network card for 3 shards.",
      },
    ],
  },
  {
    id: "PRC-040",
    name: "SRS Recursive Services",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    cipher: "Show three Council cards of the same type.",
    abilities: [
      {
        timing: "reaction",
        text: "When passed, exhaust to redirect the delve to an adjacent grid slot.",
      },
    ],
  },
  {
    id: "PRC-041",
    name: "Compliance Officer",
    type: "obstacle",
    cost: 5,
    barrier: 2,
    scrap: 6,
    abilities: [
      {
        timing: "confront",
        text: "The attacker splits their Council into two piles. Inspect one pile and archive one card from it.",
      },
    ],
  },
  {
    id: "PRC-042",
    name: "Hox Doppelganger",
    type: "obstacle",
    cost: 4,
    barrier: 3,
    scrap: 5,
    abilities: [
      {
        timing: "reaction",
        text: "After you forge this obstacle during an opposing delve, redirect the attacker to this slot.",
      },
    ],
  },
  {
    id: "PRC-043",
    name: "The Twilight Lounge",
    type: "obstacle",
    unique: true,
    cost: 3,
    barrier: 1,
    scrap: 5,
    abilities: [
      {
        timing: "confront",
        text: "Discover one card from the attacker’s Council.",
      },
      {
        timing: "discover",
        text: "In the grid, discover two cards from the attacker’s Council.",
      },
    ],
  },
  {
    id: "PRC-044",
    name: "First Bank of Aidalon",
    type: "obstacle",
    cost: 0,
    barrier: 0,
    scrap: 4,
    cache: 2,
    abilities: [
      {
        timing: "confront",
        text: "Spend one cached shard for 2 shards.",
      },
    ],
  },
  {
    id: "PRC-045",
    name: "Rent-a-Sentry",
    type: "obstacle",
    cost: 0,
    barrier: 0,
    scrap: 4,
    cache: 2,
    abilities: [
      {
        timing: "confront",
        text: "Spend a cached shard. The attacker may exhaust a forged obstacle to keep delving.",
      },
    ],
  },
  {
    id: "PRC-046",
    name: "Transit Station",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 1,
    constant: "Gain 4 scrap cost in the front row or 2 barrier in the middle row.",
    abilities: [],
  },
  {
    id: "PRC-048",
    name: "Commuter Shuttle",
    type: "obstacle",
    cost: 0,
    barrier: 1,
    scrap: 4,
    cache: 1,
    abilities: [
      {
        timing: "confront",
        text: "Spend a cached shard to draw one card. You can then stage one card.",
      },
    ],
  },
  {
    id: "PRC-049",
    name: "Rookery Muscle",
    type: "obstacle",
    cost: 3,
    barrier: 3,
    scrap: 4,
    abilities: [
      {
        timing: "reaction",
        text: "When an attacker ends a delve while engaging this obstacle, archive their top two Network cards.",
      },
    ],
  },
  {
    id: "PRC-050",
    name: "Safety Squad Booth",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    refund: 1,
    constant: "While forged, give adjacent obstacles and agents +1 barrier.",
    abilities: [],
  },
  {
    id: "PRC-051",
    name: "Vexing Vendor",
    type: "obstacle",
    cost: 4,
    barrier: 2,
    scrap: 4,
    rush: 5,
    abilities: [
      {
        timing: "confront",
        text: "The attacker may exhaust a Network-path card to keep delving.",
      },
    ],
  },
  {
    id: "PRC-052",
    name: "3Z News Crew",
    type: "obstacle",
    cost: 4,
    barrier: 2,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "The attacker may exhaust a forged source. Otherwise they gain 1 heat.",
      },
      {
        timing: "discover",
        text: "Exhaust a forged source in the attacker’s grid.",
      },
    ],
  },
  {
    id: "PRC-053",
    name: "Probabilities Exchange",
    type: "obstacle",
    cost: 3,
    barrier: 1,
    scrap: 3,
    cipher: "Archive the top three cards of your Network.",
    abilities: [
      {
        timing: "confront",
        text: "The attacker chooses a grid card to shuffle into their Network.",
      },
    ],
  },
  {
    id: "PRC-054",
    name: "The Rookery",
    type: "obstacle",
    unique: true,
    cost: 4,
    barrier: 3,
    scrap: 5,
    abilities: [
      {
        timing: "confront",
        text: "From the center slot, stage one card forged without paying its price.",
      },
      {
        timing: "discover",
        text: "In your grid, search your Network for a card. Add it to your Council and shuffle.",
      },
    ],
  },
  {
    id: "PRC-056",
    name: "Prized Gulk",
    type: "obstacle",
    cost: 2,
    barrier: 1,
    scrap: 5,
    abilities: [
      {
        timing: "confront",
        text: "Gain a shard.",
      },
      {
        timing: "discover",
        text: "Gain a shard.",
      },
    ],
  },
  {
    id: "PRC-057",
    name: "Waterway Ferry",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    abilities: [
      {
        timing: "reaction",
        text: "Shift this card after forging it.",
      },
    ],
  },
  {
    id: "PRC-058",
    name: "Wirecrawler",
    type: "obstacle",
    cost: 2,
    barrier: 2,
    scrap: 3,
    abilities: [
      {
        timing: "confront",
        text: "The attacker shuffles a random Council card into their Network.",
      },
    ],
  },
  {
    id: "PRC-059",
    name: "Babbling Loomkeeper",
    type: "obstacle",
    cost: 4,
    barrier: 1,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "The attacker may archive two random Council cards. Otherwise they draw four cards.",
      },
      {
        timing: "discover",
        text: "In your grid, choose a player to draw four cards.",
      },
    ],
  },
  {
    id: "PRC-060",
    name: "Canal Network",
    type: "obstacle",
    cost: 3,
    barrier: 2,
    scrap: 5,
    abilities: [
      {
        timing: "confront",
        text: "Shift one facedown card in either grid.",
      },
      {
        timing: "discover",
        text: "While in your grid, shift one card in either grid.",
      },
    ],
  },
  {
    id: "PRC-061",
    name: "Salvage Rats",
    type: "obstacle",
    cost: 4,
    barrier: 2,
    scrap: 4,
    rush: 5,
    abilities: [
      {
        timing: "confront",
        text: "Gain 2 shards if next to an unforged card.",
      },
    ],
  },
  {
    id: "PRC-062",
    name: "Waterfront Soakhouse",
    type: "obstacle",
    cost: 2,
    barrier: 1,
    scrap: 2,
    refund: 1,
    abilities: [
      {
        timing: "confront",
        text: "Exhaust one of your facedown cards to lose 1 heat.",
      },
    ],
  },
  {
    id: "PRC-063",
    name: "Canalevator",
    type: "obstacle",
    cost: 3,
    barrier: 1,
    scrap: 4,
    cipher: "Spend one action.",
    abilities: [
      {
        timing: "confront",
        text: "If the attacker declines to spend one action, gain an action.",
      },
    ],
  },
  {
    id: "PRC-064",
    name: "Emperor Drejj",
    type: "obstacle",
    cost: 5,
    barrier: 2,
    scrap: 6,
    abilities: [
      {
        timing: "reaction",
        text: "After forging any of your cards, shift this card.",
      },
      {
        timing: "discover",
        text: "Archive one Council card to shift a forged card in the attacker’s grid.",
      },
    ],
  },
  {
    id: "PRC-065",
    name: "508 Dockyard",
    type: "obstacle",
    unique: true,
    cost: 4,
    barrier: 3,
    scrap: 5,
    abilities: [
      {
        timing: "confront",
        text: "Return an obstacle or source from your Scrap to your Network, shuffle, then draw once.",
      },
      {
        timing: "discover",
        text: "Scrap this card to move another card from your Scrap to the Council.",
      },
    ],
  },
  {
    id: "PRC-066",
    name: "Hired Lookout",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    refund: 1,
    abilities: [
      {
        timing: "confront",
        text: "The attacker may exhaust a back-row card. Otherwise they gain 1 heat.",
      },
    ],
  },
  {
    id: "PRC-067",
    name: "Yowling Tezu",
    type: "obstacle",
    cost: 2,
    barrier: 1,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "Gain 1 heat to give the attacker 1 heat.",
      },
      {
        timing: "discover",
        text: "In the grid, gain 1 heat to give the attacker 2 heat.",
      },
    ],
  },
  {
    id: "PRC-068",
    name: "Big Rok Bouncer",
    type: "obstacle",
    cost: 2,
    barrier: 0,
    scrap: 4,
    cipher: "Gain 1 heat.",
    abilities: [
      {
        timing: "confront",
        text: "End the delve unless the attacker exhausts forged cards with combined scrap cost of at least 4.",
      },
    ],
  },
  {
    id: "PRC-070",
    name: "Orobo Pickpocket",
    type: "obstacle",
    cost: 0,
    barrier: 0,
    scrap: 2,
    abilities: [
      {
        timing: "discover",
        text: "Take 1 shard from the engaging player.",
      },
    ],
  },
  {
    id: "PRC-071",
    name: "Wary Locals",
    type: "obstacle",
    cost: 3,
    barrier: 2,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "If you have fewer shards, give the attacker 1 heat.",
      },
      {
        timing: "discover",
        resolveConfront: true,
        text: "Use this card’s confront ability.",
      },
    ],
  },
  {
    id: "PRC-072",
    name: "Street Parade",
    type: "obstacle",
    cost: 4,
    barrier: 3,
    scrap: 5,
    rush: 4,
    abilities: [],
  },
  {
    id: "PRC-073",
    name: "Silkline Skycab",
    type: "obstacle",
    cost: 2,
    barrier: 1,
    scrap: 4,
    abilities: [
      {
        timing: "confront",
        text: "Swap two other cards in your grid.",
      },
      {
        timing: "discover",
        text: "In your grid, swap two cards in the attacker’s grid.",
      },
    ],
  },
  {
    id: "PRC-074",
    name: "Auxiliary Cortex Inlet",
    type: "obstacle",
    cost: 5,
    barrier: 2,
    scrap: 7,
    abilities: [
      {
        timing: "confront",
        text: "Gain one action.",
      },
      {
        timing: "discover",
        text: "In your grid, gain two actions.",
      },
    ],
  },
  {
    id: "PRC-075",
    name: "Orobo Plaza",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    abilities: [
      {
        timing: "confront",
        text: "With at least 2 heat, steal 1 shard from the attacker.",
      },
      {
        timing: "discover",
        resolveConfront: true,
        text: "Use this card’s confront ability.",
      },
    ],
  },
  {
    id: "PRC-076",
    name: "The Honeycomb",
    type: "obstacle",
    unique: true,
    cost: 4,
    barrier: 3,
    scrap: 4,
    cipher: "Exhaust forged cards with total scrap cost of at least 4.",
    abilities: [
      {
        timing: "confront",
        text: "Swap two cards in the attacker’s grid.",
      },
    ],
  },
];
