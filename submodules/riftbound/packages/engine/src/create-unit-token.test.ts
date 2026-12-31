import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";

afterEach(() => vi.restoreAllMocks());

const recruit = "ogn-271-298",
  gear = "sfd-095-221";
function setup(withRenata = false) {
  const getCard = definitions.getGameplayCard;
  const source = getCard(gear);
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === gear
      ? {
          ...source,
          behavior: {
            effects: [],
            activated: [
              { effects: [{ type: "createUnitToken", cardId: recruit }] },
              { effects: [{ type: "token", cardId: recruit, location: "base", amount: 1 }] },
            ],
          },
        }
      : getCard(id),
  );
  return new RiftboundTestEngine({
    p1: {
      board: [
        { cardId: gear },
        ...(withRenata ? [{ cardId: "sfd-171-221" }] : []),
        { cardId: "rad-132-167", location: "battlefield:0" },
      ],
    },
    p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
  });
}

// The paired instructions are the two examples in Core 440.2.c.
it("creating a Recruit offers legal locations and bypasses Heimerdinger's token play replacement", () => {
  const game = setup();
  const source = game.id("p1", gear);
  game.playerOne.activate(source, 0);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt).toMatchObject({
    type: "token",
    player: "p1",
    locations: ["p1:base", "battlefield:0"],
  });
  game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:1" });
  expect(game.ids("p1", recruit, "board")).toEqual([]);
  game.act("p1", { type: "chooseLocation", location: "battlefield:0" });
  game.settle({ triggerOrder: "listed" });
  const id = game.id("p1", recruit, "board");
  expect(game.card(id)).toMatchObject({
    version: 0,
    owner: "p1",
    controller: "p1",
    location: "battlefield:0",
    ready: false,
  });
  expect(game.state.events.filter((e) => e.card === id).map((e) => e.type)).toEqual([
    "unitCreated",
  ]);
  expect(game.state.players.p1.unitOrGearPlayedToBattlefield).toBeFalsy();
  game.playerOne.activate(source, 1);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "tokenReplacement" });
  game.act("p1", { type: "chooseCards", cards: [game.id("p1", "rad-132-167", "board")] });
  game.settle({ triggerOrder: "listed" });
  const mech = game.id("p1", "token:mech", "board");
  expect(game.state.events).toContainEqual(expect.objectContaining({ type: "played", card: mech }));
  expect(game.ids("p1", recruit, "board")).toEqual([id]);
});
it("Renata makes a directly created Recruit enter ready at its owner's base", () => {
  const game = setup(true);
  game.playerOne.activate(game.id("p1", gear), 0);
  game.settle({ triggerOrder: "listed" });
  game.act("p1", { type: "chooseLocation", location: "p1:base" });
  game.settle({ triggerOrder: "listed" });
  expect(game.card(game.id("p1", recruit, "board"))).toMatchObject({
    ready: true,
    location: "p1:base",
  });
});
