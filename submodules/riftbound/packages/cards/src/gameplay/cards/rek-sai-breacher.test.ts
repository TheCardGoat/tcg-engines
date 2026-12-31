import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  keyword,
  might,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const breacher = "sfd-029-221",
  unit = "ogn-219-298",
  soldier = "token:sand-soldier",
  recruit = "ogn-271-298",
  caitlyn = "ogn-068-298";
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

function pending(game: RiftboundTestEngine): string {
  const prompt = game.state.prompt;
  expect(prompt?.type).toBe("finalizePlay");
  if (prompt?.type !== "finalizePlay") throw new Error("No pending play");
  return prompt.pending.card;
}
function revive(game: RiftboundTestEngine, id: string) {
  play(game, "ogn-229-298", [[game.id("p1", "sfd-165-221", "board")]]);
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[id]]);
  game.settle({ triggerOrder: "listed" });
  expect(pending(game)).toBe(id);
}
describe("Rek'Sai, Breacher", () => {
  it("gets Assault only while attacking", () => {
    expectCombatMightKeyword("sfd-029-221", "assault", 1);
  });
  it("gains Assault Might only after becoming an attacker", () => {
    const game = setup(
      { board: [{ cardId: breacher }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", breacher);
    expect(game.might(id)).toBe(3);
    game.playerOne.move([id], "battlefield:0");
    expect(game.might(id)).toBe(4);
  });
  it("charges Accelerate on a Hidden unit even though Hidden ignores the base cost", () => {
    const cub = "ogn-135-298";
    const game = setup({
      hand: [cub],
      board: [{ cardId: breacher }, { cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", cub, "hand");
    game.playerOne.power(runes.body);
    game.playerOne.hide(id, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
    game.playerOne.energy(1);
    game.playerOne.power(runes.body);
    game.playerOne.play(id, { accelerate: true });
    expect(game.card(id)).toMatchObject({
      zone: "board",
      ready: true,
      location: "battlefield:0",
    });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("allows a Recruit token to finalize while Brynhir forbids its controller to play cards", () => {
    const game = setup(
      { hand: ["ogn-026-298", "ogn-229-298"] },
      { legend: "ogn-246-298", board: [{ cardId: breacher }, { cardId: unit }] },
    );
    play(game, "ogn-026-298");
    play(game, "ogn-229-298", [[game.id("p2", unit)]]);
    const id = pending(game);
    expect(game.card(id).cardId).toBe(recruit);
    expect(game.playerTwo.state.cannotPlay).toBe(true);
    game.playerTwo.energy(1);
    game.playerTwo.power(runes.calm);
    game.playerTwo.play(id, { accelerate: true });
    expect(game.card(id)).toMatchObject({ zone: "board", ready: true, controller: "p2" });
    expect(game.playerTwo.state.played).toBe(0);
  });
  it("preserves explicit ready entry on a created Sprite when Accelerate is declined", () => {
    const caller = "ogn-106-298";
    const game = setup({ hand: [caller], board: [{ cardId: breacher }] });
    play(game, caller);
    const id = pending(game);
    expect(game.card(id).cardId).toBe("ogn-274-298");
    game.playerOne.play(id);
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.played).toBe(1);
  });
  it("keeps Arise's selected-token links after every token finalizes", () => {
    const arise = "sfd-198-221",
      equipment = "sfd-095-221";
    const game = setup({
      hand: [arise],
      board: [{ cardId: breacher }, { cardId: equipment }, { cardId: equipment }],
    });
    play(game, arise);
    const first = pending(game);
    game.playerOne.play(first);
    game.settle({ triggerOrder: "listed" });
    const second = pending(game);
    game.playerOne.play(second);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[first, second]] });
    game.playerOne.chooseTargets([[first, second]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).ready).toBe(true);
    expect(game.card(second).ready).toBe(true);
  });

  it.each([false, true])(
    "keeps Accelerate's Chaos requirement separate from Nocturne's any-domain alternative cost (%s)",
    (chaosFirst) => {
      const nocturne = "ogn-194-298",
        deck = "ogn-183-298";
      const game = setup({
        hand: [deck],
        deck: [nocturne, unit, caitlyn],
        board: [{ cardId: breacher }],
      });
      const [id, chosen] = game.playerOne.state.deck;
      play(game, deck);
      game.playerOne.inspectReplacement(id, "play");
      game.playerOne.chooseCards([chosen]);
      game.settle({ triggerOrder: "listed" });
      expect(pending(game)).toBe(id);
      game.playerOne.energy(1);
      if (chaosFirst) {
        game.playerOne.power(runes.chaos);
        game.playerOne.power(runes.order);
      } else {
        game.playerOne.power(runes.order, 2);
        const before = game.state;
        game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
        expect(game.state).toEqual(before);
        game.playerOne.power(runes.chaos);
      }
      game.playerOne.play(id, { accelerate: true });
      expect(game.card(id).ready).toBe(true);
      expect(game.playerOne.state.power.chaos).toBe(0);
      expect(game.playerOne.state.power.order).toBe(chaosFirst ? 0 : 1);
      expect(game.playerOne.state.energy).toBe(0);
    },
  );

  it.each([false, true])(
    "has its own printed Accelerate when played from hand (%s)",
    (accelerate) => {
      const game = setup({ hand: [breacher] });
      game.playerOne.energy(accelerate ? 4 : 3);
      if (accelerate) game.playerOne.power(runes.fury);
      const id = game.id("p1", breacher);
      game.playerOne.play(id, { accelerate });
      expect(game.card(id).ready).toBe(accelerate);
      expect(keyword(game.state, game.card(id), "assault")).toBe(1);
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("does not grant Accelerate to a friendly unit played from hand", () => {
    const game = setup({ hand: [unit], board: [{ cardId: breacher }] });
    const id = game.id("p1", unit);
    game.playerOne.energy(6);
    game.playerOne.power(runes.order);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
    expect(game.state).toEqual(before);
    game.playerOne.play(id);
    expect(game.card(id).ready).toBe(false);
  });
  it("grants Accelerate to the chosen champion and uses that unit's domain", () => {
    const game = setup({ champion: caitlyn, board: [{ cardId: breacher }] });
    const id = game.id("p1", caitlyn, "champion");
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm);
    game.playerOne.power(runes.fury);
    game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
    game.playerOne.power(runes.calm);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: id, accelerate: true }),
    );
    game.playerOne.play(id, { accelerate: true });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.power.fury).toBe(1);
    expect(game.state.events.some((e) => e.type === "readied" && e.card === id)).toBe(false);
  });
  it.each([false, true])(
    "revival ignores the base cost but preserves optional Accelerate (%s)",
    (accelerate) => {
      const game = setup({
        hand: ["ogn-229-298"],
        trash: [caitlyn],
        board: [{ cardId: breacher }, { cardId: "sfd-165-221" }],
      });
      const id = game.id("p1", caitlyn, "trash");
      revive(game, id);
      game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
      if (accelerate) {
        game.playerOne.energy(1);
        game.playerOne.power(runes.calm);
      }
      game.playerOne.play(id, { accelerate });
      expect(game.card(id).ready).toBe(accelerate);
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("preserves hand origin while Here to Help has the unit pending on the chain", () => {
    const help = "sfd-111-221";
    const game = setup({
      hand: [help, caitlyn],
      board: [{ cardId: breacher }, { cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", caitlyn, "hand");
    play(game, help);
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(pending(game)).toBe(id);
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.expectFailure({
      type: "play",
      card: id,
      location: "battlefield:0",
      accelerate: true,
    });
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.card(id).ready).toBe(false);
  });
  it("grants Accelerate after Void Rush banishes a unit from deck", () => {
    const rush = "sfd-188-221";
    const game = setup({ hand: [rush], deck: [unit, caitlyn], board: [{ cardId: breacher }] });
    const id = game.playerOne.state.deck[0];
    play(game, rush);
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(pending(game)).toBe(id);
    game.playerOne.energy(getGameplayCard(unit).cost.energy - 2 + 1);
    game.playerOne.power(runes.order);
    game.playerOne.play(id, { accelerate: true });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not grant Accelerate to the opponent's chosen champion", () => {
    const game = setup({ board: [{ cardId: breacher }] }, { champion: caitlyn });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.energy(4);
    game.playerTwo.power(runes.calm, 2);
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", caitlyn, "champion"),
      accelerate: true,
    });
  });
  it("keeps paid entry readiness when the grant source is sacrificed during finalization", () => {
    const patron = "ogn-208-298",
      rush = "sfd-188-221";
    const game = setup({ hand: [rush], deck: [patron, unit], board: [{ cardId: breacher }] });
    const id = game.playerOne.state.deck[0],
      source = game.id("p1", breacher);
    play(game, rush);
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(3);
    game.playerOne.power(runes.order);
    game.playerOne.play(id, { accelerate: true, costs: [[source]] });
    expect(game.card(source).zone).toBe("trash");
    expect(game.card(id).ready).toBe(true);
  });
  // Unleashed FAQ: paid Accelerate survives killing Rek'Sai for Atakhan's cost.
  it.each([false, true])(
    "Atakhan sacrifices Breacher while retaining Accelerate's entry replacement (paid=%s)",
    (accelerate) => {
      const atakhan = "unl-170-219",
        rush = "sfd-188-221";
      const game = setup({ hand: [rush], deck: [atakhan, unit], board: [{ cardId: breacher }] });
      const id = game.state.players.p1.deck[0],
        source = game.id("p1", breacher);
      play(game, rush);
      game.playerOne.chooseCards([id]);
      game.settle({ triggerOrder: "listed" });
      expect(pending(game)).toBe(id);
      // Void Rush reduces Energy by two; sacrificing Breacher reduces it by three.
      game.energy("p1", accelerate ? 6 : 5);
      game.power("p1", runes.order, accelerate ? 4 : 3);
      const action = { type: "play" as const, card: id, accelerate, costs: [[source]] };
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      game.act("p1", action);
      expect(restored).toEqual({ ok: true, state: game.state });
      expect(game.state.cards[source].zone).toBe("trash");
      expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: accelerate });
      expect(keyword(game.state, game.state.cards[id], "accelerate")).toBe(0);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power.order ?? 0).toBe(0);
    },
  );
  it("does not grant after the source has left the board", () => {
    const game = setup({ hand: ["ogn-104-298"], champion: caitlyn, board: [{ cardId: breacher }] });
    play(game, "ogn-104-298", [[game.id("p1", breacher)]]);
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", caitlyn, "champion"),
      accelerate: true,
    });
  });
  it("multiple copies do not multiply the Accelerate cost", () => {
    const game = setup({ champion: caitlyn, board: [{ cardId: breacher }, { cardId: breacher }] });
    const id = game.id("p1", caitlyn, "champion");
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.play(id, { accelerate: true });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("queues each of three tokens after the creating ability and offers separate Accelerate payments", () => {
    const armory = "sfd-168-221";
    const game = setup({
      board: [
        { cardId: breacher },
        { cardId: armory },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    game.playerOne.activate(game.id("p1", armory), 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.resolution).toBeUndefined();
    expect(game.state.pendingPlays).toHaveLength(3);
    expect(game.ids("p1", recruit, "board")).toHaveLength(0);
    const first = pending(game);
    game.playerOne.expectFailure({ type: "cancelPlay" });
    game.playerOne.energy(1);
    game.playerOne.power(runes.body);
    game.playerOne.play(first, { accelerate: true, location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    const second = pending(game);
    game.playerOne.play(second);
    game.settle({ triggerOrder: "listed" });
    const third = pending(game);
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.play(third, { accelerate: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", recruit, "board")).toHaveLength(3);
    expect([first, second, third].map((id) => game.card(id).ready)).toEqual([true, false, true]);
    expect(game.playerOne.state.played).toBe(0);
    expect(game.playerOne.state.finalized).toBe(0);
    expect(game.state.events.filter((e) => e.type === "readied")).toHaveLength(0);
  });
  it("links the token's final incarnation to Guards' later ready trigger", () => {
    const guards = "sfd-154-221";
    const game = setup({ hand: [guards], board: [{ cardId: breacher }] });
    play(game, guards);
    const id = pending(game);
    expect(game.card(game.id("p1", guards)).zone).toBe("trash");
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { subject: { id, version: game.card(id).version } },
    });
    game.playerOne.power(runes.order);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).cardId).toBe(soldier);
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.played).toBe(1);
  });
  it("preserves pending token payments across JSON", () => {
    const armory = "sfd-168-221";
    const game = setup({}, { board: [{ cardId: breacher }, { cardId: armory }] });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.activate(game.id("p2", armory), 0);
    game.settle({ triggerOrder: "listed" });
    const id = pending(game);
    game.playerTwo.energy(1);
    game.playerTwo.power(runes.chaos);
    const action = { type: "play" as const, card: id, accelerate: true };
    expect([...suggestedActions(game.state, "p2")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action)).toEqual(
      applyAction(game.state, "p2", action),
    );
    game.act("p2", action);
    expect(game.card(id).ready).toBe(true);
  });
});
