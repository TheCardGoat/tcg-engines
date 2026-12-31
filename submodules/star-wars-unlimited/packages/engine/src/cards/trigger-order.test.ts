import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, damagedCard } from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

describe("CR 7.6.3–16 · simultaneous and nested trigger timing", () => {
  for (const first of ["Shielded", "Ambush"]) {
    it("Mae can resolve " + first + " first, even through a saved nested attack", () => {
      const initial = create({
        playerOne: { hand: [hmw(55)], resource: 14 },
        playerTwo: { groundArena: [hmw(116)] },
      });
      initial.playCard(hmw(55));
      const order = initial.playerOne.expectPendingChoice("Choose the next ability");
      expect(order.options.map((o) => o.label).sort()).toEqual(["Ambush", "Shielded"]);
      expect(initial.getProjectedState(P2).choice).toBeUndefined();
      expect(initial.getProjectedState(P1).choice?.options).toEqual(
        order.options.map(({ id, label }) => ({ id, label })),
      );
      initial.playerTwo.expectFailure(() =>
        initial.playerTwo.resolveChoice(order.options[0].id, order.id),
      );
      initial.playerOne.chooseAbility(first);
      initial.playerOne.expectPendingChoice("Resolve Ambush?");
      expect(initial.findCard(hmw(55)).shield).toBe(first === "Shielded" ? 1 : 0);
      const g = SwuTestEngine.fromState(JSON.parse(JSON.stringify(initial.state)));
      g.playerOne.resolveYes();
      expect(g.findCard(hmw(55))).toMatchObject(
        first === "Shielded" ? { damage: 0, shield: 0 } : { damage: 2, shield: 1 },
      );
      expect(g.findCard(hmw(116)).damage).toBe(2);
      expect(g.state.activePlayer).toBe(P2);
      g.expectNoPendingChoices();
      expect(g.state.resolution).toBeUndefined();
    });
  }
  it("When Played before Shielded excludes Chimaera's own Shield and Experience", () => {
    const g = create({
      playerOne: { base: damagedCard("own", hmw(19), 5), hand: [ic(29)], resource: 18 },
    });
    g.playCard(ic(29));
    g.playerOne.chooseAbility("When Played");
    expect(g.findCard(ic(29))).toMatchObject({ shield: 1, experience: 0 });
    expect(g.findCard("own").damage).toBe(5);
  });
  for (const first of [P1, P2]) {
    it("the active player can give " + first + " the first defeat, changing who survives", () => {
      const g = create({
        playerOne: { groundArena: [damagedCard("droid", ic(124), 2)] },
        playerTwo: { groundArena: [hmw(144)] },
      });
      g.playerOne.attack("droid", hmw(144));
      const order = g.playerOne.expectPendingChoice("Choose which player resolves abilities first");
      expect(order.options.map((o) => o.id).sort()).toEqual([P1, P2]);
      g.playerTwo.expectFailure(() => g.playerTwo.resolveChoice(P2, order.id));
      g.playerOne.resolveChoice(first);
      expect(g.findCard("droid").zone).toBe("discard");
      expect(g.findCard(hmw(144)).zone).toBe("discard");
      expect(g.playerTwo.cardsIn("groundArena")).toHaveLength(first === P1 ? 1 : 0);
      expect(enemyBase(g).damage).toBe(5);
      g.expectNoPendingChoices();
    });
  }
  it("the attacker cannot select the opposing controller's individual triggers", () => {
    const g = create({
      playerOne: { groundArena: [damagedCard("droid", ic(124), 2)] },
      playerTwo: {
        groundArena: [hmw(144)],
        base: damagedCard("hurt", hmw(19), 8),
        resource: 12,
        hand: [hmw(113)],
      },
      activePlayer: P2,
    });
    g.playerTwo.playCard(hmw(113));
    g.playerOne.attack("droid", hmw(144));
    g.playerOne.resolveChoice(P2);
    const order = g.playerTwo.expectPendingChoice("Choose the next ability");
    expect(g.getProjectedState(P1).choice).toBeUndefined();
    expect(order.options).toHaveLength(2);
    g.playerOne.expectFailure(() => g.playerOne.resolveChoice(order.options[0].id, order.id));
    g.playerTwo.chooseAbility("Howler Pack");
    expect(g.playerTwo.cardsIn("groundArena")).toHaveLength(0);
    expect(g.findCard("hurt").damage).toBe(11);
    g.expectNoPendingChoices();
  });
  it("nested defeats resolve before the outer controller resumes", () => {
    const g = create({
      playerOne: { groundArena: [damagedCard("droid", ic(124), 2)] },
      playerTwo: { groundArena: [hmw(144), hmw(59)] },
    });
    g.playerOne.attack("droid", hmw(144));
    g.playerOne.resolveChoice(P1);
    g.playerTwo.expectPendingChoice("Resolve optional effect?");
    expect(g.playerTwo.cardsIn("groundArena")).toHaveLength(0);
    g.playerTwo.resolveNo();
    expect(g.playerTwo.cardsIn("groundArena")).toHaveLength(1);
    expect(g.activePlayerId).toBe(P2);
  });
  it("declining Maul's simultaneous discard is not possible when the draw resolves first", () => {
    const g = create({
      playerOne: { leader: hmw(16), resource: 8, hand: [ic(156)], deck: [hmw(116)] },
    });
    g.activateAbility(
      hmw(16),
      hmw(16).abilities!.findIndex((a) => a.face === "leader" && a.trigger?.event === "action"),
    );
    g.playerOne.chooseAbility("When Played");
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    expect(g.findCard(ic(156)).zone).toBe("discard");
    g.expectNoPendingChoices();
  });
});
