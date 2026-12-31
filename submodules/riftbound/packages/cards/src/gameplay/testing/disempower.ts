import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const tome = "ven-054-166",
  barbara = "ven-037-166",
  formula = "ven-062-166",
  rune = "ogn-007-298",
  gear = "unl-138-219";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, runes = 8) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: runes }, () => ({ cardId: rune })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function empowerGear(g: RiftboundTestEngine, id: string) {
  g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[id]] });
  settle(g);
}
