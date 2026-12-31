import { gantuExperiencedEnforcer as gantu } from "@tcg/lorcana-cards/cards/007";
import { expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine as Engine,
  createMockCharacter,
  createMockAction,
  createMockItem,
  createMockLocation,
  PLAYER_ONE,
} from "@tcg/lorcana-engine/testing";
import { dashParrSuperFast as dash } from "@tcg/lorcana-cards/cards/013";
import { belleApprenticeInventor as belle } from "@tcg/lorcana-cards/cards/007";
import { scroogeMcduckResourcefulMiser as scrooge } from "@tcg/lorcana-cards/cards/007";
import { handintheboxSidsToy as toyBox } from "@tcg/lorcana-cards/cards/012";
import { kristoffsLute as lute } from "@tcg/lorcana-cards/cards/011";

const character = createMockCharacter({
  id: "payment-choice-character",
  name: "Payment Character",
  cost: 5,
});
const singer = createMockCharacter({ id: "payment-choice-singer", name: "Singer", cost: 2 });
const song = createMockAction({
  id: "payment-choice-group-song",
  name: "Group Song",
  cost: 7,
  actionSubtype: "song",
  abilities: [{ type: "keyword", keyword: "SingTogether", value: 10 }],
});
const item = createMockItem({ id: "payment-choice-item", name: "Item", cost: 1 });
const toy = createMockCharacter({
  id: "payment-choice-toy",
  name: "Toy",
  cost: 1,
  classifications: ["Toy"],
});
const location = createMockLocation({ id: "payment-choice-location", name: "Location", cost: 1 });
const discardShifter = createMockCharacter({
  id: "payment-choice-discard-shift",
  name: "Dash Parr",
  cost: 8,
  abilities: [
    {
      type: "keyword",
      keyword: "Shift",
      shiftTarget: "Dash Parr",
      cost: { discardCards: 1, discardCardType: "location" },
    },
  ],
});

