import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  effectiveMight,
  keyword,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(
  game: RiftboundTestEngine,
  cardId: string,
  repeated = false,
  player: PlayerId = "p1",
) {
  const card = getGameplayCard(cardId),
    cost = card.cost,
    extra = repeated ? card.behavior?.repeat?.[0].cost : undefined;
  game.asPlayer(player).energy(cost.energy + (extra?.energy ?? 0));
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  if (extra?.power) game.asPlayer(player).power(runes[extra.domains[0] ?? "body"], extra.power);
}
function portal(game: RiftboundTestEngine, id: string) {
  game.playerOne.power(runes.mind);
  game.playerOne.activate(id, 0);
  game.settle({ triggerOrder: "listed" });
}

describe("Repeat finalization and resolution", () => {
  it.each([false, true])(
    "Feral Strength with Repeat = %s is one play and one chain item",
    (repeated) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["sfd-034-221"], board: [...runeBoard(10), { cardId: "ogn-219-298" }] } },
        fields,
      );
      const card = game.id("p1", "sfd-034-221"),
        unit = game.id("p1", "ogn-219-298", "board");
      fund(game, "sfd-034-221", repeated);
      game.playerOne.play(card, {
        targets: repeated ? [[unit], [unit]] : [[unit]],
        repeat: repeated ? [0] : [],
      });
      expect(game.state.chain).toHaveLength(1);
      expect(game.playerOne.state.finalized).toBe(1);
      expect(game.playerOne.state.energy).toBe(0);
      game.settle({ triggerOrder: "listed" });
      expect(game.might(unit)).toBe(repeated ? 8 : 6);
      expect(game.playerOne.state.played).toBe(1);
      expect(game.playerOne.state.trash.filter((id) => id === card)).toHaveLength(1);
    },
  );

  it("requires all Repeat targets and payments before finalizing, with atomic rejection", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-034-221"], board: [...runeBoard(10), { cardId: "ogn-219-298" }] } },
      fields,
    );
    const card = game.id("p1", "sfd-034-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "sfd-034-221");
    const action = { type: "play" as const, card, targets: [[unit], [unit]], repeat: [0] };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.energy(2);
    for (const repeat of [[0, 0], [1], [-1], [0.5]])
      expect(game.attempt("p1", { ...action, repeat })).toMatchObject({
        ok: false,
        state: game.state,
      });
    expect(game.attempt("p1", { ...action, targets: [[unit]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(unit)).toBe(8);
  });

  it("charges Deflect for each repeated choice of the same unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-034-221"], board: runeBoard(10) },
        p2: { board: [{ cardId: "sfd-054-221" }] },
      },
      fields,
    );
    const unit = game.id("p2", "sfd-054-221");
    fund(game, "sfd-034-221", true);
    game.playerOne.power(runes.fury);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-034-221"),
      targets: [[unit], [unit]],
      repeat: [0],
    };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.power(runes.chaos);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.playerOne.state.power.chaos).toBe(0);
    expect(game.might(unit)).toBe(getGameplayCard("sfd-054-221").might! + 4);
  });

  it("Blood Rush's two Assault grants expire at turn end", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-003-221"], board: [...runeBoard(10), { cardId: "ogn-219-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "sfd-003-221", true);
    game.playerOne.play(game.id("p1", "sfd-003-221"), { targets: [[unit], [unit]], repeat: [0] });
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(unit), "assault")).toBe(4);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(unit), "assault")).toBe(0);
  });

  it("Frigid Touch applies both reductions without a minimum Might or killing an undamaged unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-066-221"], board: runeBoard(10) },
        p2: { board: [{ cardId: "ogn-044-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-044-298");
    fund(game, "sfd-066-221", true);
    game.playerOne.play(game.id("p1", "sfd-066-221"), { targets: [[unit], [unit]], repeat: [0] });
    game.settle({ triggerOrder: "listed" });
    expect(effectiveMight(game.state, game.card(unit))).toBe(-2);
    expect(game.might(unit)).toBe(0);
    expect(game.card(unit).zone).toBe("board");
  });

  it("Danger Zone accepts any domain for Repeat independently of its base Power", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-182-221"],
          board: [...runeBoard(10), { cardId: "token:mech" }, { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "token:mech" }] },
      },
      fields,
    );
    fund(game, "sfd-182-221", true);
    game.playerOne.play(game.id("p1", "sfd-182-221"), { repeat: [0], power: ["fury", "body"] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(game.id("p1", "token:mech"))).toBe(5);
    expect(game.might(game.id("p2", "token:mech"))).toBe(3);
    expect(game.might(game.id("p1", "ogn-219-298", "board"))).toBe(4);
  });

  it("Piercing Light preserves each execution's other-unit restriction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-023-221"], board: runeBoard(10) },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p2", "ogn-088-298");
    fund(game, "sfd-023-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-023-221"),
      repeat: [0],
      targets: [[a], [b], [b], [a]],
    };
    expect(game.attempt("p1", { ...action, targets: [[a], [b], [b], [b]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a).damage).toBe(4);
    expect(game.card(b).damage).toBe(4);
  });

  it("Bonds of Strength requires two distinct friendly units in each execution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-151-221"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const [a, b, c] = game.ids("p1", "ogn-219-298", "board");
    fund(game, "sfd-151-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-151-221"),
      repeat: [0],
      targets: [
        [a, b],
        [b, c],
      ],
    };
    game.playerOne.expectFailure({
      ...action,
      targets: [
        [a, a],
        [b, c],
      ],
    });
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect([a, b, c].map((id) => game.might(id))).toEqual([5, 6, 5]);
  });

  it("Bellows Breath's same-location restriction is independent for each execution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-080-221"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p1", "ogn-219-298", "board");
    fund(game, "sfd-080-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-080-221"),
      repeat: [0],
      targets: [[a], [b]],
    };
    game.playerOne.expectFailure({ ...action, targets: [[a, b], []] });
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a).damage).toBe(1);
    expect(game.card(b).damage).toBe(1);
  });

  it("Marching Orders rebinds both sides of the second duel", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-114-221"],
          board: [...runeBoard(10), { cardId: "ogn-088-298" }, { cardId: "ogn-088-298" }],
        },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p1", "ogn-088-298"),
      [x, y] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-114-221", true);
    game.playerOne.play(game.id("p1", "sfd-114-221"), {
      repeat: [0],
      targets: [[a], [x], [b], [y]],
    });
    game.settle({ triggerOrder: "listed" });
    expect([a, b].map((id) => game.card(id).damage)).toEqual([4, 4]);
    expect([x, y].map((id) => game.card(id).zone)).toEqual(["trash", "trash"]);
  });

  it("Desert's Call permits a separate token location on each execution without another play", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-031-221"],
          board: [...runeBoard(10), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    fund(game, "sfd-031-221", true);
    game.playerOne.play(game.id("p1", "sfd-031-221"), { repeat: [0] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("token");
    game.playerOne.chooseLocation("p1:base");
    expect(game.state.prompt?.type).toBe("token");
    game.playerOne.chooseLocation("battlefield:0");
    game.settle({ triggerOrder: "listed" });
    const ids = game.ids("p1", "token:sand-soldier", "board");
    expect(ids.map((id) => game.card(id).location)).toEqual(["p1:base", "battlefield:0"]);
    expect(game.playerOne.state.finalized).toBe(1);
  });

  it("Called Shot keeps inspection selections separate and resumes exactly after serialization", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-122-221"], board: runeBoard(10) } },
      fields,
    );
    const [a, b, c, d] = game.playerOne.state.deck;
    fund(game, "sfd-122-221", true);
    game.playerOne.play(game.id("p1", "sfd-122-221"), { repeat: [0] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [a, b] });
    game.playerOne.chooseCards([a]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [c, d] });
    const before = game.state,
      action = { type: "chooseCards" as const, cards: [d] };
    const replay = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    expect(game.playerOne.state.hand).toEqual([a, d]);
    expect(game.playerOne.state.deck.slice(-2)).toEqual([b, c]);
  });

  it("Rocket Barrage chooses separate modes before payment and resolves in that order", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-077-221"], board: runeBoard(10) },
        p2: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-040-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board"),
      gear = game.id("p2", "ogn-040-298");
    fund(game, "sfd-077-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-077-221"),
      repeat: [0],
      modes: [1, 0],
      targets: [[gear], [unit]],
    };
    expect(game.attempt("p1", { ...action, modes: [1] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.expectFailure({ ...action, modes: [2, 0] });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.prompt).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.trash).toEqual([gear, unit]);
  });

  it("countering Rocket Barrage counters all executions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-077-221"], board: runeBoard(10) },
        p2: {
          hand: ["ogn-064-298"],
          board: [...runeBoard(10), { cardId: "ogn-219-298" }, { cardId: "ogn-040-298" }],
        },
      },
      fields,
    );
    const card = game.id("p1", "sfd-077-221"),
      unit = game.id("p2", "ogn-219-298", "board"),
      gear = game.id("p2", "ogn-040-298");
    fund(game, "sfd-077-221", true);
    game.playerOne.play(card, { repeat: [0], modes: [0, 1], targets: [[unit], [gear]] });
    game.pass();
    fund(game, "ogn-064-298", false, "p2");
    game.playerTwo.play(game.id("p2", "ogn-064-298"), { targets: [[card]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).damage).toBe(0);
    expect(game.card(gear).zone).toBe("board");
    expect(game.card(card).zone).toBe("trash");
  });

  it("Temporal Portal grants independently payable Repeat instances and consumes them once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-034-221", "ogn-219-298"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-078-221" },
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    for (const id of game.ids("p1", "sfd-078-221")) portal(game, id);
    const card = game.id("p1", "sfd-034-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    expect(keyword(game.state, game.card(card), "repeat")).toBe(3);
    expect(projectGame(game.state, "p2").players.p1.nextSpellRepeat).toBe(2);
    fund(game, "ogn-219-298");
    game.playerOne.play(game.id("p1", "ogn-219-298", "hand"));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.nextSpellRepeat).toBe(2);
    game.playerOne.energy(8);
    game.playerOne.play(card, { repeat: [0, 1, 2], targets: [[unit], [unit], [unit], [unit]] });
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(unit)).toBe(12);
  });

  it("Mystic Reversal remakes each mode while retaining the paid Repeat count", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-077-221"],
          board: [...runeBoard(10), { cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }],
        },
        p2: {
          hand: ["ogn-080-298"],
          board: [...runeBoard(10), { cardId: "ogn-040-298" }, { cardId: "ogn-040-298" }],
        },
      },
      fields,
    );
    const spell = game.id("p1", "sfd-077-221"),
      [a, b] = game.ids("p1", "ogn-219-298", "board"),
      [x, y] = game.ids("p2", "ogn-040-298");
    fund(game, "sfd-077-221", true);
    game.playerOne.play(spell, { repeat: [0], modes: [1, 1], targets: [[x], [y]] });
    game.pass();
    fund(game, "ogn-080-298", false, "p2");
    game.playerTwo.play(game.id("p2", "ogn-080-298"), { targets: [[spell]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("spellChoices");
    const before = game.playerTwo.state;
    game.playerTwo.expectFailure({ type: "remakeChoices", modes: [0], targets: [[a]] });
    const choice = { type: "remakeChoices" as const, modes: [0, 0], targets: [[a], [b]] };
    expect(suggestedActions(game.state, "p2")).toContainEqual(expect.objectContaining(choice));
    game.act("p2", choice);
    expect(game.playerTwo.state.power).toEqual(before.power);
    expect(game.playerTwo.state.energy).toBe(before.energy);
    expect(game.state.chain[0].repeat).toEqual([0]);
    game.settle({ triggerOrder: "listed" });
    expect([a, b].map((id) => game.card(id).zone)).toEqual(["trash", "trash"]);
    expect([x, y].map((id) => game.card(id).zone)).toEqual(["board", "board"]);
  });

  it("an invalidated first target does not prevent the second execution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-034-221", "ogn-104-298"],
          board: [...runeBoard(10), { cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p1", "ogn-219-298", "board");
    fund(game, "sfd-034-221", true);
    game.playerOne.play(game.id("p1", "sfd-034-221"), { repeat: [0], targets: [[a], [b]] });
    fund(game, "ogn-104-298");
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[a]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a).zone).toBe("hand");
    expect(game.might(b)).toBe(6);
  });

  it("Temporal Portal uses printed cost and Find Your Center's reduction applies once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-047-298"],
          runeDeck: [runes.calm, runes.calm],
          board: [...runeBoard(10), { cardId: "sfd-078-221" }],
        },
        p2: { points: 5 },
      },
      fields,
    );
    portal(game, game.id("p1", "sfd-078-221"));
    game.playerOne.energy(2);
    const action = { type: "play" as const, card: game.id("p1", "ogn-047-298"), repeat: [0] };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.energy(2);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.runeDeck).toHaveLength(1); // Portal recycled its payment rune.
  });

  it("Temporal Portal's unspent grant is consumed by the next spell and expires at end of turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-034-221"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-078-221" },
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p1", "sfd-078-221");
    portal(game, first);
    fund(game, "sfd-034-221");
    game.playerOne.play(game.id("p1", "sfd-034-221"), {
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
    portal(game, second);
    expect(game.playerOne.state.nextSpellRepeat).toBe(1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
  });

  it("repeated movement has independent destinations fixed during finalization", () => {
    const game = new RiftboundTestEngine(
      {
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
      fields,
    );
    portal(game, game.id("p1", "sfd-078-221"));
    fund(game, "ogn-173-298");
    fund(game, "ogn-173-298");
    const [a, b] = game.ids("p1", "ogn-219-298", "board");
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-173-298"),
      repeat: [0],
      targets: [[a], [b]],
      destinations: ["battlefield:0", "battlefield:1"] as const,
    };
    game.act("p1", { ...action, destinations: [...action.destinations] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.card(b)).toMatchObject({ location: "battlefield:1", ready: true });
  });

  it("playing a Hidden spell for free still requires the granted Repeat cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-083-298"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-083-298");
    game.playerOne.power(runes.calm);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    portal(game, game.id("p1", "sfd-078-221"));
    const action = { type: "play" as const, card, repeat: [0] };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    const handBefore = game.playerOne.state.hand.length;
    fund(game, "ogn-083-298");
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(handBefore + 4);
  });

  it("Marai Spire reduces each paid Repeat cost without reducing the base cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-003-221"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      ["sfd-211-221", fields[1]],
    );
    portal(game, game.id("p1", "sfd-078-221"));
    game.playerOne.energy(1);
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.play(game.id("p1", "sfd-003-221"), {
      repeat: [0, 1],
      targets: [[unit], [unit], [unit]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(keyword(game.state, game.card(unit), "assault")).toBe(6);
  });
});
