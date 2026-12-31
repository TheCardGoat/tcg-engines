import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const boar = "rad-026-167",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  ride = "ogn-173-298";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0] ?? "fury"], c.power);
}
export function playBoar(g: RiftboundTestEngine, location: Location = "p1:base") {
  const card = g.id("p1", boar, "hand");
  fund(g, boar);
  const action = { type: "play" as const, card, location };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
  g.act("p1", action);
  expect(g.state.prompt).toMatchObject({
    type: "cards",
    reason: "readyEntry",
    player: "p1",
    options: [card],
    min: 0,
    max: 1,
  });
  return card;
}
export function choose(g: RiftboundTestEngine, card: string, ready: boolean) {
  const action = { type: "chooseCards" as const, cards: ready ? [card] : [] };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
}
export function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  settle(g);
}
