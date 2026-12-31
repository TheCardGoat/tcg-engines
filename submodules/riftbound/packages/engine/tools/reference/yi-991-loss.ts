import type { GameConfig } from "../../src/types.ts";
import type { RecordedAction } from "../../src/replay.ts";

/** Exact original v1 loss; seed 991, Yi mirror, 2048 vs 48 nodes. */
export const yi991Loss: { config: GameConfig; actions: RecordedAction[]; traceHash: string } = {
  config: {
    players: [
      {
        legend: "ogs-019-024",
        champion: "unl-113-219",
        main: [
          "unl-192-219",
          "ogn-043-298",
          "ogn-043-298",
          "ogn-043-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-046-298",
          "ogn-046-298",
          "ogn-132-298",
          "ogn-132-298",
          "ogn-132-298",
          "sfd-036-221",
          "sfd-036-221",
          "sfd-036-221",
          "sfd-045-221",
          "ven-081-166",
          "ogn-136-298",
          "ogn-136-298",
          "ogn-136-298",
          "sfd-097-221",
          "sfd-097-221",
          "sfd-097-221",
          "ven-083-166",
          "ven-083-166",
          "unl-120-219",
          "unl-120-219",
          "unl-120-219",
          "sfd-105-221",
          "sfd-105-221",
          "ogn-156-298",
          "unl-053-219",
          "unl-053-219",
          "unl-053-219",
          "ogn-077-298",
          "ogn-077-298",
        ],
        battlefields: ["sfd-207-221", "ogn-280-298", "unl-215-219"],
        runes: [
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-042-298",
          "ogn-042-298",
          "ogn-042-298",
          "ogn-042-298",
          "ogn-042-298",
        ],
      },
      {
        legend: "ogs-019-024",
        champion: "unl-113-219",
        main: [
          "unl-192-219",
          "ogn-043-298",
          "ogn-043-298",
          "ogn-043-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-046-298",
          "ogn-046-298",
          "ogn-132-298",
          "ogn-132-298",
          "ogn-132-298",
          "sfd-036-221",
          "sfd-036-221",
          "sfd-036-221",
          "sfd-045-221",
          "ven-081-166",
          "ogn-136-298",
          "ogn-136-298",
          "ogn-136-298",
          "sfd-097-221",
          "sfd-097-221",
          "sfd-097-221",
          "ven-083-166",
          "ven-083-166",
          "unl-120-219",
          "unl-120-219",
          "unl-120-219",
          "sfd-105-221",
          "sfd-105-221",
          "ogn-156-298",
          "unl-053-219",
          "unl-053-219",
          "unl-053-219",
          "ogn-077-298",
          "ogn-077-298",
        ],
        battlefields: ["sfd-207-221", "ogn-280-298", "unl-215-219"],
        runes: [
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-126-298",
          "ogn-042-298",
          "ogn-042-298",
          "ogn-042-298",
          "ogn-042-298",
          "ogn-042-298",
        ],
      },
    ],
    seed: 991,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:10"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: ["card:89", "card:61"],
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:44",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:49",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:44",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:39",
        targets: [],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:95",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:101",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:105",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:105",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:72",
        targets: [],
        destinations: [],
        costs: [],
        location: "p2:base",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:67",
        targets: [["card:72"]],
        destinations: [],
        costs: [],
        location: "p2:base",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:39"],
        destination: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:45",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        destinations: [],
        costs: [["card:39"]],
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:48",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:49",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:23",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:0",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [["card:110"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:45",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "hide",
        card: "card:40",
        location: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:48",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p2",
      action: {
        type: "move",
        cards: ["card:72"],
        destination: "battlefield:0",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:40",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:0",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:23", "card:110"],
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:72"],
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:95",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:96",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:101",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:106",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:55",
        targets: [],
        destinations: [],
        costs: [],
        location: "p2:base",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:106",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:23"],
        destination: "battlefield:1",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:49",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:50",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:51",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:16",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:0",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [["card:23"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:49",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:50",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:51",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:110"],
        destination: "p1:base",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p2",
      action: {
        type: "move",
        cards: ["card:55"],
        destination: "battlefield:0",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:16"],
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:55"],
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:95",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:96",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:99",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:101",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:102",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:95",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:86",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:0",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:16"],
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:86"],
      },
    },
    {
      player: "p2",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:96",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:102",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:99",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:110"],
        destination: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:43",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:52",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:86"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:110"],
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:18",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:1",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:43",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:97",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:101",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:104",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:97",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:104",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:68",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:0",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "chooseTargets",
        targets: [["card:18"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "move",
        cards: ["card:86"],
        destination: "p2:base",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:101",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:42",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:46",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:52",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:15",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:1",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [["card:18"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:42",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:46",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:52",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:18"],
        destination: "p1:base",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:23"],
        destination: "p1:base",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p2",
      action: {
        type: "move",
        cards: ["card:86"],
        destination: "battlefield:1",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:15"],
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:86"],
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:100",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:103",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:100",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:103",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:57",
        targets: [["card:18"]],
        destinations: ["battlefield:0"],
        costs: [],
        location: "p2:base",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:68"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:18"],
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:23"],
        destination: "battlefield:1",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:47",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:53",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:47",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:53",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:86"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:23"],
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:38",
        targets: [],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:98",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:105",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:98",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "rune",
        card: "card:105",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:58",
        targets: [["card:38"]],
        destinations: ["battlefield:0"],
        costs: [],
        location: "p2:base",
        payAdditional: false,
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "assignDamage",
        order: ["card:68"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:38"],
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:44",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:45",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "rune",
        card: "card:44",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:11",
        targets: [["card:68"]],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "pass",
      },
    },
    {
      player: "p2",
      action: {
        type: "pass",
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
  ],
  traceHash: "0d99321c4649434b5d93644eaf9c6444826e031992ecbeab67d87912d563197c",
};
