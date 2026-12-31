import {
  RiftboundTestEngine,
  runeBoard,
  type Action,
  type GameState,
  type PlayerId,
  type Prompt,
} from "@tcg/riftbound-engine";
import { createShowdownFixture } from "./showdown-fixtures";

type Recipe = {
  players: ConstructorParameters<typeof RiftboundTestEngine>[0];
  fields: string[];
  actions: [PlayerId, Action][];
};

// Replay public commands from engine scenarios so each fixture opens at a real player decision.
type CardReason = Extract<Prompt, { type: "cards" }>["reason"];
type SceneKey = Prompt["type"] | `cards-${CardReason}`;
const recipes: Record<SceneKey, Recipe | (() => GameState)> = {
  cards: {
    players: { p1: { trash: ["ogn-219-298"], board: [{ cardId: "ogn-109-298" }] } },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p2", { type: "endTurn" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-attachmentCopy": {
    players: {
      p1: {
        hand: ["ogn-104-298"],
        board: [
          ...runeBoard(10),
          { cardId: "ven-137-166" },
          { cardId: "ogn-219-298" },
          { cardId: "sfd-050-221" },
        ],
      },
      p2: {
        board: [...runeBoard(10)],
      },
    },
    fields: ["ogn-297-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:122", mode: "power" }],
      ["p1", { type: "activate", card: "card:142", ability: 0, targets: [["card:144"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-deathSacrifice": {
    players: {
      p1: {
        hand: ["ogn-128-298", "ogn-128-298", "ogn-104-298"],
        board: [
          ...runeBoard(16),
          { cardId: "rad-020-167" },
          { cardId: "ogn-219-298" },
          { cardId: "ogn-219-298" },
        ],
      },
      p2: {
        board: [...runeBoard(16), { cardId: "ogn-088-298" }],
      },
    },
    fields: ["ogn-278-298", "ogn-278-298"],
    actions: [
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "rune", card: "card:26", mode: "energy" }],
      ["p1", { type: "rune", card: "card:120", mode: "power" }],
      ["p1", { targets: [["card:216"], ["card:434"]], type: "play", card: "card:1" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-discard": {
    players: { p1: { hand: ["ogn-049-298"], board: [{ cardId: "ogn-185-298" }] } },
    fields: ["ogn-280-298", "ogn-294-298"],
    actions: [
      ["p1", { type: "move", cards: ["card:22"], destination: "battlefield:0" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-hiddenOverflow": {
    players: {
      p1: {
        legend: "unl-195-219",
        hand: ["ogn-094-298", "ogn-094-298"],
        board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
      },
      p2: {
        board: [...runeBoard(12)],
      },
    },
    fields: ["ogn-278-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:71", mode: "power" }],
      ["p1", { type: "rune", card: "card:73", mode: "power" }],
      ["p1", { type: "hide", card: "card:1", location: "battlefield:0" }],
      ["p1", { type: "hide", card: "card:2", location: "battlefield:0" }],
      ["p1", { type: "endTurn" }],
      ["p2", { type: "endTurn" }],
      ["p1", { type: "chooseTargets", targets: [], payCost: true }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-predict": {
    players: {
      p1: {
        hand: ["ogn-171-298"],
        deck: ["ogn-219-298", "ogn-088-298"],
        board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }],
      },
    },
    fields: ["ogn-294-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:4", mode: "energy" }],
      ["p1", { type: "rune", card: "card:6", mode: "energy" }],
      ["p1", { type: "play", card: "card:1" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-readyBySpendingBuff": {
    players: {
      p1: {
        hand: ["ogn-153-298"],
        board: [
          ...runeBoard(12),
          { cardId: "ogn-143-298" },
          { cardId: "ogn-219-298", ready: false, buff: 1 },
          { cardId: "ogn-049-298", ready: false, buff: 1 },
        ],
      },
    },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "rune", card: "card:26", mode: "energy" }],
      ["p1", { type: "rune", card: "card:28", mode: "energy" }],
      ["p1", { type: "rune", card: "card:30", mode: "energy" }],
      ["p1", { type: "rune", card: "card:94", mode: "power" }],
      ["p1", { type: "rune", card: "card:96", mode: "power" }],
      ["p1", { targets: [], type: "play", card: "card:1" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-readyEntry": {
    players: {
      p1: {
        hand: ["rad-026-167"],
        board: [...runeBoard(12)],
      },
      p2: {
        board: [...runeBoard(12)],
      },
    },
    fields: ["ogn-278-298", "ogn-278-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "play", card: "card:1", location: "p1:base" }],
    ],
  },
  "cards-recycle": {
    players: { p1: { trash: ["ogn-219-298"], board: [{ cardId: "ogn-109-298" }] } },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p2", { type: "endTurn" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-spendBuff": {
    players: {
      p1: {
        hand: ["ogn-230-298"],
        board: [
          ...Array.from({ length: 4 }, () => ({ cardId: "ogn-126-298" })),
          { cardId: "ogn-078-298", buff: 3 },
        ],
        runeDeck: ["ogn-126-298"],
      },
    },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:23", mode: "energy" }],
      ["p1", { type: "rune", card: "card:25", mode: "energy" }],
      ["p1", { type: "rune", card: "card:27", mode: "energy" }],
      ["p1", { type: "rune", card: "card:29", mode: "energy" }],
      ["p1", { type: "play", card: "card:1" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  "cards-tokenReplacement": {
    players: {
      p1: {
        hand: ["unl-081-219"],
        board: [...runeBoard(10), { cardId: "unl-086-219", location: "battlefield:0" }],
      },
      p2: {
        board: [...runeBoard(10)],
      },
    },
    fields: ["ogn-297-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "play", card: "card:1", targets: [] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  choice: {
    players: {
      p1: {
        board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
        runeDeck: ["ogn-089-298", "ogn-089-298", "ogn-089-298"],
      },
    },
    fields: ["ogn-288-298", "ogn-294-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p2", { type: "endTurn" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  damage: () => createShowdownFixture("grouped"),
  damageReplacement: {
    players: {
      p1: {
        hand: ["unl-013-219", "unl-013-219", "ogn-133-298", "ogn-133-298"],
        board: [...runeBoard(12), { cardId: "ogn-088-298", location: "battlefield:0" }],
      },
      p2: {
        board: [...runeBoard(12)],
      },
    },
    fields: ["ogn-297-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:25", mode: "energy" }],
      ["p1", { type: "rune", card: "card:27", mode: "energy" }],
      ["p1", { type: "play", card: "card:1", targets: [["card:169"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "rune", card: "card:29", mode: "energy" }],
      ["p1", { type: "rune", card: "card:31", mode: "energy" }],
      ["p1", { type: "play", card: "card:2", targets: [["card:169"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "rune", card: "card:33", mode: "energy" }],
      ["p1", { type: "play", card: "card:3", targets: [] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  deathReplacement: {
    players: {
      p1: {
        hand: ["sfd-008-221"],
        board: [
          ...runeBoard(10),
          { cardId: "sfd-178-221" },
          { cardId: "ogn-077-298" },
          { cardId: "ogn-077-298" },
        ],
      },
    },
    fields: ["ogn-278-298", "ogn-280-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "rune", card: "card:26", mode: "energy" }],
      ["p1", { type: "play", card: "card:1" }],
      ["p1", { type: "chooseTargets", targets: [["card:142"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { pay: true, ability: 0, costs: [["card:1"]], type: "payEquip" }],
    ],
  },
  effectPayment: {
    players: {
      p1: {
        hand: ["ogn-258-298"],
        board: [...runeBoard(12)],
      },
      p2: {
        board: [
          { cardId: "ogn-219-298" },
          { cardId: "ogn-049-298", location: "battlefield:0" },
          { cardId: "rad-062-167", location: "battlefield:0" },
        ],
      },
    },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "rune", card: "card:26", mode: "energy" }],
      ["p1", { type: "rune", card: "card:28", mode: "energy" }],
      ["p1", { type: "rune", card: "card:46", mode: "power" }],
      [
        "p1",
        { targets: [["card:186"]], destinations: ["battlefield:0"], type: "play", card: "card:1" },
      ],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  equipPayment: {
    players: {
      p1: {
        legend: "sfd-197-221",
        hand: ["sfd-095-221"],
        board: [...runeBoard(8)],
      },
    },
    fields: ["ogn-278-298", "ogn-280-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { targets: [], type: "play", card: "card:1" }],
      ["p1", { type: "rune", card: "card:26", mode: "energy" }],
      ["p1", { type: "activate", card: "card:118", ability: 0 }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "chooseTargets", targets: [["card:1"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  finalizePlay: {
    players: {
      p1: {
        board: [{ cardId: "ogn-160-298" }],
        deck: ["ogn-095-298", "ogn-050-298", "ogn-162-298", "ogn-219-298"],
      },
    },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  harmReplacement: {
    players: {
      p1: { board: [{ cardId: "ven-086-166" }] },
      p2: {
        hand: ["ven-035-166", "ogn-095-298"],
        board: [
          { cardId: "ven-069-166" },
          ...Array.from({ length: 8 }, () => ({ cardId: "ogn-042-298" })),
        ],
      },
    },
    fields: ["ogn-294-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p2", { type: "rune", card: "card:47", mode: "energy" }],
      ["p2", { type: "rune", card: "card:49", mode: "energy" }],
      ["p2", { type: "rune", card: "card:51", mode: "energy" }],
      ["p2", { type: "activate", card: "card:45", ability: 0 }],
      ["p2", { type: "pass" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "rune", card: "card:53", mode: "energy" }],
      ["p2", { type: "rune", card: "card:55", mode: "energy" }],
      ["p2", { type: "rune", card: "card:57", mode: "energy" }],
      ["p2", { type: "rune", card: "card:47", mode: "power" }],
      ["p2", { type: "play", card: "card:23", modes: [0], targets: [["card:21"]] }],
      ["p2", { type: "pass" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "rune", card: "card:59", mode: "energy" }],
      ["p2", { type: "play", card: "card:24", targets: [["card:21"]] }],
      ["p2", { type: "pass" }],
      ["p1", { type: "pass" }],
    ],
  },
  inspectDeck: {
    players: { p1: { board: [{ cardId: "ogn-219-298" }], deck: ["ogn-049-298"] } },
    fields: ["ogn-291-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "move", cards: ["card:2"], destination: "battlefield:0" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  inspectReplacement: {
    players: {
      p1: {
        board: [{ cardId: "ogn-219-298" }],
        deck: ["ogn-194-298", "ogn-049-298", "ogn-095-298"],
      },
    },
    fields: ["ogn-291-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "move", cards: ["card:4"], destination: "battlefield:0" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  orderTriggers: {
    players: {
      p1: {
        board: [
          { cardId: "ogn-177-298", ready: false },
          { cardId: "ogn-219-298" },
          { cardId: "ogn-219-298" },
        ],
      },
    },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "move", cards: ["card:23", "card:25"], destination: "battlefield:0" }],
    ],
  },
  payEnergy: {
    players: {
      p1: {
        board: [...runeBoard(8), { cardId: "ogn-219-298" }, { cardId: "sfd-117-221" }],
      },
      p2: {
        board: [...runeBoard(8), { cardId: "rad-062-167", location: "battlefield:0" }],
      },
    },
    fields: ["ogn-297-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:21", mode: "energy" }],
      ["p1", { type: "rune", card: "card:23", mode: "energy" }],
      ["p1", { type: "activate", card: "card:119", ability: 0 }],
    ],
  },
  payPower: {
    players: {
      p1: {
        legend: "sfd-189-221",
        hand: ["ogn-268-298"],
        board: [...runeBoard(12)],
      },
      p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
    },
    fields: ["ogn-278-298", "ogn-295-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { targets: [["battlefield:0"]], type: "play", card: "card:1" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  playOrder: {
    players: {
      p1: {
        hand: ["rad-140-167"],
        board: [
          ...runeBoard(10),
          { cardId: "ogn-219-298", location: "battlefield:0" },
          { cardId: "ogn-218-298" },
        ],
      },
      p2: {
        board: [...runeBoard(10)],
      },
    },
    fields: ["ogn-278-298", "ogn-278-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "rune", card: "card:42", mode: "power" }],
      ["p1", { type: "rune", card: "card:44", mode: "power" }],
      [
        "p1",
        { type: "play", card: "card:1", targets: [["card:142", "card:144"]], additionalPower: 2 },
      ],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  recycleOrder: {
    players: {
      p1: {
        board: [{ cardId: "rad-016-167" }, { cardId: "ogn-007-298" }, { cardId: "ogn-042-298" }],
      },
    },
    fields: ["ogn-294-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  replacementPayment: {
    players: {
      p1: {
        legend: "ogn-269-298",
        hand: [
          "ogn-219-298",
          "ogn-229-298",
          "ogs-022-024",
          "ogn-213-298",
          "ogn-208-298",
          "ogs-020-024",
        ],
        board: [
          ...runeBoard(8),
          { cardId: "ogn-219-298", location: "battlefield:0", ready: true, buff: 1, damage: 3 },
        ],
      },
    },
    fields: ["ogn-297-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:27", mode: "energy" }],
      ["p1", { type: "rune", card: "card:29", mode: "energy" }],
      ["p1", { type: "rune", card: "card:107", mode: "power" }],
      ["p1", { type: "play", card: "card:4", targets: [["card:123"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  selectCards: {
    players: {
      p1: {
        hand: ["ogn-096-298"],
        board: [
          ...Array.from({ length: 8 }, () => ({ cardId: "ogn-166-298" })),
          ...Array.from({ length: 8 }, () => ({ cardId: "ogn-126-298" })),
          { cardId: "rad-115-167" },
          { cardId: "ven-086-166", buff: 0 },
        ],
      },
    },
    fields: ["ogn-294-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:22", mode: "power" }],
      ["p1", { type: "activate", card: "card:54", ability: 0, targets: [["card:56"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  showdown: {
    players: {
      p1: {
        hand: ["ogn-173-298"],
        board: [
          ...runeBoard(10),
          { cardId: "sfd-078-221" },
          { cardId: "ogn-219-298" },
          { cardId: "ogn-219-298" },
        ],
      },
    },
    fields: ["ogn-278-298", "ogn-280-298"],
    actions: [
      ["p1", { type: "rune", card: "card:62", mode: "power" }],
      ["p1", { type: "activate", card: "card:142", ability: 0 }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "rune", card: "card:22", mode: "energy" }],
      ["p1", { type: "rune", card: "card:24", mode: "energy" }],
      ["p1", { type: "rune", card: "card:102", mode: "power" }],
      ["p1", { type: "rune", card: "card:26", mode: "energy" }],
      ["p1", { type: "rune", card: "card:28", mode: "energy" }],
      ["p1", { type: "rune", card: "card:104", mode: "power" }],
      [
        "p1",
        {
          type: "play",
          card: "card:1",
          repeat: [0],
          targets: [["card:144"], ["card:146"]],
          destinations: ["battlefield:0", "battlefield:1"],
        },
      ],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  spellChoices: {
    players: {
      p1: {
        hand: ["ogn-058-298", "ven-152-166"],
        board: [...runeBoard(10), { cardId: "ogn-219-298" }],
      },
      p2: {
        hand: ["ven-039-166"],
        board: [...runeBoard(10)],
      },
    },
    fields: ["ogn-297-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:23", mode: "energy" }],
      ["p1", { type: "rune", card: "card:25", mode: "energy" }],
      ["p1", { type: "play", card: "card:1", targets: [["card:143"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "rune", card: "card:166", mode: "energy" }],
      ["p2", { type: "rune", card: "card:186", mode: "power" }],
      ["p2", { type: "play", card: "card:145", targets: [["card:1"]] }],
      ["p2", { type: "pass" }],
      ["p1", { type: "rune", card: "card:27", mode: "energy" }],
      ["p1", { type: "rune", card: "card:63", mode: "power" }],
      ["p1", { type: "play", card: "card:2", targets: [["card:145"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "rune", card: "card:123", mode: "power" }],
      ["p1", { type: "payEffect", pay: true }],
    ],
  },
  splitDamage: {
    players: {
      p1: {
        hand: ["rad-003-167", "rad-006-167", "rad-013-167"],
        board: [
          { cardId: "ogn-088-298" },
          { cardId: "ogn-090-298" },
          ...Array.from({ length: 10 }, () => ({ cardId: "ogn-007-298" })),
        ],
      },
      p2: {
        board: [
          { cardId: "ogn-088-298", location: "battlefield:0" },
          { cardId: "ogn-088-298", location: "battlefield:0" },
          { cardId: "ogn-088-298", location: "battlefield:1" },
          { cardId: "ogn-090-298" },
        ],
      },
    },
    fields: ["ogn-278-298", "ogn-278-298"],
    actions: [
      ["p1", { type: "rune", card: "card:28", mode: "energy" }],
      ["p1", { type: "rune", card: "card:30", mode: "energy" }],
      ["p1", { type: "rune", card: "card:32", mode: "energy" }],
      ["p1", { type: "rune", card: "card:34", mode: "energy" }],
      ["p1", { type: "rune", card: "card:28", mode: "power" }],
      ["p1", { type: "play", card: "card:2", targets: [["card:68", "card:70"]] }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  targetSubset: {
    players: {
      p1: {
        hand: ["ogn-256-298", "ogn-207-298"],
        board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
      },
    },
    fields: ["ogn-280-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "rune", card: "card:23", mode: "energy" }],
      ["p1", { type: "rune", card: "card:25", mode: "energy" }],
      ["p1", { type: "rune", card: "card:27", mode: "energy" }],
      ["p1", { targets: [["card:167"]], type: "play", card: "card:1" }],
      ["p1", { type: "rune", card: "card:29", mode: "energy" }],
      ["p1", { type: "rune", card: "card:31", mode: "energy" }],
      ["p1", { type: "rune", card: "card:33", mode: "energy" }],
      ["p1", { targets: [["card:167"]], type: "play", card: "card:2" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  targets: {
    players: {
      p1: {
        board: [
          ...runeBoard(1)
            .slice(0, 2)
            .map((rune) => ({ ...rune, ready: false })),
          { cardId: "ogn-073-298", location: "battlefield:0" },
        ],
      },
    },
    fields: ["ogn-278-298", "ogn-297-298"],
    actions: [["p1", { type: "endTurn" }]],
  },
  token: {
    players: { p1: { board: [{ cardId: "rad-094-167", location: "battlefield:0" }] } },
    fields: ["ogn-278-298", "ogn-278-298"],
    actions: [
      ["p1", { type: "endTurn" }],
      ["p2", { type: "endTurn" }],
      ["p1", { type: "pass" }],
      ["p2", { type: "pass" }],
    ],
  },
  triggerSubject: {
    players: {
      p1: {
        hand: ["ogs-011-024"],
        deck: ["ogn-049-298", "ogn-219-298"],
        board: [...runeBoard(6), { cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }],
      },
    },
    fields: ["ogn-292-298", "ogn-297-298"],
    actions: [
      ["p1", { type: "move", cards: ["card:76", "card:78"], destination: "battlefield:0" }],
      ["p1", { type: "rune", card: "card:4", mode: "energy" }],
      ["p1", { type: "rune", card: "card:6", mode: "energy" }],
      ["p1", { type: "play", card: "card:1", targets: [["card:76", "card:78"]] }],
    ],
  },
};

export const promptScenes = Object.keys(recipes).map((type) => ({
  value: "prompt-" + type,
  label:
    type === "damage"
      ? "Prompt · damage with Tanks and Backline"
      : "Prompt · " + type.replace(/([A-Z])/g, " $1").toLowerCase(),
}));

export function createPromptScene(type: string) {
  const entry = Object.entries(recipes).find(([key]) => key === type);
  if (!entry) throw new Error("Unknown prompt fixture: " + type);
  const recipe = entry[1];
  const state = typeof recipe === "function" ? recipe() : replayRecipe(recipe);
  const prompt = state.prompt;
  const reached =
    type.startsWith("cards-") && prompt?.type === "cards" ? "cards-" + prompt.reason : prompt?.type;
  if (reached !== type) throw new Error("Fixture did not reach " + type);
  return state;
}

function replayRecipe({ players, fields, actions }: Recipe) {
  const game = new RiftboundTestEngine(players, fields);
  for (const [player, action] of actions) game.act(player, action);
  return game.state;
}
