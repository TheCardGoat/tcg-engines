import type { Printing } from "../printing";

export const sources: Printing[] = [
  {
    id: "PRC-077",
    name: "Shutterbug",
    type: "source",
    cost: 1,
    scrap: 3,
    collectShards: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and scrap this source to shuffle an Archives card into your Network.",
      },
    ],
  },
  {
    id: "PRC-079",
    name: "Inkoid Redactors",
    type: "source",
    cost: 1,
    scrap: 4,
    collectCards: 1,
    constant:
      "While forged, opponents must also spend 1 shard and archive their bottom Network card to take a card from your Archives.",
    abilities: [],
  },
  {
    id: "PRC-080",
    name: "Presidio Commons",
    type: "source",
    cost: 1,
    scrap: 3,
    cipher: "Scrap a card from your Archives.",
    abilities: [
      {
        timing: "instant",
        text: "Exhaust to draw twice, then archive one Council card.",
      },
    ],
  },
  {
    id: "PRC-081",
    name: "Oculon Observer",
    type: "source",
    cost: 2,
    scrap: 4,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "At the start of an Archives discovery, exhaust to discover one extra card and draw once.",
      },
    ],
  },
  {
    id: "PRC-082",
    name: "Private Exobridge",
    type: "source",
    cost: 2,
    scrap: 4,
    collectCards: 1,
    abilities: [
      {
        timing: "action",
        text: "Exhaust and archive a Council card to gain 3 shards.",
      },
    ],
  },
  {
    id: "PRC-083",
    name: "Echothread Registry",
    type: "source",
    cost: 2,
    scrap: 3,
    collectShards: 1,
    refund: 1,
    abilities: [
      {
        timing: "reaction",
        text: "On completing a breach, exhaust and move a Scrap card to your Archives.",
      },
    ],
  },
  {
    id: "PRC-084",
    name: "Containment Funnel",
    type: "source",
    cost: 3,
    scrap: 3,
    collectShards: 1,
    cipher: "Archive a Council card.",
    abilities: [
      {
        timing: "instant",
        text: "Exhaust to redirect an attacker approaching a neighboring card to this source.",
      },
    ],
  },
  {
    id: "PRC-085",
    name: "Revoker Squad",
    type: "source",
    cost: 1,
    scrap: 2,
    collectCards: 1,
    refund: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and scrap two Archives cards to avoid the card you are approaching.",
      },
    ],
  },
  {
    id: "PRC-086",
    name: "Terminus Dispatcher",
    type: "source",
    cost: 3,
    scrap: 4,
    collectShards: 1,
    abilities: [
      {
        timing: "instant",
        text: "During a delve, exhaust this source and move it to your Archives to end the delve.",
      },
    ],
  },
  {
    id: "PRC-087",
    name: "The Prime Assembly",
    type: "source",
    unique: true,
    cost: 3,
    scrap: 3,
    collectShards: 1,
    cipher: "Scrap Council cards with a total shard cost of at least 3.",
    abilities: [
      {
        timing: "instant",
        text: "Exhaust to look at your top Network card. Draw it, stage it or leave it on top.",
      },
    ],
  },
  {
    id: "PRC-088",
    name: "Exclusive CryoSpa",
    type: "source",
    cost: 0,
    scrap: 3,
    cache: 2,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and spend a cached shard to ready your seeker.",
      },
    ],
  },
  {
    id: "PRC-091",
    name: "Bubblemap Kiosk",
    type: "source",
    cost: 2,
    scrap: 3,
    collectShards: 1,
    refund: 1,
    abilities: [
      {
        timing: "reaction",
        text: "At the start of a Network discovery, exhaust to discover from the bottom upward.",
      },
    ],
  },
  {
    id: "PRC-092",
    name: "Disagreeable Inspector",
    type: "source",
    cost: 1,
    scrap: 2,
    collectCards: 1,
    refund: 1,
    abilities: [
      {
        timing: "reaction",
        text: "When confronting a card, exhaust to reduce its barrier by 2 for this engagement.",
      },
    ],
  },
  {
    id: "PRC-093",
    name: "Vitametric Scanner",
    type: "source",
    cost: 2,
    scrap: 4,
    collectShards: 1,
    cache: 2,
    abilities: [
      {
        timing: "reaction",
        text: "At an obstacle confrontation, exhaust and spend one cached shard to add 2 barrier for this engagement.",
      },
    ],
  },
  {
    id: "PRC-094",
    name: "Creative Accountant",
    type: "source",
    cost: 1,
    scrap: 4,
    collectCards: 1,
    cipher: "Exhaust a Network-path card.",
    abilities: [
      {
        timing: "reaction",
        text: "After a card leaves your grid, exhaust to gain 2 shards.",
      },
    ],
  },
  {
    id: "PRC-095",
    name: "Ttakjaw Scavenger",
    type: "source",
    cost: 1,
    scrap: 3,
    collectShards: 1,
    cache: 2,
    abilities: [
      {
        timing: "instant",
        text: "When approaching a district, exhaust and spend a cached shard to archive the defender’s top Network card.",
      },
    ],
  },
  {
    id: "PRC-096",
    name: "Flustering Muckraker",
    type: "source",
    cost: 3,
    scrap: 3,
    collectCards: 1,
    refund: 1,
    abilities: [
      {
        timing: "instant",
        text: "While you approach the opposing Network, exhaust this source to give the defender 1 heat.",
      },
    ],
  },
  {
    id: "PRC-097",
    name: "Celestial Ball",
    type: "source",
    cost: 3,
    scrap: 4,
    collectShards: 1,
    constant:
      "Each adjacent obstacle gains a final confrontation ability. End the delve unless the attacker exhausts a front-row card.",
    abilities: [],
  },
  {
    id: "PRC-098",
    name: "Pax Observatory",
    type: "source",
    unique: true,
    cost: 5,
    scrap: 4,
    collectCards: 1,
    cipher: "Scrap a grid card.",
    abilities: [
      {
        timing: "reaction",
        text: "After resetting your actions at refresh, gain one action.",
      },
    ],
  },
  {
    id: "PRC-099",
    name: "Hoarder’s Array",
    type: "source",
    cost: 1,
    scrap: 3,
    collectCards: 1,
    constant: "While forged, increase your Council limit by one.",
    abilities: [],
  },
  {
    id: "PRC-100",
    name: "Cargo Assessor",
    type: "source",
    cost: 2,
    scrap: 3,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "After forging, look at the top card of a player’s Network and put it into that player’s Council.",
      },
    ],
  },
  {
    id: "PRC-101",
    name: "Canalside Bazaar",
    type: "source",
    cost: 1,
    scrap: 2,
    collectShards: 1,
    constant: "Gain 4 scrap cost if you have less heat than your rival.",
    abilities: [],
  },
  {
    id: "PRC-102",
    name: "Telemail Cluster",
    type: "source",
    cost: 2,
    scrap: 4,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "Stage a card after forging this source.",
      },
    ],
  },
  {
    id: "PRC-103",
    name: "Lost Byway",
    type: "source",
    cost: 3,
    scrap: 3,
    collectCards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "After forging this source, lose 1 heat.",
      },
    ],
  },
  {
    id: "PRC-104",
    name: "Mender Mycologists",
    type: "source",
    cost: 2,
    scrap: 4,
    cipher: "Exhaust a facedown card.",
    abilities: [
      {
        timing: "action",
        text: "Exhaust this card and a facedown card for 3 shards.",
      },
    ],
  },
  {
    id: "PRC-105",
    name: "Guild Liaison",
    type: "source",
    cost: 1,
    scrap: 4,
    collectCards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "At the start of a Council discovery, exhaust to discover one extra card.",
      },
    ],
  },
  {
    id: "PRC-106",
    name: "Sweeping Scavenger",
    type: "source",
    cost: 2,
    scrap: 2,
    collectShards: 1,
    cipher: "Unforge a grid card with the highest shard cost.",
    abilities: [
      {
        timing: "reaction",
        text: "Ready this card after a shift or swap.",
      },
    ],
  },
  {
    id: "PRC-107",
    name: "Job Board",
    type: "source",
    cost: 2,
    scrap: 3,
    collectCards: 1,
    refund: 1,
    constant: "While forged, reduce the shard cost of adjacent grid cards by 1.",
    abilities: [],
  },
  {
    id: "PRC-108",
    name: "Tunnel Runners",
    type: "source",
    cost: 2,
    scrap: 3,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust this card to shift it.",
      },
    ],
  },
  {
    id: "PRC-109",
    name: "Old Freighter’s Folly",
    type: "source",
    unique: true,
    cost: 3,
    scrap: 3,
    collectCards: 1,
    abilities: [
      {
        timing: "instant",
        text: "While approaching a Council, exhaust and archive a Council card to transfer 1 heat to the defender.",
      },
    ],
  },
  {
    id: "PRC-110",
    name: "Stray Olo",
    type: "source",
    cost: 0,
    scrap: 2,
    collectCards: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and archive this source to ready one of your forged sources.",
      },
    ],
  },
  {
    id: "PRC-113",
    name: "Silkline Junction",
    type: "source",
    cost: 2,
    scrap: 3,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "After forging, swap this card with another in your grid.",
      },
    ],
  },
  {
    id: "PRC-114",
    name: "Data Pin Ripper",
    type: "source",
    cost: 1,
    scrap: 3,
    collectCards: 1,
    refund: 1,
    abilities: [
      {
        timing: "reaction",
        text: "As you complete a Network breach, exhaust this source to steal 1 shard from the defender.",
      },
    ],
  },
  {
    id: "PRC-115",
    name: "Honeycomb Hooligans",
    type: "source",
    cost: 2,
    scrap: 3,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "Exhaust to cancel a confrontation ability.",
      },
    ],
  },
  {
    id: "PRC-116",
    name: "Marauder’s Market",
    type: "source",
    cost: 1,
    scrap: 4,
    collectCards: 1,
    constant: "Gain a shard collection icon in the back row.",
    abilities: [],
  },
  {
    id: "PRC-117",
    name: "Daring Aeroboarder",
    type: "source",
    cost: 2,
    scrap: 4,
    collectCards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "Exhaust on a completed breach to gain an action.",
      },
    ],
  },
  {
    id: "PRC-118",
    name: "Wall Wizards",
    type: "source",
    cost: 2,
    scrap: 3,
    rush: 2,
    abilities: [
      {
        timing: "reaction",
        text: "When you complete a breach with at least 2 heat, exhaust to gain 2 shards.",
      },
    ],
  },
  {
    id: "PRC-119",
    name: "Capsule-Man Vendo",
    type: "source",
    cost: 3,
    scrap: 2,
    collectCards: 1,
    cipher: "Exhaust forged cards with total scrap cost of at least 4.",
    abilities: [
      {
        timing: "instant",
        text: "Exhaust when a player approaches a neighboring forged card. Steal a shard from that player.",
      },
    ],
  },
  {
    id: "PRC-120",
    name: "The Starlight Special",
    type: "source",
    unique: true,
    cost: 2,
    scrap: 3,
    collectShards: 1,
    refund: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and take 1 heat during your delve to approach an adjacent position.",
      },
    ],
  },
];
