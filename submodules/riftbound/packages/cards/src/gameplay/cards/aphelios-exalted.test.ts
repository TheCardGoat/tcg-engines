import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const aphelios = "sfd-049-221",
  gear = "sfd-095-221",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  angle = "sfd-011-221";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(6);
  return new RiftboundTestEngine(
    {
      p1: {
        runeDeck: [runes.calm, runes.mind, runes.body],
        ...p1,
        board: [
          ...resources(),
          { cardId: aphelios },
          ...Array.from({ length: 5 }, () => ({ cardId: gear })),
          ...(p1.board ?? []),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function equip(
  game: RiftboundTestEngine,
  target = game.id("p1", aphelios, "board"),
  equipment?: string,
) {
  const card = equipment ?? game.ids("p1", gear, "board").find((id) => !game.card(id).attachedTo)!;
  game.playerOne.power(runes.body);
  game.playerOne.activate(card, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
  return card;
}
function choose(
  game: RiftboundTestEngine,
  mode: number,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets(targets, { modes: [mode] });
  game.settle({ triggerOrder: "listed" });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function runeTargets(game: RiftboundTestEngine) {
  return game.ids("p1", runes.fury, "board").slice(0, 2);
}
describe("Aphelios, Exalted's attachment modes", () => {
  it.each(["sfd-224-221", "sfd-224-star-221", "rad-179-167"])(
    "channels a rune after Equipment is attached to printing %s",
    (id) => {
      const game = setup({ board: [{ cardId: id }] });
      const target = game.id("p1", id, "board");
      const top = game.state.players.p1.runeDeck[0];
      equip(game, target);
      choose(game, 1);
      expect(game.state.cards[top]).toMatchObject({ zone: "board", ready: false });
      expect(game.state.players.p1.runeDeck).not.toContain(top);
    },
  );
  it("chooses two runes before responses and readies only those targets", () => {
    const game = setup();
    game.playerOne.energy(3);
    const targets = runeTargets(game),
      third = game.ids("p1", runes.fury, "board")[2];
    equip(game);
    game.playerOne.chooseTargets([targets], { modes: [0] });
    expect(targets.map((id) => game.card(id).ready)).toEqual([false, false]);
    expect(game.state.chain.at(-1)?.targets[0].map((ref) => ref.id)).toEqual(targets);
    game.settle({ triggerOrder: "listed" });
    expect(targets.map((id) => game.card(id).ready)).toEqual([true, true]);
    expect(game.card(third).ready).toBe(false);
  });
  it("channels the top rune exhausted without targeting it", () => {
    const game = setup(),
      top = game.playerOne.state.runeDeck[0];
    equip(game);
    choose(game, 1);
    expect(game.card(top)).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.runeDeck).not.toContain(top);
  });
  it.each(["self", "other"])("can buff %s and only a friendly unit", (which) => {
    const game = setup({ board: [{ cardId: unit }] }, { board: [{ cardId: unit }] });
    equip(game);
    const target = game.id("p1", which === "self" ? aphelios : unit, "board");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      modes: [2],
      targets: [[game.id("p2", unit, "board")]],
    });
    choose(game, 2, [[target]]);
    expect(game.card(target).buff).toBe(1);
  });
  it("requires exactly two distinct rune targets for the ready mode", () => {
    const game = setup();
    equip(game);
    const targets = runeTargets(game);
    for (const choices of [
      [],
      [targets[0]],
      [targets[0], targets[0]],
      [targets[0], game.id("p1", aphelios, "board")],
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", modes: [0], targets: [choices] });
    choose(game, 0, [targets]);
  });
  it("does not silently restrict the ready mode to its controller's runes", () => {
    const game = setup(),
      targets = game.ids("p2", runes.fury, "board").slice(0, 2);
    equip(game);
    choose(game, 0, [targets]);
    expect(game.state.chosenTriggerModes?.at(-1)?.modes).toEqual([0]);
  });
  it("permits each mode once, rejects repeats, then removes a fourth unfinalizable trigger", () => {
    const game = setup();
    equip(game);
    choose(game, 0, [runeTargets(game)]);
    equip(game);
    const before = JSON.stringify(game.state);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      modes: [0],
      targets: [runeTargets(game)],
    });
    expect(JSON.stringify(game.state)).toBe(before);
    choose(game, 1);
    equip(game);
    choose(game, 2, [[game.id("p1", aphelios, "board")]]);
    equip(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.chosenTriggerModes?.flatMap((entry) => entry.modes)).toEqual([0, 1, 2]);
  });
  it("cannot decline the mandatory trigger or consume a mode through a failed finalization", () => {
    const game = setup();
    equip(game);
    for (const action of [
      { type: "chooseTargets" as const, modes: [1], targets: [], payCost: false },
      { type: "chooseTargets" as const, modes: [2], targets: [] },
      { type: "chooseTargets" as const, modes: [3], targets: [] },
      { type: "chooseTargets" as const, modes: [1, 2], targets: [] },
    ])
      game.playerOne.expectFailure(action);
    expect(game.state.chosenTriggerModes ?? []).toEqual([]);
    choose(game, 1);
  });
  it("consumes channel mode even if the Rune Deck is empty", () => {
    const game = setup({ runeDeck: [] });
    equip(game);
    choose(game, 1);
    equip(game);
    game.playerOne.expectFailure({ type: "chooseTargets", modes: [1], targets: [] });
    choose(game, 2, [[game.id("p1", aphelios, "board")]]);
  });
  it("keeps separate Aphelios copies' choices independent", () => {
    const game = setup({ board: [{ cardId: aphelios }] }),
      sources = game.ids("p1", aphelios, "board");
    equip(game, sources[0]);
    choose(game, 1);
    equip(game, sources[1]);
    choose(game, 1);
    expect(game.state.chosenTriggerModes?.map((entry) => entry.source.id)).toEqual(sources);
  });
  it("does not trigger when an Equipment is attached to a different unit", () => {
    const game = setup({ board: [{ cardId: unit }] });
    equip(game, game.id("p1", unit, "board"));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chosenTriggerModes ?? []).toEqual([]);
  });
  it("replaying Aphelios starts a fresh ability incarnation", () => {
    const game = setup({ hand: [retreat] }),
      source = game.id("p1", aphelios, "board");
    equip(game);
    choose(game, 1);
    const version = game.card(source).version;
    cast(game, retreat, [[source]]);
    cast(game, aphelios);
    equip(game);
    choose(game, 1);
    expect(game.card(source).version).toBeGreaterThan(version);
    expect(game.state.chosenTriggerModes?.filter((entry) => entry.modes.includes(1))).toHaveLength(
      2,
    );
  });
  it("resets modes at the start of a new turn", () => {
    const game = setup();
    equip(game);
    choose(game, 1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.chosenTriggerModes).toEqual([]);
    equip(game);
    choose(game, 1);
  });
  it("a finalized channel ability resolves after Aphelios returns to hand", () => {
    const game = setup({ hand: [retreat] }),
      source = game.id("p1", aphelios, "board"),
      top = game.playerOne.state.runeDeck[0];
    equip(game);
    game.playerOne.chooseTargets([], { modes: [1] });
    cast(game, retreat, [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(top)).toMatchObject({ zone: "board", ready: false });
  });
  it("removing a chosen rune in response does not redirect the ready effect", () => {
    const game = setup(),
      targets = runeTargets(game);
    game.playerOne.energy(3);
    equip(game);
    game.playerOne.chooseTargets([targets], { modes: [0] });
    game.playerOne.rune(targets[0], "power");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(targets[0]).zone).toBe("runeDeck");
    expect(game.card(targets[1]).ready).toBe(true);
    expect(game.card(game.ids("p1", runes.fury, "board")[1]).ready).toBe(false);
  });
  it("reattaching the same gear permits another remaining mode, but not a used one", () => {
    const game = setup({ hand: [angle] }),
      source = game.id("p1", aphelios, "board"),
      attached = equip(game);
    choose(game, 1);
    cast(game, angle, [[source], [attached]]);
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    equip(game, source, attached);
    game.playerOne.expectFailure({ type: "chooseTargets", modes: [1], targets: [] });
    choose(game, 2, [[source]]);
  });
  it("does not trigger for a redundant attach instruction", () => {
    const game = setup({ hand: [angle] }),
      source = game.id("p1", aphelios, "board"),
      attached = equip(game);
    choose(game, 1);
    cast(game, angle, [[source], [attached]]);
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chosenTriggerModes).toHaveLength(1);
  });
  it("filters used modes from legal suggestions and preserves the restriction through serialization", () => {
    const game = setup();
    equip(game);
    choose(game, 0, [runeTargets(game)]);
    equip(game);
    const next = [...suggestedActions(game.state, "p1")].filter(
      (action) => action.type === "chooseTargets",
    );
    expect(next.length).toBeGreaterThan(0);
    expect(
      next.every((action) => action.type === "chooseTargets" && !action.modes?.includes(0)),
    ).toBe(true);
    const state = JSON.parse(JSON.stringify(game.state));
    expect(
      applyAction(state, "p1", { type: "chooseTargets", modes: [0], targets: [runeTargets(game)] })
        .ok,
    ).toBe(false);
    const action = { type: "chooseTargets" as const, modes: [1], targets: [] };
    const result = applyAction(state, "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(projectGame(game.state, "p2").chosenTriggerModes).toHaveLength(2);
  });
  it("does not trigger when an opponent attaches Equipment to Aphelios", () => {
    const game = setup({}, { hand: [angle] }),
      source = game.id("p1", aphelios, "board"),
      equipment = game.id("p1", gear, "board");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, angle, [[source], [equipment]], "p2");
    game.playerTwo.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(equipment).attachedTo?.id).toBe(source);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chosenTriggerModes ?? []).toEqual([]);
  });
  it("consumes the buff mode when the chosen friendly unit already has a buff", () => {
    const game = setup({ board: [{ cardId: unit, buff: 1 }] }),
      target = game.id("p1", unit, "board");
    equip(game);
    choose(game, 2, [[target]]);
    expect(game.card(target).buff).toBe(1);
    equip(game);
    game.playerOne.expectFailure({ type: "chooseTargets", modes: [2], targets: [[target]] });
    choose(game, 1);
  });
  it("cannot select the two-rune mode when fewer than two runes are on the board", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: aphelios }, { cardId: gear }, { cardId: runes.body }] },
    });
    equip(game);
    game.playerOne.expectFailure({ type: "chooseTargets", modes: [0], targets: [[]] });
    choose(game, 1);
    expect(game.state.prompt).toBeUndefined();
  });
  it("shares the mode limit across two attachment triggers pending from the same repeated spell", () => {
    const portal = "sfd-078-221";
    const game = setup({ hand: [angle], board: [{ cardId: portal }] }),
      source = game.id("p1", aphelios, "board");
    const [first, second] = game.ids("p1", gear, "board");
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", angle, "hand"), {
      repeat: [0],
      targets: [[source], [first], [source], [second]],
    });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.triggers).toHaveLength(2);
    choose(game, 1);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", modes: [1], targets: [] });
    choose(game, 2, [[source]]);
    expect(game.card(source).buff).toBe(1);
    expect(game.state.chosenTriggerModes?.flatMap((entry) => entry.modes)).toEqual([1, 2]);
  });
});
