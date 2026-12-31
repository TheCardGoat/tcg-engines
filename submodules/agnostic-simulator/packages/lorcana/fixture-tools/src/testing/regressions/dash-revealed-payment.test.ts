import { describe, expect, it } from "bun:test";
import {
  createMockAction,
  createMockCharacter,
  LorcanaMultiplayerTestEngine,
  PLAYER_ONE,
} from "@tcg/lorcana-engine/testing";
import { lantern } from "@tcg/lorcana-cards/cards/001";
import { dashParrSuperFast } from "@tcg/lorcana-cards/cards/013";

// CR 4.3.2.2–4.3.2.4: choose a legal ink/alternate cost, apply modifiers, pay in full.
// CR 8.10.2, 8.10.4: a shifted card inherits the base's exerted/drying state.
// FOLLOW ME! grants play permission from the revealed deck card; it does not force ink payment.
const expensiveCharacter = createMockCharacter({
  id: "dash-payment-character",
  name: "Revealed Character",
  cost: 5,
  strength: 2,
  willpower: 3,
  lore: 1,
});
const singer = createMockCharacter({
  id: "dash-payment-singer",
  name: "Ready Singer",
  cost: 5,
  strength: 1,
  willpower: 4,
  lore: 1,
});
const song = createMockAction({
  id: "dash-payment-song",
  name: "Revealed Song",
  actionSubtype: "song",
  cost: 5,
});
const groupSong = createMockAction({
  id: "dash-payment-group-song",
  name: "Revealed Group Song",
  actionSubtype: "song",
  cost: 7,
  abilities: [{ type: "keyword", keyword: "SingTogether", value: 10 }],
});

function acceptReveal(engine: LorcanaMultiplayerTestEngine) {
  const player = engine.asPlayerOne();
  expect(player.quest(dashParrSuperFast)).toBeSuccessfulCommand();
  expect(
    player.resolvePendingByCard(dashParrSuperFast, { resolveOptional: true }),
  ).toBeSuccessfulCommand();
  return player;
}

describe("Dash FOLLOW ME! paid revealed play", () => {
  it("discards an unplayable reveal instead of offering a false-legal Play", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [expensiveCharacter],
        inkwell: 4,
      },
      { deck: [] },
    );
    try {
      const player = acceptReveal(engine);
      // The existing 'or' resolver forces its sole performable branch (discard).
      expect(engine.asServer().getCardZone(expensiveCharacter)).toBe("discard");
      expect(player.getPendingEffects()).toHaveLength(0);
      expect(player.getBagCount()).toBe(0);
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(4);
    } finally {
      await engine.dispose();
    }
  });

  it("pays the ordinary cost and moves an affordable revealed character", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [expensiveCharacter],
        inkwell: 5,
      },
      { deck: [] },
    );
    try {
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(expensiveCharacter)).toBe("play");
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(player.getPendingEffects()).toHaveLength(0);
      expect(player.getBagCount()).toBe(0);
    } finally {
      await engine.dispose();
    }
  });

  it("allows choosing discard even when payment is available", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [expensiveCharacter],
        inkwell: 5,
      },
      { deck: [] },
    );
    try {
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 1 })).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(expensiveCharacter)).toBe("discard");
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(5);
      expect(player.getPendingEffects()).toHaveLength(0);
    } finally {
      await engine.dispose();
    }
  });

  it("can decline revealing without moving or paying for the top card", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [expensiveCharacter],
        inkwell: 5,
      },
      { deck: [] },
    );
    try {
      const player = engine.asPlayerOne();
      expect(player.quest(dashParrSuperFast)).toBeSuccessfulCommand();
      expect(
        player.resolvePendingByCard(dashParrSuperFast, { resolveOptional: false }),
      ).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(expensiveCharacter)).toBe("deck");
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(5);
      expect(player.getPendingEffects()).toHaveLength(0);
    } finally {
      await engine.dispose();
    }
  });

  it("applies and consumes the next-character cost reduction on a revealed play", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }, lantern],
        hand: [expensiveCharacter],
        deck: [expensiveCharacter],
        inkwell: 9,
      },
      { deck: [] },
    );
    try {
      const handCopy = engine.findCardInstanceId(expensiveCharacter, "hand", PLAYER_ONE);
      const player = engine.asPlayerOne();
      expect(player.activateAbility(lantern)).toBeSuccessfulCommand();
      acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(engine.getCardInstanceIdsInZone("play", PLAYER_ONE)).toHaveLength(3);
      expect(engine.getCardInstanceIdsInZone("deck", PLAYER_ONE)).toHaveLength(0);
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(5);
      // The hand copy costs all 5 remaining ink; it cannot reuse the reduction.
      expect(player.playCard(handCopy)).toBeSuccessfulCommand();
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
    } finally {
      await engine.dispose();
    }
  });

  it("permits revealed Dash to Shift onto the exerted Dash for 3 ink", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [dashParrSuperFast],
        inkwell: 3,
      },
      { deck: [] },
    );
    try {
      const base = engine.findCardInstanceId(dashParrSuperFast, "play", PLAYER_ONE);
      const revealed = engine.findCardInstanceId(dashParrSuperFast, "deck", PLAYER_ONE);
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      // With only one legal payment and base, choosing Play can complete that payment.
      expect(engine.asServer().getCardZone(revealed)).toBe("play");
      expect(engine.getCardsUnder(revealed)).toEqual([base]);
      expect(engine.isExertedByInstance(revealed)).toBe(true);
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(player.getPendingEffects()).toHaveLength(0);
    } finally {
      await engine.dispose();
    }
  });

  it("lets the player choose Shift rather than spending 5 ink when both payments are legal", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [dashParrSuperFast],
        inkwell: 5,
      },
      { deck: [] },
    );
    try {
      const revealed = engine.findCardInstanceId(dashParrSuperFast, "deck", PLAYER_ONE);
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(revealed)).toBe("deck");
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(5);
      const pending = player.getPendingEffects();
      expect(pending).toHaveLength(1);
      const context = pending[0]?.selectionContext;
      expect(context?.kind).toBe("choice-selection");
      if (context?.kind !== "choice-selection") throw new Error("Expected payment choices");
      const shiftChoice = context.options.find(
        (option) => option.legal && /shift/i.test(option.label),
      );
      expect(shiftChoice).toBeDefined();
      expect(
        player.resolveNextPending({ choiceIndex: shiftChoice!.index }),
      ).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(revealed)).toBe("play");
      expect(engine.getCardsUnder(revealed)).toHaveLength(1);
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(2);
    } finally {
      await engine.dispose();
    }
  });

  it("can pay for a revealed song by singing with a separate ready dry character", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [
          { card: dashParrSuperFast, isDrying: false },
          { card: singer, isDrying: false },
        ],
        deck: [song],
        inkwell: 0,
      },
      { deck: [] },
    );
    try {
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(song)).toBe("discard");
      expect(engine.isExerted(singer)).toBe(true);
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(player.getPendingEffects()).toHaveLength(0);
    } finally {
      await engine.dispose();
    }
  });

  it("can complete a revealed paid play using held ink drops", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        deck: [expensiveCharacter],
        inkwell: 3,
        inkDrops: 2,
      },
      { deck: [] },
    );
    try {
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(expensiveCharacter)).toBe("play");
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(engine.getInkDrops(PLAYER_ONE)).toBe(0);
      expect(player.getPendingEffects()).toHaveLength(0);
    } finally {
      await engine.dispose();
    }
  });

  it("can pay a revealed Sing Together song with two eligible singers", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [
          { card: dashParrSuperFast, isDrying: false },
          { card: singer, isDrying: false },
          { card: singer, isDrying: false },
        ],
        deck: [groupSong],
        inkwell: 0,
      },
      { deck: [] },
    );
    try {
      const singers = engine.getCardInstanceIdsInZone("play", PLAYER_ONE).slice(1);
      const player = acceptReveal(engine);
      expect(player.resolveNextPending({ choiceIndex: 0 })).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(groupSong)).toBe("discard");
      expect(singers.every((id) => engine.isExertedByInstance(id))).toBe(true);
      expect(player.getPendingEffects()).toHaveLength(0);
    } finally {
      await engine.dispose();
    }
  });
});

