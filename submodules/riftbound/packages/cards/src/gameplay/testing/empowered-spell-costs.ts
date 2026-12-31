import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const researchers = "ven-055-166",
  helm = "ven-045-166",
  formula = "ven-062-166",
  brittle = "ven-003-166",
  dredge = "ven-049-166",
  frigid = "sfd-066-221",
  unit = "ogn-219-298",
  gear = "unl-138-219",
  paws = "ven-043-166";
export const fury = "ogn-007-298",
  calm = "ogn-042-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [fury, calm].flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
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
export function empower(g: RiftboundTestEngine, id: string, cost = 3) {
  g.energy("p1", cost);
  g.playerOne.activate(id, 0);
  settle(g);
}
export function empowerEnemyHelms(g: RiftboundTestEngine) {
  const fs = g.ids("p1", formula, "board"),
    hs = g.ids("p2", helm, "board");
  for (let i = 0; i < hs.length; i++) {
    g.playerOne.activate(fs[i], 0, { targets: [[hs[i]]] });
    settle(g);
  }
}
