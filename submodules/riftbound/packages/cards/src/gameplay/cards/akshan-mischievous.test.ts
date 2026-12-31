import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const akshan = "sfd-109-221",
  blade = "sfd-095-221",
  gold = "sfd-t03",
  retreat = "ogn-104-298",
  unit = "ogn-219-298",
  vengeance = "ogn-229-298";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function fixture(hand: string[] = [], p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup(
    { ...p1, hand: [akshan, ...hand] },
    { board: [{ cardId: blade, ready: false }], ...p2 },
  );
}
function begin(game: RiftboundTestEngine, payAdditional = true, player: PlayerId = "p1") {
  game.asPlayer(player).energy(4);
  if (payAdditional) game.asPlayer(player).power(runes.body, 2);
  const id = game.id(player, akshan, "hand");
  game.asPlayer(player).play(id, { payAdditional });
  game.settle({ triggerOrder: "listed" });
  return id;
}
function chooseTheft(game: RiftboundTestEngine, gear: string, player: PlayerId = "p1") {
  while (
    game.state.prompt?.type === "targets" &&
    game.state.prompt.trigger.ability.effects.some((e) => e.type === "weaponmaster")
  ) {
    game.asPlayer(player).chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([[gear]]);
}
function take(game: RiftboundTestEngine, gear = game.id("p2", blade), player: PlayerId = "p1") {
  const source = begin(game, true, player);
  chooseTheft(game, gear, player);
  game.settle({ triggerOrder: "listed" });
  return source;
}
function equip(game: RiftboundTestEngine, gear: string, unit: string, player: PlayerId) {
  game.asPlayer(player).power(runes.body);
  game.asPlayer(player).activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function close(game: RiftboundTestEngine) {
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.showdown).toBeUndefined();
}
describe("Akshan, Mischievous and source-bound control", () => {
  it("moves an unattached enemy Equipment, takes control, then attaches without changing its incarnation", () => {
    const game = fixture(),
      gear = game.id("p2", blade),
      before = game.card(gear);
    const source = take(game);
    expect(game.card(gear)).toMatchObject({
      owner: "p2",
      controller: "p1",
      version: before.version,
      ready: false,
      location: "p1:base",
      attachedTo: { id: source },
    });
    expect(game.card(source).ready).toBe(false);
    expect(game.might(source)).toBe(6);
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === gear)).toHaveLength(1);
    expect(game.playerOne.state.power.body).toBe(0);
    expect(game.card(gear).controlEffects).toEqual([
      expect.objectContaining({
        untilSourceLeaves: { id: source, version: game.card(source).version },
      }),
    ]);
  });
  it("takes non-Equipment gear without attaching it or changing readiness", () => {
    const game = fixture([], {}, { board: [{ cardId: gold, ready: false }] }),
      gear = game.id("p2", gold);
    take(game, gear);
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      owner: "p2",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(gear).attachedTo).toBeUndefined();
  });
  it("skipping the additional cost does not grant a theft trigger", () => {
    const game = fixture(),
      gear = game.id("p2", blade);
    begin(game, false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(gear).controller).toBe("p2");
  });
  it("requires two Body Power and rejects wrong-domain payments atomically", () => {
    const game = fixture();
    game.playerOne.energy(4);
    game.playerOne.power(runes.mind, 2);
    const action = { type: "play" as const, card: game.id("p1", akshan), payAdditional: true },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.body, 2);
    game.act("p1", action);
    expect(game.playerOne.state.power.body).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(2);
  });
  it("a zero-cost additional payment from two Ezreals still enables the theft", () => {
    const ezreal = "sfd-149-221",
      game = fixture([], { board: [{ cardId: ezreal }, { cardId: ezreal }] });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", akshan), { payAdditional: true, optionalCostPower: [2] });
    game.settle({ triggerOrder: "listed" });
    const gear = game.id("p2", blade);
    chooseTheft(game, gear);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).controller).toBe("p1");
    expect(game.playerOne.state.power.body ?? 0).toBe(0);
  });
  it("retains the independent optional Weaponmaster trigger", () => {
    const game = fixture([], { board: [{ cardId: blade }] });
    const source = begin(game, false),
      gear = game.id("p1", blade);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[gear]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("equipPayment");
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(source);
    expect(game.playerOne.state.power.body ?? 0).toBe(0);
  });
  it("only chooses enemy gear, not friendly gear, units, runes, or cards in hand", () => {
    const game = fixture(
      [],
      { board: [{ cardId: gold }] },
      { hand: [blade], board: [{ cardId: blade }, { cardId: unit }] },
    );
    begin(game);
    const before = game.state;
    for (const id of [
      game.id("p1", gold),
      game.id("p2", unit, "board"),
      game.id("p2", runes.body),
      game.id("p2", blade, "hand"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    expect(game.state).toEqual(before);
  });
  it("does not gain control even momentarily when Akshan leaves before resolution", () => {
    const game = fixture([retreat]),
      gear = game.id("p2", blade),
      source = begin(game);
    chooseTheft(game, gear);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat), { targets: [[source]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear)).toMatchObject({ controller: "p2", location: "p2:base" });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(
      game.state.events.filter((e) => e.type === "controlChanged" && e.card === gear),
    ).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === gear)).toHaveLength(1);
  });
  it("ends control immediately after Akshan leaves, without a separate release trigger", () => {
    const game = fixture([retreat]),
      gear = game.id("p2", blade),
      source = take(game);
    play(game, retreat, [[source]]);
    expect(game.card(gear)).toMatchObject({
      controller: "p2",
      location: "p2:base",
      ready: false,
    });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(gear).controlEffects).toHaveLength(0);
    expect(game.state.delayedTriggers ?? []).toHaveLength(0);
    expect(game.state.chain).toHaveLength(0);
  });
  it("returning and replaying Akshan does not revive an expired theft effect", () => {
    const game = fixture([retreat]),
      gear = game.id("p2", blade),
      source = take(game);
    play(game, retreat, [[source]]);
    begin(game, false);
    expect(game.card(gear).controller).toBe("p2");
    expect(game.card(gear).controlEffects).toHaveLength(0);
  });
  it("a targeted Gold sacrificed in response cannot be stolen", () => {
    const game = fixture([], {}, { board: [{ cardId: gold }] }),
      gear = game.id("p2", gold);
    begin(game);
    chooseTheft(game, gear);
    game.pass();
    game.playerTwo.activate(gear, 0, { costs: [[gear]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("removed");
    expect(
      game.state.events.filter((e) => e.type === "controlChanged" && e.card === gear),
    ).toHaveLength(0);
  });
  it("steals attached Equipment by reattaching it, without independently moving it", () => {
    const game = fixture([], {}, { board: [{ cardId: blade }, { cardId: unit }] });
    const gear = game.id("p2", blade),
      host = game.id("p2", unit, "board");
    game.playerOne.endTurn();
    equip(game, gear, host, "p2");
    game.playerTwo.endTurn();
    expect(game.might(host)).toBe(6);
    const source = take(game, gear);
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      attachedTo: { id: source },
      location: "p1:base",
    });
    expect(game.might(host)).toBe(4);
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === gear)).toHaveLength(0);
  });
  it("attached gear stays on its old unit when Akshan leaves before his play effect", () => {
    const game = fixture([retreat], {}, { board: [{ cardId: blade }, { cardId: unit }] });
    const gear = game.id("p2", blade),
      host = game.id("p2", unit, "board");
    game.playerOne.endTurn();
    equip(game, gear, host, "p2");
    game.playerTwo.endTurn();
    const source = begin(game);
    chooseTheft(game, gear);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat), { targets: [[source]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear)).toMatchObject({
      controller: "p2",
      attachedTo: { id: host },
      location: "p2:base",
    });
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === gear)).toHaveLength(0);
  });
  it("retains the theft across turns and normal movement of Akshan", () => {
    const wallop = "ogn-146-298",
      game = fixture([wallop]),
      gear = game.id("p2", blade),
      source = take(game);
    play(game, wallop, [[source]]);
    game.playerOne.move([source], "battlefield:0");
    close(game);
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      location: "battlefield:0",
      attachedTo: { id: source },
    });
    game.playerOne.endTurn();
    expect(game.card(gear).controller).toBe("p1");
  });
  it("changing Akshan's controller does not change the controller of his stolen gear", () => {
    const wallop = "ogn-146-298",
      takeover = "sfd-202-221";
    const game = fixture([wallop], {}, { hand: [takeover, retreat], board: [{ cardId: blade }] });
    const gear = game.id("p2", blade),
      source = take(game);
    play(game, wallop, [[source]]);
    game.playerOne.move([source], "battlefield:0");
    close(game);
    game.playerOne.endTurn();
    play(game, takeover, [[source]], "p2");
    close(game);
    expect(game.card(source).controller).toBe("p2");
    expect(game.card(gear).controller).toBe("p1");
    play(game, retreat, [[source]], "p2");
    expect(game.card(gear).controller).toBe("p2");
  });
  for (const first of ["older", "newer"] as const)
    it(`removes only the expired control effect when the ${first} Akshan leaves first`, () => {
      const game = fixture(
        [],
        {},
        { hand: [akshan, retreat, vengeance], board: [{ cardId: blade }] },
      );
      const gear = game.id("p2", blade),
        older = take(game);
      game.playerOne.endTurn();
      const newer = take(game, gear, "p2");
      expect(game.card(gear).controlEffects).toHaveLength(2);
      if (first === "older") {
        play(game, vengeance, [[older]], "p2");
        expect(game.card(gear)).toMatchObject({
          controller: "p2",
          attachedTo: { id: newer },
        });
        play(game, retreat, [[newer]], "p2");
      } else {
        play(game, retreat, [[newer]], "p2");
        expect(game.card(gear)).toMatchObject({ controller: "p1", location: "p1:base" });
        expect(game.card(gear).controlEffects).toHaveLength(1);
        play(game, vengeance, [[older]], "p2");
      }
      expect(game.card(gear)).toMatchObject({ controller: "p2", location: "p2:base" });
      expect(game.card(gear).controlEffects).toHaveLength(0);
    });
  it("returning the stolen gear to hand clears the old control link", () => {
    const recall = "sfd-135-221",
      game = fixture([recall, retreat]),
      gear = game.id("p2", blade),
      source = take(game);
    play(game, recall, [[gear]]);
    expect(game.card(gear)).toMatchObject({ zone: "hand", owner: "p2", controller: "p2" });
    expect(game.card(gear).controlEffects).toHaveLength(0);
    play(game, retreat, [[source]]);
    game.playerOne.endTurn();
    play(game, blade, [], "p2");
    expect(game.card(gear)).toMatchObject({ zone: "board", controller: "p2" });
  });
  it("control can return while gear stays attached to another friendly unit", () => {
    const angle = "sfd-011-221",
      game = fixture([angle, retreat], { board: [{ cardId: unit }] });
    const gear = game.id("p2", blade),
      source = take(game),
      host = game.id("p1", unit, "board");
    play(game, angle, [[host], [gear]]);
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    play(game, retreat, [[source]]);
    expect(game.card(gear)).toMatchObject({
      controller: "p2",
      attachedTo: { id: host },
      location: "p1:base",
    });
    expect(game.might(host)).toBe(6);
  });
  it("serializes the control duration and restores control after a resumed departure", () => {
    const game = fixture([retreat]),
      gear = game.id("p2", blade),
      source = take(game);
    game.playerOne.energy(1);
    let state = JSON.parse(JSON.stringify(game.state));
    const action = { type: "play" as const, card: game.id("p1", retreat), targets: [[source]] };
    expect([...suggestedActions(state, "p1")]).toContainEqual(expect.objectContaining(action));
    const first = applyAction(state, "p1", action);
    if (!first.ok) throw new Error(first.error);
    state = first.state;
    for (let i = 0; i < 20 && state.chain.length; i++) {
      const result = applyAction(JSON.parse(JSON.stringify(state)), state.priority, {
        type: "pass",
      });
      if (!result.ok) throw new Error(result.error);
      state = result.state;
    }
    expect(state.cards[gear]).toMatchObject({ controller: "p2", location: "p2:base" });
    expect(state.cards[gear].controlEffects).toHaveLength(0);
  });
  it("restores the previous controller even when that player is not the gear's owner", () => {
    const game = fixture([retreat], {}, { board: [{ cardId: blade, owner: "p1" }] });
    const gear = game.id("p2", blade),
      source = take(game, gear);
    play(game, retreat, [[source]]);
    expect(game.card(gear)).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "p2:base",
    });
  });
  it("the new controller can sacrifice stolen Gold for their own resources", () => {
    const game = fixture([], {}, { board: [{ cardId: gold }] }),
      gear = game.id("p2", gold);
    take(game, gear);
    game.playerOne.activate(gear, 0, { costs: [[gear]] });
    expect(game.card(gear)).toMatchObject({ owner: "p2", zone: "removed" });
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.playerTwo.state.power.universal ?? 0).toBe(0);
  });
});
