import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const circle = "rad-163-167",
  amphitheater = "rad-164-167",
  rakelstake = "rad-165-167",
  monastery = "rad-166-167",
  unit = "ogn-219-298",
  standard = "rad-156-167",
  encore = "rad-152-167",
  champion = "ogn-068-298",
  draw = "ogn-083-298";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = [circle, "ogn-278-298"],
) {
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
export function fund(g: RiftboundTestEngine, id: string, discount = 0, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.energy(player, Math.max(0, c.energy - discount));
  if (c.power) g.power(player, runes[c.domains[0] ?? "fury"], c.power);
}
export function play(
  g: RiftboundTestEngine,
  id: string,
  location: Location = "p1:base",
  discount = 0,
  player: PlayerId = "p1",
  targets: string[][] = [],
) {
  fund(g, id, discount, player);
  const card = g.id(player, id, "hand");
  g.asPlayer(player).play(card, { location, targets });
  settle(g);
  return card;
}
export function conquer(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
  for (let i = 0; i < 30 && !g.state.prompt && (g.state.showdown || g.state.chain.length); i++) {
    g.pass();
    settle(g);
  }
}
export function predict(g: RiftboundTestEngine, recycle = false) {
  const p = g.state.prompt;
  if (p?.type !== "cards" || p.reason !== "predict") throw new Error("Expected Predict");
  g.asPlayer(p.player).chooseCards(recycle ? [p.options[0]] : []);
  settle(g);
}
