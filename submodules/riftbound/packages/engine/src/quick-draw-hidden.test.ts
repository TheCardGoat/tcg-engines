import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  candidates,
  keyword,
  might,
  suggestedActions,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  fund(game, cardId);
  game.playerOne.play(game.id("p1", cardId, "hand"), { targets });
}
function choose(game: RiftboundTestEngine, unit: string) {
  game.playerOne.chooseTargets([[unit]]);
  game.settle({ triggerOrder: "listed" });
}
function turnCycle(game: RiftboundTestEngine) {
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  game.playerTwo.endTurn();
  game.settle({ triggerOrder: "listed" });
}
function hiddenPlay(game: RiftboundTestEngine, cardId: string) {
  const card = game.id("p1", cardId, "hand");
  game.playerOne.power(runes.fury);
  game.playerOne.hide(card, "battlefield:0");
  turnCycle(game);
  game.playerOne.play(card);
  return card;
}

describe("granted Quick-Draw and Hidden equipment", () => {
  it("Jax, Unmatched grants Reaction play timing and a board-entry attachment trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "sfd-095-221"],
          board: [...runeBoard(10), { cardId: "sfd-054a-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221");
    play(game, "ogn-095-298", [[unit]]);
    fund(game, "sfd-095-221");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: gear }),
    );
    game.playerOne.play(gear);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, unit);
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(keyword(game.state, game.card(gear), "quickDraw")).toBe(1);
    expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
  });

  it("Jax's grant includes board and trash Equipment but excludes opponents and non-Equipment gear", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-095-221"],
          trash: ["sfd-095-221"],
          board: [{ cardId: "sfd-054-221" }, { cardId: "sfd-095-221" }, { cardId: "sfd-t03" }],
        },
        p2: { board: [{ cardId: "sfd-095-221" }] },
      },
      fields,
    );
    for (const id of game.ids("p1", "sfd-095-221"))
      expect(keyword(game.state, game.card(id), "quickDraw")).toBe(1);
    expect(keyword(game.state, game.card(game.id("p1", "sfd-t03")), "quickDraw")).toBe(0);
    expect(keyword(game.state, game.card(game.id("p2", "sfd-095-221")), "quickDraw")).toBe(0);
    expect(keyword(game.state, game.card(game.id("p1", "sfd-054-221")), "deflect")).toBe(1);
  });

  it("native Quick-Draw and multiple Jax grants produce only one attachment trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-022-221"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-054-221" },
            { cardId: "sfd-054a-221" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    play(game, "sfd-022-221");
    expect(game.state.triggers).toHaveLength(1);
    choose(game, game.id("p1", "ogn-219-298", "board"));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "attached")).toHaveLength(1);
  });

  it("losing Jax removes Reaction permission for a subsequent Equipment play on the closed chain", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "ogn-104-298", "sfd-095-221"],
          board: [...runeBoard(10), { cardId: "sfd-054-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-054-221");
    play(game, "ogn-095-298", [[game.id("p1", "ogn-219-298", "board")]]);
    play(game, "ogn-104-298", [[jax]]);
    game.pass();
    game.pass();
    expect(game.card(jax).zone).toBe("hand");
    expect(game.state.chain).toHaveLength(1);
    fund(game, "sfd-095-221");
    const gear = game.id("p1", "sfd-095-221");
    expect(keyword(game.state, game.card(gear), "quickDraw")).toBe(0);
    expect(game.attempt("p1", { type: "play", card: gear })).toMatchObject({
      ok: false,
      state: game.state,
    });
  });

  it("an already-finalized granted Quick-Draw trigger survives Jax's departure", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-095-221", "ogn-104-298"],
          board: [...runeBoard(10), { cardId: "sfd-054-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221"),
      jax = game.id("p1", "sfd-054-221");
    play(game, "sfd-095-221");
    game.playerOne.chooseTargets([[unit]]);
    play(game, "ogn-104-298", [[jax]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(jax).zone).toBe("hand");
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(keyword(game.state, game.card(gear), "quickDraw")).toBe(0);
  });

  it("Spinning Axe's Temporary text stays inactive while attached, then kills it at the next own Beginning after detachment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-186-221", "sfd-011-221"],
          board: [...runeBoard(10), { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      axe = game.id("p1", "sfd-186-221");
    play(game, "sfd-186-221");
    choose(game, unit);
    expect(keyword(game.state, game.state.cards[axe], "temporary")).toBe(0);
    expect(keyword(game.state, game.state.cards[axe], "temporary", true)).toBe(1);
    // Core 722: target eligibility can still see the inactive printed keyword.
    expect(
      candidates(game.state, { kind: "gear", keyword: "temporary" }, "p1", {
        id: unit,
        cardId: game.state.cards[unit].cardId,
        version: game.state.cards[unit].version,
      }),
    ).toEqual([axe]);
    turnCycle(game);
    expect(game.card(axe).zone).toBe("board");
    play(game, "sfd-011-221", [[unit], [axe]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(axe).attachedTo).toBeUndefined();
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(axe).zone).toBe("board");
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(axe).zone).toBe("trash");
  });

  it("Spinning Axe's unrestricted Equip cost accepts any domain", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(10), { cardId: "sfd-186-221" }, { cardId: "ogn-219-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      axe = game.id("p1", "sfd-186-221");
    game.playerOne.power(runes.order);
    game.playerOne.activate(axe, 0, { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(axe).attachedTo?.id).toBe(unit);
    expect(game.playerOne.state.power.order).toBe(0);
  });

  it("Edge of Night recalls to base but chooses and attaches at its original Hidden battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-139-221"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-088-298" },
          ],
        },
      },
      fields,
    );
    const gear = hiddenPlay(game, "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      baseUnit = game.id("p1", "ogn-088-298");
    expect(game.card(gear).location).toBe("p1:base");
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[unit]] });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[baseUnit]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [[unit]] }),
    );
    game.playerOne.chooseTargets([[unit]]);
    const action = { type: "pass" as const },
      before = game.state;
    const replay = applyAction(JSON.parse(JSON.stringify(before)), before.priority, action);
    game.pass();
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear)).toMatchObject({
      location: "battlefield:0",
      attachedTo: { id: unit },
    });
    expect(game.state.events.filter((e) => e.type === "recalled" && e.card === gear)).toHaveLength(
      1,
    );
    expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
  });

  it("Edge of Night mistargets a unit that leaves its Hidden battlefield before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-139-221", "ogs-011-024"],
          board: [...runeBoard(10), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const gear = hiddenPlay(game, "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseTargets([[unit]]);
    fund(game, "ogs-011-024");
    game.playerOne.play(game.id("p1", "ogs-011-024"), { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).location).toBe("p1:base");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(gear).location).toBe("p1:base");
  });

  it("Edge of Night played from hand has no automatic attachment without a Quick-Draw grant", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-139-221"], board: [...runeBoard(10), { cardId: "ogn-219-298" }] } },
      fields,
    );
    play(game, "sfd-139-221");
    game.settle({ triggerOrder: "listed" });
    const gear = game.id("p1", "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(gear).attachedTo).toBeUndefined();
    game.playerOne.power(runes.chaos);
    game.playerOne.activate(gear, 0, { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(unit);
  });

  it("Hidden Blastcone Fae keeps its original play restriction after moving to base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-097-298", "ogs-011-024"],
          board: [...runeBoard(10), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const fae = hiddenPlay(game, "ogn-097-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseTargets([[unit]]);
    fund(game, "ogs-011-024");
    game.playerOne.play(game.id("p1", "ogs-011-024"), { targets: [[fae]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(fae).location).toBe("p1:base");
    expect(game.might(unit)).toBe(2);
  });

  it("Hidden Blastcone Fae loses access to its play information when it leaves the board", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-097-298", "ogn-104-298"],
          board: [...runeBoard(10), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const fae = hiddenPlay(game, "ogn-097-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseTargets([[unit]]);
    play(game, "ogn-104-298", [[fae]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(fae).zone).toBe("hand");
    expect(game.might(unit)).toBe(4);
  });
});
