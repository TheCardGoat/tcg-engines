// Curated native regression setup, preserved from game 035 (8692699d31).
// Trigger IDs migrated by exact ability/source identity for batched trigger allocation.
import type { GameConfig, RecordedAction } from "@tcg/riftbound-engine";

export const game35Config: GameConfig = {
  players: [
    {
      legend: "ven-189-166",
      champion: "ven-021-166",
      main: [
        "ven-044-166",
        "ven-044-166",
        "ven-044-166",
        "unl-042-219",
        "unl-042-219",
        "ogn-067-298",
        "ogn-067-298",
        "ogn-057-298",
        "ogn-027-298",
        "ogn-045-298",
        "ogn-045-298",
        "ogn-045-298",
        "ogn-058-298",
        "ogn-058-298",
        "ogn-058-298",
        "ogn-029-298",
        "ogn-029-298",
        "ogn-039-298",
        "ogn-039-298",
        "ogn-039-298",
        "sfd-022-221",
        "sfd-022-221",
        "unl-003-219",
        "unl-003-219",
        "ven-028-166",
        "ven-028-166",
        "ven-028-166",
        "sfd-045-221",
        "ogn-012-298",
        "ven-140-166",
        "ven-140-166",
        "ven-140-166",
        "sfd-048-221",
        "sfd-048-221",
        "sfd-048-221",
        "sfd-056-221",
        "ogn-077-298",
        "ogn-077-298",
        "ogn-077-298",
      ],
      battlefields: ["sfd-209-221", "ogn-287-298", "ogn-296-298"],
      runes: [
        "ogn-042-298",
        "ogn-042-298",
        "ogn-042-298",
        "ogn-042-298",
        "ogn-042-298",
        "ogn-042-298",
        "ogn-007-298",
        "ogn-007-298",
        "ogn-007-298",
        "ogn-007-298",
        "ogn-007-298",
        "ogn-007-298",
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
  seed: 67,
  firstPlayer: "p1",
};

export const game35Actions: readonly RecordedAction[] = [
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
      cards: ["card:56", "card:60"],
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
      type: "play",
      card: "card:91",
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
      card: "card:43",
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
      card: "card:2",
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
      type: "move",
      cards: ["card:91"],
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
      card: "card:76",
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
      type: "orderTriggers",
      ids: ["trigger:124", "trigger:125"],
    },
  },
  {
    player: "p2",
    action: {
      type: "chooseTargets",
      targets: [["card:91"]],
      destinations: [],
      costs: [],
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
      card: "card:103",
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
      card: "card:69",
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
      targets: [["card:76"]],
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
      cards: ["card:2"],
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
      cards: ["card:43"],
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
      card: "card:6",
      targets: [["card:76"]],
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
      type: "play",
      card: "card:31",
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
      card: "card:103",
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
      type: "play",
      card: "card:86",
      location: "battlefield:0",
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
      order: ["card:31", "card:2"],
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
      card: "card:105",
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
      card: "card:92",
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
      type: "rune",
      card: "card:49",
      mode: "energy",
    },
  },
  {
    player: "p1",
    action: {
      type: "play",
      card: "card:22",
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
      type: "endTurn",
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
      type: "rune",
      card: "card:103",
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
      card: "card:105",
      mode: "energy",
    },
  },
  {
    player: "p2",
    action: {
      type: "play",
      card: "card:82",
      targets: [["card:55"], ["card:2"]],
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
      card: "card:50",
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
      card: "card:48",
      mode: "power",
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
      location: "p1:base",
      payAdditional: false,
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
      card: "card:88",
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
      type: "rune",
      card: "card:103",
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
      card: "card:71",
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
      type: "rune",
      card: "card:42",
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
      type: "play",
      card: "card:19",
      targets: [["card:69"], ["card:76"]],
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
      card: "card:105",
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
      card: "card:63",
      targets: [["card:69"]],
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
      type: "rune",
      card: "card:45",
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
      card: "card:34",
      targets: [["card:69"], ["card:22"]],
      destinations: ["p1:base"],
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
      type: "move",
      cards: ["card:22"],
      destination: "battlefield:0",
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
      card: "card:43",
      mode: "power",
    },
  },
  {
    player: "p1",
    action: {
      type: "play",
      card: "card:32",
      targets: [["card:91"], ["card:22"]],
      destinations: ["p1:base"],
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
      type: "move",
      cards: ["card:22"],
      destination: "battlefield:0",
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
      type: "play",
      card: "card:68",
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
      type: "chooseTargets",
      targets: [["card:2"]],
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
];
