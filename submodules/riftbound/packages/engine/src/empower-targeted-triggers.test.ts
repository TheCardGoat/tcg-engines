import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const matriarch = "ven-104-166",
  mel = "ven-110-166",
  grayback = "ven-124-166",
  ambessa = "ven-136-166",
  small = "ogn-044-298",
  caitlyn = "ogn-068-298",
  expensive = "ogn-150-298",
  unit = "ogn-219-298",
  gear = "unl-138-219",
  spell = "ogn-058-298",
  sanction = "ven-035-166";
const chaos = "ogn-166-298",
  order = "ogn-214-298",
  calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [chaos, order, calm].flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empowerMatriarch(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(chaos);
  g.playerOne.activate(g.id("p1", matriarch, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
function empowerMel(g: RiftboundTestEngine) {
  g.playerOne.activate(g.id("p1", mel, "board"), 0, { costs: [[g.id("p1", spell, "hand")]] });
  g.settle({ triggerOrder: "listed" });
}
function attack(g: RiftboundTestEngine, active = true) {
  if (active) {
    g.playerOne.energy(1);
    g.playerOne.power(order, 2);
    g.playerOne.activate(g.id("p1", ambessa, "board"), 0);
    g.settle({ triggerOrder: "listed" });
  }
  g.playerOne.move([g.id("p1", ambessa, "board")], "battlefield:0");
}
describe("Tail-Cloaked Matriarch", () => {
  it.each([small, caitlyn])(
    "replays %s from its owner's trash to base without resources",
    (card) => {
      const g = setup({ board: [{ cardId: matriarch }], trash: [card] }),
        id = g.id("p1", card, "trash");
      empowerMatriarch(g);
      g.playerOne.chooseTargets([[id]], { payCost: true });
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt?.type).toBe("finalizePlay");
      g.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:0" });
      g.playerOne.play(id);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(id)).toMatchObject({ zone: "board", location: "p1:base" });
      expect(g.playerOne.state.energy).toBe(0);
    },
  );
  it("rejects excessive Power, excessive Energy, spells, and another player's trash", () => {
    const g = setup(
      { board: [{ cardId: matriarch }], trash: [small, expensive, unit, spell] },
      { trash: [small] },
    );
    empowerMatriarch(g);
    for (const id of [
      g.id("p1", expensive, "trash"),
      g.id("p1", unit, "trash"),
      g.id("p1", spell, "trash"),
      g.id("p2", small, "trash"),
    ])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]], payCost: true });
  });
  it("may decline replaying a unit", () => {
    const g = setup({ board: [{ cardId: matriarch }], trash: [small] });
    empowerMatriarch(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", small, "trash")).zone).toBe("trash");
  });
});
describe("Mel, Defiant Soul", () => {
  it("discards a spell and banishes an eligible battlefield enemy", () => {
    const g = setup(
        { hand: [spell], board: [{ cardId: mel }] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      id = g.id("p1", spell, "hand"),
      target = g.id("p2", small, "board");
    empowerMel(g);
    expect(g.card(id).zone).toBe("trash");
    g.playerOne.chooseTargets([[target]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("banished");
  });
  it("rejects unit and gear discard payments", () => {
    const g = setup({ hand: [unit, gear], board: [{ cardId: mel }] });
    for (const card of [unit, gear])
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", mel, "board"),
        ability: 0,
        costs: [[g.id("p1", card, "hand")]],
      });
  });
  it("rejects base enemies, friendly units and enemies above three Might", () => {
    const g = setup(
      { hand: [spell], board: [{ cardId: mel }, { cardId: small, location: "battlefield:1" }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    empowerMel(g);
    const base = g.ids("p2", small, "board").find((id) => g.card(id).location === "p2:base")!;
    for (const id of [base, g.id("p1", small, "board"), g.id("p2", unit, "board")])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
  });
  it("rechecks target Might after a buff response", () => {
    const g = setup(
        { hand: [spell], board: [{ cardId: mel }] },
        { hand: [spell], board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      target = g.id("p2", small, "board");
    empowerMel(g);
    g.playerOne.chooseTargets([[target]]);
    g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", spell, "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("board");
    expect(g.might(target)).toBe(4);
  });
});
describe("Escaped Grayback", () => {
  it.each([false, true])("can kill another friendly unit or itself (%s)", (self) => {
    const g = setup({ board: [{ cardId: grayback }, { cardId: small }] }),
      id = g.id("p1", grayback, "board"),
      victim = self ? id : g.id("p1", small, "board");
    g.playerOne.activate(id, 0, { costs: [[victim]] });
    expect(g.card(victim).zone).toBe("trash");
    g.settle({ triggerOrder: "listed" });
    if (self) expect(g.card(id).empowered).toBeUndefined();
    else expect(g.might(id)).toBe(5);
  });
  it("rejects enemy and gear sacrifices", () => {
    const g = setup(
      { board: [{ cardId: grayback }, { cardId: gear }] },
      { board: [{ cardId: small }] },
    );
    for (const victim of [g.id("p1", gear, "board"), g.id("p2", small, "board")])
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", grayback, "board"),
        ability: 0,
        costs: [[victim]],
      });
  });
});
describe("Ambessa, Respected and Feared", () => {
  it("uses Assault Might for its empowered attack target", () => {
    const g = setup(
        { board: [{ cardId: ambessa }] },
        { board: [{ cardId: unit, buff: 2, location: "battlefield:0" }] },
      ),
      target = g.id("p2", unit, "board");
    attack(g);
    expect(g.might(g.id("p1", ambessa, "board"))).toBe(7);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("trash");
  });
  it("has no attack trigger before Empowered", () => {
    const g = setup(
      { board: [{ cardId: ambessa }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    attack(g, false);
    expect(g.state.prompt).toBeUndefined();
  });
  it("cannot kill an equal-Might enemy and rechecks after Disempower", () => {
    const g = setup(
        { hand: [sanction], board: [{ cardId: ambessa }] },
        {
          board: [
            { cardId: unit, buff: 2, location: "battlefield:0" },
            { cardId: unit, buff: 3, location: "battlefield:0" },
          ],
        },
      ),
      targets = g.ids("p2", unit, "board");
    g.playerOne.energy(3);
    g.playerOne.power(calm);
    attack(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[targets[1]]] });
    g.playerOne.chooseTargets([[targets[0]]]);
    g.playerOne.play(g.id("p1", sanction, "hand"), {
      modes: [1],
      targets: [[g.id("p1", ambessa, "board")]],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(targets[0]).zone).toBe("board");
  });
});
