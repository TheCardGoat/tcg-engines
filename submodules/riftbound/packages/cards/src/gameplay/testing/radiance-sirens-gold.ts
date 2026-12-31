import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const siren = "rad-097-167",
  song = "rad-098-167",
  suave = "rad-099-167",
  wage = "rad-100-167",
  gold = "unl-t05",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  discipline = "ogn-058-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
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
