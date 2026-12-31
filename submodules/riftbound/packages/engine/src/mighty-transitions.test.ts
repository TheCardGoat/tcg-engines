import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, findSuggestedAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const fiora = "sfd-180-221",
  legend = "sfd-205-221",
  strength = "sfd-034-221",
  frigid = "sfd-066-221",
  unit = "ogn-219-298",
  blade = "sfd-095-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}, fields = ["ogn-278-298", "ogn-297-298"]) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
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

function fixture(hand: string[] = [], extra: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup({ hand, ...extra, board: [{ cardId: fiora }, ...(extra.board ?? [])] }, p2);
}
function triggers(game: RiftboundTestEngine) {
  return game.state.events.filter((event) => event.type === "becameMighty");
}
function payTrigger(game: RiftboundTestEngine, payCost = true, player: PlayerId = "p1") {
  expect(game.state.prompt).toMatchObject({ type: "targets", player });
  game.asPlayer(player).chooseTargets([], { payCost });
}
function equip(game: RiftboundTestEngine, target: string) {
  game.playerOne.power(runes.body);
  game.playerOne.activate(game.id("p1", blade), 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
describe("Mighty transitions, Fiora, Worthy, and Grand Duelist", () => {
  it("a buff from four to five triggers Fiora and readies the same unit after paying Order", () => {
    const game = fixture([], { legend: "ogn-257-298", board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", unit, "board");
    game.playerOne.energy(1);
    game.playerOne.activate(game.id("p1", "ogn-257-298"), 0, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(
      game.state.events.filter((event) => event.type === "mightChanged" && event.card === id),
    ).toEqual([expect.objectContaining({ amount: 1, player: "p1" })]);
    expect(triggers(game)).toHaveLength(1);
    expect(game.card(id).ready).toBe(false);
    game.playerOne.power(runes.order);
    payTrigger(game);
    expect(game.card(id).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.power.order).toBe(0);
  });
  it("Fiora can trigger for herself and wrong-domain payment is rejected atomically", () => {
    const game = setup({
      hand: [strength],
      board: [
        { cardId: fiora, ready: false },
        ...Array.from({ length: 8 }, () => ({ cardId: runes.body })),
        { cardId: runes.order },
      ],
    });
    const id = game.id("p1", fiora);
    play(game, strength, [[id]]);
    game.playerOne.power(runes.body);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.order);
    payTrigger(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.power.body).toBe(1);
  });
  it("already-Mighty units do not trigger again from further increases", () => {
    const game = fixture([strength], { board: [{ cardId: unit, buff: 1, ready: false }] });
    play(game, strength, [[game.id("p1", unit, "board")]]);
    expect(triggers(game)).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("tracks a drop below five and a second crossing, without a once-per-turn limit", () => {
    const game = fixture([strength, frigid, strength]);
    const id = game.id("p1", fiora);
    play(game, strength, [[id]]);
    payTrigger(game, false);
    game.settle({ triggerOrder: "listed" });
    play(game, frigid, [[id]]);
    expect(game.state.prompt).toBeUndefined();
    play(game, strength, [[id]]);
    expect(triggers(game)).toHaveLength(2);
    payTrigger(game, false);
  });
  it("does not require the unit to remain Mighty when the ready ability resolves", () => {
    const game = setup({ hand: [strength, frigid], board: [{ cardId: fiora, ready: false }] });
    const id = game.id("p1", fiora);
    play(game, strength, [[id]]);
    game.playerOne.power(runes.order);
    game.playerOne.energy(2);
    payTrigger(game);
    game.playerOne.play(game.id("p1", frigid), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(3);
    expect(game.card(id).ready).toBe(true);
  });
  it("keeps an accepted trigger if Fiora leaves in response", () => {
    const retreat = "ogn-104-298",
      game = fixture([strength, retreat], { board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", unit, "board");
    play(game, strength, [[id]]);
    game.playerOne.power(runes.order);
    game.playerOne.energy(1);
    payTrigger(game);
    game.playerOne.play(game.id("p1", retreat), { targets: [[game.id("p1", fiora)]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    expect(game.card(game.id("p1", fiora)).zone).toBe("hand");
  });
  it("does not ready a subject that left the board in response", () => {
    const retreat = "ogn-104-298",
      game = fixture([strength, retreat], { board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", unit, "board");
    play(game, strength, [[id]]);
    game.playerOne.power(runes.order);
    game.playerOne.energy(1);
    payTrigger(game);
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "readied" && e.card === id)).toHaveLength(0);
  });
  it("playing an already-Mighty unit does not count as becoming Mighty", () => {
    const big = "ogn-088-298",
      game = fixture([big]);
    play(game, big);
    expect(triggers(game)).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("an entering aura makes an existing unit Mighty but entry itself does not trigger", () => {
    const darius = "ogn-243-298",
      game = fixture([darius], { board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", unit, "board");
    play(game, darius);
    expect(triggers(game).map((e) => e.card)).toEqual([id]);
    payTrigger(game, false);
    game.settle({ triggerOrder: "listed" });
  });
  it("equipment can cause a transition, and detaching then reattaching can cause another", () => {
    const angle = "sfd-011-221",
      game = fixture([angle], { board: [{ cardId: blade }] });
    const id = game.id("p1", fiora),
      gear = game.id("p1", blade);
    equip(game, id);
    payTrigger(game, false);
    game.settle({ triggerOrder: "listed" });
    const cost = getGameplayCard(angle).cost;
    game.playerOne.energy(cost.energy);
    game.playerOne.play(game.id("p1", angle), { targets: [[id], [gear]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo).toBeUndefined();
    equip(game, id);
    expect(triggers(game).filter((e) => e.card === id)).toHaveLength(2);
    payTrigger(game, false);
  });
  it("movement into a battlefield's Might aura triggers before the staged showdown", () => {
    const game = setup({ board: [{ cardId: fiora }, { cardId: unit }] }, {}, [
      "ogn-294-298",
      "ogn-297-298",
    ]);
    const id = game.id("p1", unit, "board");
    game.playerOne.move([id], "battlefield:0");
    expect(triggers(game).map((e) => e.card)).toEqual([id]);
    expect(game.state.showdown).toBeUndefined();
    payTrigger(game, false);
  });
  it("starting combat checks Assault even without a Might-modifying spell", () => {
    const breacher = "sfd-029-221",
      game = fixture(
        [],
        { board: [{ cardId: breacher, buff: 1 }] },
        { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      );
    const id = game.id("p1", breacher);
    expect(game.might(id)).toBe(4);
    game.playerOne.move([id], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(true);
    expect(triggers(game).map((e) => e.card)).toEqual([id]);
    payTrigger(game, false);
  });
  it("expiry of a negative modifier can make a surviving unit Mighty again", () => {
    const game = fixture([frigid], { board: [{ cardId: unit, buff: 1 }] });
    const id = game.id("p1", unit, "board");
    play(game, frigid, [[id]]);
    expect(game.might(id)).toBe(3);
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.endTurn();
    expect(triggers(game).map((e) => e.card)).toEqual([id]);
    expect(game.state.phase).toBe("end");
    payTrigger(game, false);
  });
  it("a second Power paid makes Sivir Mighty before the paid spell resolves", () => {
    const sivir = "sfd-143-221",
      bellows = "sfd-080-221",
      game = fixture([bellows], { board: [{ cardId: sivir }] });
    game.playerOne.energy(2);
    game.playerOne.power(runes.mind, 2);
    game.playerOne.play(game.id("p1", bellows), { repeat: [0], targets: [[], []] });
    expect(triggers(game).map((e) => e.card)).toEqual([game.id("p1", sivir)]);
    expect(game.state.chain).toHaveLength(1);
    payTrigger(game, false);
  });
  it("score-dependent Might changes trigger after a conquer point", () => {
    const draven = "ogn-028-298",
      game = fixture([], { points: 1, board: [{ cardId: draven }] });
    const id = game.id("p1", draven);
    game.playerOne.move([id], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(2);
    expect(triggers(game).map((e) => e.card)).toEqual([id]);
    payTrigger(game, false);
  });
  it("Fiora responds to controlled enemy-owned units, but not enemy-controlled units", () => {
    const game = fixture(
      [strength, strength],
      { board: [{ cardId: unit, owner: "p2" }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board");
    play(game, strength, [[friendly]]);
    expect(game.state.prompt?.type).toBe("targets");
    payTrigger(game, false);
    game.settle({ triggerOrder: "listed" });
    play(game, strength, [[game.id("p2", unit, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(triggers(game)).toHaveLength(2);
  });
  it("Grand Duelist may exhaust to channel one rune exhausted", () => {
    const game = setup({
      legend,
      hand: [strength],
      runeDeck: [runes.order],
      board: [{ cardId: unit }],
    });
    play(game, strength, [[game.id("p1", unit, "board")]]);
    const rune = game.id("p1", runes.order, "runeDeck"),
      source = game.id("p1", legend);
    payTrigger(game);
    expect(game.card(source).ready).toBe(false);
    expect(game.card(rune).zone).toBe("runeDeck");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(rune)).toMatchObject({ zone: "board", ready: false });
  });
  it("simultaneous crossings queue separate offers; declining the first preserves the legend", () => {
    const stratagem = "ogn-233-298",
      game = setup({
        legend,
        hand: [stratagem],
        runeDeck: [runes.order, runes.order],
        board: [{ cardId: unit }, { cardId: unit }],
      });
    play(game, stratagem);
    expect(triggers(game)).toHaveLength(2);
    payTrigger(game, false);
    expect(game.card(game.id("p1", legend)).ready).toBe(true);
    payTrigger(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.runeDeck).toHaveLength(4);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
  });
  it("one legend cannot pay two simultaneous triggers without being readied", () => {
    const stratagem = "ogn-233-298",
      game = setup({
        legend,
        hand: [stratagem],
        runeDeck: [runes.order, runes.order],
        board: [{ cardId: unit }, { cardId: unit }],
      });
    play(game, stratagem);
    payTrigger(game);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    payTrigger(game, false);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.runeDeck).toHaveLength(4);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
  });
  it("serialized trigger payment resumes without generating duplicate transitions", () => {
    const game = fixture([strength], { board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", unit, "board");
    play(game, strength, [[id]]);
    game.playerOne.power(runes.order);
    const state = JSON.parse(JSON.stringify(game.state));
    const action = findSuggestedAction(
      state,
      "p1",
      (a) => a.type === "chooseTargets" && a.payCost !== false,
    );
    if (!action) throw new Error("Missing affordable trigger");
    const result = applyAction(state, "p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.state.events.filter((e) => e.type === "becameMighty")).toHaveLength(1);
  });
  it("observes intermediate crossings between two executions of the same spell", () => {
    const swap = "sfd-145-221",
      portal = "sfd-078-221",
      big = "ogn-088-298";
    const game = fixture([swap], {
      board: [
        { cardId: portal },
        { cardId: unit, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
      ],
    });
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", portal), 0);
    game.settle({ triggerOrder: "listed" });
    const cost = getGameplayCard(swap).cost;
    game.playerOne.energy(2 * cost.energy);
    if (cost.power) game.playerOne.power(runes[cost.domains[0]], 2 * cost.power);
    const smallId = game.id("p1", unit, "board"),
      bigId = game.id("p1", big);
    game.playerOne.play(game.id("p1", swap), {
      repeat: [0],
      targets: [[smallId], [bigId], [smallId], [bigId]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(smallId)).toBe(4);
    expect(game.might(bigId)).toBe(8);
    expect(triggers(game).map((e) => e.card)).toEqual([smallId, bigId]);
    payTrigger(game, false);
    payTrigger(game, false);
  });
  it("an aura active on entry does not turn the new object's initial Might into a transition", () => {
    const darius = "ogn-243-298",
      game = fixture([unit], { board: [{ cardId: darius }] });
    play(game, unit);
    const id = game.id("p1", unit, "board");
    expect(game.might(id)).toBe(5);
    expect(triggers(game)).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("Fiora and her legend trigger independently for the same crossing", () => {
    const game = fixture([strength], {
      legend,
      runeDeck: [runes.calm],
      board: [{ cardId: unit, ready: false }],
    });
    const id = game.id("p1", unit, "board");
    play(game, strength, [[id]]);
    game.playerOne.power(runes.order);
    payTrigger(game);
    payTrigger(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    expect(game.card(game.id("p1", legend)).ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
    expect(triggers(game)).toHaveLength(1);
  });
  it("Grand Duelist with no remaining runes does not draw or invent a rune", () => {
    const game = setup({ legend, hand: [strength], board: [{ cardId: unit }] });
    play(game, strength, [[game.id("p1", unit, "board")]]);
    payTrigger(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", legend)).ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "channel" || e.type === "draw")).toHaveLength(
      0,
    );
  });
});
