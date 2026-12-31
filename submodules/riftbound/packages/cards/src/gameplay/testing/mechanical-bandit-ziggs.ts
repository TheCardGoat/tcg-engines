import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const bandit = "rad-111-167",
  ziggs = "rad-112-167",
  unit = "ogn-219-298",
  small = "rad-097-167",
  gear = "sfd-095-221",
  rune = "ogn-166-298",
  bomb = "token:bomb";
export const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
