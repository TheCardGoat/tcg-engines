import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const matriarch = "ven-104-166",
  mel = "ven-110-166",
  grayback = "ven-124-166",
  ambessa = "ven-136-166",
  small = "ogn-044-298",
  caitlyn = "ogn-068-298",
  expensive = "ogn-150-298",
  unit = "ogn-219-298",
  gear = "unl-138-219",
  spell = "ogn-058-298",
  sanction = "ven-035-166";
export const chaos = "ogn-166-298",
  order = "ogn-214-298",
  calm = "ogn-042-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [chaos, order, calm].flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function empowerMatriarch(g: RiftboundTestEngine) {
  g.energy("p1", 2);
  g.power("p1", chaos);
  g.playerOne.activate(g.id("p1", matriarch, "board"), 0);
  settle(g);
}
export function empowerMel(g: RiftboundTestEngine) {
  g.playerOne.activate(g.id("p1", mel, "board"), 0, { costs: [[g.id("p1", spell, "hand")]] });
  settle(g);
}
export function attack(g: RiftboundTestEngine, active = true) {
  if (active) {
    g.energy("p1", 1);
    g.power("p1", order, 2);
    g.playerOne.activate(g.id("p1", ambessa, "board"), 0);
    settle(g);
  }
  g.playerOne.move([g.id("p1", ambessa, "board")], "battlefield:0");
}
