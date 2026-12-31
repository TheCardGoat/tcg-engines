import { describe, expect, it } from "vitest";

import { applyAction, might, suggestedActions } from "../../../../engine/src/index.ts";

import {
  fast,
  downwell,
  unit,
  big,
  punch,
  blade,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
} from "../testing/counter-chain.ts";
describe("Not So Fast chain-item targeting", () => {
  it("counters an enemy spell choosing a friendly unit and appears among legal suggestions", () => {
    const game = setup({ hand: [punch] }, { hand: [fast], board: [{ cardId: unit }] });
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    const link = game.state.chain[0].id;
    fund(game, fast, "p2");
    expect(suggestedActions(game.state, "p2")).toContainEqual(
      expect.objectContaining({ type: "play", card: game.id("p2", fast), targets: [[link]] }),
    );
    game.playerTwo.play(game.id("p2", fast), { targets: [[link]] });
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    expect(game.state.players.p1.played).toBe(0);
    expect(game.state.cards[game.id("p1", punch)].zone).toBe("trash");
  });
  it("recognizes a friendly gear choice", () => {
    const game = setup({ hand: ["sfd-135-221"] }, { hand: [fast], board: [{ cardId: blade }] });
    const gear = game.id("p2", blade);
    start(game, "sfd-135-221", [[gear]]);
    cast(game, fast, [[game.state.chain[0].id]], "p2");
    expect(game.state.cards[gear].zone).toBe("board");
  });
  it("rejects own chain items, enemy-only choices, unchosen global effects, and a card ID in place of a chain ID", () => {
    const game = setup({ hand: [punch, fast], board: [{ cardId: unit }] }, { hand: [fast] });
    start(game, punch, [[game.id("p1", unit)]]);
    const link = game.state.chain[0].id;
    fund(game, fast);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", fast), targets: [[link]] });
    fund(game, fast, "p2");
    for (const id of [link, game.id("p1", punch)])
      game.playerTwo.expectFailure({ type: "play", card: game.id("p2", fast), targets: [[id]] });
    const global = setup({ hand: [downwell] }, { hand: [fast], board: [{ cardId: unit }] });
    start(global, downwell);
    fund(global, fast, "p2");
    global.playerTwo.expectFailure({
      type: "play",
      card: global.id("p2", fast),
      targets: [[global.state.chain[0].id]],
    });
  });
  it("counters an activated ability without destroying its source or refunding exhaustion", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const gear = game.id("p1", "ogn-017-298"),
      target = game.id("p2", unit);
    game.playerOne.activate(gear, 0, { targets: [[target]] });
    cast(game, fast, [[game.state.chain[0].id]], "p2");
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.cards[target].damage).toBe(0);
  });
  it("counters a play-trigger ability even after its source leaves the board", () => {
    const game = setup(
      { hand: ["ogn-051-298", "ogn-104-298"] },
      { hand: [fast], board: [{ cardId: unit }] },
    );
    start(game, "ogn-051-298");
    const source = game.id("p1", "ogn-051-298", "board"),
      target = game.id("p2", unit);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target]]);
    start(game, fast, [[game.state.chain[0].id]], "p2");
    cast(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.cards[target].stunned).toBe(false);
  });
  it("still recognizes a battlefield choice after that unit moves to base", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast, "ogs-011-024"], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[target]] });
    const link = game.state.chain[0].id;
    start(game, "ogs-011-024", [[target]], "p2");
    game.pass();
    game.pass();
    expect(game.state.cards[target].location).toBe("p2:base");
    cast(game, fast, [[link]], "p2");
    expect(game.state.chain).toEqual([]);
  });
  it("rechecks the chosen object's incarnation when resolving", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [fast, "ogn-104-298"], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    start(game, fast, [[game.state.chain[0].id]], "p2");
    cast(game, "ogn-104-298", [[target]], "p2");
    expect(game.state.cards[target].zone).toBe("hand");
    // Punch First mistargets but resolves; the now-invalid counter did not remove it.
    expect(game.state.players.p1.played).toBe(1);
  });
  it("allows a response to counter Not So Fast, leaving the original ability intact", () => {
    const game = setup(
      { hand: ["ogn-064-298"], board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[target]] });
    start(game, fast, [[game.state.chain[0].id]], "p2");
    cast(game, "ogn-064-298", [[game.id("p2", fast)]]);
    expect(game.state.cards[target].damage).toBe(2);
  });
  it("rechecks the chain controller after Mystic Reversal takes the original spell", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [fast, "ogn-080-298"], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    const spell = game.id("p1", punch),
      link = game.state.chain[0].id;
    start(game, fast, [[link]], "p2");
    cast(game, "ogn-080-298", [[spell]], "p2");
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.keepChoices();
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(9);
    expect(game.state.players.p2.played).toBe(3);
  });
  it("Repeat counters two independent chain items", () => {
    const game = setup(
      {
        hand: [fast],
        board: [{ cardId: unit }, { cardId: "sfd-078-221" }, { cardId: "ogn-090-298" }],
      },
      { hand: ["ogn-095-298", "ogn-095-298"], board: [{ cardId: big }] },
    );
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    settle(game);
    const target = game.id("p1", unit);
    game.playerOne.activate(game.id("p1", "ogn-090-298"), 0, { targets: [[game.id("p2", big)]] });
    start(game, "ogn-095-298", [[target]], "p2");
    start(game, "ogn-095-298", [[target]], "p2");
    const links = game.state.chain
      .filter((item) => item.controller === "p2")
      .map((item) => item.id);
    game.pass();
    game.energy("p1", 4);
    game.power("p1", runes.calm, 2);
    game.playerOne.play(game.id("p1", fast), { repeat: [0], targets: links.map((id) => [id]) });
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    expect(game.state.players.p2.played).toBe(0);
    expect(game.state.players.p2.deck).toHaveLength(20);
  });
  it("preserves an ability target across JSON serialization", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[game.id("p2", unit)]] });
    start(game, fast, [[game.state.chain[0].id]], "p2");
    let state = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 2; i++) {
      const result = applyAction(state, state.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      state = result.state;
    }
    settle(game);
    expect(JSON.parse(JSON.stringify(state))).toEqual(JSON.parse(JSON.stringify(game.state)));
  });
});
