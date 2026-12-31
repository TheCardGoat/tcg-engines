import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  findSuggestedAction,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const ezreal = "sfd-149-221",
  irelia = "sfd-141-221",
  unit = "ogn-219-298",
  cadet = "sfd-013-221",
  breacher = "sfd-029-221",
  keeper = "ogn-044-298",
  portal = "sfd-078-221",
  bellows = "sfd-080-221";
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

function fixture(hand: string[], copies = 1, extra: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup(
    {
      hand,
      ...extra,
      board: [
        ...Array.from({ length: copies }, () => ({ cardId: ezreal })),
        ...(extra.board ?? []),
      ],
    },
    p2,
  );
}
function fund(game: RiftboundTestEngine, id: string, energy = 0, power = 0) {
  const cost = getGameplayCard(id).cost;
  game.playerOne.energy(cost.energy + energy);
  if (cost.power + power) game.playerOne.power(runes[cost.domains[0]], cost.power + power);
}
function repeatPlay(game: RiftboundTestEngine, optionalCostPower?: number[]) {
  return {
    type: "play" as const,
    card: game.id("p1", bellows, "hand"),
    targets: [[], []],
    repeat: [0],
    ...(optionalCostPower === undefined ? {} : { optionalCostPower }),
  };
}
describe("Ezreal, Prodigy", () => {
  it("discards before drawing and cannot discard a card drawn by this trigger", () => {
    const game = setup({ hand: [ezreal, unit], deck: [keeper, breacher] });
    const discarded = game.id("p1", unit, "hand");
    play(game, ezreal);
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      reason: "discard",
      min: 1,
      max: 1,
      options: [discarded],
    });
    expect(game.playerOne.state.deck).toHaveLength(2);
    game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    game.playerOne.chooseCards([discarded]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(discarded).zone).toBe("trash");
    expect(game.playerOne.state.hand.map((id) => game.card(id).cardId)).toEqual([keeper, breacher]);
  });
  it("draws two even when the hand is empty", () => {
    const game = setup({ hand: [ezreal] });
    play(game, ezreal);
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.state.prompt).toBeUndefined();
  });
  it("keeps the play trigger after Ezreal returns to hand in response", () => {
    const retreat = "ogn-104-298";
    const game = setup({ hand: [ezreal, retreat] });
    fund(game, ezreal);
    game.playerOne.energy(1);
    const id = game.id("p1", ezreal);
    game.playerOne.play(id);
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", options: [id] });
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
  for (const allocation of [0, 1])
    it(`discounts Repeat ${allocation ? "Power" : "Energy"} separately from the base cost`, () => {
      const game = fixture([bellows]);
      fund(game, bellows, allocation, 1 - allocation);
      game.act("p1", repeatPlay(game, [allocation]));
      expect(game.state.chain).toHaveLength(1);
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.mind).toBe(0);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.played).toBe(1);
    });
  it("defaults to Energy and cannot turn excess Energy reduction into Power reduction", () => {
    const game = fixture([bellows], 3);
    fund(game, bellows);
    game.playerOne.expectFailure(repeatPlay(game));
    game.playerOne.power(runes.mind);
    game.act("p1", repeatPlay(game));
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  it("two copies can make Repeat free but cannot discount the base cost", () => {
    const game = fixture([bellows], 2);
    game.playerOne.expectFailure(repeatPlay(game, [1]));
    fund(game, bellows);
    game.act("p1", repeatPlay(game, [1]));
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  it("does not discount a spell when no optional cost was declared", () => {
    const game = fixture([bellows], 3);
    game.playerOne.energy(1);
    const action = { type: "play" as const, card: game.id("p1", bellows), targets: [[]] };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.mind);
    game.act("p1", action);
  });
  it("each independently chosen Repeat gets its own discount and resource allocation", () => {
    const game = fixture([bellows], 1, { board: [{ cardId: portal }] });
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", portal), 0);
    game.settle({ triggerOrder: "listed" });
    fund(game, bellows, 1, 1);
    game.act("p1", { ...repeatPlay(game, [0, 1]), repeat: [1, 0], targets: [[], [], []] });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
    expect(game.state.chain).toHaveLength(1);
  });
  it("combines Marai Spire and Ezreal only within the Repeat component", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-034-221"],
          board: [
            { cardId: ezreal, location: "battlefield:0" },
            ...Array.from({ length: 5 }, () => ({ cardId: runes.body })),
          ],
        },
      },
      ["sfd-211-221", "ogn-297-298"],
    );
    const id = game.id("p1", ezreal),
      action = {
        type: "play" as const,
        card: game.id("p1", "sfd-034-221"),
        repeat: [0],
        targets: [[id], [id]],
      };
    game.playerOne.energy(1);
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    expect(game.playerOne.state.energy).toBe(0);
  });
  for (const allocation of [0, 1])
    it(`discounts Accelerate ${allocation ? "Power" : "Energy"} and still enters ready`, () => {
      const game = fixture([breacher]);
      fund(game, breacher, allocation, 1 - allocation);
      const id = game.id("p1", breacher);
      game.playerOne.play(id, { accelerate: true, optionalCostPower: [allocation] });
      expect(game.card(id)).toMatchObject({ zone: "board", ready: true });
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.fury ?? 0).toBe(0);
    });
  it("cannot use the entering Ezreal's own discount to pay granted Accelerate", () => {
    const game = setup({ champion: ezreal, board: [{ cardId: breacher }] });
    fund(game, ezreal);
    game.playerOne.power(runes.chaos);
    const action = {
      type: "play" as const,
      card: game.id("p1", ezreal, "champion"),
      accelerate: true,
    };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(action.card).ready).toBe(true);
  });
  it("can declare a zero-cost Clockwork Keeper payment and still draw", () => {
    const game = fixture([keeper]);
    fund(game, keeper);
    game.playerOne.play(game.id("p1", keeper), { payAdditional: true, optionalCostPower: [1] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.calm ?? 0).toBe(0);
  });
  it("does not treat an undeclared optional payment as paid", () => {
    const game = fixture([keeper]);
    play(game, keeper);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("reduces a printed Energy-only additional cost to zero and retains its buff trigger", () => {
    const monkey = "sfd-098-221",
      game = fixture([monkey]);
    fund(game, monkey);
    game.playerOne.play(game.id("p1", monkey), { payAdditional: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", monkey)).buff).toBe(1);
  });
  it("discounts Accelerate and Blast Corps Cadet independently, with separate allocations", () => {
    const game = fixture(
      [],
      1,
      { champion: cadet, board: [{ cardId: breacher }] },
      {
        board: [{ cardId: unit, location: "battlefield:1" }],
      },
    );
    fund(game, cadet, 1, 1);
    game.playerOne.play(game.id("p1", cadet), {
      accelerate: true,
      payAdditional: true,
      optionalCostPower: [0, 1],
    });
    expect(game.card(game.id("p1", cadet)).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.state.prompt?.type).toBe("targets");
    const target = game.id("p2", unit);
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damage).toBe(2);
  });
  it("does not discount Equip activation costs", () => {
    const gear = "sfd-095-221",
      game = fixture([], 3, { board: [{ cardId: gear }] });
    const action = {
      type: "activate" as const,
      card: game.id("p1", gear),
      ability: 0,
      targets: [[game.id("p1", ezreal)]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.body);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(action.card).attachedTo?.id).toBe(game.id("p1", ezreal));
  });
  it("does not discount mandatory Deflect, even with surplus discounts on Repeat", () => {
    const jax = "ogn-161-298",
      game = fixture([bellows], 3, {}, { board: [{ cardId: jax }] });
    const target = game.id("p2", jax);
    const action = { ...repeatPlay(game, [2]), targets: [[target], [target]] };
    fund(game, bellows);
    game.playerOne.power(runes.body);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.body);
    game.act("p1", action);
    expect(game.playerOne.state.power.body).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  it("preserves non-resource optional payments such as Bard's exhausted legend", () => {
    const bard = "sfd-079-221",
      game = fixture([bard], 3);
    fund(game, bard);
    const action = {
      type: "play" as const,
      card: game.id("p1", bard),
      costs: [[game.id("p1", ezreal)]],
    };
    game.playerOne.expectFailure(action);
    game.act("p1", { ...action, costs: [] });
    expect(game.card(action.card).zone).toBe("board");
    expect(game.state.prompt).toBeUndefined();
  });
  it("uses current control rather than ownership and works while exhausted", () => {
    const game = setup({ hand: [keeper], board: [{ cardId: ezreal, owner: "p2", ready: false }] });
    fund(game, keeper);
    game.playerOne.play(game.id("p1", keeper), { payAdditional: true, optionalCostPower: [1] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("does not discount the opponent's optional costs", () => {
    const game = setup({ hand: [keeper] }, { board: [{ cardId: ezreal }] });
    fund(game, keeper);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", keeper),
      payAdditional: true,
      optionalCostPower: [1],
    });
  });
  it("applies Irelia's total-cost discount after optional-component discounts", () => {
    const game = fixture([bellows], 2, { board: [{ cardId: irelia }] });
    game.playerOne.energy(1);
    const id = game.id("p1", irelia);
    game.act("p1", { ...repeatPlay(game, [1]), targets: [[id], [id]], discountPower: 1 });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind ?? 0).toBe(0);
  });
  it("rejects invalid allocations and mismatched component counts atomically", () => {
    const game = fixture([bellows]);
    fund(game, bellows, 3, 3);
    const before = game.state;
    for (const allocation of [[], [0, 1], [-1], [2], [0.5], [NaN], [Infinity]])
      game.playerOne.expectFailure(repeatPlay(game, allocation));
    game.playerOne.expectFailure({ ...repeatPlay(game, [0]), repeat: [], targets: [[]] });
    expect(game.state).toEqual(before);
  });
  it("suggests the Power allocation that makes a pending Repeat affordable, including after serialization", () => {
    const rush = "sfd-188-221",
      game = fixture([rush], 1, { deck: [bellows, unit] });
    play(game, rush);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("inspectDeck");
    if (prompt?.type !== "inspectDeck") throw new Error("Expected inspection");
    game.playerOne.chooseCards([game.id("p1", bellows)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.power(runes.mind);
    const state = JSON.parse(JSON.stringify(game.state));
    const action = findSuggestedAction(
      state,
      "p1",
      (a) => a.type === "play" && a.repeat?.length === 1 && a.optionalCostPower?.[0] === 1,
    );
    expect(action).toBeDefined();
    if (!action) throw new Error("Missing affordable Repeat");
    const result = applyAction(state, "p1", action);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.players.p1.power.mind).toBe(0);
      expect(result.state.chain).toHaveLength(1);
    }
  });
  it("suggests normal plays that only become affordable with a Power allocation", () => {
    const game = fixture([keeper]);
    fund(game, keeper);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(
      actions.some(
        (a) =>
          a.type === "play" &&
          a.card === game.id("p1", keeper) &&
          a.payAdditional &&
          a.optionalCostPower?.[0] === 1,
      ),
    ).toBe(true);
  });
});
