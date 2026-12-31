import { testRunes as runeIds } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Location, PlayerId } from "./index.ts";
const guards = "sfd-154-221",
  arise = "sfd-198-221",
  soldier = "token:sand-soldier";
const fields = ["ogn-278-298", "ogn-280-298"];
const resources = () =>
  [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ].flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));

function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(cardId).cost;
  if (game.state.chain.length && game.state.priority !== player) game.pass();
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function place(game: RiftboundTestEngine, location: Location = "p1:base") {
  expect(game.state.prompt?.type).toBe("token");
  game.playerOne.chooseLocation(location);
  game.settle({ triggerOrder: "listed" });
}
function basic(cardId = guards, equipment = 0) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [cardId, "ogn-104-298", "sfd-022-221"],
        board: [
          ...resources(),
          ...Array.from({ length: equipment }, () => ({ cardId: "sfd-095-221" })),
          { cardId: soldier, ready: false },
          { cardId: "ogn-219-298", location: "battlefield:0" },
        ],
      },
      p2: { hand: ["ogn-058-298", "ogn-064-298"], board: resources() },
    },
    fields,
  );
}
function created(game: RiftboundTestEngine) {
  return game.state.events
    .filter((e) => e.type === "played" && e.card && game.card(e.card).cardId === soldier)
    .map((e) => e.card!);
}

