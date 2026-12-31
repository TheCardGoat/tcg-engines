import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const demacia = "rad-117-167",
  herald = "rad-118-167",
  dog = "rad-119-167",
  restorer = "rad-120-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  kill = "ogn-229-298",
  bird = "unl-t02";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
