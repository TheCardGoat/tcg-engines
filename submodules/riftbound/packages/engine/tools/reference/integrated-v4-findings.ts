import type { GameConfig } from "../../src/types.ts";
import type { RecordedAction } from "../../src/replay.ts";

// Native recordings from integrated validation on 2026-11-01. No state edits.
export const reviewYiLoss: { config: GameConfig; actions: RecordedAction[]; traceHash: string } = {
  config: {
    players: [
      {
        legend: "sfd-195-221",
        champion: "sfd-057-221",
        main: [
          "unl-131-219",
          "ven-038-166",
          "sfd-133-221",
          "sfd-133-221",
          "ogn-043-298",
          "ogn-043-298",
          "sfd-196-221",
          "sfd-196-221",
          "sfd-196-221",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-046-298",
          "ogn-046-298",
          "ogs-011-024",
          "sfd-051-221",
          "ogn-169-298",
          "sfd-045-221",
          "unl-145-219",
          "ogn-173-298",
          "ogn-173-298",
          "unl-053-219",
          "unl-053-219",
          "unl-053-219",
          "unl-128-219",
          "unl-128-219",
          "sfd-048-221",
          "sfd-048-221",
          "sfd-048-221",
          "ogn-199-298",
          "ogn-199-298",
          "ogn-199-298",
          "ven-031-166",
          "unl-150-219",
          "ogn-077-298",
          "ogn-077-298",
        ],
        runes: [
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
        ],
        battlefields: ["unl-205-219", "sfd-218-221", "ogn-289-298"],
        sideboard: [],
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
    seed: 3145739,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:8", "card:19"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: [],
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
        card: "card:53",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:35",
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
        card: "card:99",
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
        type: "play",
        card: "card:69",
        location: "p2:base",
      },
    },
    {
      player: "p2",
      action: {
        type: "chooseTargets",
        targets: [["card:35"]],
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
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:35"],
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
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        card: "card:45",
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
        card: "card:53",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:34",
        location: "battlefield:0",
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
        cards: ["card:69"],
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
        type: "rune",
        card: "card:97",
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
        card: "card:100",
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
        type: "play",
        card: "card:55",
        location: "battlefield:1",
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
        type: "endTurn",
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
        card: "card:2",
        location: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:34"],
        destination: "p1:base",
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
        card: "card:96",
        mode: "energy",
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
        card: "card:99",
        mode: "energy",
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
        card: "card:102",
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
        type: "play",
        card: "card:88",
        location: "battlefield:1",
      },
    },
    {
      player: "p2",
      action: {
        type: "chooseTargets",
        targets: [["card:55"]],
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
        type: "rune",
        card: "card:53",
        mode: "energy",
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
        type: "play",
        card: "card:10",
        targets: [["card:35"], ["card:69"]],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "chooseTargets",
        targets: [["card:2"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:154", "trigger:155"],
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
        type: "chooseTargets",
        targets: [],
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
        order: ["card:35", "card:2"],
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
        type: "endTurn",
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
        card: "card:46",
        mode: "energy",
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
        card: "card:49",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:33",
        location: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:34"],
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
        order: ["card:69", "card:88"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:34"],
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
        card: "card:96",
        mode: "energy",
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
        type: "play",
        card: "card:71",
        targets: [],
        destinations: [],
        costs: [],
        location: "battlefield:1",
        payAdditional: false,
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
        type: "endTurn",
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
        card: "card:45",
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
        card: "card:47",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:39",
        location: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:33"],
        destination: "p1:base",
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
        card: "card:51",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:28",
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
        card: "card:96",
        mode: "energy",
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
        type: "play",
        card: "card:64",
        targets: [["card:71"]],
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
        type: "rune",
        card: "card:52",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:18",
        targets: [["card:2"]],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:186", "trigger:187"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "chooseTargets",
        targets: [["card:2"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:192", "trigger:193"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        card: "card:99",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:72",
        location: "battlefield:1",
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
        cards: ["card:33"],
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
        card: "card:42",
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
        type: "play",
        card: "card:17",
        targets: [["card:28"]],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "chooseTargets",
        targets: [["card:33"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        card: "card:46",
        mode: "energy",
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
        card: "card:48",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:24",
        location: "p1:base",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:28"],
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
        type: "rune",
        card: "card:100",
        mode: "energy",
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
        card: "card:97",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:80",
        targets: [["card:71"]],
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
        order: ["card:72", "card:71", "card:88"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:28"],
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
        type: "endTurn",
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
        card: "card:43",
        mode: "energy",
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
        type: "play",
        card: "card:32",
        location: "p1:base",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:33"],
        destination: "p1:base",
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
        type: "move",
        cards: ["card:24"],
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
        type: "assignDamage",
        order: ["card:71", "card:88"],
      },
    },
    {
      player: "p2",
      action: {
        type: "assignDamage",
        order: ["card:24"],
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
        card: "card:96",
        mode: "energy",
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
        card: "card:98",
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
        card: "card:100",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:87",
        location: "p2:base",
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
        card: "card:42",
        mode: "energy",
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
        type: "play",
        card: "card:20",
        targets: [["card:2", "card:39"]],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:234", "trigger:235", "trigger:236"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        mode: "energy",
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
        type: "play",
        card: "card:61",
        targets: [["card:20"]],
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
        card: "card:96",
        mode: "energy",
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
        card: "card:98",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:75",
        targets: [["card:87"]],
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
        type: "rune",
        card: "card:44",
        mode: "energy",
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
        type: "play",
        card: "card:12",
        targets: [["card:75"]],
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
        type: "rune",
        card: "card:99",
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
        card: "card:102",
        mode: "power",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:62",
        targets: [["card:12"]],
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
        type: "rune",
        card: "card:45",
        mode: "energy",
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
        type: "play",
        card: "card:13",
        targets: [["card:62"]],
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
        type: "chooseTargets",
        targets: [["card:39"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "chooseTargets",
        targets: [["card:2"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:258", "trigger:259"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "rune",
        card: "card:100",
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
        card: "card:103",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:75",
        trashOption: 0,
        targets: [["card:87"]],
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
        type: "rune",
        card: "card:46",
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
        targets: [["card:2"], ["card:32"]],
        destinations: [],
        costs: [],
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:263", "trigger:264", "trigger:265"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "chooseTargets",
        targets: [["card:2"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "orderTriggers",
        ids: ["trigger:270", "trigger:271"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
  ],
  traceHash: "c9272638b42ba941170bce56bc3308a0ae2c7b71110efacc5823383d3f130131",
};
export const ireliaOpening: { config: GameConfig; actions: RecordedAction[]; traceHash: string } = {
  config: {
    players: [
      {
        legend: "sfd-197-221",
        champion: "sfd-177-221",
        main: [
          "sfd-198-221",
          "sfd-198-221",
          "sfd-198-221",
          "sfd-161-221",
          "sfd-161-221",
          "sfd-161-221",
          "unl-042-219",
          "unl-042-219",
          "unl-042-219",
          "sfd-042-221",
          "sfd-042-221",
          "sfd-042-221",
          "sfd-163-221",
          "sfd-163-221",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-058-298",
          "sfd-033-221",
          "sfd-033-221",
          "sfd-033-221",
          "ogn-046-298",
          "ogn-046-298",
          "sfd-153-221",
          "sfd-153-221",
          "sfd-153-221",
          "sfd-154-221",
          "sfd-154-221",
          "sfd-154-221",
          "ven-027-166",
          "ven-027-166",
          "ogn-213-298",
          "ogn-213-298",
          "ogn-213-298",
          "unl-039-219",
          "unl-039-219",
          "unl-039-219",
        ],
        battlefields: ["sfd-210-221", "sfd-217-221", "ogn-294-298"],
        runes: [
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r06a",
          "rad-r06a",
          "rad-r06a",
          "rad-r06a",
          "rad-r06a",
        ],
      },
      {
        legend: "sfd-195-221",
        champion: "sfd-057-221",
        main: [
          "unl-131-219",
          "ven-038-166",
          "sfd-133-221",
          "sfd-133-221",
          "ogn-043-298",
          "ogn-043-298",
          "sfd-196-221",
          "sfd-196-221",
          "sfd-196-221",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-046-298",
          "ogn-046-298",
          "ogs-011-024",
          "sfd-051-221",
          "ogn-169-298",
          "sfd-045-221",
          "unl-145-219",
          "ogn-173-298",
          "ogn-173-298",
          "unl-053-219",
          "unl-053-219",
          "unl-053-219",
          "unl-128-219",
          "unl-128-219",
          "sfd-048-221",
          "sfd-048-221",
          "sfd-048-221",
          "ogn-199-298",
          "ogn-199-298",
          "ogn-199-298",
          "ven-031-166",
          "unl-150-219",
          "ogn-077-298",
          "ogn-077-298",
        ],
        battlefields: ["unl-205-219", "sfd-218-221", "ogn-289-298"],
        runes: [
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
        ],
      },
    ],
    seed: 1835009,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:37"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: [],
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
        type: "play",
        card: "card:24",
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
        type: "activate",
        card: "card:1",
        ability: 0,
        targets: [],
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
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "endTurn",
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
        card: "card:102",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:77",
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
        type: "endTurn",
      },
    },
    {
      player: "p1",
      action: {
        type: "move",
        cards: ["card:113"],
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
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        card: "card:50",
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
        card: "card:44",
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
        card: "card:53",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "activate",
        card: "card:24",
        ability: 0,
        targets: [["card:113"]],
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
        type: "hide",
        card: "card:10",
        location: "battlefield:0",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:11",
        targets: [["card:77"]],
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
        type: "move",
        cards: ["card:77"],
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
        type: "play",
        card: "card:10",
        targets: [["card:113"]],
        destinations: [],
        costs: [],
        location: "battlefield:0",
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
        type: "rune",
        card: "card:96",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:72",
        targets: [["card:77"]],
        destinations: [],
        costs: [],
        location: "p2:base",
        payAdditional: false,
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
        type: "rune",
        card: "card:100",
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
        type: "play",
        card: "card:68",
        targets: [["card:77"]],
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
        card: "card:102",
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
        type: "chooseTargets",
        targets: [],
        payCost: false,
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
        type: "play",
        card: "card:69",
        targets: [["card:77"]],
        destinations: [],
        costs: [],
        location: "p2:base",
        payAdditional: false,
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
        type: "orderTriggers",
        ids: ["trigger:144", "trigger:145"],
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
        type: "hide",
        card: "card:88",
        location: "battlefield:1",
      },
    },
    {
      player: "p2",
      action: {
        type: "endTurn",
      },
    },
  ],
  traceHash: "0d545d9281fe478f79aeaa926451e320554052c0b79e7e1831e8428b2882ac9f",
};
export const yiOpening: { config: GameConfig; actions: RecordedAction[]; traceHash: string } = {
  config: {
    players: [
      {
        legend: "sfd-195-221",
        champion: "sfd-057-221",
        main: [
          "unl-131-219",
          "ven-038-166",
          "sfd-133-221",
          "sfd-133-221",
          "ogn-043-298",
          "ogn-043-298",
          "sfd-196-221",
          "sfd-196-221",
          "sfd-196-221",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-045-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-058-298",
          "ogn-046-298",
          "ogn-046-298",
          "ogs-011-024",
          "sfd-051-221",
          "ogn-169-298",
          "sfd-045-221",
          "unl-145-219",
          "ogn-173-298",
          "ogn-173-298",
          "unl-053-219",
          "unl-053-219",
          "unl-053-219",
          "unl-128-219",
          "unl-128-219",
          "sfd-048-221",
          "sfd-048-221",
          "sfd-048-221",
          "ogn-199-298",
          "ogn-199-298",
          "ogn-199-298",
          "ven-031-166",
          "unl-150-219",
          "ogn-077-298",
          "ogn-077-298",
        ],
        battlefields: ["unl-205-219", "sfd-218-221", "ogn-289-298"],
        runes: [
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r02a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
          "rad-r05a",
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
    seed: 2097169,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:30", "card:9"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: ["card:58"],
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
        card: "card:48",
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
        type: "rune",
        card: "card:48",
        mode: "power",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:41",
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
        type: "endTurn",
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
        card: "card:98",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "play",
        card: "card:90",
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
        type: "rune",
        card: "card:47",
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
        type: "rune",
        card: "card:47",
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
        type: "play",
        card: "card:27",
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
        type: "endTurn",
      },
    },
  ],
  traceHash: "6c70723dd6251cd90630cbec9bad7f69d48e22d83175956d089b899f1928af27",
};
