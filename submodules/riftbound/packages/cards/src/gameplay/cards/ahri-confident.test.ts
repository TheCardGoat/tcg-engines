import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  effectiveMight,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const ahri = "rad-038-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  frigid = "sfd-066-221",
  smoke = "ogn-093-298",
  stupefy = "ogn-095-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: ahri }])] },
      p2: {
        ...p2,
        board: [...resources(), ...(p2.board ?? [{ cardId: unit, location: "battlefield:0" }])],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (g.state.priority !== player) g.pass();
  const c = getGameplayCard(cardId).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0]], c.power);
}
function cast(
  g: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(g, cardId, player);
  const id = g.id(player, cardId, "hand");
  g.asPlayer(player).play(id, { targets });
  g.settle({ triggerOrder: "listed" });
  return id;
}
function attack(g: RiftboundTestEngine, cardId = ahri) {
  const id = g.id("p1", cardId, "board"),
    target =
      g.ids("p2", unit, "board").find((id) => g.card(id).location === "battlefield:0") ??
      g.id("p2", big, "board");
  g.playerOne.move([id], "battlefield:0");
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt?.type).toBe("targets");
  const action = { type: "chooseTargets" as const, targets: [[target]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
  return { id, target };
}
function closeCombat(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "damage") g.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt) throw new Error(`Unexpected ${s.prompt.type}`);
    else if (s.showdown || s.chain.length) g.pass();
    else return;
  }
  throw new Error("Combat open");
}
describe("Ahri, Confident", () => {
  it.each([ahri, "rad-sp1-005"])("gets +1 from its own Disarm after attacking: %s", (cardId) => {
    const g = setup({ board: [{ cardId }] }),
      { id, target } = attack(g, cardId);
    expect(g.might(id)).toBe(5);
    expect(g.might(target)).toBe(3);
    expect(g.state.prompt).toBeUndefined();
  });
  it("gets one bonus per reduced unit rather than one per point of reduction", () => {
    const g = setup({ hand: [smoke] }),
      { id, target } = attack(g);
    cast(g, smoke, [[target]]);
    expect(g.might(target)).toBe(1);
    expect(g.might(id)).toBe(6);
  });
  it("does not trigger when a minimum prevents any reduction", () => {
    const g = setup({ hand: [smoke, stupefy] }),
      { id, target } = attack(g);
    cast(g, smoke, [[target]]);
    cast(g, stupefy, [[target]]);
    expect(g.might(target)).toBe(1);
    expect(g.might(id)).toBe(6);
  });
  it("recognizes further reductions below zero", () => {
    const g = setup({ hand: [frigid, frigid, frigid] }),
      { id, target } = attack(g);
    for (let i = 0; i < 3; i++) cast(g, frigid, [[target]]);
    expect(effectiveMight(g.state, g.card(target))).toBe(-3);
    expect(g.might(target)).toBe(0);
    expect(g.might(id)).toBe(8);
  });
  it("counts reductions of several enemies in one instruction separately", () => {
    const siphon = "ogn-266-298",
      g = setup(
        { hand: [siphon] },
        {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      ),
      { id } = attack(g);
    cast(g, siphon, [["battlefield:0"]]);
    expect(g.might(id)).toBe(8);
  });
  it("ignores friendly reductions and enemies at a different battlefield", () => {
    const g = setup(
        { hand: [frigid, frigid], board: [{ cardId: ahri }, { cardId: unit }] },
        {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      ),
      { id } = attack(g),
      distant = g.ids("p2", unit, "board").find((id) => g.card(id).location === "battlefield:1")!;
    cast(g, frigid, [[g.id("p1", unit, "board")]]);
    cast(g, frigid, [[distant]]);
    expect(g.might(id)).toBe(5);
  });
  it("does not credit an opponent reducing their own unit", () => {
    const g = setup({}, { hand: [frigid] }),
      { id, target } = attack(g);
    cast(g, frigid, [[target]], "p2");
    expect(g.might(id)).toBe(5);
  });
  it("recognizes the downward side of a Might swap", () => {
    const swap = "sfd-145-221",
      g = setup({ hand: [swap] }, { board: [{ cardId: big, location: "battlefield:0" }] }),
      { id, target } = attack(g);
    cast(g, swap, [[id], [target]]);
    expect(effectiveMight(g.state, g.card(target))).toBe(5);
    expect(g.might(id)).toBe(8);
  });
  it("does not boost an Ahri that leaves before the reduction ability resolves", () => {
    const retreat = "ogn-104-298",
      g = setup({ hand: [frigid, retreat] }),
      { id, target } = attack(g);
    fund(g, frigid);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[target]] });
    g.pass();
    g.pass();
    expect(g.state.chain.length).toBeGreaterThan(0);
    cast(g, retreat, [[id]]);
    expect(g.card(id)).toMatchObject({ zone: "hand", modifiers: [] });
  });
  it("expires its bonuses at turn end", () => {
    const g = setup({ hand: [frigid] }),
      { id, target } = attack(g);
    cast(g, frigid, [[target]]);
    expect(g.might(id)).toBe(6);
    closeCombat(g);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(4);
  });
  it("does not trigger when defending without a reduction", () => {
    const g = setup(
        { board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      id = g.id("p1", ahri, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.might(id)).toBe(4);
  });
  it("attributes a controlled Ahri's reductions to its controller rather than owner", () => {
    const g = setup({ board: [{ cardId: ahri, owner: "p2" }] }),
      { id } = attack(g);
    expect(g.card(id).owner).toBe("p2");
    expect(g.might(id)).toBe(5);
  });
  it("does not count a harmful instruction replaced by Gangplank's Might increase", () => {
    const gp = "ven-086-166",
      g = setup(
        { hand: [frigid] },
        {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: gp, location: "battlefield:0" },
          ],
        },
      ),
      target = g.id("p2", gp, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.power(runes.body, 2);
    g.playerTwo.activate(target, 0);
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    const { id } = attack(g);
    const before = effectiveMight(g.state, g.card(target));
    cast(g, frigid, [[target]]);
    expect(effectiveMight(g.state, g.card(target))).toBe(before + 3);
    expect(g.might(id)).toBe(5);
  });
  it("each local Ahri observes both independently resolved Disarm reductions", () => {
    const g = setup({ board: [{ cardId: ahri }, { cardId: ahri }] }),
      ids = g.ids("p1", ahri, "board"),
      target = g.id("p2", unit, "board");
    g.playerOne.move(ids, "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 2; i++) {
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([[target]]);
      g.settle({ triggerOrder: "listed" });
    }
    for (const id of ids) expect(g.might(id)).toBe(6);
    expect(g.might(target)).toBe(2);
  });
  it("repeated Frigid Touch produces two reductions and two bonuses", () => {
    const g = setup({ hand: [frigid] }),
      { id, target } = attack(g);
    g.playerOne.energy(4);
    const action = {
      type: "play" as const,
      card: g.id("p1", frigid, "hand"),
      targets: [[target], [target]],
      repeat: [0],
    };
    expect(
      g.playerOne.hasSuggestedAction(
        (a) => a.type === "play" && a.card === action.card && a.repeat?.length === 1,
      ),
    ).toBe(true);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(7);
    expect(effectiveMight(g.state, g.card(target))).toBe(-1);
  });
  it.each([
    ["ogn-271-298", 4, 5],
    ["ogn-091-298", 5, 5],
  ] as const)(
    "observes Leona's new penalty on %s, not an existing penalty changing amount",
    (victim, afterStun, afterDiscipline) => {
      const leona = "ogn-079-298",
        stun = "ogn-050-298",
        discipline = "ogn-058-298",
        g = setup(
          {
            board: [
              { cardId: ahri, location: "battlefield:0" },
              { cardId: leona, location: "battlefield:0" },
            ],
          },
          { hand: [stun, discipline], board: [{ cardId: victim }] },
        ),
        id = g.id("p1", ahri, "board"),
        target = g.id("p2", victim, "board");
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      g.playerTwo.move([target], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      cast(g, stun, [[target]], "p2");
      expect(g.might(id)).toBe(afterStun);
      expect(g.might(target)).toBe(1);
      fund(g, discipline, "p2");
      const action = {
        type: "play" as const,
        card: g.id("p2", discipline, "hand"),
        targets: [[target]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.might(target)).toBe(1);
      expect(g.might(id)).toBe(afterDiscipline);
      // Repeated observation in later actions must not reapply the same passive reduction.
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.power(runes.order);
      expect(g.might(id)).toBe(afterDiscipline);
    },
  );
  it("counts a negative spell effect even when Leona offsets its final Might change", () => {
    const leona = "ogn-079-298",
      stun = "ogn-050-298",
      victim = "ogn-091-298",
      g = setup(
        {
          hand: [frigid],
          board: [
            { cardId: ahri, location: "battlefield:0" },
            { cardId: leona, location: "battlefield:0" },
          ],
        },
        { hand: [stun], board: [{ cardId: victim }] },
      ),
      id = g.id("p1", ahri, "board"),
      target = g.id("p2", victim, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.move([target], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    cast(g, stun, [[target]], "p2");
    expect(g.might(id)).toBe(5);
    cast(g, frigid, [[target]]);
    expect(g.might(target)).toBe(1);
    expect(g.might(id)).toBe(6);
  });
  it("does not treat setting base Might as applying a negative Might effect", () => {
    const lulu = "rad-110-167",
      flash = "ogs-011-024",
      g = setup(
        {
          hand: [flash],
          board: [
            { cardId: ahri, location: "battlefield:0" },
            { cardId: lulu, location: "battlefield:0" },
          ],
        },
        { board: [{ cardId: big }] },
      ),
      id = g.id("p1", ahri, "board"),
      target = g.id("p2", big, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.move([target], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    cast(g, flash, [[g.id("p1", lulu, "board")]]);
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([[target]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(target)).toBe(4);
    expect(g.might(id)).toBe(4);
  });
});
