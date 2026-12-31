import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";

const skyward = "unl-038-219",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  portal = "sfd-078-221",
  nilah = "unl-115-219",
  flash = "ogs-011-024",
  poppy = "unl-178-219",
  reversal = "ogn-080-298";
const runes = testRunes;
const resources = () => runeBoard(12);
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function start(
  game: RiftboundTestEngine,
  moving: string,
  stun: string[] = [],
  destination: Location = "p2:base",
) {
  fund(game, skyward);
  game.playerOne.play(game.id("p1", skyward), {
    targets: [[moving], stun],
    destinations: [destination],
  });
}
describe("Skyward Strike", () => {
  for (const xp of [0, 5, 6, 11])
    it(`uses the Level 6 stun instruction at ${xp} XP`, () => {
      const game = setup(
        { xp, hand: [skyward] },
        { board: [{ cardId: small, location: "battlefield:0" }, { cardId: unit }] },
      );
      const moved = game.id("p2", small, "board"),
        stunned = game.id("p2", unit, "board");
      start(game, moved, xp >= 6 ? [stunned] : []);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(moved)).toMatchObject({ location: "p2:base", stunned: false });
      expect(game.card(stunned).stunned).toBe(xp >= 6);
      expect(game.playerOne.state.xp).toBe(xp);
    });
  it("may choose the same enemy for movement and stun", () => {
    const game = setup(
      { xp: 6, hand: [skyward] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", small, "board");
    start(game, enemy, [enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({ location: "p2:base", stunned: true });
  });
  it("moves an exhausted enemy between battlefields without Ganking", () => {
    const game = setup(
      { hand: [skyward] },
      { board: [{ cardId: unit, location: "battlefield:0", ready: false }] },
    );
    const enemy = game.id("p2", unit, "board");
    start(game, enemy, [], "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({ location: "battlefield:1", ready: false });
    expect(game.state.events.find((e) => e.type === "moved" && e.card === enemy)).toMatchObject({
      actor: "p1",
      player: "p2",
    });
  });
  for (const xp of [5, 6])
    it(`rejects an ${xp < 6 ? "extra" : "omitted"} conditional target at ${xp} XP atomically`, () => {
      const game = setup(
        { xp, hand: [skyward] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      );
      const enemy = game.id("p2", small, "board");
      fund(game, skyward);
      const before = game.state;
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", skyward),
        targets: [[enemy], xp < 6 ? [enemy] : []],
        destinations: ["p2:base"],
      });
      expect(game.state).toEqual(before);
    });
  it("does not choose an extra target when XP rises after finalization", () => {
    const game = setup(
      { xp: 5, hand: [skyward, flash], board: [{ cardId: nilah, location: "battlefield:0" }] },
      { board: [{ cardId: small, location: "battlefield:1" }] },
    );
    const enemy = game.id("p2", small, "board");
    start(game, enemy);
    cast(game, flash, [[game.id("p1", nilah)]]);
    expect(game.playerOne.state.xp).toBe(6);
    expect(game.card(enemy)).toMatchObject({ location: "p2:base", stunned: false });
  });
  it("deactivates stun if an Ambush XP payment drops below Level 6", () => {
    const game = setup(
      { xp: 6, hand: [skyward, poppy], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: small, location: "battlefield:1" }] },
    );
    const enemy = game.id("p2", small, "board");
    start(game, enemy, [enemy]);
    fund(game, poppy);
    game.playerOne.play(game.id("p1", poppy), { location: "battlefield:0", payAdditional: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(3);
    expect(game.card(enemy)).toMatchObject({ location: "p2:base", stunned: false });
  });
  it("still stuns the other target when the movement target leaves play", () => {
    const game = setup(
      { xp: 6, hand: [skyward] },
      { hand: [retreat], board: [{ cardId: small, location: "battlefield:0" }, { cardId: unit }] },
    );
    const moving = game.id("p2", small, "board"),
      stun = game.id("p2", unit, "board");
    start(game, moving, [stun]);
    cast(game, retreat, [[moving]], "p2");
    expect(game.card(moving).zone).toBe("hand");
    expect(game.card(stun).stunned).toBe(true);
  });
  it("still moves the first target when the stun target leaves play", () => {
    const game = setup(
      { xp: 6, hand: [skyward] },
      { hand: [retreat], board: [{ cardId: small, location: "battlefield:0" }, { cardId: unit }] },
    );
    const moving = game.id("p2", small, "board"),
      stun = game.id("p2", unit, "board");
    start(game, moving, [stun]);
    cast(game, retreat, [[stun]], "p2");
    expect(game.card(moving).location).toBe("p2:base");
    expect(game.card(stun)).toMatchObject({ zone: "hand", stunned: false });
  });
  it("preserves the independent stun when Vilemaw's Lair forbids movement", () => {
    const game = setup(
      { xp: 6, hand: [skyward] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
      "ogn-295-298",
    );
    const enemy = game.id("p2", small, "board");
    start(game, enemy, [enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({ location: "battlefield:0", stunned: true });
  });
  for (const xp of [5, 6])
    it(`generates executable suggestions at ${xp} XP and preserves them through JSON`, () => {
      const game = setup(
        { xp, hand: [skyward] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      );
      fund(game, skyward);
      const actions = [...suggestedActions(game.state, "p1")].filter(
        (a) => a.type === "play" && a.card === game.id("p1", skyward),
      );
      expect(actions.length).toBeGreaterThan(0);
      for (const action of actions) {
        if (action.type !== "play") throw new Error("Wrong action");
        expect(action.targets?.[1]).toHaveLength(xp >= 6 ? 1 : 0);
        expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      }
    });
  it("remaps movement and conditional stun targets independently under Repeat", () => {
    const game = setup(
      { xp: 6, hand: [skyward], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const a = game.id("p2", small, "board"),
      b = game.id("p2", unit, "board");
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", portal), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.play(game.id("p1", skyward), {
      repeat: [0],
      targets: [[a], [a], [b], [b]],
      destinations: ["p2:base", "p2:base"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a)).toMatchObject({ location: "p2:base", stunned: true });
    expect(game.card(b)).toMatchObject({ location: "p2:base", stunned: true });
  });
  for (const xp of [5, 6])
    it(`uses the new controller's ${xp} XP when remaking stolen-spell choices`, () => {
      const game = setup(
        { xp: 6, hand: [skyward], board: [{ cardId: unit, location: "battlefield:0" }] },
        { xp, hand: [reversal], board: [{ cardId: small, location: "battlefield:1" }] },
      );
      const enemy = game.id("p2", small, "board"),
        newEnemy = game.id("p1", unit, "board"),
        spell = game.id("p1", skyward);
      start(game, enemy, [enemy]);
      cast(game, reversal, [[spell]], "p2");
      expect(game.state.prompt).toMatchObject({ type: "spellChoices", player: "p2" });
      game.playerTwo.remakeChoices([[newEnemy], xp >= 6 ? [newEnemy] : []], {
        destinations: ["p1:base"],
      });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(newEnemy)).toMatchObject({ location: "p1:base", stunned: xp >= 6 });
    });
});
