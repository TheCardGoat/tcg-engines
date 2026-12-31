import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
// Jhin checks the actual Energy payment for one finalized spell, even if it is countered.
const jhin = "unl-089-219",
  singularity = "ogn-105-298",
  wall = "ogn-064-298";
const feral = "sfd-034-221",
  guard = "ogn-219-298",
  apprentice = "ogn-084-298";
const mind = "ogn-089-298",
  calm = "ogn-042-298",
  fury = "ogn-007-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [mind, calm, fury].flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [jhin, singularity], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fund(
  game: RiftboundTestEngine,
  card: string,
  player: PlayerId = "p1",
  energy = getGameplayCard(card).cost.energy,
) {
  const cost = getGameplayCard(card).cost;
  game.energy(player, energy);
  if (cost.power) game.power(player, cost.domains[0] === "calm" ? calm : mind, cost.power);
}
function playSingularity(game: RiftboundTestEngine, energy = 6) {
  fund(game, singularity, "p1", energy);
  game.act("p1", { type: "play", card: game.id("p1", singularity, "hand"), targets: [[]] });
}
function rejectAlternative(game: RiftboundTestEngine) {
  const before = game.state;
  expect(
    game.attempt("p1", { type: "play", card: game.id("p1", jhin, "hand"), alternateCost: true }).ok,
  ).toBe(false);
  expect(game.state).toEqual(before);
}
function playJhin(game: RiftboundTestEngine, alternativeCost = true) {
  const id = game.id("p1", jhin, "hand");
  const action: Action = { type: "play", card: id, alternateCost: alternativeCost };
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
  game.act("p1", action);
  expect(JSON.parse(JSON.stringify(restored))).toEqual(
    JSON.parse(JSON.stringify({ ok: true, state: game.state })),
  );
  expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: false });
  game.resolveChain();
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p1" });
  const top = game.state.players.p1.deck[0];
  game.act("p1", { type: "chooseCards", cards: [top] });
  expect(game.state.players.p1.deck.at(-1)).toBe(top);
}
describe("Jhin, Meticulous Killer's alternative cost", () => {
  it("a countered Singularity still permits Jhin for one Mind Power and retains Vision", () => {
    const game = setup({}, { hand: [wall] });
    playSingularity(game);
    expect(game.state.players.p1.maximumSpellEnergySpentThisTurn).toBe(6);
    expect(projectGame(game.state, "p2").players.p1.maximumSpellEnergySpentThisTurn).toBe(6);
    const spell = game.id("p1", singularity, "chain");
    game.pass();
    fund(game, wall, "p2");
    game.act("p2", { type: "play", card: game.id("p2", wall), targets: [[spell]] });
    game.resolveChain();
    expect(game.state.cards[game.id("p1", singularity, "trash")].zone).toBe("trash");
    expect(game.state.players.p1.played).toBe(0);
    game.power("p1", mind);
    expect(suggestedActions(game.state, "p1")).toContainEqual(
      expect.objectContaining({ type: "play", card: game.id("p1", jhin), alternateCost: true }),
    );
    playJhin(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.mind ?? 0).toBe(0);
  });
  it("the ordinary four-Energy cost remains available without a qualifying spell", () => {
    const game = setup();
    game.energy("p1", 4);
    playJhin(game, false);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it.each([3, 4])(
    "a printed six-Energy spell discounted to %s checks the amount actually paid",
    (paid) => {
      const game = setup({
        board: Array.from({ length: 6 - paid }, () => ({
          cardId: apprentice,
          location: "battlefield:0" as const,
        })),
      });
      playSingularity(game, paid);
      game.resolveChain();
      game.power("p1", mind);
      expect(game.state.players.p1.maximumSpellEnergySpentThisTurn).toBe(paid);
      if (paid === 4) playJhin(game);
      else rejectAlternative(game);
    },
  );
  it("Repeat's additional Energy counts as payment for the same spell", () => {
    const game = setup({ hand: [jhin, feral], board: [{ cardId: guard }] });
    const unit = game.id("p1", guard, "board");
    game.energy("p1", 4);
    game.act("p1", {
      type: "play",
      card: game.id("p1", feral),
      repeat: [0],
      targets: [[unit], [unit]],
    });
    game.resolveChain();
    game.power("p1", mind);
    playJhin(game);
  });
  it("two separate two-Energy spells do not satisfy the four-Energy threshold", () => {
    const game = setup({ hand: [jhin, feral, feral], board: [{ cardId: guard }] });
    const unit = game.id("p1", guard, "board");
    for (let i = 0; i < 2; i++) {
      game.energy("p1", 2);
      game.act("p1", { type: "play", card: game.id("p1", feral, "hand"), targets: [[unit]] });
      game.resolveChain();
    }
    game.power("p1", mind);
    rejectAlternative(game);
    expect(game.state.players.p1.maximumSpellEnergySpentThisTurn).toBe(2);
  });
  it("an unpaid spell finalization grants no history and consumes no resources", () => {
    const game = setup();
    game.energy("p1", 6);
    const before = game.state;
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", singularity), targets: [[]] }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", mind);
    rejectAlternative(game);
  });
  it("an opponent's four-Energy spell does not enable your Jhin", () => {
    const game = setup({ hand: [jhin, feral], board: [{ cardId: guard }] }, { hand: [feral] });
    const unit = game.id("p1", guard, "board");
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: game.id("p1", feral), targets: [[unit]] });
    game.pass();
    game.energy("p2", 4);
    game.act("p2", {
      type: "play",
      card: game.id("p2", feral),
      repeat: [0],
      targets: [[unit], [unit]],
    });
    game.resolveChain();
    expect(game.state.players.p2.maximumSpellEnergySpentThisTurn).toBe(4);
    game.power("p1", mind);
    rejectAlternative(game);
  });
  it("a previous turn's spell payment does not enable the alternative cost", () => {
    const game = setup();
    playSingularity(game);
    game.resolveChain();
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    game.power("p1", mind);
    rejectAlternative(game);
  });
  it("the alternative still requires Mind Power, and choosing it is optional", () => {
    const game = setup();
    playSingularity(game);
    game.resolveChain();
    game.power("p1", fury);
    rejectAlternative(game);
    game.energy("p1", 4);
    playJhin(game, false);
    expect(game.state.players.p1.power.fury).toBe(1);
  });
  it("spending four Energy on a unit does not qualify as spending it on a spell", () => {
    const game = setup({ hand: [jhin, guard] });
    fund(game, guard);
    game.act("p1", { type: "play", card: game.id("p1", guard, "hand") });
    game.power("p1", mind);
    rejectAlternative(game);
  });
});
