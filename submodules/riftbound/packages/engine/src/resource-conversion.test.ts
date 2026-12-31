import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  suggestedActions,
  projectGame,
  keyword,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const anomaly = "sfd-083-221",
  henge = "sfd-117-221",
  sivir = "sfd-143-221",
  prize = "sfd-075-221",
  unit = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-295-298"],
  );
}

function activate(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  game.asPlayer(player).activate(game.id(player, cardId), 0);
}
function strength(game: RiftboundTestEngine, id = game.id("p1", sivir, "board")) {
  return game.might(id);
}
function spent(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.asPlayer(player).state.powerSpentThisTurn ?? 0;
}

describe("resource conversion Add abilities", () => {
  it.each([0, 1, 3])(
    "Henge converts exactly %s Energy to unrestricted universal Power",
    (amount) => {
      const game = setup({ board: [{ cardId: henge }] });
      game.playerOne.energy(4);
      const priority = game.state.priority;
      activate(game, henge);
      expect(game.state.chain).toHaveLength(0);
      expect(game.state.prompt).toMatchObject({ type: "payEnergy", player: "p1" });
      expect(game.card(game.id("p1", henge)).ready).toBe(false);
      game.playerOne.payEnergy(amount);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.priority).toBe(priority);
      expect(game.playerOne.state).toMatchObject({
        energy: 4 - amount,
        power: { universal: amount },
      });
      expect(spent(game)).toBe(0);
    },
  );
  it.each([0, 1, 3])("Anomaly converts exactly %s mixed-domain Power to Energy", (amount) => {
    const game = setup({ board: [{ cardId: anomaly }] });
    game.playerOne.power(runes.calm, 1);
    game.playerOne.power(runes.mind, 2);
    activate(game, anomaly);
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.prompt).toMatchObject({ type: "payPower", player: "p1" });
    game.playerOne.payPower(amount, {
      power: (["calm", "mind", "mind"] as const).slice(0, amount),
    });
    expect(game.playerOne.state.energy).toBe(amount);
    expect(Object.values(game.playerOne.state.power).reduce((a, b) => a + b, 0)).toBe(3 - amount);
    expect(spent(game)).toBe(amount);
    expect(game.state.priority).toBe("p1");
  });
  it.each([henge, anomaly])(
    "rejects invalid payment amounts and other players atomically (%s)",
    (cardId) => {
      const game = setup({ board: [{ cardId }] });
      game.playerOne.energy(2);
      game.playerOne.power(runes.body, 2);
      activate(game, cardId);
      const type = cardId === henge ? "payEnergy" : "payPower",
        before = game.state;
      for (const amount of [-1, 0.5, 3, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
        game.playerOne.expectFailure({ type, amount });
      game.playerTwo.expectFailure({ type, amount: 0 });
      game.playerTwo.expectFailure({ type: "pass" });
      expect(game.state).toEqual(before);
      expect(spent(game)).toBe(0);
    },
  );
  it("rejects mismatched Power selections without spending or adding resources", () => {
    const game = setup({ board: [{ cardId: anomaly }] });
    game.playerOne.power(runes.body, 2);
    activate(game, anomaly);
    const before = game.state;
    game.playerOne.expectFailure({ type: "payPower", amount: 1, power: ["mind"] });
    game.playerOne.expectFailure({ type: "payPower", amount: 1, power: ["body", "body"] });
    expect(game.state).toEqual(before);
    expect(spent(game)).toBe(0);
  });
  it.each([henge, anomaly])(
    "suggests all payable amounts and resumes from serialized state (%s)",
    (cardId) => {
      const game = setup({ board: [{ cardId }] });
      game.playerOne.energy(2);
      game.playerOne.power(runes.calm, 2);
      activate(game, cardId);
      const type = cardId === henge ? "payEnergy" : "payPower",
        saved = JSON.parse(JSON.stringify(game.state));
      const options = [...suggestedActions(saved, "p1")].filter((a) => a.type === type);
      expect(options).toEqual([0, 1, 2].map((amount) => ({ type, amount })));
      for (const action of options) expect(applyAction(saved, "p1", action).ok).toBe(true);
      const action = { type, amount: 2 } as const;
      const restored = applyAction(saved, "p1", action);
      game.act("p1", action);
      expect(restored.ok && restored.state).toEqual(game.state);
    },
  );
  it("allows runes during Energy payment but denies an opponent a reaction window", () => {
    const game = setup({ board: [{ cardId: henge }] }, { hand: ["sfd-045-221"] });
    activate(game, henge);
    game.playerTwo.expectFailure({ type: "play", card: game.id("p2", "sfd-045-221", "hand") });
    game.playerOne.energy(2);
    game.playerOne.payEnergy(2);
    expect(game.playerOne.state.power.universal).toBe(2);
  });
  it("preserves two nested conversion payments around a sacrificed Gold Add", () => {
    const game = setup({ board: [{ cardId: henge }, { cardId: anomaly }, { cardId: "sfd-t03" }] });
    activate(game, henge);
    const outer = game.state.prompt;
    activate(game, anomaly);
    const inner = game.state.prompt,
      gold = game.id("p1", "sfd-t03");
    game.playerOne.activate(gold, 0, { costs: [[gold]] });
    expect(game.state.prompt).toEqual(inner);
    game.playerOne.payPower(1);
    expect(game.state.prompt).toEqual(outer);
    expect(game.playerOne.state.energy).toBe(1);
    game.playerOne.payEnergy(1);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.resolution).toBeUndefined();
    expect(game.playerOne.state).toMatchObject({ energy: 0, power: { universal: 1 } });
    expect(game.card(gold).zone).not.toBe("board");
    expect(spent(game)).toBe(1);
  });
  it("restores a triggered gear payment after converting Ornn's restricted Power through both gears", () => {
    const game = setup({
      legend: "sfd-189-221",
      board: [
        { cardId: henge },
        { cardId: anomaly },
        { cardId: "ogn-152-298" },
        { cardId: "ogn-078-298" },
      ],
    });
    const lee = game.id("p1", "ogn-078-298");
    activate(game, "ogn-078-298");
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("targets");
    activate(game, henge);
    activate(game, anomaly);
    activate(game, "sfd-189-221");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({ type: "payPower", amount: 1 });
    game.playerOne.payPower(1);
    game.playerOne.payEnergy(1);
    expect(game.state.prompt).toEqual(prompt);
    expect(game.playerOne.state.gearPower?.universal).toBe(0);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(lee).ready).toBe(true);
    expect(spent(game)).toBe(2);
  });
  it("Henge can interrupt a spell's resolving Power payment without losing the spell's amount", () => {
    const game = setup(
      { hand: ["ogn-268-298"], board: [{ cardId: henge }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.energy(getGameplayCard("ogn-268-298").cost.energy);
    game.playerOne.play(game.id("p1", "ogn-268-298", "hand"), { targets: [["battlefield:0"]] });
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    activate(game, henge);
    game.playerOne.energy(2);
    game.playerOne.payEnergy(2);
    expect(game.state.prompt).toEqual(prompt);
    game.playerOne.payPower(2);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", unit, "board")).damage).toBe(2);
    expect(spent(game)).toBe(2);
  });
  it.each([false, true])(
    "journals Add payments inside a suspended death replacement exactly once (nested=%s)",
    (nested) => {
      const armory = "ogn-023-298",
        vengeance = "ogn-229-298";
      const game = setup({
        legend: "sfd-189-221",
        hand: [unit, vengeance],
        board: [
          { cardId: anomaly },
          { cardId: armory },
          { cardId: henge },
          { cardId: unit, location: "battlefield:0" },
        ],
      });
      const target = game.id("p1", unit, "board");
      game.playerOne.activate(game.id("p1", armory), 0, {
        targets: [[target]],
        costs: [[game.id("p1", unit, "hand")]],
      });
      game.settle({ triggerOrder: "listed" });
      game.playerOne.energy(4);
      game.playerOne.power(runes.order, 2);
      game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[target]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt?.type).toBe("replacementPayment");
      activate(game, henge);
      expect(game.state.prompt?.type).toBe("payEnergy");
      const before = game.state;
      game.playerOne.expectFailure({ type: "payDeathReplacement", pay: true });
      expect(game.state).toEqual(before);
      if (nested) {
        activate(game, anomaly);
        activate(game, "sfd-189-221");
        game.playerOne.payPower(1);
        expect(game.state.prompt?.type).toBe("payEnergy");
      } else game.playerOne.energy(1);
      const action = { type: "payEnergy" as const, amount: 1 },
        saved = JSON.parse(JSON.stringify(game.state));
      const restored = applyAction(saved, "p1", action);
      game.act("p1", action);
      expect(restored.ok && restored.state).toEqual(game.state);
      expect(game.state.prompt?.type).toBe("replacementPayment");
      game.playerOne.payDeathReplacement(true);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target)).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
      });
      expect(game.state.events.filter((e) => e.type === "energyPaid")).toHaveLength(1);
      expect(spent(game)).toBe(nested ? 4 : 3);
      expect(game.state.suspendedAction).toBeUndefined();
    },
  );
  it("cannot convert spell-only Energy or spell-only Power", () => {
    const game = setup({
      legend: "ogn-247-298",
      board: [{ cardId: henge }, { cardId: anomaly }, { cardId: "ogs-014-024" }],
    });
    activate(game, henge);
    activate(game, "ogs-014-024");
    expect(game.playerOne.state.spellEnergy).toBe(2);
    game.playerOne.expectFailure({ type: "payEnergy", amount: 1 });
    game.playerOne.payEnergy(0);
    activate(game, anomaly);
    activate(game, "ogn-247-298");
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
    game.playerOne.expectFailure({ type: "payPower", amount: 1 });
    expect([...suggestedActions(game.state, "p1")].filter((a) => a.type === "payPower")).toEqual([
      { type: "payPower", amount: 0 },
    ]);
    game.playerOne.payPower(0);
    expect(game.playerOne.state.spellEnergy).toBe(2);
    expect(spent(game)).toBe(0);
  });
  it("borrowed Anomaly text remains a unit ability and cannot consume Ornn's restricted Power", () => {
    const game = setup({
      legend: "sfd-189-221",
      board: [{ cardId: anomaly }, { cardId: "ogn-111-298" }],
    });
    const heimer = game.id("p1", "ogn-111-298"),
      gear = game.id("p1", anomaly);
    const option = activatedAbilities(game.state, game.card(heimer)).find((a) =>
      String(a.id).includes(gear),
    );
    if (!option) throw new Error("Missing borrowed ability");
    game.playerOne.activate(heimer, option.id);
    activate(game, "sfd-189-221");
    game.playerOne.expectFailure({ type: "payPower", amount: 1 });
    game.playerOne.power(runes.calm);
    game.playerOne.payPower(1);
    expect(game.playerOne.state.energy).toBe(1);
    expect(game.playerOne.state.gearPower?.universal).toBe(1);
  });
  it("emits gear-use triggers only after the conversion has completed", () => {
    const game = setup({ board: [{ cardId: henge }, { cardId: prize }] });
    const target = game.id("p1", prize);
    activate(game, henge);
    expect(strength(game, target)).toBe(3);
    expect(game.state.chain).toHaveLength(0);
    game.playerOne.payEnergy(0);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, target)).toBe(4);
  });
});
describe("Sivir, Mercenary counts Power actually spent", () => {
  it.each([sivir, "sfd-143a-221"])(
    "gains Might and Ganking at two Power, rather than when generating it (%s)",
    (id) => {
      const game = setup({
        board: [{ cardId: id, location: "battlefield:0" }, { cardId: anomaly }],
      });
      const target = game.id("p1", id, "board");
      game.playerOne.power(runes.mind, 2);
      expect(strength(game, target)).toBe(4);
      expect(spent(game)).toBe(0);
      activate(game, anomaly);
      game.playerOne.payPower(2);
      expect(strength(game, target)).toBe(6);
      expect(keyword(game.state, game.card(target), "ganking")).toBe(1);
      expect(projectGame(game.state, "p2").players.p1.powerSpentThisTurn).toBe(2);
      game.playerOne.move([target], "battlefield:1");
      expect(game.card(target).location).toBe("battlefield:1");
    },
  );
  it.each([false, true])(
    "counts its own base and Accelerate payments (accelerate=%s)",
    (accelerate) => {
      const game = setup({ hand: [sivir] });
      game.playerOne.energy(accelerate ? 5 : 4);
      game.playerOne.power(runes.chaos, accelerate ? 2 : 1);
      const card = game.id("p1", sivir, "hand");
      game.playerOne.play(card, { accelerate });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(card).ready).toBe(accelerate);
      expect(strength(game, card)).toBe(accelerate ? 6 : 4);
      expect(spent(game)).toBe(accelerate ? 2 : 1);
    },
  );
  it("counts separate payments including hiding and Deflect, and clears for both players at the next turn", () => {
    const game = setup(
      {
        hand: ["sfd-139-221"],
        board: [{ cardId: sivir, location: "battlefield:0" }, { cardId: "sfd-052-221" }],
      },
      { board: [{ cardId: "ogn-013-298", location: "battlefield:1" }] },
    );
    game.playerOne.power(runes.mind, 2);
    game.playerOne.hide(game.id("p1", "sfd-139-221", "hand"), "battlefield:0");
    expect(spent(game)).toBe(1);
    expect(strength(game)).toBe(4);
    game.playerOne.activate(game.id("p1", "sfd-052-221"), 0, {
      targets: [[game.id("p2", "ogn-013-298")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(spent(game)).toBe(2);
    expect(strength(game)).toBe(6);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(spent(game)).toBe(0);
    expect(strength(game)).toBe(4);
    expect(keyword(game.state, game.card(game.id("p1", sivir)), "ganking")).toBe(0);
  });
  it("uses only its controller's spending, including on an opponent's turn", () => {
    const game = setup(
      { board: [{ cardId: sivir }, { cardId: anomaly }] },
      { board: [{ cardId: sivir }, { cardId: anomaly }] },
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.power(runes.calm, 2);
    activate(game, anomaly, "p2");
    game.playerTwo.payPower(2);
    expect(strength(game)).toBe(4);
    expect(strength(game, game.id("p2", sivir, "board"))).toBe(6);
    game.playerTwo.move([game.id("p2", sivir, "board")], "battlefield:0");
    game.pass();
    game.playerOne.power(runes.calm, 2);
    activate(game, anomaly);
    game.playerOne.payPower(2);
    expect(strength(game)).toBe(6);
  });
});
