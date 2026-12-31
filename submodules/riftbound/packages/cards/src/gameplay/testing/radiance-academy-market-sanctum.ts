import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const academy = "rad-157-167",
  market = "rad-158-167",
  sanctum = "rad-159-167",
  unit = "ogn-219-298",
  hidden = "ogn-083-298",
  gold = "sfd-t03",
  recruit = "ven-t04",
  vengeance = "ogn-229-298",
  offer = "rad-101-167";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = [academy, "ogn-278-298"],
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
export function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0] ?? "fury"], c.power);
}
export function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(g, id, player);
  g.asPlayer(player).play(g.id(player, id, "hand"), { targets });
  settle(g);
}
export function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  settle(g);
}
export function finishCombat(g: RiftboundTestEngine) {
  for (let i = 0; i < 100 && (g.state.chain.length || g.state.showdown || g.state.prompt); i++) {
    const p = g.state.prompt;
    if (p?.type === "orderTriggers") g.asPlayer(p.player).orderTriggers(p.ids);
    else if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(`Unexpected ${p.type}`);
    else g.pass();
  }
}
