import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerId, Location } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

const rage = "ogn-258-298";
const firstId = "ogn-219-298",
  secondId = "ogn-049-298";
function basic() {
  return new RiftboundTestEngine(
    {
      p1: { hand: [rage], board: [...runeBoard(12), { cardId: "ogn-044-298" }] },
      p2: {
        hand: ["ogn-104-298", "ogs-011-024", "ogn-058-298", "ogn-064-298"],
        board: [
          ...runeBoard(12),
          { cardId: firstId, ready: false },
          { cardId: secondId, location: "battlefield:0" },
        ],
      },
    },
    fields,
  );
}
function cast(
  game: RiftboundTestEngine,
  first = game.id("p2", firstId, "board"),
  destination: Location = "battlefield:0",
) {
  fund(game, rage);
  game.playerOne.play(game.id("p1", rage, "hand"), {
    targets: [[first]],
    destinations: [destination],
  });
  return first;
}
function choose(game: RiftboundTestEngine, second = game.id("p2", secondId)) {
  game.playerOne.chooseTargets([[second]]);
  return second;
}
describe("Dragon's Rage linked reflexive fight", () => {
  it("moves with one initial target, then finalizes a separate targeted ability after the spell resolves", () => {
    const game = basic(),
      first = cast(game),
      second = game.id("p2", secondId);
    expect(game.state.chain[0].targets.map((group) => group.map((ref) => ref.id))).toEqual([
      [first],
    ]);
    const version = game.card(first).version;
    expect(game.card(first).location).toBe("p2:base");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first)).toMatchObject({
      location: "battlefield:0",
      ready: false,
      version,
      movesThisTurn: 1,
    });
    expect(game.card(game.id("p1", rage, "trash")).zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      candidates: [[second]],
    });
    expect(game.card(first).damage).toBe(0);
    expect(game.card(second).damage).toBe(0);
    choose(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0]).toMatchObject({
      source: { cardId: rage, location: "battlefield:0" },
      subject: { id: first, version },
    });
    expect(game.state.chain[0].spell).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second)).toMatchObject({ zone: "board", damage: 4 });
    expect(game.state.events.filter((e) => e.type === "damage")).toEqual([
      expect.objectContaining({ card: first, amount: 5, source: second }),
      expect.objectContaining({ card: second, amount: 4, source: first }),
    ]);
  });
  it("cannot supply the second target early or choose an illegal movement destination", () => {
    const game = basic();
    fund(game, rage);
    const first = game.id("p2", firstId, "board"),
      second = game.id("p2", secondId),
      card = game.id("p1", rage, "hand");
    const snapshot = game.state;
    for (const targets of [[[first], [second]], [[]], [[game.id("p1", "ogn-044-298")]]])
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets,
        destinations: ["battlefield:0"],
      });
    for (const destination of ["p1:base", "p2:base"] as const)
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets: [[first]],
        destinations: [destination],
      });
    expect(game.state).toEqual(snapshot);
  });
  it("requires another enemy at the chosen destination, with atomic invalid choices", () => {
    const game = basic(),
      first = cast(game);
    game.settle({ triggerOrder: "listed" });
    const snapshot = game.state;
    for (const targets of [[], [[first]], [[game.id("p1", "ogn-044-298")]]])
      game.playerOne.expectFailure({ type: "chooseTargets", targets });
    game.playerTwo.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", secondId)]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", secondId)]],
      payCost: false,
    });
    expect(game.state).toEqual(snapshot);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
  });
  it("can move a unit to an empty destination without a second enemy", () => {
    const game = basic(),
      first = cast(game, undefined, "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).location).toBe("battlefield:1");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
  });
  it("allows another response after the move and uses both units' current Might", () => {
    const game = basic(),
      first = cast(game);
    game.settle({ triggerOrder: "listed" });
    const second = choose(game);
    game.pass();
    play(game, "ogn-058-298", [[first]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first)).toMatchObject({ zone: "board", damage: 5 });
    expect(game.card(second).zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "damage").map((e) => e.amount)).toEqual([
      5, 6,
    ]);
  });
  it.each(["first", "second"])(
    "does not fight if the %s unit leaves the board after the child finalizes",
    (which) => {
      const game = basic(),
        first = cast(game);
      game.settle({ triggerOrder: "listed" });
      const second = choose(game);
      game.pass();
      play(game, "ogn-104-298", [[which === "first" ? first : second]], "p2");
      game.settle({ triggerOrder: "listed" });
      expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
      expect(game.card(which === "first" ? second : first).damage).toBe(0);
    },
  );
  it("retains the non-targeted first unit if it moves away after the child finalizes", () => {
    const game = basic(),
      first = cast(game);
    game.settle({ triggerOrder: "listed" });
    const second = choose(game);
    game.pass();
    play(game, "ogs-011-024", [[first]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second)).toMatchObject({ zone: "board", damage: 4 });
    expect(game.state.events.filter((e) => e.type === "moved").at(-1)).toMatchObject({
      card: first,
      location: "p2:base",
    });
  });
  it("revalidates the second target against the original destination", () => {
    const game = basic();
    cast(game);
    game.settle({ triggerOrder: "listed" });
    const second = choose(game);
    game.pass();
    play(game, "ogs-011-024", [[second]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(second).location).toBe("p2:base");
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
  });
  it("does not create a fight when the original target was returned before resolution", () => {
    const game = basic(),
      first = cast(game);
    game.pass();
    play(game, "ogn-104-298", [[first]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.cards[first].zone).toBe("hand");
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
  });
  it("does not create a fight when Hunker Down prevents the move", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [rage], board: runeBoard(12) },
        p2: {
          hand: ["rad-034-167"],
          board: [
            ...runeBoard(12),
            { cardId: firstId },
            { cardId: secondId, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const first = cast(game);
    game.pass();
    play(game, "rad-034-167", [[first]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[first].location).toBe("p2:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "moved" || e.type === "damage")).toEqual([]);
  });
  it("another effect moving the unit to the chosen destination does not satisfy Rage's move", () => {
    const tide = "ogn-199-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [rage], board: runeBoard(12) },
        p2: {
          hand: [tide],
          board: [
            ...runeBoard(12),
            { cardId: firstId },
            { cardId: secondId, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    game.act("p1", { type: "endTurn" });
    game.settle({ triggerOrder: "listed" });
    game.power("p2", runeIds.chaos);
    const hidden = game.id("p2", tide);
    game.act("p2", { type: "hide", card: hidden, location: "battlefield:0" });
    game.act("p2", { type: "endTurn" });
    game.settle({ triggerOrder: "listed" });
    const first = cast(game);
    game.pass();
    game.act("p2", { type: "play", card: hidden });
    game.act("p2", { type: "chooseTargets", targets: [[first]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[first]).toMatchObject({ location: "battlefield:0", movesThisTurn: 1 });
    expect(game.state.cards[hidden].location).toBe("p2:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "damage")).toEqual([]);
  });
  it.each([false, true])(
    "Rage's linked fight requires its applied movement cost to be paid (pay=%s)",
    (pay) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [rage], board: runeBoard(12) },
          p2: {
            board: [
              { cardId: firstId },
              { cardId: secondId, location: "battlefield:0" },
              { cardId: "rad-062-167", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const first = cast(game);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toMatchObject({
        type: "effectPayment",
        player: "p1",
        cost: { energy: 1, power: 1 },
      });
      if (pay) {
        game.energy("p1", 1);
        game.power("p1", runeIds.calm);
      }
      const pending = game.state,
        action = { type: "payEffect" as const, pay };
      expect(applyAction(JSON.parse(JSON.stringify(pending)), "p1", action)).toEqual(
        applyAction(pending, "p1", action),
      );
      game.act("p1", action);
      if (pay) {
        expect(game.state.prompt?.type).toBe("targets");
        expect(game.state.cards[first].location).toBe("battlefield:0");
        choose(game);
        game.settle({ triggerOrder: "listed" });
        expect(game.state.cards[first].zone).toBe("trash");
        expect(game.state.cards[game.id("p2", secondId)].damage).toBe(4);
      } else {
        expect(game.state.cards[first].location).toBe("p2:base");
        expect(game.state.prompt).toBeUndefined();
        expect(game.state.chain).toEqual([]);
        expect(game.state.events.filter((e) => e.type === "moved" || e.type === "damage")).toEqual(
          [],
        );
      }
    },
  );
  it("countering the original spell prevents both movement and the reflexive ability", () => {
    const game = basic(),
      first = cast(game),
      original = game.id("p1", rage, "chain");
    game.pass();
    play(game, "ogn-064-298", [[original]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).location).toBe("p2:base");
    expect(game.card(original).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((e) => e.type === "moved" || e.type === "damage")).toBe(false);
  });
  it("Wind Wall cannot counter the reflexive ability as though it were the original spell", () => {
    const game = basic();
    cast(game);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    game.pass();
    fund(game, "ogn-064-298", "p2");
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", "ogn-064-298", "hand"),
      targets: [[game.id("p1", rage, "trash")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", secondId))).toMatchObject({ damage: 4 });
  });
  it.each([true, false])(
    "pays Deflect once for each separate target, allowing the child payment to be declined (%s)",
    (payCost) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [rage], board: runeBoard(12) },
          p2: {
            board: [
              { cardId: "ogn-013-298" },
              { cardId: "ogn-013-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const [first, second] = game.ids("p2", "ogn-013-298");
      fund(game, rage);
      const action = {
        type: "play" as const,
        card: game.id("p1", rage, "hand"),
        targets: [[first]],
        destinations: ["battlefield:0" as const],
      };
      game.playerOne.expectFailure(action);
      game.playerOne.power(runeIds.fury, 1);
      game.act("p1", action);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[second]] });
      if (payCost) game.playerOne.power(runeIds.mind, 1);
      game.playerOne.chooseTargets([[second]], { payCost });
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      for (const id of [first, second])
        expect(game.card(id).zone).toBe(payCost ? "trash" : "board");
    },
  );
  it("keeps unit damage sources, so spell bonuses and effect-damage prevention do not alter the fight", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [rage],
          trash: ["ogn-037-298"],
          board: [...runeBoard(12), { cardId: "ogn-032-298" }],
        },
        p2: {
          hand: ["ogn-145-298"],
          board: [
            ...runeBoard(12),
            { cardId: firstId },
            { cardId: secondId, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-296-298", fields[1]],
    );
    game.playerOne.activate(game.id("p1", "ogn-032-298"), 0);
    game.settle({ triggerOrder: "listed" });
    const first = cast(game);
    game.settle({ triggerOrder: "listed" });
    const second = choose(game);
    game.pass();
    play(game, "ogn-145-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second).damage).toBe(4);
    expect(game.state.prompt).toBeUndefined();
    expect(game.id("p1", "ogn-037-298", "trash")).toBeDefined();
  });
  it("resumes the linked target choice identically after JSON serialization", () => {
    const game = basic(),
      first = cast(game);
    game.settle({ triggerOrder: "listed" });
    const snapshot = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseTargets" as const, targets: [[game.id("p2", secondId)]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(applyAction(snapshot, "p1", action)))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
  });
});
