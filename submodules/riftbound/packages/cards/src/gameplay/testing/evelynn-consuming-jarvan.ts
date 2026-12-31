import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const unit = "ogn-219-298",
  rune = "ogn-126-298",
  portal = "rad-087-167",
  draw = "ogn-083-298",
  retreat = "ogn-104-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
export function fight(g: RiftboundTestEngine) {
  for (let i = 0; i < 80 && g.state.showdown; i++) {
    const p = g.state.prompt;
    if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(p.type);
    else g.pass();
    settle(g);
  }
}
