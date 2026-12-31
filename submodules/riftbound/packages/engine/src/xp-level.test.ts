import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  definition,
  keyword,
  might,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const diplomat = "unl-092-219",
  herald = "unl-034-219",
  gromp = "unl-100-219",
  soldier = "unl-151-219",
  scorch = "unl-016-219",
  moss = "unl-047-219",
  gust = "unl-075-219",
  gem = "unl-094-219",
  yi = "unl-113-219",
  visionary = "unl-098-219",
  apprentice = "unl-040-219",
  experience = "unl-031-219",
  crowd = "unl-102-219",
  protector = "unl-162-219",
  keeper = "unl-203-219",
  rose = "unl-109-219",
  heirloom = "unl-158-219",
  kha = "unl-119-219",
  root = "unl-127-219",
  nilah = "unl-115-219",
  snapjaws = "unl-129-219",
  sergeant = "unl-157-219",
  body = "ogn-126-298",
  order = "ogn-214-298",
  calm = "ogn-042-298",
  fury = "ogn-007-298",
  unit = "ogn-219-298",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  svell = "sfd-059-221";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 12 }, () => ({ cardId: body })),
          ...[order, order, calm, fury].map((cardId) => ({ cardId })),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(12);
  game.playerOne.power(body, 2);
  game.playerOne.power(order, 2);
  game.playerOne.power(calm);
  game.playerOne.power(fury);
  return game;
}

