import type { GameConfig } from "../../src/types.ts";
import type { RecordedAction } from "../../src/replay.ts";

/** Unchanged native-action prefix of the remaining v3 4–8 loss. */
export const irelia458789Opening: { config: GameConfig; actions: RecordedAction[] } = {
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
    seed: 458789,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:9"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: ["card:89", "card:66"],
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
        card: "card:104",
        mode: "energy",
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
        card: "card:73",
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
        cards: ["card:35"],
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
        card: "card:45",
        mode: "energy",
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:16",
        targets: [["card:35"]],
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
        type: "chooseTargets",
        targets: [],
        payCost: false,
      },
    },
    {
      player: "p1",
      action: {
        type: "play",
        card: "card:18",
        targets: [["card:35"]],
        destinations: [],
        costs: [],
        location: "p1:base",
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
  ],
};
