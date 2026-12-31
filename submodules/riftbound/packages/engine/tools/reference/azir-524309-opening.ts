import type { GameConfig } from "../../src/types.ts";
import type { RecordedAction } from "../../src/replay.ts";

// Unchanged native prefix before the five-Energy accelerated champion play.
export const azir524309Opening: { config: GameConfig; actions: RecordedAction[] } = {
  config: {
    players: [
      {
        legend: "unl-183-219",
        champion: "unl-120-219",
        main: [
          "ogn-027-298",
          "sfd-021-221",
          "ogn-132-298",
          "ogn-132-298",
          "unl-021-219",
          "unl-021-219",
          "unl-021-219",
          "unl-002-219",
          "unl-002-219",
          "unl-002-219",
          "unl-112-219",
          "unl-112-219",
          "unl-112-219",
          "ogn-039-298",
          "ogn-039-298",
          "ogn-039-298",
          "unl-097-219",
          "unl-097-219",
          "unl-097-219",
          "unl-114-219",
          "unl-114-219",
          "ogn-012-298",
          "ogn-012-298",
          "ogn-012-298",
          "ogn-135-298",
          "ogn-136-298",
          "ogn-136-298",
          "ogn-136-298",
          "sfd-097-221",
          "sfd-097-221",
          "sfd-097-221",
          "unl-028-219",
          "ven-083-166",
          "ven-083-166",
          "ogn-156-298",
          "ogn-156-298",
          "ogn-156-298",
          "unl-184-219",
          "unl-184-219",
        ],
        battlefields: ["sfd-207-221", "sfd-217-221", "unl-215-219"],
        runes: [
          "rad-r04a",
          "rad-r04a",
          "rad-r04a",
          "rad-r04a",
          "rad-r04a",
          "rad-r04a",
          "rad-r04a",
          "rad-r04a",
          "rad-r01a",
          "rad-r01a",
          "rad-r01a",
          "rad-r01a",
        ],
      },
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
    ],
    seed: 524309,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:33"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: ["card:63", "card:74"],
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
        location: "p1:base",
        payAdditional: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [["card:15"]],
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
        type: "play",
        card: "card:82",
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
        card: "card:97",
        mode: "energy",
      },
    },
    {
      player: "p2",
      action: {
        type: "activate",
        card: "card:54",
        ability: 0,
        targets: [],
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
        type: "move",
        cards: ["card:15"],
        destination: "battlefield:0",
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
        targets: [],
        payCost: false,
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
        card: "card:7",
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
        type: "orderTriggers",
        ids: ["trigger:133", "trigger:134"],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [["card:7"]],
        destinations: [],
        costs: [],
      },
    },
    {
      player: "p1",
      action: {
        type: "chooseTargets",
        targets: [[]],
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
        type: "rune",
        card: "card:52",
        mode: "energy",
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
        type: "chooseCards",
        cards: ["card:71"],
      },
    },
    {
      player: "p1",
      action: {
        type: "endTurn",
      },
    },
  ],
};
