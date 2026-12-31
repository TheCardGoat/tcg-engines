import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const anvil = "rad-012-167",
  unit = "ogn-219-298",
  detonate = "sfd-005-221";
const reaction = "sfd-034-221",
  sona = "ogn-073-298",
  aurora = "ogn-160-298",
  punk = "sfd-160-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt || !s.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  card: string,
  player: PlayerId = "p1",
  targets: string[][] = [],
) {
  fund(game, card, player);
  game.act(player, { type: "play", card: game.id(player, card), targets });
  settle(game);
}
function killAnvil(game: RiftboundTestEngine) {
  game.energy("p1", 2);
  game.power("p1", runes.fury);
  game.act("p1", { type: "activate", card: game.id("p1", anvil, "board"), ability: 0 });
  settle(game);
}
function endWindow(game: RiftboundTestEngine) {
  game.act("p1", { type: "endTurn" });
  expect(game.state.prompt?.type).toBe("targets");
  game.act("p1", { type: "chooseTargets", targets: [[]] });
  expect(game.state.phase).toBe("end");
}
// Official Radiance FAQ, questions 5–7: expiration is the start of the next own Ending Phase.
// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
describe("Runeblade Anvil's banished play permission", () => {
  it("enters as Fury gear and grants permission only when its play trigger resolves", () => {
    const game = setup({ hand: [anvil] });
    const top = game.state.players.p1.deck[0];
    fund(game, anvil);
    game.act("p1", { type: "play", card: game.id("p1", anvil) });
    expect(game.state.cards[game.id("p1", anvil)]).toMatchObject({ zone: "board", ready: true });
    expect(game.state.cards[top].zone).toBe("deck");
    settle(game);
    expect(game.state.cards[top]).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.attempt("p1", { type: "play", card: top }).ok).toBe(false);
    fund(game, unit);
    game.act("p1", { type: "play", card: top });
    expect(game.state.cards[top]).toMatchObject({
      zone: "board",
      banishedPlayPermission: undefined,
    });
  });
  it("pays Fury and exhaustion for the activated kill, with an independent departure trigger", () => {
    const game = setup({ hand: [anvil] });
    play(game, anvil);
    game.energy("p1", 2);
    game.power("p1", runes.chaos);
    const id = game.id("p1", anvil),
      before = game.state;
    expect(game.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.fury);
    game.act("p1", { type: "activate", card: id, ability: 0 });
    expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: false });
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    const permitted = Object.values(game.state.cards).filter((c) => c.banishedPlayPermission);
    expect(permitted).toHaveLength(2);
    expect(new Set(permitted.map((c) => c.id)).size).toBe(2);
  });
  it("an opponent-turn kill remains usable through your following Main Phase", () => {
    const game = setup({ board: [{ cardId: anvil }] }, { hand: [detonate] });
    game.act("p1", { type: "endTurn" });
    play(game, detonate, "p2", [[game.id("p1", anvil)]]);
    const card = Object.values(game.state.cards).find((c) => c.banishedPlayPermission)!;
    expect(card).toMatchObject({ owner: "p1", zone: "banished" });
    game.act("p2", { type: "endTurn" });
    expect(game.state.cards[card.id].banishedPlayPermission).toBeDefined();
    fund(game, unit);
    game.act("p1", { type: "play", card: card.id });
    expect(game.state.cards[card.id].zone).toBe("board");
  });
  it("a permission granted in your Main Phase expires before Ending Phase reactions", () => {
    const game = setup({
      board: [{ cardId: anvil }, { cardId: sona, location: "battlefield:0" }],
      deck: [reaction, unit, unit],
    });
    killAnvil(game);
    const id = game.id("p1", reaction);
    expect(game.state.cards[id].banishedPlayPermission).toBeDefined();
    endWindow(game);
    expect(game.state.cards[id].banishedPlayPermission).toBeUndefined();
    fund(game, reaction);
    expect(
      game.attempt("p1", { type: "play", card: id, targets: [[game.id("p1", sona)]] }).ok,
    ).toBe(false);
    expect(game.state.cards[id].zone).toBe("banished");
    settle(game);
  });
  it("an opponent-turn permission also expires at the start of your next Ending Phase", () => {
    const game = setup(
      { board: [{ cardId: anvil }, { cardId: sona, location: "battlefield:0" }] },
      { hand: [detonate] },
    );
    endWindow(game);
    settle(game);
    play(game, detonate, "p2", [[game.id("p1", anvil)]]);
    const id = Object.values(game.state.cards).find((c) => c.banishedPlayPermission)!.id;
    game.act("p2", { type: "endTurn" });
    expect(game.state.cards[id].banishedPlayPermission).toBeDefined();
    endWindow(game);
    expect(game.state.cards[id].banishedPlayPermission).toBeUndefined();
  });
  it("killing Anvil during your Ending Phase preserves its permission until your following Ending Phase", () => {
    // Dazzling Aurora plays Zaun Punk at end of turn; Punk kills Anvil as its additional cost.
    const game = setup({
      board: [{ cardId: anvil }, { cardId: aurora }],
      deck: [punk, reaction, unit, unit, unit, unit],
    });
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card: game.id("p1", punk), costs: [[game.id("p1", anvil)]] });
    settle(game);
    game.act("p1", { type: "chooseTargets", targets: [[game.id("p1", aurora)]] });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    const id = game.id("p1", reaction);
    expect(game.state.cards[id]).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    expect(game.state.turnPlayer).toBe("p2");
    game.act("p2", { type: "endTurn" });
    expect(game.state.cards[id].banishedPlayPermission).toBeDefined();
    game.act("p1", { type: "endTurn" });
    expect(game.state.cards[id].banishedPlayPermission).toBeUndefined();
  });
  it("does not grant Reaction timing to a banished unit", () => {
    const game = setup({ hand: [reaction], board: [{ cardId: anvil }, { cardId: unit }] });
    killAnvil(game);
    const card = Object.values(game.state.cards).find((c) => c.banishedPlayPermission)!;
    fund(game, unit);
    fund(game, reaction);
    game.act("p1", {
      type: "play",
      card: game.id("p1", reaction),
      targets: [[game.id("p1", unit, "board")]],
    });
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: card.id }).ok).toBe(false);
    expect(game.state).toEqual(before);
    settle(game);
    game.act("p1", { type: "play", card: card.id });
    expect(game.state.cards[card.id].zone).toBe("board");
  });
  it("a banished Reaction retains normal response timing and leaves banishment permanently", () => {
    const game = setup({
      hand: [reaction],
      board: [{ cardId: anvil }, { cardId: unit }],
      deck: [reaction, unit],
    });
    killAnvil(game);
    const id = game.id("p1", reaction, "banished"),
      target = game.id("p1", unit, "board");
    fund(game, reaction);
    fund(game, reaction);
    game.act("p1", { type: "play", card: game.id("p1", reaction, "hand"), targets: [[target]] });
    game.act("p1", { type: "play", card: id, targets: [[target]] });
    expect(game.state.cards[id].banishedPlayPermission).toBeUndefined();
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.attempt("p1", { type: "play", card: id, targets: [[target]] }).ok).toBe(false);
  });
  it("banishing from an empty deck burns out and completes the transfer", () => {
    const game = setup({ hand: [anvil], deck: [], trash: [unit] });
    const id = game.id("p1", unit, "trash");
    play(game, anvil);
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(1);
    expect(game.state.cards[id]).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    expect(game.state.events.some((e) => e.type === "drawn")).toBe(false);
  });

  it("returning Anvil triggers departure and does not revoke either play permission", () => {
    const trickster = "ogn-181-298";
    const game = setup({ hand: [anvil], board: [{ cardId: trickster }] });
    play(game, anvil);
    const first = Object.values(game.state.cards).find((c) => c.banishedPlayPermission)!.id;
    const id = game.id("p1", anvil);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", trickster),
      ability: 0,
      targets: [[id]],
    });
    settle(game);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.events.some((e) => e.type === "killed" && e.card === id)).toBe(false);
    expect(Object.values(game.state.cards).filter((c) => c.banishedPlayPermission)).toHaveLength(2);
    expect(game.state.cards[first].banishedPlayPermission).toBeDefined();
    play(game, anvil);
    expect(Object.values(game.state.cards).filter((c) => c.banishedPlayPermission)).toHaveLength(3);
  });
  it("a borrowed Anvil uses its controller's deck and grants that player the permission", () => {
    const game = setup({ board: [{ cardId: anvil, owner: "p2" }] });
    const top = game.state.players.p1.deck[0],
      opposingDeck = game.state.players.p2.deck;
    killAnvil(game);
    expect(game.state.cards[top]).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    expect(game.state.players.p2.deck).toEqual(opposingDeck);
    expect(Object.values(game.state.cards).find((c) => c.cardId === anvil)).toMatchObject({
      zone: "trash",
      owner: "p2",
      controller: "p2",
    });
    fund(game, unit);
    game.act("p1", { type: "play", card: top });
    expect(game.state.cards[top].zone).toBe("board");
  });
  it("public permissions and suggested plays survive JSON continuation", () => {
    const game = setup({ board: [{ cardId: anvil }] });
    killAnvil(game);
    const id = Object.values(game.state.cards).find((c) => c.banishedPlayPermission)!.id;
    fund(game, unit);
    expect(
      projectGame(game.state, "p2").cards.find((c) => c.id === id)?.banishedPlayPermission,
    ).toMatchObject({ player: "p1" });
    const action = [...suggestedActions(game.state, "p1")].find(
      (a) => a.type === "play" && a.card === id,
    );
    if (!action) throw new Error("Missing permitted play suggestion");
    expect(game.attempt("p2", action).ok).toBe(false);
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(restored.ok).toBe(true);
    game.act("p1", action);
    expect(game.state).toEqual(restored.state);
  });
});
