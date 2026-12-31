import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const ekko = "rad-139-167",
  ziggs = "rad-141-167",
  mines = "rad-142-167",
  bomb = "token:bomb",
  small = "rad-131-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  order = "ogn-214-298",
  fury = "ogn-007-298";
export const resources = () =>
  [order, fury, "ogn-042-298", "ogn-089-298", "ogn-126-298", "ogn-166-298"].flatMap((cardId) =>
    Array.from({ length: 8 }, () => ({ cardId })),
  );
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    { p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] }, p2 },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", c.domains[0] === "order" ? order : fury, c.power);
}
export function prime(g: RiftboundTestEngine, printing = ekko) {
  const source = g.id("p1", printing, "legend");
  g.playerOne.expectFailure({ type: "activate", card: source, ability: 1, costs: [[source]] });
  g.energy("p1", 1);
  g.playerOne.activate(source, 0);
  settle(g);
  expect(g.state.cards[source]).toMatchObject({ empowered: true, ready: false });
  g.playerOne.expectFailure({ type: "activate", card: source, ability: 0 });
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.activate(source, 1, { costs: [[source]] });
  settle(g);
  expect(g.state.cards[source]).toMatchObject({ empowered: false, ready: false });
}
