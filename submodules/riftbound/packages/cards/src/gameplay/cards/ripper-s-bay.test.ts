import { describe, expect, it } from "vitest";

import { applyAction, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  small,
  gust,
  retreat,
  runes,
  setup,
  settle,
  cast,
  pay,
  remaining,
  fixture,
} from "../testing/rippers-bay.ts";

describe("Ripper's Bay", () => {
  it("offers the returned unit's owner a paid exhausted rune even after the battlefield becomes empty", () => {
    const game = fixture({ hand: [gust] }),
      card = game.id("p1", small, "board"),
      before = new Set(
        Object.keys(game.state.cards).filter((id) => game.state.cards[id].zone === "board"),
      );
    cast(game, gust, [[card]]);
    expect(game.state.cards[card].zone).toBe("hand");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    pay(game);
    expect(remaining(game)).toBe(7);
    const added = Object.values(game.state.cards).filter(
      (c) => c.zone === "board" && !before.has(c.id),
    );
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ controller: "p1", ready: false });
  });
  it("gives the opposing owner the choice rather than the return spell's caster", () => {
    const game = setup({ hand: [gust] }, { board: [{ cardId: small, location: "battlefield:0" }] });
    cast(game, gust, [[game.id("p2", small, "board")]]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: false });
    pay(game, "p2");
    expect(remaining(game, "p2")).toBe(7);
    expect(remaining(game)).toBe(8);
  });
  it("uses ownership rather than the returned unit's former controller", () => {
    const game = setup(
      { hand: [gust] },
      { board: [{ cardId: small, owner: "p1", location: "battlefield:0" }] },
    );
    const card = game.id("p2", small, "board");
    cast(game, gust, [[card]]);
    expect(game.state.players.p1.hand).toContain(card);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    pay(game);
    expect(remaining(game)).toBe(7);
    expect(remaining(game, "p2")).toBe(8);
  });
  it("allows declining without spending Energy or channeling", () => {
    const game = fixture({ hand: [gust] });
    game.energy("p1", 1);
    cast(game, gust, [[game.id("p1", small, "board")]]);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.players.p1.energy).toBe(1);
    expect(remaining(game)).toBe(8);
  });
  it("requires Energy, not Power, for the optional payment", () => {
    const game = fixture({ hand: [gust] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    game.power("p1", runes.calm);
    const before = remaining(game);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    pay(game);
    expect(remaining(game)).toBe(before - 1);
  });
  it("adds its optional channel separately from Retreat's printed channel", () => {
    const game = fixture({ hand: [retreat] });
    cast(game, retreat, [[game.id("p1", small, "board")]]);
    expect(remaining(game)).toBe(7);
    pay(game);
    expect(remaining(game)).toBe(6);
  });
  it("does not trigger when a unit is returned from the other battlefield", () => {
    const game = setup({ hand: [gust], board: [{ cardId: small, location: "battlefield:1" }] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(remaining(game)).toBe(8);
  });
  it("does not trigger when a unit is returned from base or trash", () => {
    const morbid = "ogn-170-298";
    const game = setup({ hand: [retreat, morbid], board: [{ cardId: small }], trash: [small] });
    cast(game, retreat, [[game.id("p1", small, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(remaining(game)).toBe(7);
    cast(game, morbid, [[game.id("p1", small, "trash")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(remaining(game)).toBe(7);
  });
  it("does not trigger for Recall or an ordinary draw", () => {
    const flash = "ogs-011-024",
      discipline = "ogn-058-298";
    const game = fixture({ hand: [flash, discipline] });
    cast(game, flash, [[game.id("p1", small, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(remaining(game)).toBe(8);
    cast(game, discipline, [[game.id("p1", small, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(remaining(game)).toBe(8);
  });
  it("triggers when a returned token enters the hand before ceasing to exist", () => {
    const recruit = "ogn-271-298";
    const game = setup({ hand: [gust], board: [{ cardId: recruit, location: "battlefield:0" }] });
    const token = game.id("p1", recruit, "board");
    cast(game, gust, [[token]]);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    pay(game);
    expect(remaining(game)).toBe(7);
  });
  it("ignores Equipment returned from the battlefield", () => {
    const sword = "unl-039-219",
      recall = "sfd-135-221";
    const game = fixture({ hand: [recall], board: [{ cardId: sword }] });
    const gear = game.id("p1", sword, "board");
    game.power("p1", runes.calm);
    game.playerOne.activate(gear, 0, { targets: [[game.id("p1", small, "board")]] });
    settle(game);
    const before = remaining(game);
    cast(game, recall, [[gear]]);
    expect(game.state.cards[gear].zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(remaining(game)).toBe(before);
  });
  it("offers a separate payment for each unit returned in one batch", () => {
    const downwell = "sfd-147-221";
    const game = fixture({
      hand: [downwell],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    cast(game, downwell);
    const before = remaining(game);
    pay(game);
    pay(game);
    expect(remaining(game)).toBe(before - 2);
    expect(game.ids("p1", small, "hand")).toHaveLength(2);
  });
  it("offers the payment again when a replayed unit is returned later in the same turn", () => {
    const game = fixture({
      hand: [gust, gust],
      board: [{ cardId: "ogn-088-298", location: "battlefield:0" }],
    });
    const card = game.id("p1", small, "board");
    cast(game, gust, [[card]]);
    pay(game);
    game.energy("p1", 2);
    game.playerOne.play(card, { location: "battlefield:0" });
    settle(game);
    cast(game, gust, [[card]]);
    pay(game);
    expect(remaining(game)).toBe(6);
  });
  it("allows paying even with an empty rune deck, without creating a rune", () => {
    const game = fixture({ hand: [gust], runeDeck: [] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    pay(game);
    expect(remaining(game)).toBe(0);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("preserves the beneficiary and payment across serialization", () => {
    const game = fixture({ hand: [gust] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    game.energy("p1", 1);
    const action = { type: "chooseTargets" as const, targets: [], payCost: true };
    expect(
      hasSuggestedAction(
        game.state,
        "p1",
        (choice) =>
          choice.type === "chooseTargets" &&
          choice.payCost !== false &&
          choice.targets.length === 0,
      ),
    ).toBe(true);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Failed payment");
    let restored = result.state;
    for (let i = 0; i < 8 && restored.chain.length; i++) {
      const next = applyAction(restored, restored.priority, { type: "pass" });
      expect(next.ok).toBe(true);
      if (!next.ok) throw new Error("Failed continuation");
      restored = next.state;
    }
    expect(restored.players.p1.runeDeck).toHaveLength(7);
  });
});
