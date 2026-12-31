import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const mage = "ven-047-166",
  informant = "ven-057-166",
  nasus = "ven-046-166",
  rockbear = "ven-050-166",
  formula = "ven-062-166";
export const rune = "ogn-007-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  gear = "unl-138-219";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: 12 }, () => ({ cardId: rune })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine, close = false) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt) return;
    else if (s.chain.length || (close && s.showdown)) g.pass();
    else return;
  }
  throw new Error("Unsettled");
}
export function empower(g: RiftboundTestEngine, card: string, cost: number) {
  if (cost) g.energy("p1", cost);
  g.playerOne.activate(g.id("p1", card, "board"), 0);
  settle(g);
}