function reveal(g: Engine) {
  const p = g.asPlayerOne();
  expect(p.quest(dash)).toBeSuccessfulCommand();
  expect(p.resolvePendingByCard(dash, { resolveOptional: true })).toBeSuccessfulCommand();
  return p;
}
function playReveal(g: Engine) {
  const p = reveal(g);
  expect(p.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
  return p;
}

it("chooses a ready Shift base instead of automatically using the Dash that quested", async () => {
  const g = Engine.createWithFixture(
    {
      play: [
        { card: dash, isDrying: false },
        { card: dash, isDrying: false },
      ],
      deck: [dash],
      inkwell: 3,
    },
    { deck: [] },
  );
  try {
    const bases = g.getCardInstanceIdsInZone("play", PLAYER_ONE),
      top = g.findCardInstanceId(dash, "deck", PLAYER_ONE);
    const p = playReveal(g);
    const c = p.getPendingEffects()[0]?.selectionContext;
    expect(c?.kind).toBe("target-selection");
    expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(3);
    expect(p.resolveNextPending({ targets: [bases[1]!] })).toBeSuccessfulCommand();
    expect(g.getCardsUnder(top)).toEqual([bases[1]!]);
    expect(g.isExertedByInstance(top)).toBe(false);
    expect(g.isExertedByInstance(bases[0]!)).toBe(true);
    expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
    expect(p.getPendingEffects()).toHaveLength(0);
  } finally {
    await g.dispose();
  }
});

it("selects singers without enumerating every subset and rejects an insufficient group without spending", async () => {
  const g = Engine.createWithFixture(
    {
      play: [
        { card: dash, isDrying: false },
        ...Array.from({ length: 24 }, () => ({ card: singer, isDrying: false })),
      ],
      deck: [song],
      inkwell: 0,
    },
    { deck: [] },
  );
  try {
    const ids = g.getCardInstanceIdsInZone("play", PLAYER_ONE).slice(1);
    const p = playReveal(g);
    const c = p.getPendingEffects()[0]?.selectionContext;
    expect(c?.kind).toBe("target-selection");
    if (c?.kind !== "target-selection") throw new Error("Expected singers");
    expect(c.cardCandidateIds).toHaveLength(24);
    expect(p.resolveNextPending({ targets: ids.slice(0, 4) })).not.toBeSuccessfulCommand();
    expect(p.getPendingEffects()).toHaveLength(1);
    expect(ids.some((id) => g.isExertedByInstance(id))).toBe(false);
    expect(p.resolveNextPending({ targets: ids.slice(0, 5) })).toBeSuccessfulCommand();
    expect(g.asServer().getCardZone(song)).toBe("discard");
    expect(ids.filter((id) => g.isExertedByInstance(id))).toHaveLength(5);
    expect(p.getPendingEffects()).toHaveLength(0);
  } finally {
    await g.dispose();
  }
});

for (const drops of [0, 2])
  it(`chooses funding with ${drops} ink drops while both sources can pay`, async () => {
    const g = Engine.createWithFixture(
      { play: [{ card: dash, isDrying: false }], deck: [character], inkwell: 5, inkDrops: 2 },
      { deck: [] },
    );
    try {
      const p = playReveal(g);
      const c = p.getPendingEffects()[0]?.selectionContext;
      expect(c?.kind).toBe("choice-selection");
      if (c?.kind !== "choice-selection") throw new Error("Expected funding");
      const index =
        drops === 0
          ? c.options.find((x) => !x.label.includes("ink drops"))?.index
          : c.options.find((x) => x.label.includes("2 ink drops"))?.index;
      expect(index).toBeDefined();
      expect(p.resolveNextPending({ choiceIndex: index! })).toBeSuccessfulCommand();
      expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(drops);
      expect(g.getInkDrops(PLAYER_ONE)).toBe(2 - drops);
      expect(g.asServer().getCardZone(character)).toBe("play");
    } finally {
      await g.dispose();
    }
  });

it("chooses a location for non-ink Shift without revealing the payer's hand to the opponent", async () => {
  const g = Engine.createWithFixture(
    {
      play: [{ card: dash, isDrying: false }],
      hand: [location, location],
      deck: [discardShifter],
      inkwell: 0,
    },
    { deck: [] },
  );
  try {
    const ids = g.getCardInstanceIdsInZone("hand", PLAYER_ONE);
    const p = playReveal(g);
    const c = p.getPendingEffects()[0]?.selectionContext;
    expect(c?.kind).toBe("target-selection");
    const other = g.asPlayerTwo().getBoard().pendingEffects[0];
    expect(other?.selectionContext).toBeUndefined();
    expect(JSON.stringify(other)).not.toContain('"playCardPaymentPlan"');
    expect(ids.every((id) => !JSON.stringify(other).includes(id))).toBe(true);
    expect(p.resolveNextPending({ targets: [ids[1]!] })).toBeSuccessfulCommand();
    expect(g.asServer().getCardZone(ids[1]!)).toBe("discard");
    expect(g.asServer().getCardZone(ids[0]!)).toBe("hand");
    expect(g.asServer().getCardZone(discardShifter)).toBe("play");
    expect(g.getCardsUnder(discardShifter)).toHaveLength(1);
  } finally {
    await g.dispose();
  }
});

it("banishes a chosen item to play revealed Belle for her alternate cost", async () => {
  const g = Engine.createWithFixture(
    { play: [{ card: dash, isDrying: false }, item, item], deck: [belle], inkwell: 0 },
    { deck: [] },
  );
  try {
    const ids = g.getCardInstanceIdsInZone("play", PLAYER_ONE).slice(1);
    const p = playReveal(g);
    expect(p.resolveNextPending({ targets: [ids[1]!] })).toBeSuccessfulCommand();
    expect(g.asServer().getCardZone(ids[1]!)).toBe("discard");
    expect(g.asServer().getCardZone(ids[0]!)).toBe("play");
    expect(g.asServer().getCardZone(belle)).toBe("play");
  } finally {
    await g.dispose();
  }
});

it("chooses four items to exert for revealed Scrooge", async () => {
  const g = Engine.createWithFixture(
    {
      play: [{ card: dash, isDrying: false }, item, item, item, item, item],
      deck: [scrooge],
      inkwell: 0,
    },
    { deck: [] },
  );
  try {
    const ids = g.getCardInstanceIdsInZone("play", PLAYER_ONE).slice(1);
    const p = playReveal(g);
    expect(p.resolveNextPending({ targets: ids.slice(1) })).toBeSuccessfulCommand();
    expect(ids.filter((id) => g.isExertedByInstance(id))).toHaveLength(4);
    expect(g.isExertedByInstance(ids[0]!)).toBe(false);
    expect(g.asServer().getCardZone(scrooge)).toBe("play");
  } finally {
    await g.dispose();
  }
});

it("chooses a Toy from discard to play a revealed Hand-in-the-Box", async () => {
  const g = Engine.createWithFixture(
    { play: [{ card: dash, isDrying: false }], discard: [toy, toy], deck: [toyBox], inkwell: 0 },
    { deck: [] },
  );
  try {
    const ids = g.getCardInstanceIdsInZone("discard", PLAYER_ONE);
    const p = playReveal(g);
    expect(p.resolveNextPending({ targets: [ids[1]!] })).toBeSuccessfulCommand();
    expect(g.asServer().getCardZone(ids[1]!)).toBe("deck");
    expect(g.asServer().getCardZone(ids[0]!)).toBe("discard");
    expect(g.asServer().getCardZone(toyBox)).toBe("play");
  } finally {
    await g.dispose();
  }
});

it("ordinary play cannot use the effect's permission to play its revealed card", async () => {
  const g = Engine.createWithFixture(
    { play: [{ card: dash, isDrying: false }], deck: [character], inkwell: 5 },
    { deck: [] },
  );
  try {
    const p = reveal(g);
    expect(p.playCard(character)).not.toBeSuccessfulCommand();
    expect(g.asServer().getCardZone(character)).toBe("deck");
    expect(p.getPendingEffects()).toHaveLength(1);
    expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(5);
  } finally {
    await g.dispose();
  }
});

it("a revealed action's own choice remains independent of the Play/payment selection", async () => {
  const choice = createMockAction({
    id: "payment-action-choice",
    name: "Action Choice",
    cost: 1,
    abilities: [
      {
        type: "action",
        effect: {
          type: "choice",
          options: [
            { type: "gain-lore", amount: 2, target: "CONTROLLER" },
            { type: "gain-lore", amount: 3, target: "CONTROLLER" },
          ],
        },
      },
    ],
  });
  const g = Engine.createWithFixture(
    { play: [{ card: dash, isDrying: false }], deck: [choice], inkwell: 1 },
    { deck: [] },
  );
  try {
    const p = playReveal(g);
    expect(p.getPendingEffects()).toHaveLength(1);
    expect(p.resolveNextPending({ choiceIndex: 1 })).toBeSuccessfulCommand();
    expect(g.getLore(PLAYER_ONE)).toBe(4);
    expect(g.asServer().getCardZone(choice)).toBe("discard");
    expect(p.getBagCount()).toBe(0);
    expect(p.getPendingEffects()).toHaveLength(0);
  } finally {
    await g.dispose();
  }
});

it("the automation planner offers an action for both payment method and cost-card prompts", async () => {
  const g = Engine.createWithFixture(
    {
      play: [
        { card: dash, isDrying: false },
        { card: dash, isDrying: false },
      ],
      deck: [dash],
      inkwell: 5,
    },
    { deck: [] },
  );
  try {
    const p = playReveal(g);
    expect(p.enumerateAutomatedActions().candidates.some((c) => c.family === "resolveEffect")).toBe(
      true,
    );
    const ctx = p.getPendingEffects()[0]?.selectionContext;
    if (ctx?.kind !== "choice-selection") throw new Error("Expected method choice");
    const shift = ctx.options.find((o) => /Shift/.test(o.label));
    expect(p.resolveNextPending({ choiceIndex: shift!.index })).toBeSuccessfulCommand();
    expect(p.enumerateAutomatedActions().candidates.some((c) => c.family === "resolveEffect")).toBe(
      true,
    );
  } finally {
    await g.dispose();
  }
});

it("Kristoff's Lute shares paid revealed-card methods instead of silently skipping a legal Shift", async () => {
  const g = Engine.createWithFixture(
    { play: [lute, { card: dash, isDrying: false }], deck: [dash], inkwell: 5 },
    { deck: [] },
  );
  try {
    const p = g.asPlayerOne();
    expect(p.activateAbility(lute)).toBeSuccessfulCommand();
    expect(p.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
    expect(g.getCardInstanceIdsInZone("deck", PLAYER_ONE)).toHaveLength(0);
    expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
    expect(g.getCardInstanceIdsInZone("play", PLAYER_ONE)).toHaveLength(2);
  } finally {
    await g.dispose();
  }
});

for (const drops of [1, 2])
  it(`a revealed mandatory ink-drop Shift requires the full ${drops === 2 ? "available" : "missing"} payment`, async () => {
    const shifter = createMockCharacter({
      id: `drop-shift-${drops}`,
      name: "Dash Parr",
      cost: 8,
      abilities: [
        { type: "keyword", keyword: "Shift", shiftTarget: "Dash Parr", cost: { inkDrops: 2 } },
      ],
    });
    const g = Engine.createWithFixture(
      { play: [{ card: dash, isDrying: false }], deck: [shifter], inkwell: 0, inkDrops: drops },
      { deck: [] },
    );
    try {
      const p = reveal(g);
      if (drops === 2) expect(p.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(g.asServer().getCardZone(shifter)).toBe(drops === 2 ? "play" : "discard");
      expect(g.getInkDrops(PLAYER_ONE)).toBe(drops === 2 ? 0 : 1);
    } finally {
      await g.dispose();
    }
  });

for (const exerted of [false, true])
  it(`retains the revealed Bodyguard's explicit entry choice (${exerted})`, async () => {
    const guard = createMockCharacter({
      id: `revealed-guard-${exerted}`,
      name: "Guard",
      cost: 1,
      abilities: [{ type: "keyword", keyword: "Bodyguard" }],
    });
    const g = Engine.createWithFixture(
      { play: [{ card: dash, isDrying: false }], deck: [guard], inkwell: 1 },
      { deck: [] },
    );
    try {
      const top = g.findCardInstanceId(guard, "deck", PLAYER_ONE);
      const p = playReveal(g);
      const pending = p.getPendingEffects()[0];
      expect(pending?.selectionContext?.kind).toBe("target-selection");
      const entryCandidates = p
        .enumerateAutomatedActions()
        .candidates.filter((candidate) => candidate.family === "resolveEffect");
      expect(entryCandidates).toHaveLength(2);
      expect(
        p.resolveNextPending({ targets: [top], enterPlayExerted: exerted }),
      ).toBeSuccessfulCommand();
      expect(g.asServer().getCardZone(guard)).toBe("play");
      expect(g.isExerted(guard)).toBe(exerted);
      expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
    } finally {
      await g.dispose();
    }
  });

for (const revealed of [false, true])
  it(`pays static cost increases in full for ${revealed ? "revealed" : "ordinary"} play`, async () => {
    const g = Engine.createWithFixture(
      {
        play: [gantu, { card: dash, isDrying: false }],
        hand: revealed ? [] : [item],
        deck: revealed ? [item] : [],
        inkwell: 3,
      },
      { deck: [] },
    );
    try {
      if (revealed) playReveal(g);
      else expect(g.asPlayerOne().playCard(item)).toBeSuccessfulCommand();
      expect(g.asServer().getCardZone(item)).toBe("play");
      expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
    } finally {
      await g.dispose();
    }
  });

it("chooses a legal Duo Shift pair and rejects duplicate names without spending", async () => {
  const baseB = createMockCharacter({ id: "duo-base-b", name: "B", cost: 1 });
  const duo = createMockCharacter({
    id: "paid-duo",
    name: "Duo",
    cost: 8,
    abilities: [
      {
        type: "keyword",
        keyword: "Shift",
        cost: { ink: 2 },
        multiShift: {
          targetNames: ["Dash Parr", "B"],
          minTargets: 2,
          maxTargets: 2,
          requireDistinctNames: true,
          requireEachTargetName: true,
        },
      },
    ],
  });
  const g = Engine.createWithFixture(
    {
      play: [
        { card: dash, isDrying: false },
        { card: dash, isDrying: false },
        { card: baseB, isDrying: false },
      ],
      deck: [duo],
      inkwell: 2,
    },
    { deck: [] },
  );
  try {
    const bases = g.getCardInstanceIdsInZone("play", PLAYER_ONE);
    const p = playReveal(g);
    expect(p.resolveNextPending({ targets: bases.slice(0, 2) })).not.toBeSuccessfulCommand();
    expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(2);
    expect(p.resolveNextPending({ targets: bases.slice(1) })).toBeSuccessfulCommand();
    expect(g.getCardsUnder(duo)).toEqual(bases.slice(1));
    expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
  } finally {
    await g.dispose();
  }
});

for (const count of [5, 6])
  it(`chooses and orders five of ${count} discard characters for a revealed free Shift`, async () => {
    const { maleficentDiabloEvilIncarnate: shifter } = await import("@tcg/lorcana-cards/cards/013");
    const base = createMockCharacter({ id: "bottom-shift-base", name: "Diablo", cost: 1 });
    const g = Engine.createWithFixture(
      {
        play: [{ card: dash, isDrying: false }, base],
        discard: Array.from({ length: count }, () => character),
        deck: [shifter],
        inkwell: 0,
      },
      { deck: [] },
    );
    try {
      const discard = g.getCardInstanceIdsInZone("discard", PLAYER_ONE);
      const selected = discard.slice(-5).reverse();
      const p = playReveal(g);
      const context = p.getPendingEffects()[0]?.selectionContext;
      expect(context?.kind).toBe("target-selection");
      if (context?.kind !== "target-selection") throw new Error("Expected ordered costs");
      expect(context.ordered).toBe(true);
      expect(p.resolveNextPending({ targets: selected })).toBeSuccessfulCommand();
      expect(g.asServer().getCardZone(shifter)).toBe("play");
      expect(g.getCardInstanceIdsInZone("discard", PLAYER_ONE)).toHaveLength(count - 5);
      expect(g.getCardInstanceIdsInZone("deck", PLAYER_ONE)).toEqual([...selected].reverse());
      expect(g.getCardsUnder(shifter)).toHaveLength(1);
    } finally {
      await g.dispose();
    }
  });

// CR 4.3.6: a self-referential payment modifier functions when its card is played
// from a permitted non-Play zone, not only when the card originates in hand.
for (const ink of [8, 10])
  it(`pays Chernabog's self-discount from a revealed deck card at ${ink} ink`, async () => {
    const { chernabogEvildoer } = await import("@tcg/lorcana-cards/cards/003");
    const g = Engine.createWithFixture(
      {
        play: [{ card: dash, isDrying: false }],
        deck: [chernabogEvildoer],
        discard: [character, character, item],
        inkwell: ink,
      },
      { deck: [] },
    );
    try {
      const p = reveal(g);
      expect(p.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(g.asServer().getCardZone(chernabogEvildoer)).toBe("play");
      expect(g.asServer().getAvailableInk(PLAYER_ONE)).toBe(ink - 8);
    } finally {
      await g.dispose();
    }
  });