describe("Sand Soldier creation and linked reflexive abilities", () => {
  it("Guards creates an exhausted token, then pays for a separate non-targeted ready ability", () => {
    const game = basic();
    cast(game, guards);
    expect(created(game)).toEqual([]);
    place(game, "battlefield:0");
    const [token] = created(game);
    expect(game.card(token)).toMatchObject({
      ready: false,
      location: "battlefield:0",
      owner: "p1",
      controller: "p1",
    });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      candidates: [],
      trigger: { subject: { id: token } },
    });
    expect(game.state.chain).toHaveLength(0);
    expect(game.attempt("p1", { type: "chooseTargets", targets: [] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.power("ogn-214-298");
    expect(suggestedActions(game.state, "p1")).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [] }),
    );
    game.playerOne.chooseTargets([]);
    expect(game.playerOne.state.power.order).toBe(0);
    expect(game.card(token).ready).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].spell).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).ready).toBe(true);
    expect(game.card(game.id("p1", soldier)).ready).toBe(false);
  });
  it("Guards may decline its trigger without spending Power", () => {
    const game = basic();
    cast(game, guards);
    place(game);
    game.playerOne.power("ogn-214-298");
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.playerOne.state.power.order).toBe(1);
    expect(game.card(created(game)[0]).ready).toBe(false);
    expect(game.state.chain).toEqual([]);
  });
  it("Guards cannot ready its token after a response returns it off the board", () => {
    const game = basic();
    cast(game, guards);
    place(game);
    const [token] = created(game);
    game.playerOne.power("ogn-214-298");
    game.playerOne.chooseTargets([]);
    cast(game, "ogn-104-298", [[token]]);
    expect(game.card(token).zone).toBe("removed");
    expect(game.ids("p1", soldier, "board")).toHaveLength(1);
    expect(game.playerOne.state.power.order).toBe(0);
  });
  it("a countered Guards creates neither a token nor a reflexive ability", () => {
    const game = basic();
    game.playerOne.energy(3);
    game.playerOne.play(game.id("p1", guards));
    cast(game, "ogn-064-298", [[game.id("p1", guards, "chain")]], "p2");
    expect(created(game)).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("Hidden Guards plays its token at its original battlefield and still charges the ready cost", () => {
    const game = basic();
    const spell = game.id("p1", guards);
    game.playerOne.power("ogn-042-298");
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(spell);
    game.settle({ triggerOrder: "listed" });
    const [token] = created(game);
    expect(game.card(token)).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.playerOne.state.energy).toBe(0);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    game.playerOne.power("ogn-214-298");
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).ready).toBe(true);
  });
  it.each([0, 1, 2])(
    "Arise permits choosing %s of its three new tokens, excluding older units",
    (count) => {
      const game = basic(arise, 3);
      const old = game.id("p1", soldier);
      cast(game, arise);
      place(game);
      place(game, "battlefield:0");
      place(game);
      const tokens = created(game);
      expect(tokens).toHaveLength(3);
      expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [tokens] });
      for (const targets of [[old], tokens])
        expect(game.attempt("p1", { type: "chooseTargets", targets: [targets] })).toMatchObject({
          ok: false,
          state: game.state,
        });
      const chosen = tokens.slice(0, count);
      expect(suggestedActions(game.state, "p1")).toContainEqual(
        expect.objectContaining({ type: "chooseTargets", targets: [chosen] }),
      );
      game.playerOne.chooseTargets([chosen]);
      for (const token of tokens) expect(game.card(token).ready).toBe(false);
      game.settle({ triggerOrder: "listed" });
      for (const token of tokens) expect(game.card(token).ready).toBe(chosen.includes(token));
      expect(game.card(old).ready).toBe(false);
    },
  );
  it("Arise with no Equipment cannot choose an existing Sand Soldier", () => {
    const game = basic(arise);
    cast(game, arise);
    expect(created(game)).toEqual([]);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p1", soldier)]] });
    game.playerOne.chooseTargets([[]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", soldier)).ready).toBe(false);
  });
  it("Arise counts only friendly Equipment, including attached Equipment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [arise],
          board: [
            ...resources(),
            { cardId: "sfd-095-221" },
            { cardId: "sfd-t03" },
            { cardId: soldier },
          ],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    game.playerOne.power("ogn-126-298");
    game.playerOne.activate(game.id("p1", "sfd-095-221"), 0, {
      targets: [[game.id("p1", soldier)]],
    });
    game.settle({ triggerOrder: "listed" });
    cast(game, arise);
    place(game);
    expect(created(game)).toHaveLength(1);
    game.playerOne.chooseTargets([created(game)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(created(game)[0]).ready).toBe(true);
  });
  it("Arise rechecks Equipment count after a Quick-Draw Equipment is played in response", () => {
    const game = basic(arise, 2);
    game.playerOne.energy(6);
    game.playerOne.power("ogn-214-298");
    game.playerOne.play(game.id("p1", arise));
    cast(game, "sfd-022-221");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[game.id("p1", soldier)]]);
    game.settle({ triggerOrder: "listed" });
    place(game);
    place(game);
    place(game);
    expect(created(game)).toHaveLength(3);
    expect(game.state.prompt?.type).toBe("targets");
  });
  it("Arise's surviving target still readies if its other token leaves in response", () => {
    const game = basic(arise, 2);
    cast(game, arise);
    place(game);
    place(game);
    const [first, second] = created(game);
    game.playerOne.chooseTargets([[first, second]]);
    cast(game, "ogn-104-298", [[first]]);
    expect(game.card(first).zone).toBe("removed");
    expect(game.card(second).ready).toBe(true);
  });
  it.each([guards, arise])(
    "a Portal Repeat of %s keeps each execution's created tokens separate",
    (cardId) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [cardId],
            board: [
              ...resources(),
              { cardId: "sfd-078-221" },
              { cardId: "sfd-095-221" },
              { cardId: "sfd-161-221" },
            ],
          },
        },
        fields,
      );
      game.playerOne.power("ogn-089-298");
      game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
      game.settle({ triggerOrder: "listed" });
      const cost = getGameplayCard(cardId).cost;
      game.playerOne.energy(cost.energy * 2);
      if (cost.power) game.playerOne.power(runeIds[cost.domains[0]], cost.power * 2);
      game.playerOne.play(game.id("p1", cardId), { repeat: [0] });
      game.settle({ triggerOrder: "listed" });
      const perExecution = cardId === guards ? 1 : 2;
      for (let i = 0; i < perExecution * 2; i++) place(game);
      const tokens = created(game);
      expect(tokens).toHaveLength(perExecution * 2);
      const groups: string[][] = [];
      for (let i = 0; i < 2; i++) {
        const prompt = game.state.prompt;
        expect(prompt?.type).toBe("targets");
        if (prompt?.type !== "targets") throw new Error("Expected a reflexive prompt");
        const linked = prompt.trigger.source.linkedCards!.map((ref) => ref.id);
        groups.push(linked);
        expect(linked).toEqual(tokens.slice(i * perExecution, (i + 1) * perExecution));
        if (cardId === guards) {
          expect(prompt.trigger.subject?.id).toBe(linked[0]);
          game.playerOne.power("ogn-214-298");
          game.playerOne.chooseTargets([]);
        } else {
          game.playerOne.expectFailure({
            type: "chooseTargets",
            targets: [[tokens.find((id) => !linked.includes(id))!]],
          });
          game.playerOne.chooseTargets([linked]);
        }
      }
      expect(new Set(groups.flat()).size).toBe(tokens.length);
      game.settle({ triggerOrder: "listed" });
      for (const token of tokens) expect(game.card(token).ready).toBe(true);
    },
  );
  it("preserves exact continuation from serialized token-placement and reflexive prompts", () => {
    const game = basic(arise, 2);
    cast(game, arise);
    place(game);
    const action = { type: "chooseLocation" as const, location: "battlefield:0" as const };
    const expected = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(expected.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(expected.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    const choose = { type: "chooseTargets" as const, targets: [created(game)] };
    const ready = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", choose);
    game.act("p1", choose);
    expect(ready.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(ready.state))).toEqual(JSON.parse(JSON.stringify(game.state)));
    game.settle({ triggerOrder: "listed" });
    for (const token of created(game)) expect(game.card(token).ready).toBe(true);
  });
});
