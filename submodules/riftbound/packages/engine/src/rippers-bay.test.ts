import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const small = "ogn-044-298",
  gust = "ogn-169-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        runeDeck: Array(8).fill(runes.calm),
        ...p1,
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: {
        runeDeck: Array(8).fill(runes.calm),
        ...p2,
        board: [...resources(), ...(p2.board ?? [])],
      },
    },
    ["unl-214-219", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed", showdown: true });
}

function pay(game: RiftboundTestEngine, player: PlayerId = "p1") {
  expect(game.state.prompt).toMatchObject({ type: "targets", player });
  game.asPlayer(player).energy(1);
  game.asPlayer(player).chooseTargets([], { payCost: true });
  game.settle({ triggerOrder: "listed", showdown: true });
}
function remaining(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.asPlayer(player).state.runeDeck.length;
}
function fixture(p1: PlayerFixture = {}) {
  return setup({
    ...p1,
    board: [{ cardId: small, location: "battlefield:0" }, ...(p1.board ?? [])],
  });
}
describe("Ripper's Bay", () => {
  it("offers the returned unit's owner a paid exhausted rune even after the battlefield becomes empty", () => {
    const game = fixture({ hand: [gust] }),
      card = game.id("p1", small, "board"),
      before = new Set(
        Object.keys(game.state.cards).filter((id) => game.card(id).zone === "board"),
      );
    cast(game, gust, [[card]]);
    expect(game.card(card).zone).toBe("hand");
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
    expect(game.playerOne.state.hand).toContain(card);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    pay(game);
    expect(remaining(game)).toBe(7);
    expect(remaining(game, "p2")).toBe(8);
  });
  it("allows declining without spending Energy or channeling", () => {
    const game = fixture({ hand: [gust] });
    game.playerOne.energy(1);
    cast(game, gust, [[game.id("p1", small, "board")]]);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.energy).toBe(1);
    expect(remaining(game)).toBe(8);
  });
  it("requires Energy, not Power, for the optional payment", () => {
    const game = fixture({ hand: [gust] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    game.playerOne.power(runes.calm);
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
    expect(game.card(token).zone).toBe("removed");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    pay(game);
    expect(remaining(game)).toBe(7);
  });
  it("ignores Equipment returned from the battlefield", () => {
    const sword = "unl-039-219",
      recall = "sfd-135-221";
    const game = fixture({ hand: [recall], board: [{ cardId: sword }] });
    const gear = game.id("p1", sword, "board");
    game.playerOne.power(runes.calm);
    game.playerOne.activate(gear, 0, { targets: [[game.id("p1", small, "board")]] });
    game.settle({ triggerOrder: "listed", showdown: true });
    const before = remaining(game);
    cast(game, recall, [[gear]]);
    expect(game.card(gear).zone).toBe("hand");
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
    game.playerOne.energy(2);
    game.playerOne.play(card, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed", showdown: true });
    cast(game, gust, [[card]]);
    pay(game);
    expect(remaining(game)).toBe(6);
  });
  it("allows paying even with an empty rune deck, without creating a rune", () => {
    const game = fixture({ hand: [gust], runeDeck: [] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    pay(game);
    expect(remaining(game)).toBe(0);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("preserves the beneficiary and payment across serialization", () => {
    const game = fixture({ hand: [gust] });
    cast(game, gust, [[game.id("p1", small, "board")]]);
    game.playerOne.energy(1);
    const action = { type: "chooseTargets" as const, targets: [], payCost: true };
    expect(
      game.playerOne.hasSuggestedAction(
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
