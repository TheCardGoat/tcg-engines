import type { Printing } from "../printing";

export const seekers: Printing[] = [
  {
    id: "PRC-002",
    name: "Vesheve",
    subtitle: "Cryptographic Unraveler",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectShards: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and archive one of your facedown grid cards. Shuffle a card from your Archives into your Network.",
      },
    ],
  },
  {
    id: "PRC-004",
    name: "Captain Tal",
    subtitle: "Head of Security",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectShards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "Exhaust on a Network breach to archive the top card of that Network.",
      },
    ],
  },
  {
    id: "PRC-006",
    name: "Curator Eido",
    subtitle: "Wandering Loomscribe",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectCards: 1,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust and archive one Council card to shift a facedown card in your grid.",
      },
    ],
  },
  {
    id: "PRC-007",
    name: "Marwa",
    subtitle: "Queen of Thieves",
    type: "seeker",
    councilLimit: 5,
    shardLimit: 10,
    collectCards: 1,
    abilities: [
      {
        timing: "reaction",
        text: "If you have fewer shards when passing a forged card, exhaust and steal 1 shard from its controller.",
      },
    ],
  },
];
