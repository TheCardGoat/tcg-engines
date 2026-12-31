import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const offer = "rad-101-167",
  shade = "rad-102-167",
  guardian = "rad-103-167",
  stalker = "rad-104-167",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  gold = "unl-t05",
  hidden = "rad-095-167",
  rune = "ogn-166-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
