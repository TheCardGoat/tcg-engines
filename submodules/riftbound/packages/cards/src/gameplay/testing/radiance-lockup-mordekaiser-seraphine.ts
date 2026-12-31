import { expect } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const lock = "rad-136-167",
  mord = "rad-137-167",
  sera = "rad-138-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  recruit = "ven-t04",
  rune = "ogn-214-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function castLock(g: RiftboundTestEngine, target: string) {
  g.energy("p1", 6);
  g.power("p1", rune, 2);
  const source = g.id("p1", lock, "hand");
  g.playerOne.expectFailure({ type: "play", card: source, location: "p1:base" });
  g.playerOne.play(source, { location: "battlefield:0" });
  settle(g);
  g.playerOne.chooseTargets([[target]]);
  settle(g);
  return source;
}
export function hold(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.endTurn();
  settle(g);
}
