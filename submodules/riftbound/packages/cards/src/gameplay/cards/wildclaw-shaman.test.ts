import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const fields = ["ogn-280-298", "ogn-297-298"];
const runes = (count: number) => Array.from({ length: count }, () => ({ cardId: "ogn-126-298" }));

describe("Wildclaw Shaman", () => {
  it.each([false, true])(
    "Wildclaw Shaman pays while finalizing, before its effects resolve (pay=%s)",
    (pay) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-147-298"], board: [...runes(4), { cardId: "ogn-078-298", buff: 2 }] } },
        fields,
      );
      const lee = game.id("p1", "ogn-078-298"),
        shaman = game.id("p1", "ogn-147-298");
      game.energy("p1", 4);
      game.playerOne.play(shaman);
      expect(game.state.cards[lee].buff).toBe(2);
      expect(game.state.cards[shaman]).toMatchObject({ buff: 0, ready: false });
      expect(game.state.prompt).toMatchObject({ type: "targets" });
      game.playerOne.chooseTargets([], { costs: pay ? [[lee]] : [], payCost: pay });
      expect(game.state.cards[lee].buff).toBe(pay ? 1 : 2);
      expect(game.state.cards[shaman]).toMatchObject({ buff: 0, ready: false });
      game.resolveChain();
      expect(game.state.cards[shaman]).toMatchObject({ buff: pay ? 1 : 0, ready: pay });
    },
  );
});
