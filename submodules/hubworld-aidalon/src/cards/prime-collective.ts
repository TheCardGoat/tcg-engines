import { describePrinting, type Printing } from "./printing";
import type { CardDefinition } from "../types";

// Prime Collective print-and-play, publisher edition dated October 2026, sheets 3–7.
// https://earthbornegames.com/wp-content/uploads/HWA_Print-and-Play_web.pdf
// Card face URLs from https://decksmith.app/hubworldaidalon/cards (Prime Collective).
const printings: Printing[] = [
  {
    id: "PRC-001",
    name: "Abnus Orzo",
    subtitle: "Tireless Investigator",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "On completing an Archives breach, exhaust Abnus and archive your top Network card to archive one random card from the defender’s Council.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/abnus-orzo/de82bd362c-1794403145/card-400x-q90.webp",
  },
  {
    id: "PRC-003",
    name: "Chairman Bo Pax",
    subtitle: "Heir to Pax Industries",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectCards: 1,
    abilities: [
      {
        timing: "action",
        text: "If your front row has more unexhausted cards than your rival’s, exhaust Bo Pax to give your rival 1 heat.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/chairman-bo-pax/4cc85ec4d2-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-005",
    name: "Goldie Xin",
    subtitle: "Junk Collector",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectShards: 1,
    abilities: [
      {
        timing: "action",
        text: "If your heat is lower than your rival’s, exhaust Goldie to gain 2 shards and draw one card.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/goldie-xin/425bb2889f-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-008",
    name: "Jayko & Ace",
    subtitle: "Boisterous Troublemakers",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectCards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "On completing a breach, exhaust Jayko & Ace and take 1 heat to gain 2 shards and draw one card.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/jayko-and-ace/b4e859839b-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-013",
    name: "Sergeant Cole",
    subtitle: "Precinct 204, 3rd Level",
    type: "agent",
    cost: 2,
    barrier: 3,
    scrap: 2,
    unique: true,
    collectShards: 1,
    cipher: "Exhaust a card in your Archives path.",
    abilities: [
      {
        timing: "reaction",
        text: "On completing an Archives breach, exhaust Cole to archive the bottom two cards of the defender’s Network.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/sergeant-cole/758eedda14-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-016",
    name: "Gargala Larga",
    subtitle: "Imperator of Growth",
    type: "agent",
    cost: 3,
    barrier: 3,
    scrap: 1,
    unique: true,
    collectShards: 1,
    cipher: "Exhaust your seeker.",
    abilities: [{ timing: "instant", text: "Exhaust Gargala to unexhaust your seeker." }],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/gargala-larga/ee0d91edca-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-019",
    name: "Ulin Marr",
    subtitle: "Eccentric Architect",
    type: "agent",
    cost: 2,
    barrier: 4,
    scrap: 1,
    unique: true,
    collectCards: 1,
    cipher: "Exhaust a card in your front row.",
    abilities: [
      { timing: "action", text: "Exhaust Ulin to stage up to two cards from your Council." },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/ulin-marr/6fccb1d8f6-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-026",
    name: "Rory & Bug",
    subtitle: "Quick-footed Couriers",
    type: "agent",
    cost: 1,
    barrier: 3,
    scrap: 2,
    unique: true,
    collectShards: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust Rory & Bug and archive one Council card to shift Rory & Bug.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/rory-and-bug/4684dd3eb7-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-027",
    name: "“Baz” Illisk",
    subtitle: "Dragon’s Hoard Pitboss",
    type: "agent",
    cost: 2,
    barrier: 2,
    scrap: 3,
    unique: true,
    collectCards: 1,
    constant: "While Baz is forged, all your other grid cards have +1 scrap cost.",
    abilities: [
      {
        timing: "discover",
        text: "If Baz is in your grid, return a card from the engaging player’s grid to their Council.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/baz-illisk/b7649d8d28-1794403145/card-400x-q90.webp",
  },
  {
    id: "PRC-029",
    name: "Kryzar the Rat",
    subtitle: "Navigator of the Cortex Maze",
    type: "agent",
    cost: 4,
    barrier: 2,
    scrap: 4,
    unique: true,
    collectCards: 1,
    rush: 4,
    abilities: [
      {
        timing: "instant",
        text: "During your delve, exhaust Kryzar and archive a Council card to redirect the delve to an adjacent position.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/kryzar-the-rat/a875bf35e7-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-033",
    name: "Barbican Gate",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    abilities: [
      {
        timing: "confront",
        text: "The engaging player may exhaust a forged card in their grid. Gain 2 shards if they decline.",
      },
      { timing: "discover", text: "Gain 1 shard." },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/barbican-gate/e2a7475bb7-1794403145/card-400x-q90.webp",
  },
  {
    id: "PRC-034",
    name: "Silent Interrogator",
    type: "obstacle",
    cost: 0,
    barrier: 0,
    scrap: 2,
    abilities: [
      {
        timing: "discover",
        text: "Archive the bottom two cards of the engaging player’s Network, or four if Silent Interrogator is in your grid.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/silent-interrogator/5c072e557a-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-047",
    name: "Ttakjaw Hive",
    type: "obstacle",
    cost: 2,
    barrier: 2,
    scrap: 4,
    cache: 2,
    abilities: [
      {
        timing: "confront",
        text: "Remove one shard from Ttakjaw Hive to archive the engaging player’s top Network card.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/ttakjaw-hive/b75afb8cd1-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-055",
    name: "Flooding Thoroughfare",
    type: "obstacle",
    cost: 1,
    barrier: 1,
    scrap: 3,
    abilities: [
      {
        timing: "reaction",
        text: "When forged during a delve, increase this card’s barrier by 2 for that delve.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/flooding-thoroughfare/504f7f530f-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-069",
    name: "Improvised Catwalk",
    type: "obstacle",
    cost: 2,
    barrier: 2,
    scrap: 3,
    abilities: [
      {
        timing: "confront",
        text: "Look at the engaging player’s top Network card. You may archive it if it is a moment.",
      },
      { timing: "discover", text: "Use the same effect as the confront ability." },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/improvised-catwalk/e40a731fca-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-078",
    name: "Capricious Informant",
    type: "source",
    cost: 2,
    scrap: 4,
    collectCards: 1,
    constant:
      "While forged, reduce the barrier of each agent and obstacle in your rival’s front row by 1.",
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/capricious-informant/14e7d70c9c-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-089",
    name: "Shardwinner",
    type: "source",
    cost: 3,
    scrap: 3,
    collectShards: 1,
    constant:
      "In your Council path, add one shard collection icon. In your Network path, increase this card’s scrap cost by 3.",
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/shardwinner/629808de87-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-090",
    name: "Crispy Crawler",
    type: "source",
    cost: 1,
    scrap: 3,
    collectShards: 1,
    cache: 2,
    abilities: [
      {
        timing: "reaction",
        text: "When a round begins, take one shard from Crispy Crawler into your pool.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/crispy-crawler/e0558ca64d-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-111",
    name: "Dragon’s Hoard",
    type: "source",
    cost: 2,
    scrap: 3,
    collectShards: 1,
    constant: "While forged, increase the scrap cost of each orthogonally adjacent grid card by 1.",
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/dragons-hoard/28406b5c41-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-112",
    name: "Secluded Noodle Bar",
    type: "source",
    cost: 2,
    scrap: 4,
    cipher: "Return a card from your grid to your Council.",
    abilities: [
      {
        timing: "action",
        text: "With three or fewer cards in your Council, exhaust Secluded Noodle Bar to gain 3 shards.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/secluded-noodle-bar/73888db519-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-122",
    name: "Likely a Trap",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "After staging a card unforged, invite your opponent to discover it. Gain 3 shards if they decline.",
      },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/likely-a-trap/6b547ac0fc-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-135",
    name: "Bold New Flavor",
    type: "moment",
    cost: 0,
    abilities: [{ timing: "reaction", text: "On completing a Network breach, gain 3 shards." }],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/bold-new-flavor/2c0ed4b94e-1794403145/card-400x-q90.webp",
  },
  {
    id: "PRC-143",
    name: "Cooling Off",
    type: "moment",
    cost: 1,
    abilities: [
      { timing: "action", text: "Choose either player. They lose 1 heat and draw one card." },
    ],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/cooling-off/e58f8de696-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-144",
    name: "Recalibrate",
    type: "moment",
    cost: 0,
    abilities: [{ timing: "instant", text: "Unforge one of your grid cards to draw one card." }],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/recalibrate/ae2e28f8e1-1794403146/card-400x-q90.webp",
  },
  {
    id: "PRC-154",
    name: "Anonymous Tip",
    type: "moment",
    cost: 1,
    abilities: [{ timing: "reaction", text: "On completing a breach, give the defender 1 heat." }],
    image:
      "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/anonymous-tip/9ed4e35fcb-1794403145/card-400x-q90.webp",
  },
];

export const cards: Record<string, CardDefinition> = Object.fromEntries(
  printings.map((card) => [card.id, describePrinting(card)]),
);

// Each seat uses the same published 36-card deck and chooses one of four seekers.
const network = printings.flatMap((card) => {
  if (card.type === "seeker") return [];
  return card.type === "agent" ? [card.id] : [card.id, card.id];
});
export const starterDecks = printings
  .filter((card) => card.type === "seeker")
  .map((seeker) => ({
    id: seeker.id,
    name: seeker.name,
    seeker: seeker.id,
    cards: network,
  }));
