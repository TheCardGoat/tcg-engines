import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const punch = "rad-121-167",
  crasher = "rad-122-167",
  shield = "rad-123-167",
  burn = "rad-124-167",
  dog = "rad-119-167",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  rune = "ogn-214-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
