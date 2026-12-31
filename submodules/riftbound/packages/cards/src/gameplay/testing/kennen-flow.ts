import { expect } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const kennen = "ven-113-166",
  brittle = "ven-003-166",
  wallop = "ogn-146-298",
  unit = "ogn-088-298",
  gear = "unl-138-219",
  fury = "ogn-007-298",
  chaos = "ogn-166-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 10 }, () => ({ cardId: fury })),
          ...Array.from({ length: 5 }, () => ({ cardId: chaos })),
          { cardId: kennen },
          { cardId: gear },
          { cardId: unit, ready: false },
          ...(p1.board ?? []),
        ],
      },
      p2,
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
export function grant(game: RiftboundTestEngine, target: string) {
  game.playerOne.move([game.id("p1", kennen, "board")], "battlefield:0");
  settle(game, true);
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[target]]);
  settle(game, true);
}
