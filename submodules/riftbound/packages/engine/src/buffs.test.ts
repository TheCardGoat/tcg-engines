import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, suggestedActions } from "./index.ts";

const fields = ["ogn-280-298", "ogn-297-298"];
const runes = (count: number) => Array.from({ length: count }, () => ({ cardId: "ogn-126-298" }));

describe("buff counters", () => {
  it("Stand United stacks for each counter, affects later buffs, and expires without removing counters", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-053-298", "ogn-053-298", "ogn-146-298"],
          board: [...runes(6), { cardId: "ogn-078-298", buff: 2 }],
        },
        p2: { board: [{ cardId: "ogn-219-298", buff: 1 }] },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      enemy = game.id("p2", "ogn-219-298", "board");
    game.playerOne.energy(6);
    for (const expectedMight of [11, 17]) {
      game.playerOne.play(game.id("p1", "ogn-053-298", "hand"), { targets: [[lee]] });
      game.resolveChain();
      expect(game.might(lee)).toBe(expectedMight);
      expect(game.might(enemy)).toBe(5);
    }
    game.playerOne.activate(lee, 0);
    game.resolveChain();
    expect(game.might(lee)).toBe(20);
    game.playerOne.play(game.id("p1", "ogn-146-298"), { costs: [[lee]], targets: [[lee]] });
    game.resolveChain();
    expect(game.might(lee)).toBe(17);
    game.playerOne.endTurn();
    expect(game.card(lee).buff).toBe(4);
    expect(game.might(lee)).toBe(9);
  });

  it("a Hidden Stand United restricts its target but enhances buffs at every location", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-053-298"],
          board: [
            ...runes(1),
            { cardId: "ogn-078-298", buff: 2 },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1", buff: 1 },
          ],
        },
        p2: { board: [{ cardId: "ogn-219-298", buff: 1 }] },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      guard = game.id("p1", "ogn-219-298", "board"),
      remote = game.id("p1", "ogn-049-298", "board"),
      enemy = game.id("p2", "ogn-219-298", "board"),
      spell = game.id("p1", "ogn-053-298");
    game.playerOne.power("ogn-126-298");
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.attempt("p1", { type: "play", card: spell, targets: [[lee]] }).ok).toBe(false);
    expect(game.attempt("p1", { type: "play", card: spell, targets: [[remote]] }).ok).toBe(false);
    game.act("p1", { type: "play", card: spell, targets: [[guard]] });
    game.resolveChain();
    expect(game.might(lee)).toBe(9);
    expect(game.might(guard)).toBe(6);
    expect(game.might(remote)).toBe(7);
    expect(game.might(enemy)).toBe(5);
    expect(game.state.cards[remote].buff).toBe(1);
    game.act("p1", { type: "endTurn" });
    expect(game.might(lee)).toBe(7);
    expect(game.might(guard)).toBe(5);
    expect(game.might(remote)).toBe(6);
  });

  it("Lee Sin can gain successive buffs, keep them across turns, and lose them when returned", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-104-298"], board: [...runes(1), { cardId: "ogn-078-298" }] } },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298");
    for (let count = 1; count <= 2; count++) {
      game.playerOne.activate(lee, 0);
      game.resolveChain();
      expect(game.card(lee).buff).toBe(count);
      expect(game.might(lee)).toBe(5 + count);
      if (count === 1) {
        game.playerOne.endTurn();
        game.playerTwo.endTurn();
      }
    }
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[lee]] });
    game.resolveChain();
    expect(game.card(lee)).toMatchObject({ zone: "hand", buff: 0 });
  });

  it("ordinary units can be selected again but do not receive a second buff", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-136-298"], board: [...runes(2), { cardId: "ogn-219-298", buff: 1 }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "ogn-136-298"));
    game.playerOne.chooseTargets([[unit]]);
    game.resolveChain();
    expect(game.card(unit).buff).toBe(1);
    expect(game.state.events.filter((event) => event.type === "buffed")).toEqual([]);
  });

  it("Kraken Hunter can spend multiple counters from Lee Sin, with atomic rejection of overspending", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-150-298"], board: [...runes(4), { cardId: "ogn-078-298", buff: 3 }] } },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      hunter = game.id("p1", "ogn-150-298");
    game.playerOne.energy(4);
    const action = {
      type: "play" as const,
      card: hunter,
      accelerate: true,
      costs: [[lee, lee, lee]],
    };
    game.playerOne.expectFailure({ ...action, costs: [[lee, lee, lee, lee]] });
    expect(game.card(lee).buff).toBe(3);
    expect([...suggestedActions(game.state, "p1")]).toEqual(
      expect.arrayContaining([expect.objectContaining(action)]),
    );
    game.act("p1", action);
    expect(game.card(lee).buff).toBe(0);
    expect(game.card(hunter)).toMatchObject({ zone: "board", ready: true });
    expect(game.might(lee)).toBe(5);
  });

  it("spending one of several buffs leaves the remaining counters intact", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-146-298"], board: [{ cardId: "ogn-078-298", buff: 3, ready: false }] } },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298");
    game.playerOne.play(game.id("p1", "ogn-146-298"), { costs: [[lee]], targets: [[lee]] });
    game.resolveChain();
    expect(game.card(lee)).toMatchObject({ buff: 2, ready: true });
    expect(game.might(lee)).toBe(7);
  });
});

