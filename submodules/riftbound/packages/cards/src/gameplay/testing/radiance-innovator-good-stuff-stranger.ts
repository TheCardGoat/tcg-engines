import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const innovator = "rad-105-167",
  stuff = "rad-106-167",
  stranger = "rad-107-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  gold = "unl-t05";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
