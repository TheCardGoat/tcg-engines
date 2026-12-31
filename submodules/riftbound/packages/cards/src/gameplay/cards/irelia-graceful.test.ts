import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const irelia = "sfd-141-221",
  unit = "ogn-219-298",
  discipline = "ogn-058-298",
  stupefy = "ogn-095-298",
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

function fixture(hand: string[], p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup({ hand, board: [{ cardId: irelia }], ...p1 }, p2);
}
function action(game: RiftboundTestEngine, spell = bellows, discountPower?: number) {
  return {
    type: "play" as const,
    card: game.id("p1", spell, "hand"),
    targets: [[game.id("p1", irelia, "board")]],
    ...(discountPower === undefined ? {} : { discountPower }),
  };
}
describe("Irelia, Graceful", () => {
  it("defaults to reducing Energy and can make a one-Energy spell free", () => {
    const game = fixture([stupefy]);
    game.act("p1", action(game, stupefy));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  for (const discountPower of [0, 1])
    it(`allocates one discount to ${discountPower ? "Power" : "Energy"}`, () => {
      const game = fixture([bellows]);
      if (discountPower) game.playerOne.energy(1);
      else game.playerOne.power(runes.mind);
      game.act("p1", action(game, bellows, discountPower));
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.mind ?? 0).toBe(0);
      expect(game.card(game.id("p1", irelia)).damage).toBe(1);
    });
  it("does not provide both resource reductions from a single Irelia", () => {
    const game = fixture([bellows]);
    for (const choice of [0, 1]) game.playerOne.expectFailure(action(game, bellows, choice));
  });
  it("rejects invalid and unavailable allocations atomically", () => {
    const game = fixture([bellows]);
    game.playerOne.energy(2);
    game.playerOne.power(runes.mind, 2);
    const before = game.state;
    for (const choice of [-1, 0.5, 2, NaN, Infinity])
      game.playerOne.expectFailure(action(game, bellows, choice));
    expect(game.state).toEqual(before);
  });
  it("counts repeated choices of the same Irelia only once per spell", () => {
    const game = fixture([bellows]);
    const id = game.id("p1", irelia),
      play = {
        type: "play" as const,
        card: game.id("p1", bellows),
        targets: [[id], [id]],
        repeat: [0],
      };
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    game.playerOne.expectFailure({ ...play, discountPower: 2 });
    game.playerOne.expectFailure({ ...play, discountPower: 1 });
    game.playerOne.energy(1);
    game.act("p1", { ...play, discountPower: 1 });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  for (const discountPower of [0, 1, 2])
    it(`combines two chosen Irelias with ${discountPower} discounts assigned to Power`, () => {
      const game = fixture([bellows], { board: [{ cardId: irelia }, { cardId: irelia }] });
      const [first, second] = game.ids("p1", irelia, "board");
      game.playerOne.energy(discountPower);
      game.playerOne.power(runes.mind, 2 - discountPower);
      game.playerOne.play(game.id("p1", bellows), {
        targets: [[first], [second]],
        repeat: [0],
        discountPower,
      });
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.mind ?? 0).toBe(0);
    });
  it("does not count unchosen copies", () => {
    const game = fixture([bellows], { board: [{ cardId: irelia }, { cardId: irelia }] });
    game.playerOne.expectFailure(action(game, bellows, 2));
  });
  it("only discounts spells controlled by Irelia's controller", () => {
    const game = fixture(
      [discipline],
      { board: [{ cardId: unit }] },
      { board: [{ cardId: irelia }] },
    );
    game.playerOne.energy(1);
    const play = {
      type: "play" as const,
      card: game.id("p1", discipline),
      targets: [[game.id("p2", irelia)]],
    };
    game.playerOne.expectFailure(play);
    game.playerOne.energy(1);
    game.act("p1", play);
    game.settle({ triggerOrder: "listed" });
  });
  it("uses control rather than ownership", () => {
    const game = fixture([stupefy], { board: [{ cardId: irelia, owner: "p2" }] });
    const id = Object.values(game.state.cards).find((c) => c.cardId === irelia)!.id;
    game.playerOne.play(game.id("p1", stupefy), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not discount area effects that affect Irelia without choosing her", () => {
    const flurry = "ogn-133-298";
    const game = fixture([flurry], { board: [{ cardId: irelia, location: "battlefield:0" }] });
    const play = { type: "play" as const, card: game.id("p1", flurry) };
    game.playerOne.expectFailure(play);
    game.playerOne.energy(1);
    game.act("p1", play);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", irelia)).damage).toBe(1);
  });
  it("does not discount spells choosing other units", () => {
    const game = fixture([discipline], { board: [{ cardId: irelia }, { cardId: unit }] });
    game.playerOne.energy(1);
    const play = {
      type: "play" as const,
      card: game.id("p1", discipline),
      targets: [[game.id("p1", unit)]],
    };
    game.playerOne.expectFailure({ ...play, discountPower: 1 });
    game.playerOne.expectFailure(play);
    game.playerOne.energy(1);
    game.act("p1", play);
  });
  it("can apply the Power discount to Deflect on another target", () => {
    const frigid = "sfd-066-221",
      jax = "ogn-161-298";
    const game = fixture([frigid], {}, { board: [{ cardId: jax }] });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", frigid), {
      targets: [[game.id("p1", irelia)], [game.id("p2", jax)]],
      repeat: [0],
      discountPower: 1,
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(Object.values(game.playerOne.state.power).reduce((a, b) => a + b, 0)).toBe(0);
  });
  it("does not repay the discount if Irelia leaves in response", () => {
    const retreat = "ogn-104-298";
    const game = fixture([discipline, retreat]);
    const id = game.id("p1", irelia);
    game.playerOne.energy(1);
    game.act("p1", action(game, discipline));
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("applies after a floored Vex discount", () => {
    const vex = "sfd-146-221",
      big = "ogn-088-298";
    const game = fixture(
      [discipline],
      { board: [{ cardId: irelia }, { cardId: vex }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", vex)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.act("p1", action(game, discipline));
    expect(game.playerOne.state.energy).toBe(0);
    game.settle({ triggerOrder: "listed" });
  });
  it("enumerates discounts for an effect-driven play and cannot cancel a payable offer", () => {
    const rush = "sfd-188-221";
    const game = fixture([rush], { deck: [bellows, unit] });
    const id = game.playerOne.state.deck[0];
    play(game, rush);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const offered = {
      type: "play" as const,
      card: id,
      targets: [[game.id("p1", irelia)]],
      discountPower: 1,
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining(offered),
    );
    game.playerOne.expectFailure({ type: "cancelPlay" });
    game.act("p1", offered);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(id).zone).toBe("trash");
  });
  it("suggests both valid resource allocations and supports JSON continuation", () => {
    const game = fixture([bellows]);
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    const choices = [...suggestedActions(game.state, "p1")];
    for (const choice of [0, 1]) {
      const play = action(game, bellows, choice);
      expect(choices).toContainEqual(expect.objectContaining(play));
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", play)).toEqual(
        applyAction(game.state, "p1", play),
      );
    }
    game.act("p1", action(game, bellows, 1));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.power.mind).toBe(1);
  });
});