describe("the same payments through ordinary play", () => {
  it("can Shift a hand Dash onto the Dash that just quested", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: dashParrSuperFast, isDrying: false }],
        hand: [dashParrSuperFast],
        deck: [],
        inkwell: 3,
      },
      { deck: [] },
    );
    try {
      const base = engine.findCardInstanceId(dashParrSuperFast, "play", PLAYER_ONE);
      const handCard = engine.findCardInstanceId(dashParrSuperFast, "hand", PLAYER_ONE);
      const player = engine.asPlayerOne();
      expect(player.quest(base)).toBeSuccessfulCommand();
      expect(player.resolvePendingByCard(base, { resolveOptional: false })).toBeSuccessfulCommand();
      expect(
        player.playCard(handCard, { cost: { cost: "shift", shiftTarget: base } }),
      ).toBeSuccessfulCommand();
      expect(engine.getCardsUnder(handCard)).toEqual([base]);
      expect(engine.isExertedByInstance(handCard)).toBe(true);
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
    } finally {
      await engine.dispose();
    }
  });

  it("can sing the same song from hand with no ink", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [{ card: singer, isDrying: false }],
        hand: [song],
        deck: [],
        inkwell: 0,
      },
      { deck: [] },
    );
    try {
      const singerId = engine.findCardInstanceId(singer, "play", PLAYER_ONE);
      expect(
        engine.asPlayerOne().playCard(song, { cost: { cost: "sing", singer: singerId } }),
      ).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(song)).toBe("discard");
      expect(engine.isExerted(singer)).toBe(true);
    } finally {
      await engine.dispose();
    }
  });

  it("can sing the same Sing Together song from hand with no ink", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        play: [
          { card: singer, isDrying: false },
          { card: singer, isDrying: false },
        ],
        hand: [groupSong],
        deck: [],
        inkwell: 0,
      },
      { deck: [] },
    );
    try {
      const singers = engine.getCardInstanceIdsInZone("play", PLAYER_ONE);
      expect(
        engine.asPlayerOne().playCard(groupSong, { cost: { cost: "singTogether", singers } }),
      ).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(groupSong)).toBe("discard");
      expect(singers.every((id) => engine.isExertedByInstance(id))).toBe(true);
    } finally {
      await engine.dispose();
    }
  });

  it("can fund the same hand card with 3 ink and 2 ink drops", async () => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      { hand: [expensiveCharacter], deck: [], inkwell: 3, inkDrops: 2 },
      { deck: [] },
    );
    try {
      expect(
        engine.asPlayerOne().playCard(expensiveCharacter, { inkDrops: 2 }),
      ).toBeSuccessfulCommand();
      expect(engine.asServer().getCardZone(expensiveCharacter)).toBe("play");
      expect(engine.asServer().getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(engine.getInkDrops(PLAYER_ONE)).toBe(0);
    } finally {
      await engine.dispose();
    }
  });
});
