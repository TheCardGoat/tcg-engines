import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const vista = "rad-160-167",
  memorial = "rad-161-167",
  hideout = "rad-162-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  recruit = "ven-t04";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = [vista, "ogn-278-298"],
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
export function close(g: RiftboundTestEngine) {
  for (let i = 0; i < 100 && (g.state.chain.length || g.state.showdown || g.state.prompt); i++) {
    const p = g.state.prompt;
    if (p?.type === "orderTriggers") g.asPlayer(p.player).orderTriggers(p.ids);
    else if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(`Unexpected ${p.type}`);
    else g.pass();
  }
}
export function conquer(g: RiftboundTestEngine) {
  const card = g.ids("p1", unit, "board").find((id) => g.state.cards[id].location === "p1:base")!;
  g.playerOne.move([card], "battlefield:0");
  close(g);
}
export function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0] ?? "fury"], c.power);
}
