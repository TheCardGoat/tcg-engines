import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const agony = "rad-153-167",
  caress = "rad-154-167",
  unit = "ogn-219-298",
  hidden = "rad-095-167",
  draw = "ogn-083-298",
  fae = "ogn-097-298";
export const runes = testRunes;
export const resources = () => runeBoard(10);
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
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
export function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const c = getGameplayCard(cardId).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0]], c.power);
}
export function cast(g: RiftboundTestEngine, cardId = caress, player: PlayerId = "p1") {
  if (g.state.priority !== player) g.pass();
  fund(g, cardId, player);
  g.asPlayer(player).play(g.id(player, cardId, "hand"));
  settle(g);
}
export function hide(g: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  g.power(player, runes.chaos, 1);
  g.asPlayer(player).hide(card, player === "p1" ? "battlefield:0" : "battlefield:1");
}
export function openReactionWindow(g: RiftboundTestEngine) {
  const player = g.state.turnPlayer;
  fund(g, draw, player);
  g.asPlayer(player).play(g.id(player, draw, "hand"));
  g.pass();
}
export function nextTurn(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  settle(g);
}
