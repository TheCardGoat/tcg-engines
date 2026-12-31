import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const goat = "rad-083-167",
  cat = "rad-084-167",
  graves = "rad-085-167",
  unit = "ogn-219-298",
  big = "rad-067-167",
  rune = "ogn-126-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
export function combat(g: RiftboundTestEngine) {
  for (let i = 0; i < 2 && !g.state.prompt && g.state.showdown; i++) g.pass();
  for (let i = 0; i < 4; i++) {
    const p = g.state.prompt;
    if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else break;
  }
  settle(g);
}
