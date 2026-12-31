import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  keyword,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const rumble = "sfd-026-221",
  unit = "ogn-219-298",
  mech = "ogn-088-298",
  cheap = "ogn-016-298";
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
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function fixture(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup({ board: [{ cardId: rumble }, { cardId: unit }], trash: [mech], ...p1 }, p2);
}
function conquer(game: RiftboundTestEngine, source = game.id("p1", rumble)) {
  game.playerOne.move([source], "battlefield:0");
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}
function mechInTrash(game: RiftboundTestEngine) {
  const id = game.playerOne.state.trash.find((id) => {
    const card = getGameplayCard(game.card(id).cardId);
    return card.kind === "unit" && card.tags.includes("Mech");
  });
  if (!id) throw new Error("Expected a Mech target in trash");
  return id;
}
function pay(game: RiftboundTestEngine, id = game.id("p1", unit, "board")) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[mechInTrash(game)]], { costs: [[id]] });
  game.settle({ triggerOrder: "listed" });
}
function select(game: RiftboundTestEngine, id = game.state.pendingPlays?.[0]?.card) {
  expect(game.state.prompt?.type).toBe("finalizePlay");
  if (!id) throw new Error("Expected a pending Mech play");
  return id;
}
function replay(game: RiftboundTestEngine, id: string, energy = 0, power?: keyof typeof runes) {
  if (energy) game.playerOne.energy(energy);
  if (power) game.playerOne.power(runes[power]);
  game.playerOne.play(id);
  game.settle({ triggerOrder: "listed" });
}
describe("Rumble, Hotheaded", () => {
  it("recycles another friendly unit as a cost and discounts the selected Mech's Energy", () => {
    const game = fixture(),
      sacrifice = game.id("p1", unit),
      id = game.id("p1", mech, "trash");
    conquer(game);
    game.playerOne.chooseTargets([[mechInTrash(game)]], { costs: [[sacrifice]] });
    expect(game.card(sacrifice).zone).toBe("deck");
    expect(game.card(id).zone).toBe("trash");
    expect(game.state.chain.at(-1)?.paidMight).toEqual({ recycled: 4 });
    game.settle({ triggerOrder: "listed" });
    select(game, id);
    expect(game.state.pendingPlays![0].energyDiscount).toBe(4);
    game.playerOne.energy(2);
    game.playerOne.expectFailure({ type: "play", card: id });
    replay(game, id, 1);
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.some((e) => e.type === "death" && e.card === sacrifice)).toBe(false);
  });
  it("can play at a controlled battlefield", () => {
    const game = fixture();
    conquer(game);
    pay(game);
    const id = select(game);
    game.playerOne.energy(3);
    game.playerOne.play(id, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).location).toBe("battlefield:0");
  });
  it("rejects self, enemy units, gear, and trash as the recycle cost", () => {
    const gear = "sfd-095-221";
    const game = fixture(
      { board: [{ cardId: rumble }, { cardId: unit }, { cardId: gear }] },
      { board: [{ cardId: unit }] },
    );
    conquer(game);
    const before = game.state;
    for (const id of [
      game.id("p1", rumble),
      game.id("p2", unit),
      game.id("p1", gear),
      game.id("p1", mech, "trash"),
    ])
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[mechInTrash(game)]],
        costs: [[id]],
      });
    expect(game.state).toEqual(before);
    pay(game);
    select(game);
  });
  it("can decline without recycling a unit", () => {
    const game = fixture();
    conquer(game);
    game.playerOne.chooseTargets([[mechInTrash(game)]], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit)).zone).toBe("board");
    expect(game.state.prompt).toBeUndefined();
  });
  it("cannot pay without another friendly unit, but can decline", () => {
    const game = fixture({ board: [{ cardId: rumble }] });
    conquer(game);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[mechInTrash(game)]],
      costs: [],
    });
    game.playerOne.chooseTargets([[mechInTrash(game)]], { payCost: false });
    game.settle({ triggerOrder: "listed" });
  });
  it("uses current Might including Equipment and buffs before recycling detaches them", () => {
    const blade = "sfd-095-221";
    const game = fixture({
      board: [{ cardId: rumble }, { cardId: unit, buff: 1 }, { cardId: blade }],
    });
    const id = game.id("p1", unit),
      gear = game.id("p1", blade);
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(7);
    conquer(game);
    pay(game, id);
    const played = select(game);
    replay(game, played);
    expect(game.card(gear)).toMatchObject({ zone: "board", attachedTo: undefined });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("accepts a token and remembers its Might after it vanishes", () => {
    const game = fixture({ board: [{ cardId: rumble }, { cardId: "token:mech", buff: 1 }] });
    const id = game.id("p1", "token:mech"),
      value = 4;
    conquer(game);
    pay(game, id);
    expect(game.card(id).zone).toBe("removed");
    const played = select(game);
    expect(game.state.pendingPlays![0].energyDiscount).toBe(value);
    replay(game, played, Math.max(0, 7 - value));
    expect(game.card(played).zone).toBe("board");
  });
  it("recycles a controlled enemy-owned unit into its owner's deck", () => {
    const game = fixture({ board: [{ cardId: rumble }, { cardId: unit, owner: "p2" }] });
    const id = Object.values(game.state.cards).find(
      (c) => c.cardId === unit && c.zone === "board",
    )!.id;
    conquer(game);
    pay(game, id);
    expect(game.playerTwo.state.deck).toContain(id);
    expect(game.playerOne.state.deck).not.toContain(id);
    const played = select(game);
    replay(game, played, 3);
  });
  it("retains the paid discount if Rumble leaves in response", () => {
    const retreat = "ogn-104-298";
    const game = fixture({ hand: [retreat] });
    const source = game.id("p1", rumble);
    conquer(game);
    game.playerOne.chooseTargets([[mechInTrash(game)]], { costs: [[game.id("p1", unit)]] });
    play(game, retreat, [[source]]);
    expect(game.card(source).zone).toBe("hand");
    const id = select(game);
    replay(game, id, 3);
    expect(keyword(game.state, game.card(id), "assault")).toBe(0);
  });
  it("does not discount Power and floors excess Energy reduction at zero", () => {
    const champion = "ogn-020-298";
    const game = fixture({ board: [{ cardId: rumble }, { cardId: mech }], trash: [champion] });
    conquer(game);
    pay(game, game.id("p1", mech));
    const id = select(game);
    game.playerOne.expectFailure({ type: "play", card: id });
    replay(game, id, 0, "fury");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury).toBe(0);
  });
  it("targets only Mech units in its controller's public trash before paying", () => {
    const game = fixture({ hand: [cheap], trash: [mech, unit, "sfd-095-221"] }, { trash: [cheap] });
    conquer(game);
    const before = game.state,
      sacrifice = game.id("p1", unit, "board");
    for (const bad of [
      game.id("p1", unit, "trash"),
      game.id("p1", cheap, "hand"),
      game.id("p2", cheap, "trash"),
    ])
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[bad]],
        costs: [[sacrifice]],
      });
    expect(game.state).toEqual(before);
    pay(game, sacrifice);
    const id = select(game);
    replay(game, id, 3);
  });
  it("cannot finalize without a legal Mech target and does not recycle a unit", () => {
    const game = fixture({ trash: [] });
    const id = game.id("p1", unit);
    conquer(game);
    expect(game.card(id).zone).toBe("board");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toHaveLength(0);
  });
  it("does not refund the recycled unit when the offered play is canceled", () => {
    const game = fixture();
    const recycled = game.id("p1", unit);
    conquer(game);
    pay(game);
    const id = select(game);
    game.playerOne.cancelPlay();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
    expect(game.card(recycled).zone).toBe("deck");
  });
  it("grants Assault to every friendly Mech, including Rumble, but not enemies or non-Mechs", () => {
    const game = fixture(
      { board: [{ cardId: rumble }, { cardId: cheap }, { cardId: unit }] },
      { board: [{ cardId: cheap }] },
    );
    for (const card of [rumble, cheap])
      expect(keyword(game.state, game.card(game.id("p1", card)), "assault")).toBe(1);
    expect(keyword(game.state, game.card(game.id("p1", unit)), "assault")).toBe(0);
    expect(keyword(game.state, game.card(game.id("p2", cheap)), "assault")).toBe(0);
  });
  it("adds multiple Assault grants only during combat and removes them when a source leaves", () => {
    const retreat = "ogn-104-298";
    const game = fixture(
      { hand: [retreat], board: [{ cardId: rumble }, { cardId: rumble }, { cardId: cheap }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const sources = game.ids("p1", rumble, "board"),
      ally = game.id("p1", cheap);
    expect(keyword(game.state, game.card(ally), "assault")).toBe(2);
    expect(game.might(ally)).toBe(3);
    game.playerOne.move([ally], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.might(ally)).toBe(5);
    play(game, retreat, [[sources[0]]]);
    expect(keyword(game.state, game.card(ally), "assault")).toBe(1);
    expect(game.might(ally)).toBe(4);
  });
  it("can recycle a zero-Might unit without reducing the play cost", () => {
    const freeze = "sfd-066-221",
      small = "ogn-044-298";
    const game = fixture({ hand: [freeze], board: [{ cardId: rumble }, { cardId: small }] });
    const id = game.id("p1", small);
    play(game, freeze, [[id]]);
    expect(game.might(id)).toBe(0);
    conquer(game);
    pay(game, id);
    const played = select(game);
    expect(game.state.pendingPlays![0].energyDiscount).toBe(0);
    replay(game, played, 7);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not fire Deathknell when the paid unit is recycled", () => {
    const sentry = "ogn-096-298";
    const game = fixture({ board: [{ cardId: rumble }, { cardId: sentry }] });
    conquer(game);
    pay(game, game.id("p1", sentry));
    expect(game.state.events.some((e) => e.type === "draw")).toBe(false);
    expect(game.card(game.id("p1", sentry, "deck")).zone).toBe("deck");
    select(game);
  });
  it("does not trigger for another unit conquering without Rumble there", () => {
    const game = fixture();
    conquer(game, game.id("p1", unit));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("keeps the snapshot through JSON continuation, target finalization, and pending play", () => {
    const game = fixture();
    conquer(game);
    const action = {
      type: "chooseTargets" as const,
      targets: [[mechInTrash(game)]],
      costs: [[game.id("p1", unit)]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(3);
    const replay = { type: "play" as const, card: select(game) };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", replay)).toEqual(
      applyAction(game.state, "p1", replay),
    );
    game.act("p1", replay);
    game.settle({ triggerOrder: "listed" });
  });
});
