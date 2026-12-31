import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const unit = "ogn-219-298",
  rune = "ogn-089-298",
  spell = "rad-047-167",
  retreat = "ogn-104-298";
export const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
