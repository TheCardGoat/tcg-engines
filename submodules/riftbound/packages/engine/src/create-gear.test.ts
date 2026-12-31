import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";

afterEach(() => vi.restoreAllMocks());

const source = "sfd-095-221",
  honeyfruit = "unl-049-219",
  gold = "sfd-t03",
  standard = "rad-156-167";
function setup() {
  const getCard = definitions.getGameplayCard;
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === source
      ? {
          ...getCard(id),
          behavior: {
            effects: [],
            activated: [
              {
                effects: [
                  { type: "createGear", cardId: honeyfruit },
                  { type: "createGear", cardId: gold, ready: false, player: "opponent" },
                ],
              },
              { effects: [{ type: "createGear", cardId: standard }] },
              { targets: [{ kind: "gear" }], effects: [{ type: "return", to: { target: 0 } }] },
              { effects: [{ type: "createGear", cardId: "ven-058-166" }] },
            ],
          },
        }
      : getCard(id),
  );
  return new RiftboundTestEngine({
    p1: { board: [{ cardId: source }, { cardId: "ogn-219-298", location: "battlefield:0" }] },
  });
}
it("created gear appears at its owner's base and only non-token gear survives a return to hand", () => {
  const game = setup();
  const maker = game.id("p1", source);
  game.playerOne.activate(maker, 0);
  game.settle({ triggerOrder: "listed" });
  const fruit = game.id("p1", honeyfruit, "board"),
    token = game.id("p2", gold, "board");
  for (const [id, owner] of [
    [fruit, "p1"],
    [token, "p2"],
  ] as const) {
    expect(game.card(id)).toMatchObject({
      owner,
      controller: owner,
      location: `${owner}:base`,
      ready: false,
      version: 0,
    });
    expect(game.state.events.filter((e) => e.card === id).map((e) => e.type)).toEqual([
      "gearCreated",
    ]);
    game.act("p1", { type: "activate", card: maker, ability: 2, targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.card(fruit).zone).toBe("hand");
  expect(game.card(token).zone).toBe("removed");
  expect(game.state.players.p2.hand).not.toContain(token);
});
it("creating Demacian Standard allows either battlefield and rejects base without consuming the choice", () => {
  const game = setup();
  game.playerOne.activate(game.id("p1", source), 1);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt).toMatchObject({
    player: "p1",
    locations: ["battlefield:0", "battlefield:1"],
  });
  game.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
  game.act("p1", { type: "chooseLocation", location: "battlefield:1" });
  game.settle({ triggerOrder: "listed" });
  expect(game.card(game.id("p1", standard, "board"))).toMatchObject({
    location: "battlefield:1",
    ready: true,
    version: 0,
  });
  expect(game.state.players.p1.unitOrGearPlayedToBattlefield).toBeFalsy();
});

it("creating Patched Porobot as gear preserves its unit placement and exhausted entry", () => {
  const game = setup();
  game.playerOne.activate(game.id("p1", source), 3);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt).toMatchObject({ locations: ["p1:base", "battlefield:0"] });
  game.act("p1", { type: "chooseLocation", location: "battlefield:0" });
  game.settle({ triggerOrder: "listed" });
  const bot = game.id("p1", "ven-058-166", "board");
  expect(game.card(bot)).toMatchObject({ ready: false, location: "battlefield:0" });
  expect(game.state.events.filter((e) => e.card === bot).map((e) => e.type)).toEqual([
    "unitCreated",
  ]);
});
