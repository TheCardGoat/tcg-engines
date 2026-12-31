import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  findSuggestedAction,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const jayce = "sfd-084-221",
  blade = "sfd-095-221",
  sword = "sfd-161-221",
  cape = "sfd-190-221",
  gold = "sfd-t03",
  unit = "ogn-219-298",
  stupefy = "ogn-095-298",
  retreat = "ogn-104-298";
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

function fixture(hand: string[] = [sword], extra: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup(
    { ...extra, hand: [jayce, ...hand], board: [{ cardId: blade }, ...(extra.board ?? [])] },
    p2,
  );
}
function offer(game: RiftboundTestEngine, victim = game.id("p1", blade, "board")) {
  play(game, jayce);
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[victim]]);
}
function grant(game: RiftboundTestEngine, victim?: string) {
  offer(game, victim);
  game.settle({ triggerOrder: "listed" });
  const allowance = game.playerOne.state.playAllowances?.at(-1);
  if (!allowance) throw new Error("No play allowance");
  return allowance.id;
}
function use(game: RiftboundTestEngine, allowance: string, gear = sword) {
  game.playerOne.play(game.id("p1", gear, "hand"), { allowance });
  game.settle({ triggerOrder: "listed" });
}
describe("Jayce, Man of Progress and timed play permissions", () => {
  it("chooses a gear during finalization but kills and grants permission on resolution", () => {
    const game = fixture(),
      victim = game.id("p1", blade);
    offer(game);
    expect(game.card(victim).zone).toBe("board");
    expect(game.playerOne.state.playAllowances ?? []).toHaveLength(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.playerOne.state.playAllowances).toHaveLength(1);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === victim),
    ).toHaveLength(1);
    const allowance = game.playerOne.state.playAllowances![0].id;
    use(game, allowance);
    expect(game.card(game.id("p1", sword)).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.playAllowances).toHaveLength(0);
  });
  it("can decline without killing the gear or receiving a permission", () => {
    const game = fixture();
    play(game, jayce);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", blade)).zone).toBe("board");
    expect(game.playerOne.state.playAllowances ?? []).toHaveLength(0);
  });
  it("rejects enemy gear, units, runes, and a gear in hand as targets", () => {
    const game = fixture([sword], {}, { board: [{ cardId: blade }] });
    play(game, jayce);
    const before = game.state;
    for (const id of [
      game.id("p2", blade),
      game.id("p1", jayce),
      game.id("p1", runes.body),
      game.id("p1", sword),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    expect(game.state).toEqual(before);
  });
  it("does not grant a permission if the targeted Gold leaves before resolution", () => {
    const game = fixture([], { board: [{ cardId: gold }] }),
      victim = game.id("p1", gold);
    offer(game, victim);
    game.playerOne.activate(victim, 0, { costs: [[victim]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("removed");
    expect(game.playerOne.state.playAllowances ?? []).toHaveLength(0);
  });
  it("successfully killing a Gold token grants the same permission", () => {
    const game = fixture([sword], { board: [{ cardId: gold }] }),
      victim = game.id("p1", gold);
    const allowance = grant(game, victim);
    expect(game.card(victim).zone).toBe("removed");
    use(game, allowance);
    expect(game.card(game.id("p1", sword)).zone).toBe("board");
  });
  it("the trigger survives Jayce leaving before resolution", () => {
    const game = fixture([sword, retreat]);
    offer(game);
    game.playerOne.energy(1);
    const id = game.id("p1", jayce);
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.playAllowances).toHaveLength(1);
    use(game, game.playerOne.state.playAllowances![0].id);
  });
  it("a granted permission survives Jayce leaving later", () => {
    const game = fixture([sword, retreat]),
      allowance = grant(game);
    play(game, retreat, [[game.id("p1", jayce)]]);
    use(game, allowance);
    expect(game.card(game.id("p1", sword)).zone).toBe("board");
  });
  it("still requires all Power in a matching domain, preserving the permission on failed payment", () => {
    const game = fixture([cape]),
      allowance = grant(game);
    game.playerOne.power(runes.body, 2);
    const action = { type: "play" as const, card: game.id("p1", cape), allowance },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.mind);
    game.playerOne.power(runes.calm);
    game.act("p1", action);
    expect(game.playerOne.state.power.mind).toBe(0);
    expect(game.playerOne.state.power.calm).toBe(0);
    expect(game.playerOne.state.power.body).toBe(2);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.playAllowances).toHaveLength(0);
  });
  it("includes a seven-Energy gear but excludes a nine-Energy gear", () => {
    const armory = "sfd-168-221",
      aurora = "ogn-160-298",
      game = fixture([armory, aurora]),
      allowance = grant(game);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", aurora), allowance }),
    ).toMatchObject({ ok: false, error: "Unavailable play allowance" });
    game.playerOne.power(runes.order);
    use(game, allowance, armory);
    expect(game.card(game.id("p1", armory)).zone).toBe("board");
  });
  it("cannot apply the permission to a unit, spell, or another player's hand", () => {
    const game = fixture([unit, stupefy], {}, { hand: [sword] }),
      allowance = grant(game);
    for (const id of [game.id("p1", unit, "hand"), game.id("p1", stupefy), game.id("p2", sword)])
      game.playerOne.expectFailure({ type: "play", card: id, allowance });
    expect(game.playerOne.state.playAllowances).toHaveLength(1);
  });
  it("ordinary paid plays leave the permission available for a later gear", () => {
    const game = fixture([sword, blade]),
      allowance = grant(game);
    play(game, blade);
    expect(game.playerOne.state.playAllowances?.[0].id).toBe(allowance);
    use(game, allowance);
    expect(game.playerOne.state.playAllowances).toHaveLength(0);
  });
  it("consumes the permission once and rejects reusing or inventing an ID", () => {
    const game = fixture([sword, sword]),
      allowance = grant(game);
    use(game, allowance);
    const before = game.state,
      card = game.id("p1", sword, "hand");
    for (const id of [allowance, "allowance:missing", ""])
      game.playerOne.expectFailure({ type: "play", card, allowance: id });
    expect(game.state).toEqual(before);
  });
  it("two Jayce triggers grant independently selectable single-use permissions", () => {
    const game = fixture([jayce, sword, sword], { board: [{ cardId: blade }] });
    const first = grant(game),
      second = grant(game);
    expect(first).not.toBe(second);
    expect(game.playerOne.state.playAllowances).toHaveLength(2);
    use(game, second);
    expect(game.playerOne.state.playAllowances?.map((p) => p.id)).toEqual([first]);
    use(game, first);
    expect(game.ids("p1", sword, "board")).toHaveLength(2);
  });
  it("expires at the end of the current turn", () => {
    const game = fixture(),
      allowance = grant(game);
    game.playerOne.endTurn();
    expect(game.playerOne.state.playAllowances).toHaveLength(0);
    game.playerTwo.endTurn();
    const card = game.id("p1", sword, "hand");
    game.playerOne.expectFailure({ type: "play", card, allowance });
  });
  it("does not give an ordinary gear Reaction timing", () => {
    const game = fixture([sword, stupefy]),
      allowance = grant(game);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", stupefy), { targets: [[game.id("p1", jayce)]] });
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", sword), allowance });
    game.settle({ triggerOrder: "listed" });
    use(game, allowance);
  });
  it("preserves Quick-Draw Reaction timing and its normal attachment trigger", () => {
    const quick = "sfd-022-221",
      game = fixture([quick, stupefy]),
      allowance = grant(game);
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury);
    const host = game.id("p1", jayce),
      gear = game.id("p1", quick);
    game.playerOne.play(game.id("p1", stupefy), { targets: [[host]] });
    game.playerOne.play(gear, { allowance });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[host]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(host);
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.playerOne.state.playAllowances).toHaveLength(0);
  });
  it("can use the permission for a gear drawn after it was granted", () => {
    const game = fixture([stupefy], { deck: [sword, unit] }),
      allowance = grant(game);
    play(game, stupefy, [[game.id("p1", jayce)]]);
    expect(game.card(game.id("p1", sword)).zone).toBe("hand");
    use(game, allowance);
  });
  it("can kill an attached Equipment and removes its Might bonus", () => {
    const game = fixture([sword], { board: [{ cardId: unit }] });
    const host = game.id("p1", unit, "board"),
      gear = game.id("p1", blade);
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(host)).toBe(6);
    grant(game);
    expect(game.card(gear).zone).toBe("trash");
    expect(game.might(host)).toBe(4);
  });
  it("killing Treasure Trove still resolves its departure trigger", () => {
    const trove = "ogn-186-298",
      game = fixture([], {
        board: [{ cardId: trove }],
        deck: [sword, unit],
        runeDeck: [runes.order],
      });
    const allowance = grant(game, game.id("p1", trove));
    expect(game.card(game.id("p1", sword)).zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
    use(game, allowance);
  });
  it("uses current gear control rather than ownership", () => {
    const game = setup({ hand: [jayce, sword], board: [{ cardId: blade, owner: "p2" }] });
    const victim = game.id("p1", blade),
      allowance = grant(game, victim);
    expect(game.card(victim)).toMatchObject({ zone: "trash", owner: "p2" });
    use(game, allowance);
  });
  it("exposes public permissions without exposing either hand, and suggests serialized legal use", () => {
    const game = fixture(),
      allowance = grant(game),
      card = game.id("p1", sword);
    const state = JSON.parse(JSON.stringify(game.state));
    const action = findSuggestedAction(
      state,
      "p1",
      (a) => a.type === "play" && a.card === card && a.allowance === allowance,
    );
    if (!action) throw new Error("Missing allowance play suggestion");
    const result = applyAction(state, "p1", action);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.players.p1.playAllowances).toHaveLength(0);
    for (const viewer of [undefined, "p2"] as const) {
      const projection = projectGame(state, viewer);
      expect(projection.players.p1.playAllowances).toHaveLength(1);
      expect(projection.players.p1.hand).toBeUndefined();
      expect(JSON.stringify(projection)).not.toContain(JSON.stringify(card));
    }
  });
  it("an opponent cannot spend another player's permission on their own Quick-Draw gear", () => {
    const quick = "sfd-022-221",
      game = fixture([stupefy], {}, { hand: [quick] }),
      allowance = grant(game);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", stupefy), { targets: [[game.id("p1", jayce)]] });
    game.pass();
    game.playerTwo.power(runes.fury);
    expect(
      game.attempt("p2", { type: "play", card: game.id("p2", quick), allowance }),
    ).toMatchObject({ ok: false, error: "Unavailable play allowance" });
    expect(game.playerOne.state.playAllowances?.[0].id).toBe(allowance);
  });
});
