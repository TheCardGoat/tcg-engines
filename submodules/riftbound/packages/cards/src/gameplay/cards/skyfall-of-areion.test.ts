import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Action, Location } from "../../../../engine/src/types.ts";
import { RiftboundTestEngine, applyAction, testRunes } from "../../../../engine/src/index.ts";

const skyfall = "sfd-030-221";
const ahri = "ogn-066-298";
const unitCard = "ogn-219-298";
const runes = testRunes;

function setup(
  unit = ahri,
  gears = [skyfall],
  holding = false,
  field = "ogn-278-298",
  hand: string[] = [],
  trash: string[] = [],
) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        trash,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 12 }, () => ({ cardId })),
          ),
          ...gears.map((cardId) => ({ cardId })),
          { cardId: unit, location: holding ? "battlefield:0" : "p1:base" },
        ],
      },
    },
    [field, "ogn-297-298"],
  );
}
function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  const cost = getGameplayCard(game.card(gear).cardId).behavior!.activated![0].cost!;
  game.playerOne.energy(cost.energy);
  game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, unit: string, destination: Location = "battlefield:0") {
  game.playerOne.move([unit], destination);
  for (let i = 0; i < 100; i++) {
    game.settle({ triggerOrder: "listed" });
    if (game.state.prompt || (!game.state.showdown && !game.state.chain.length)) return;
    game.pass();
  }
  throw new Error("Conquest did not settle");
}
function hold(game: RiftboundTestEngine) {
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  game.playerTwo.endTurn();
  game.settle({ triggerOrder: "listed" });
}
function shot(game: RiftboundTestEngine, unit: string, gear: string, option: number) {
  game.playerOne.energy(2);
  game.playerOne.play(game.id("p1", "sfd-011-221", "hand"), { targets: [[unit], [gear]] });
  game.settle({ triggerOrder: "listed" });
  game.playerOne.chooseOption(option);
  game.settle({ triggerOrder: "listed" });
}

describe("Skyfall of Areion shares hold and conquer abilities", () => {
  it("pays its printed play and Equip costs and grants +2 Might", () => {
    const game = setup(unitCard, [], false, "ogn-278-298", [skyfall]);
    const unit = game.id("p1", unitCard, "board"),
      gear = game.id("p1", skyfall);
    game.playerOne.energy(3);
    game.playerOne.play(gear);
    game.settle({ triggerOrder: "listed" });
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[unit]] };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(game.might(unit)).toBe(6);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not share abilities while detached", () => {
    const game = setup();
    conquer(game, game.id("p1", ahri, "board"));
    expect(game.playerOne.state.points).toBe(1);
  });
  it.each([1, 2])("%i attached Skyfalls give Ahri one additional conquer point", (count) => {
    const game = setup(
      ahri,
      Array.from({ length: count }, () => skyfall),
    );
    const unit = game.id("p1", ahri, "board");
    for (const gear of game.ids("p1", skyfall)) equip(game, gear, unit);
    conquer(game, unit);
    expect(game.playerOne.state.points).toBe(2);
  });
  it("lets Kai'Sa draw for holding without emitting a conquer event", () => {
    const game = setup("ogn-039-298", [skyfall], true);
    equip(game, game.id("p1", skyfall), game.id("p1", "ogn-039-298", "board"));
    hold(game);
    expect(game.state.events.filter((event) => event.type === "draw")).toHaveLength(3);
    expect(game.state.events.some((event) => event.type === "conquer")).toBe(false);
  });
  it("shares Trinity Force's appended hold ability", () => {
    const game = setup(unitCard, [skyfall, "sfd-115-221"]);
    const unit = game.id("p1", unitCard, "board");
    for (const card of [skyfall, "sfd-115-221"]) equip(game, game.id("p1", card), unit);
    conquer(game, unit);
    expect(game.playerOne.state.points).toBe(2);
  });
  it("shares Warmog's appended conquer ability on hold", () => {
    const game = setup(unitCard, [skyfall, "sfd-108-221"], true);
    const unit = game.id("p1", unitCard, "board");
    for (const card of [skyfall, "sfd-108-221"]) equip(game, game.id("p1", card), unit);
    hold(game);
    expect(game.card(unit).buff).toBe(1);
  });
  it("Arena explicitly activates the newly shared conquer ability in addition to the real hold", () => {
    const game = setup(ahri, [skyfall], true, "ogn-286-298");
    equip(game, game.id("p1", skyfall), game.id("p1", ahri, "board"));
    hold(game);
    expect(game.playerOne.state.points).toBe(3);
    expect(game.state.events.some((event) => event.type === "conquer")).toBe(false);
  });
  it("does not share a battlefield's hold ability", () => {
    const game = setup(unitCard, [skyfall], false, "ogn-280-298");
    const unit = game.id("p1", unitCard, "board");
    equip(game, game.id("p1", skyfall), unit);
    conquer(game, unit);
    expect(game.state.events.some((event) => event.type === "draw")).toBe(false);
  });
  it("shares a once-per-turn limit across hold and conquer", () => {
    const game = setup("sfd-113-221", [skyfall, "sfd-133-221"], true);
    const unit = game.id("p1", "sfd-113-221", "board");
    for (const card of [skyfall, "sfd-133-221"]) equip(game, game.id("p1", card), unit);
    hold(game);
    conquer(game, unit, "battlefield:1");
    expect(game.card(unit).ready).toBe(false);
  });
  it("removing Skyfall stops sharing on future events", () => {
    const game = setup(ahri, [skyfall], false, "ogn-278-298", ["sfd-011-221"]);
    const unit = game.id("p1", ahri, "board"),
      gear = game.id("p1", skyfall);
    equip(game, gear, unit);
    shot(game, unit, gear, 1);
    conquer(game, unit);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("a native hold-or-conquer ability still triggers once", () => {
    const game = setup(
      unitCard,
      [skyfall, "sfd-150-221"],
      false,
      "ogn-278-298",
      ["sfd-011-221"],
      ["ogn-068-298"],
    );
    const unit = game.id("p1", unitCard, "board");
    equip(game, game.id("p1", skyfall), unit);
    shot(game, unit, game.id("p1", "sfd-150-221"), 0);
    conquer(game, unit);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("detachment does not cancel a shared conquer trigger already on the chain", () => {
    const game = setup(ahri, [skyfall], false, "ogn-278-298", ["sfd-011-221"]);
    const unit = game.id("p1", ahri, "board"),
      gear = game.id("p1", skyfall);
    equip(game, gear, unit);
    game.playerOne.move([unit], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass();
    expect(game.state.chain).toHaveLength(1);
    expect(game.playerOne.state.points).toBe(1);
    shot(game, unit, gear, 1);
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.playerOne.state.points).toBe(2);
  });
  it("preserves conquer-specific conditions when an ability is shared with hold", () => {
    const game = setup("sfd-116-221", [skyfall], true);
    equip(game, game.id("p1", skyfall), game.id("p1", "sfd-116-221", "board"));
    hold(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((event) => event.type === "damage")).toBe(false);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("retains shared trigger behavior across JSON continuation", () => {
    const game = setup();
    const unit = game.id("p1", ahri, "board");
    equip(game, game.id("p1", skyfall), unit);
    const action: Action = { type: "move", cards: [unit], destination: "battlefield:0" };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    conquer(game, unit);
    expect(game.playerOne.state.points).toBe(2);
  });
});
