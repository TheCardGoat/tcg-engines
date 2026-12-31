import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const devourer = "rad-125-167",
  spirit = "rad-126-167",
  display = "rad-127-167",
  outrider = "rad-128-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  portal = "rad-087-167",
  recruit = "ven-t04",
  kill = "ogn-229-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