function play(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.play(game.id("p1", cardId, "hand"));
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.move([game.id("p1", cardId)], "battlefield:0");
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}
function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function spend(game: RiftboundTestEngine, cardId = crowd) {
  game.playerOne.activate(game.id("p1", cardId), 0);
  game.settle({ triggerOrder: "listed" });
}
describe("XP state and Hunt", () => {
  it("gains XP on the chain, records it publicly, and preserves it across turns and JSON", () => {
    const game = setup({ xp: 1000, hand: [diplomat] });
    game.playerOne.play(game.id("p1", diplomat));
    expect(game.playerOne.state.xp).toBe(1000);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(1001);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "xpGained", player: "p1", amount: 1 }),
    );
    expect(projectGame(game.state, "p2").players.p1.xp).toBe(1001);
    nextTurn(game);
    expect(game.playerOne.state).toMatchObject({ xp: 1001, xpGainedThisTurn: 0 });
    const state = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(state, "p2", { type: "endTurn" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.players.p1.xp).toBe(1001);
  });
  it("Herald's play trigger grants two XP", () => {
    const game = setup({ hand: [herald] });
    play(game, herald);
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("Hunt grants its value on both conquer and hold", () => {
    const game = setup({ board: [{ cardId: gromp }] });
    conquer(game, gromp);
    expect(game.playerOne.state.xp).toBe(3);
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.xp).toBe(6);
  });
  it("Hunt does not trigger when a different unit scores elsewhere", () => {
    const game = setup({ board: [{ cardId: gromp }, { cardId: unit }] });
    conquer(game, unit);
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("copied Hunt values sum into one six-XP trigger", () => {
    const game = setup({ board: [{ cardId: gromp }, { cardId: svell }] });
    const target = game.id("p1", gromp);
    game.playerOne.activate(game.id("p1", svell), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(target), "hunt")).toBe(6);
    conquer(game, gromp);
    expect(
      game.state.events.filter((event) => event.type === "xpGained").map((event) => event.amount),
    ).toEqual([6]);
  });
  it("XP is independent for the two players", () => {
    const game = setup({ hand: [diplomat] }, { xp: 12 });
    play(game, diplomat);
    expect(game.playerOne.state.xp).toBe(1);
    expect(game.playerTwo.state.xp).toBe(12);
  });
  it("gain-XP counts current friendly units, including its source, without counting runes", () => {
    const game = setup(
      { hand: [sergeant], board: [{ cardId: unit }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    play(game, sergeant);
    expect(game.playerOne.state.xp).toBe(3);
  });
});
describe("Level clauses", () => {
  for (const [cardId, threshold, bonus, granted] of [
    [scorch, 3, 1, undefined],
    [moss, 3, 1, "deflect"],
    [gust, 3, 1, "ganking"],
    [gem, 6, 1, undefined],
    [yi, 6, 0, "deflect"],
    [visionary, 11, 4, undefined],
  ] as const)
    for (const active of [false, true])
      it(`${cardId} ${active ? "activates at" : "is inactive below"} Level ${threshold}`, () => {
        const game = setup({ xp: threshold - (active ? 0 : 1), board: [{ cardId }] });
        const card = game.card(game.id("p1", cardId));
        expect(might(game.state, card)).toBe((definition(card).might ?? 0) + (active ? bonus : 0));
        expect(keyword(game.state, card, "level")).toBeGreaterThan(0);
        if (granted) expect(keyword(game.state, card, granted)).toBe(active ? 1 : 0);
        if (cardId === yi) expect(keyword(game.state, card, "ganking")).toBe(active ? 1 : 0);
      });
  it("new XP activates existing units' Might and keywords immediately", () => {
    const game = setup({ xp: 2, hand: [diplomat], board: [{ cardId: moss }] });
    const id = game.id("p1", moss);
    play(game, diplomat);
    expect(game.might(id)).toBe(4);
    expect(keyword(game.state, game.card(id), "deflect")).toBe(1);
  });
  it("spending below Level removes bonuses immediately before the paid ability resolves", () => {
    const game = setup({ xp: 3, board: [{ cardId: moss }, { cardId: crowd }] });
    const id = game.id("p1", moss);
    game.playerOne.activate(game.id("p1", crowd), 0);
    expect(game.playerOne.state.xp).toBe(1);
    expect(game.might(id)).toBe(3);
    expect(keyword(game.state, game.card(id), "deflect")).toBe(0);
  });
  for (const cardId of [soldier, scorch])
    for (const xp of [2, 3])
      it(`${cardId} enters ${xp === 3 ? "ready" : "exhausted"} at ${xp} XP`, () => {
        const game = setup({ xp, hand: [cardId] });
        play(game, cardId);
        expect(game.card(game.id("p1", cardId)).ready).toBe(xp === 3);
      });
  for (const xp of [5, 6])
    it(`Wuju Apprentice's play trigger checks Level at ${xp} XP`, () => {
      const game = setup({ xp, hand: [apprentice] });
      const before = game.playerOne.state.deck.length;
      play(game, apprentice);
      expect(game.playerOne.state.deck.length).toBe(before - (xp === 6 ? 1 : 0));
    });
  for (const xp of [5, 6])
    it(`Combat Experience grants ${xp === 6 ? 3 : 1} Might at ${xp} XP`, () => {
      const game = setup({ xp, hand: [experience], board: [{ cardId: unit }] });
      const id = game.id("p1", unit);
      game.playerOne.play(game.id("p1", experience), { targets: [[id]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.might(id)).toBe(xp === 6 ? 7 : 5);
    });
});
describe("XP costs", () => {
  for (const cardId of [crowd, protector])
    it(`${cardId} pays two XP before buffing on resolution`, () => {
      const game = setup({ xp: 2, board: [{ cardId }] });
      const id = game.id("p1", cardId);
      game.playerOne.activate(id, 0);
      expect(game.playerOne.state.xp).toBe(0);
      expect(game.card(id).buff).toBe(0);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(id).buff).toBe(1);
    });
  it("insufficient XP rejects without exhausting the source or consuming other resources", () => {
    const game = setup({ xp: 2, legend: keeper });
    const before = game.state;
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", keeper), ability: 0 });
    expect(game.state).toEqual(before);
    expect(
      game.playerOne.hasSuggestedAction(
        (action) => action.type === "activate" && action.card === game.id("p1", keeper),
      ),
    ).toBe(false);
  });
  for (const costOrder of [
    ["xp", "exhaust"],
    ["exhaust", "xp"],
  ] as const)
    it(`allows XP and exhaustion costs in order ${costOrder.join(", ")}`, () => {
      const game = setup({ xp: 3, legend: keeper });
      const legend = game.id("p1", keeper),
        before = game.playerOne.state.hand.length;
      game.playerOne.activate(legend, 0, { costOrder: [...costOrder] });
      expect(game.playerOne.state.xp).toBe(0);
      expect(game.card(legend).ready).toBe(false);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand.length).toBe(before + 1);
    });
  it("requires each cost exactly once and preserves XP on rejected permutations", () => {
    const game = setup({ xp: 3, legend: keeper });
    const before = game.state;
    for (const costOrder of [["xp"], ["exhaust"], ["xp", "xp"]] as const)
      game.playerOne.expectFailure({
        type: "activate",
        card: game.id("p1", keeper),
        ability: 0,
        costOrder: [...costOrder],
      });
    expect(game.state).toEqual(before);
  });
  it("Shepherd's Heirloom gains XP on play and spends it to Equip", () => {
    const game = setup({ hand: [heirloom], board: [{ cardId: unit }] });
    play(game, heirloom);
    expect(game.playerOne.state.xp).toBe(1);
    const gear = game.id("p1", heirloom),
      host = game.id("p1", unit);
    game.playerOne.activate(gear, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.card(gear).attachedTo?.id).toBe(host);
    expect(game.might(host)).toBe(6);
  });
  it("Weaponmaster still pays an Equip XP cost without reducing it", () => {
    const weaponmaster = "sfd-113-221";
    const game = setup({ xp: 1, hand: [weaponmaster], board: [{ cardId: heirloom }] });
    play(game, weaponmaster);
    game.playerOne.chooseTargets([[game.id("p1", heirloom)]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("equipPayment");
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.card(game.id("p1", heirloom)).attachedTo?.id).toBe(game.id("p1", weaponmaster));
  });
  it("Blood Rose can ready an enemy unit by spending XP and exhausting", () => {
    const game = setup(
      { xp: 3, board: [{ cardId: rose }] },
      { board: [{ cardId: unit, ready: false }] },
    );
    game.playerOne.activate(game.id("p1", rose), 0, { targets: [[game.id("p2", unit)]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.card(game.id("p2", unit)).ready).toBe(true);
  });
  it("Blood Rose offers its Energy payment on friendly unit play", () => {
    const game = setup({ hand: [diplomat], board: [{ cardId: rose }] });
    play(game, diplomat);
    expect(game.state.prompt?.type).toBe("targets");
    const energy = game.playerOne.state.energy;
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(energy - 1);
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("Keeper gains XP on hold independently from its unit's Hunt", () => {
    const game = setup({ legend: keeper, board: [{ cardId: gromp, location: "battlefield:0" }] });
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.xp).toBe(4);
  });
  it("Kha'Zix can decline its attack payment without losing XP", () => {
    const game = setup(
      { xp: 3, board: [{ cardId: kha }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", kha)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.playerOne.state.xp).toBe(3);
  });
  it("Kha'Zix spends XP at finalization, then deals its Might on resolution", () => {
    const game = setup(
      { xp: 3, board: [{ cardId: kha }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit);
    game.playerOne.move([game.id("p1", kha)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargets([[enemy]]);
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.card(enemy).zone).toBe("board");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).zone).toBe("trash");
  });
});
describe("other XP events", () => {
  it("Mister Root gains two for moving to a battlefield, but not for returning to base", () => {
    const game = setup({ hand: ["ogs-011-024"], board: [{ cardId: root }] });
    conquer(game, root);
    expect(game.playerOne.state.xp).toBe(2);
    const id = game.id("p1", root);
    game.playerOne.play(game.id("p1", "ogs-011-024"), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("Nilah gains one XP on movement", () => {
    const game = setup({ board: [{ cardId: nilah }] });
    conquer(game, nilah);
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("Vicious Snapjaws gains XP for another friendly unit dying", () => {
    const game = setup({ hand: [kill], board: [{ cardId: snapjaws }, { cardId: unit }] });
    game.playerOne.play(game.id("p1", kill), { targets: [[game.id("p1", unit)]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(1);
  });
});

describe("XP interaction boundaries", () => {
  it("a pending Hunt trigger survives its source leaving the board", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: gromp }] });
    const id = game.id("p1", gromp);
    game.playerOne.move([id], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.state.chain.length).toBeGreaterThan(0);
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.xp).toBe(3);
  });
  it("Level follows the new controller's XP and switches off when control returns", () => {
    const takeover = "sfd-202-221";
    const game = setup(
      { xp: 3, hand: [takeover] },
      { xp: 0, board: [{ cardId: moss, location: "battlefield:0" }] },
    );
    const id = game.id("p2", moss);
    expect(game.might(id)).toBe(3);
    game.playerOne.play(game.id("p1", takeover), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).controller).toBe("p1");
    expect(game.might(id)).toBe(4);
    expect(keyword(game.state, game.card(id), "deflect")).toBe(1);
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    nextTurn(game);
    expect(game.card(id).controller).toBe("p2");
    expect(game.might(id)).toBe(3);
    expect(keyword(game.state, game.card(id), "deflect")).toBe(0);
  });
  it("a later XP gain does not retroactively trigger a Level-gated play ability", () => {
    const game = setup({ xp: 5, hand: [apprentice], board: [{ cardId: rose }] });
    const before = game.playerOne.state.deck.length;
    play(game, apprentice);
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(6);
    expect(game.playerOne.state.deck.length).toBe(before);
  });
  it("countering a paid XP ability does not refund XP", () => {
    const counter = "sfd-045-221";
    const game = setup(
      { xp: 3, board: [{ cardId: kha }] },
      {
        hand: [counter],
        board: [{ cardId: unit, location: "battlefield:0" }, { cardId: calm }, { cardId: calm }],
      },
    );
    game.playerOne.move([game.id("p1", kha)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargets([[game.id("p2", unit)]]);
    const chain = game.state.chain.at(-1)!.id;
    game.pass();
    game.playerTwo.energy(2);
    game.playerTwo.power(calm);
    game.playerTwo.play(game.id("p2", counter), { targets: [[chain]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.card(game.id("p2", unit))).toMatchObject({ zone: "board", damage: 0 });
  });
  it("serializes XP costs and preserves legal suggestions", () => {
    const game = setup({ xp: 3, legend: keeper });
    const action = {
      type: "activate" as const,
      card: game.id("p1", keeper),
      ability: 0,
      costOrder: ["xp" as const, "exhaust" as const],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
