import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const wielder = "ogn-055-298";
const ally = "ogn-044-298";
const enemy = "ogn-088-298";

describe("Wielder of Water", () => {
  it.each([false, true])("gains 2 Might when attacking alone: %s", (withAlly) => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: wielder }, ...(withAlly ? [{ cardId: ally }] : [])] },
        p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = game.id("p1", wielder, "board");
    const before = might(game.state, game.state.cards[source]);
    const attackers = [source, ...(withAlly ? [game.id("p1", ally, "board")] : [])];
    game.playerOne.move(attackers, "battlefield:0");
    for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
    expect(game.state.prompt?.type).toBe("damage");
    expect(might(game.state, game.state.cards[source])).toBe(before + (withAlly ? 0 : 2));
  });
  it.each([false, true])("gains 2 Might when defending alone: %s", (withAlly) => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: enemy }] },
        p2: {
          board: [
            { cardId: wielder, location: "battlefield:0" },
            ...(withAlly ? [{ cardId: ally, location: "battlefield:0" as const }] : []),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = game.id("p2", wielder, "board");
    const before = might(game.state, game.state.cards[source]);
    game.playerOne.move([game.id("p1", enemy, "board")], "battlefield:0");
    for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
    expect(game.state.prompt?.type).toBe("damage");
    expect(might(game.state, game.state.cards[source])).toBe(before + (withAlly ? 0 : 2));
  });
});
