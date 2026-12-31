import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const exemplar = "rad-155-167",
  standard = "rad-156-167",
  unit = "ogn-219-298",
  deploy = "rad-002-167",
  equipment = "rad-150-167",
  rune = "ogn-007-298";
const runes = {
  fury: rune,
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const c = getGameplayCard(cardId).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(c.domains.length ? runes[c.domains[0]] : rune, c.power);
}
function play(
  g: RiftboundTestEngine,
  cardId: string,
  location: Location = "p1:base",
  player: PlayerId = "p1",
) {
  fund(g, cardId, player);
  const card = g.id(player, cardId, "hand");
  g.asPlayer(player).play(card, { location });
  g.settle({ triggerOrder: "listed" });
  return card;
}
describe("Exemplar of Demacia", () => {
  it.each([exemplar, "rad-176-167"])(
    "pays exhaustion and universal Power before moving a friendly unit: %s",
    (printing) => {
      const g = setup({
        legend: printing,
        hand: [deploy],
        board: [{ cardId: unit, ready: false }],
      });
      const source = g.id("p1", printing, "legend"),
        ally = g.id("p1", unit, "board");
      const gear = play(g, deploy, "battlefield:1");
      expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1", candidates: [[ally]] });
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[ally]] });
      expect(g.state).toEqual(before);
      g.playerOne.power(rune, 1);
      const action = { type: "chooseTargets" as const, targets: [[ally]] };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(source).ready).toBe(false);
      expect(g.playerOne.state.power.fury).toBe(0);
      expect(g.card(ally).location).toBe("p1:base");
      g.settle({ triggerOrder: "listed" });
      expect(g.card(ally)).toMatchObject({ location: "battlefield:1", ready: false });
      expect(g.card(gear).zone).toBe("board");
    },
  );
  it("can decline without paying or exhausting", () => {
    const g = setup({ legend: exemplar, hand: [deploy], board: [{ cardId: unit }] });
    const source = g.id("p1", exemplar, "legend"),
      ally = g.id("p1", unit, "board");
    play(g, deploy, "battlefield:0");
    g.playerOne.power(rune, 1);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).ready).toBe(true);
    expect(g.playerOne.state.power.fury).toBe(1);
    expect(g.card(ally).location).toBe("p1:base");
  });
  it("filters non-Deploy gear, units, and opposing Deploy plays", () => {
    const g = setup(
      { legend: exemplar, hand: [equipment, unit], board: [{ cardId: unit }] },
      { hand: [deploy] },
    );
    play(g, equipment);
    expect(g.state.prompt).toBeUndefined();
    play(g, unit);
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    play(g, deploy, "battlefield:0", "p2");
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p1", exemplar, "legend")).ready).toBe(true);
  });
  it("ignores friendly units already at the played gear's battlefield", () => {
    const g = setup({
      legend: exemplar,
      hand: [deploy],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    play(g, deploy, "battlefield:0");
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p1", exemplar, "legend")).ready).toBe(true);
  });
  it("cannot pay a second trigger while the legend remains exhausted", () => {
    const g = setup({
      legend: exemplar,
      hand: [deploy, deploy],
      board: [{ cardId: unit }, { cardId: unit }],
    });
    const [first, second] = g.ids("p1", unit, "board");
    play(g, deploy, "battlefield:0");
    g.playerOne.power(rune, 1);
    g.playerOne.chooseTargets([[first]]);
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 10 && g.state.showdown; i++) {
      g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    play(g, deploy, "battlefield:1");
    g.playerOne.power(rune, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[second]] });
    expect(g.state).toEqual(before);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(second).location).toBe("p1:base");
  });
  it("does not move a returned target's later incarnation after costs were paid", () => {
    const g = setup({ legend: exemplar, hand: [deploy, "ogn-104-298"], board: [{ cardId: unit }] });
    const ally = g.id("p1", unit, "board");
    play(g, deploy, "battlefield:1");
    g.playerOne.power(rune, 1);
    g.playerOne.chooseTargets([[ally]]);
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[ally]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(ally).zone).toBe("hand");
    expect(g.card(g.id("p1", exemplar, "legend")).ready).toBe(false);
    expect(g.playerOne.state.power.fury).toBe(0);
    fund(g, unit);
    g.playerOne.play(ally);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(ally).location).toBe("p1:base");
  });
});
describe("Demacian Standard", () => {
  it("pays universal Power to Deploy at either battlefield and rejects base entry", () => {
    const g = setup({ hand: [standard] });
    const card = g.id("p1", standard, "hand");
    fund(g, standard);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card });
    expect(g.state).toEqual(before);
    const choices = [...suggestedActions(g.state, "p1")];
    for (const location of ["battlefield:0", "battlefield:1"] as const)
      expect(choices).toContainEqual(expect.objectContaining({ type: "play", card, location }));
    g.playerOne.play(card, { location: "battlefield:1" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ zone: "board", location: "battlefield:1" });
    expect(g.playerOne.state.power.fury).toBe(0);
    expect(g.playerOne.state.energy).toBe(0);
  });

  it("triggers once for a group and gives only one of those attackers +2 Might", () => {
    const g = setup(
      {
        board: [
          { cardId: standard, location: "battlefield:0" },
          { cardId: unit },
          { cardId: unit },
          { cardId: unit },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const [first, second, other] = g.ids("p1", unit, "board"),
      enemy = g.id("p2", unit, "board");
    g.playerOne.move([first, second], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "targets", candidates: [[first, second]] });
    const before = g.state;
    for (const target of [other, enemy])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[first, second]] });
    expect(g.state).toEqual(before);
    const action = { type: "chooseTargets" as const, targets: [[second]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(first)).toBe(4);
    expect(g.might(second)).toBe(6);
    expect(g.state.prompt?.type).not.toBe("targets");
    expect(g.state.chain).toHaveLength(0);
  });
  it("preserves each unit's individual attack trigger within the same group", () => {
    const expert = "rad-093-167";
    const g = setup(
      {
        board: [
          { cardId: standard, location: "battlefield:0" },
          { cardId: expert },
          { cardId: expert },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attackers = g.ids("p1", expert, "board"),
      gear = g.id("p1", standard, "board");
    g.playerOne.move(attackers, "battlefield:0");
    expect(g.state.triggers.filter((t) => t.source.id === gear)).toHaveLength(1);
    for (const card of attackers)
      expect(g.state.triggers.filter((t) => t.source.id === card)).toHaveLength(1);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[attackers[0]]]);
    g.settle({ triggerOrder: "listed" });
    const enemy = g.id("p2", unit, "board");
    for (let i = 0; i < 2; i++) {
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([[enemy]]);
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.might(enemy)).toBe(0);
    expect(g.card(attackers[0]).modifiers).toContainEqual({ amount: 2 });
    expect(g.state.prompt?.type).not.toBe("targets");
  });
  it("a later joining unit triggers again and cannot choose an earlier attacker", () => {
    const g = setup(
      {
        hand: ["sfd-025-221"],
        board: [{ cardId: standard, location: "battlefield:0" }, { cardId: unit }],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const first = g.id("p1", unit, "board");
    g.playerOne.move([first], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[first]]);
    g.settle({ triggerOrder: "listed" });
    // Rengar has Ambush and can enter the attacking friendly-occupied battlefield.
    const joined = play(g, "sfd-025-221", "battlefield:0");
    expect(g.state.prompt).toMatchObject({ type: "targets", candidates: [[joined]] });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[first]] });
    g.playerOne.chooseTargets([[joined]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(joined).modifiers).toEqual([{ amount: 2 }]);
    expect(g.might(first)).toBe(6);
  });
  it("does not trigger when defending, attacking elsewhere, or entering an empty battlefield", () => {
    for (const situation of ["defend", "elsewhere", "empty"] as const) {
      const g = setup(
        {
          board: [
            { cardId: standard, location: "battlefield:0" },
            {
              cardId: unit,
              ...(situation === "defend" ? { location: "battlefield:0" as const } : {}),
            },
          ],
        },
        {
          board: [
            {
              cardId: unit,
              ...(situation === "defend" ? {} : { location: "battlefield:1" as const }),
            },
          ],
        },
      );
      if (situation === "defend") {
        g.playerOne.endTurn();
        g.settle({ triggerOrder: "listed" });
        g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
      } else
        g.playerOne.move(
          [g.id("p1", unit, "board")],
          situation === "empty" ? "battlefield:0" : "battlefield:1",
        );
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt?.type).not.toBe("targets");
    }
  });
  it.each([false, true])("may return on its controller's hold, choice %s", (accept) => {
    const g = setup({
      board: [
        { cardId: standard, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const card = g.id("p1", standard, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    g.playerOne.chooseTargets([], { payCost: accept });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).zone).toBe(accept ? "hand" : "board");
  });
  it("returns borrowed gear to its owner's hand on its controller's hold", () => {
    const g = setup({
      board: [
        { cardId: standard, owner: "p2", location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const card = g.id("p1", standard, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ zone: "hand", owner: "p2", controller: "p2" });
    expect(g.playerTwo.state.hand).toContain(card);
    expect(g.playerOne.state.hand).not.toContain(card);
  });
  it("removes its temporary Might at the end of the turn", () => {
    const g = setup(
      { board: [{ cardId: standard, location: "battlefield:0" }, { cardId: unit }] },
      { board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
    );
    const card = g.id("p1", unit, "board");
    g.playerOne.move([card], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[card]]);
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 30 && g.state.showdown; i++) {
      const prompt = g.state.prompt;
      if (prompt?.type === "damage") g.asPlayer(prompt.player).assignDamage(prompt.targets);
      else g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.card(card).zone).toBe("board");
    expect(g.might(card)).toBe(6);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(card)).toBe(4);
  });
  it("is killed by Deploy when the opponent holds its battlefield", () => {
    const g = setup(
      { board: [{ cardId: standard, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const card = g.id("p1", standard, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).zone).toBe("trash");
  });
});
