import type { GameConfig } from "../../src/types.ts";
import type { RecordedAction } from "../../src/replay.ts";

/** Development loss, before spending Punch First on an exhausted Poro at base. */
export const yi2027Opening: { config: GameConfig; actions: RecordedAction[] } = {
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
    seed: 2027,
    firstPlayer: "p1",
  },
  actions: [
    {
      player: "p1",
      action: {
        type: "mulligan",
        cards: ["card:5", "card:41"],
      },
    },
    {
      player: "p2",
      action: {
        type: "mulligan",
        cards: ["card:81", "card:57"],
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
        type: "play",
        card: "card:20",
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
        type: "rune",
        card: "card:97",
        mode: "power",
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
        type: "play",
        card: "card:89",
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
        type: "chooseCards",
        cards: ["card:14"],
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
        cards: ["card:20"],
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
        card: "card:47",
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
        card: "card:25",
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
        targets: [["card:20"]],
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
        card: "card:52",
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
        card: "card:50",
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
        card: "card:96",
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
        card: "card:106",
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
        card: "card:100",
        mode: "power",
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
        location: "p2:base",
        payAdditional: false,
      },
    },
  ],
};
