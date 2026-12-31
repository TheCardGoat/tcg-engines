import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const sarcophagus = "unl-148-219",
  unit = "ogn-044-298",
  large = "ogn-015-298",
  recall = "sfd-135-221",
  kill = "ogn-229-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: [sarcophagus, ...(p1.hand ?? [])],
        board: [...resources(), ...(p1.board ?? [])],
        trash: p1.trash ?? [unit, large],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  const id = game.id(player, cardId, "hand");
  game.asPlayer(player).play(id, { targets });
  game.settle({ triggerOrder: "listed" });
  return id;
}
function activate(game: RiftboundTestEngine, gear: string, target: string) {
  game.playerOne.activate(gear, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
describe("Cursed Sarcophagus", () => {
  it("banishes all and only units in its controller's trash on play", () => {
    const game = setup({ trash: [unit, large, recall, sarcophagus] }, { trash: [unit] });
    const first = game.id("p1", unit, "trash"),
      second = game.id("p1", large, "trash"),
      enemy = game.id("p2", unit, "trash");
    cast(game, sarcophagus);
    expect(game.card(first).zone).toBe("banished");
    expect(game.card(second).zone).toBe("banished");
    expect(game.card(enemy).zone).toBe("trash");
    expect(game.playerOne.state.trash.map((id) => game.card(id).cardId).sort()).toEqual(
      [recall, sarcophagus].sort(),
    );
  });
  it("selects one linked unit, exhausts the gear, and pays that unit's normal costs", () => {
    const game = setup(),
      target = game.id("p1", large, "trash"),
      other = game.id("p1", unit, "trash"),
      gear = cast(game, sarcophagus);
    activate(game, gear, target);
    expect(game.card(gear).ready).toBe(false);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.expectFailure({ type: "play", card: target });
    game.playerOne.energy(4);
    game.playerOne.power(runes.fury);
    game.playerOne.play(target);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(other).zone).toBe("banished");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury).toBe(0);
  });
  it("rejects activation with no linked units", () => {
    const game = setup({ trash: [] }),
      gear = cast(game, sarcophagus);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[]] });
    expect(game.card(gear).ready).toBe(true);
  });
  it("does not link units that enter trash after its play trigger", () => {
    const game = setup({ hand: [kill], board: [{ cardId: unit }], trash: [] }),
      victim = game.id("p1", unit, "board"),
      gear = cast(game, sarcophagus);
    cast(game, kill, [[victim]]);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[victim]] });
  });
  it("does not share linked units between copies", () => {
    const game = setup({ hand: [sarcophagus] }),
      target = game.id("p1", unit, "trash"),
      first = cast(game, sarcophagus),
      second = cast(game, sarcophagus);
    game.playerOne.expectFailure({
      type: "activate",
      card: second,
      ability: 0,
      targets: [[target]],
    });
    activate(game, first, target);
    expect(game.state.prompt?.type).toBe("finalizePlay");
  });
  it("loses its old links after returning to hand and being replayed", () => {
    const game = setup({ hand: [recall] }),
      target = game.id("p1", unit, "trash"),
      gear = cast(game, sarcophagus);
    cast(game, recall, [[gear]]);
    cast(game, sarcophagus);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[target]] });
  });
  it("pays additional costs even when the revived unit returns its source gear", () => {
    const quartermaster = "sfd-044-221";
    const game = setup({ trash: [quartermaster] }),
      target = game.id("p1", quartermaster, "trash"),
      gear = cast(game, sarcophagus);
    activate(game, gear, target);
    const cost = getGameplayCard(quartermaster).cost;
    game.playerOne.energy(cost.energy);
    if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
    game.playerOne.expectFailure({ type: "play", card: target });
    game.playerOne.play(target, { costs: [[gear]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("board");
    expect(game.card(gear).zone).toBe("hand");
  });
  it("rejects an illegal battlefield location for the pending unit", () => {
    const game = setup(),
      target = game.id("p1", unit, "trash"),
      gear = cast(game, sarcophagus);
    activate(game, gear, target);
    game.playerOne.energy(2);
    game.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:0" });
    game.playerOne.play(target);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p1:base");
  });
  it("can cancel an unaffordable play while leaving the gear exhausted and unit banished", () => {
    const game = setup(),
      target = game.id("p1", large, "trash"),
      gear = cast(game, sarcophagus);
    activate(game, gear, target);
    game.playerOne.cancelPlay();
    expect(game.card(target).zone).toBe("banished");
    expect(game.card(gear).ready).toBe(false);
  });
  it("can decline an affordable Energy payment after exhausting the gear", () => {
    const game = setup();
    const target = game.id("p1", unit, "trash");
    const gear = cast(game, sarcophagus);
    game.playerOne.energy(2);
    activate(game, gear, target);
    expect(applyAction(game.state, "p1", { type: "play", card: target }).ok).toBe(true);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({ type: "cancelPlay" });
    game.playerOne.cancelPlay();
    expect(game.playerOne.state.energy).toBe(2);
    expect(game.card(target).zone).toBe("banished");
    expect(game.card(gear).ready).toBe(false);
  });
  it("cannot activate twice while exhausted", () => {
    const game = setup(),
      target = game.id("p1", large, "trash"),
      gear = cast(game, sarcophagus);
    activate(game, gear, target);
    game.playerOne.cancelPlay();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[target]] });
  });
  it("exposes linked choices through suggestions and preserves them in JSON", () => {
    const game = setup(),
      target = game.id("p1", unit, "trash"),
      gear = cast(game, sarcophagus);
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[target]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
  });
});