describe("spending buffs during resolution", () => {
  it.each([false, true])(
    "Wildclaw Shaman pays while finalizing, before its effects resolve (pay=%s)",
    (pay) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-147-298"], board: [...runes(4), { cardId: "ogn-078-298", buff: 2 }] } },
        fields,
      );
      const lee = game.id("p1", "ogn-078-298"),
        shaman = game.id("p1", "ogn-147-298");
      game.playerOne.energy(4);
      game.playerOne.play(shaman);
      expect(game.card(lee).buff).toBe(2);
      expect(game.card(shaman)).toMatchObject({ buff: 0, ready: false });
      expect(game.state.prompt).toMatchObject({ type: "targets" });
      game.playerOne.chooseTargets([], { costs: pay ? [[lee]] : [], payCost: pay });
      expect(game.card(lee).buff).toBe(pay ? 1 : 2);
      expect(game.card(shaman)).toMatchObject({ buff: 0, ready: false });
      game.resolveChain();
      expect(game.card(shaman)).toMatchObject({ buff: pay ? 1 : 0, ready: pay });
    },
  );

  it("Albus Ferros allows a repeated unit ID for each counter, then channels exactly that many runes", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-230-298"],
          board: [...runes(4), { cardId: "ogn-078-298", buff: 3 }],
          runeDeck: Array<string>(4).fill("ogn-126-298"),
        },
        p2: { board: [{ cardId: "ogn-219-298", buff: 1 }] },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      enemy = game.id("p2", "ogn-219-298", "board");
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", "ogn-230-298"));
    game.resolveChain();
    const valid = [...suggestedActions(game.state, "p1")].filter(
      (action) => action.type === "chooseCards",
    );
    expect(valid).toHaveLength(4); // zero, one, two, or three counters, without duplicates
    game.playerOne.expectFailure({ type: "chooseCards", cards: [lee, lee, lee, lee] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [enemy] });
    expect(game.card(lee).buff).toBe(3);
    game.playerOne.chooseCards([lee, lee]);
    expect(game.card(lee).buff).toBe(1);
    expect(game.playerOne.state.runeDeck).toHaveLength(2);
    expect(game.state.events.filter((event) => event.type === "channel")).toHaveLength(2);
  });

  it("Albus Ferros can spend more buffs than remaining runes without a fallback draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-230-298"],
          board: [...runes(4), { cardId: "ogn-078-298", buff: 3 }],
          runeDeck: ["ogn-126-298"],
        },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298");
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", "ogn-230-298"));
    game.resolveChain();
    game.playerOne.chooseCards([lee, lee, lee]);
    expect(game.card(lee).buff).toBe(0);
    expect(game.playerOne.state.runeDeck).toEqual([]);
    expect(game.playerOne.state.hand).toEqual([]);
  });

  it.each([0, 1])(
    "Monastery of Hirana can finalize its conquer ability only with a buff (%s)",
    (buff) => {
      const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-078-298", buff }] } }, [
        "ogn-282-298",
        "ogn-297-298",
      ]);
      const lee = game.id("p1", "ogn-078-298");
      game.playerOne.move([lee], "battlefield:0");
      game.pass();
      game.pass();
      expect(game.state.prompt).toMatchObject({ type: "targets" });
      if (buff) {
        game.playerOne.chooseTargets([], { costs: [[lee]] });
        expect(game.playerOne.state.hand).toHaveLength(0);
      } else {
        game.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs: [[lee]] });
        game.playerOne.chooseTargets([], { payCost: false });
      }
      game.resolveChain();
      expect(game.state.prompt).toBeUndefined();
      expect(game.playerOne.state.hand).toHaveLength(buff);
      expect(game.card(lee).buff).toBe(0);
    },
  );
});
