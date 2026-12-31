import { testRunes, runeBoard, hasSuggestedAction } from "../../../../engine/src/index.ts";
import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture, Location } from "../../../../engine/src/index.ts";
export const green = "unl-195-219",
  brush = "unl-t03",
  unit = "ogn-219-298",
  pit = "unl-t01";
export const runes = testRunes;
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-297-298"],
) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  settle(g);
}
export function choice(g: RiftboundTestEngine, source: string, payCost = true) {
  const p = g.state.prompt;
  if (p?.type !== "targets") throw new Error("Expected optional trigger");
  expect(p.trigger.source.cardId).toBe(source);
  const action = { type: "chooseTargets" as const, targets: [], payCost };
  expect(
    hasSuggestedAction(
      g.state,
      p.player,
      (a) =>
        a.type === "chooseTargets" &&
        a.targets?.length === 0 &&
        (payCost ? a.payCost !== false : a.payCost === false),
    ),
  ).toBe(true);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), p.player, action).ok).toBe(true);
  g.act(p.player, action);
  settle(g);
}
export function conquer(g: RiftboundTestEngine, location: Location = "battlefield:0") {
  g.playerOne.move([g.id("p1", unit, "board")], location);
  g.pass();
  g.pass();
  settle(g);
}
export function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", runes[c.domains[0] ?? "fury"], c.power);
}
