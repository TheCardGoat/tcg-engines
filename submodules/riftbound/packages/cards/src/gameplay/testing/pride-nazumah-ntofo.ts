import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const pride = "rad-147-167",
  strikes = "rad-148-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  fiora = "ogn-232-298";
export const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
export const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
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
export function grant(g: RiftboundTestEngine, target: string, printing = pride) {
  g.energy("p1", 1);
  const action = {
    type: "activate" as const,
    card: g.id("p1", printing, "legend"),
    ability: 0,
    targets: [[target]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
}
export function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0]], c.power);
}
export function strike(g: RiftboundTestEngine, friend: string, enemy: string) {
  fund(g, strikes);
  g.playerOne.play(g.id("p1", strikes, "hand"), { targets: [[friend], [enemy]] });
  settle(g);
}
