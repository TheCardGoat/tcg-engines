import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const star = "ven-098-166",
  step = "ven-105-166",
  dredge = "ven-049-166",
  brittle = "ven-003-166",
  small = "ogn-044-298",
  large = "ogn-219-298",
  gear = "unl-138-219",
  runes = { fury: "ogn-007-298", chaos: "ogn-166-298", calm: "ogn-042-298" };
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: star }])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine, close = false) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt) return;
    else if (s.chain.length || (close && s.showdown)) game.pass();
    else return;
  }
  throw new Error("Unsettled");
}
