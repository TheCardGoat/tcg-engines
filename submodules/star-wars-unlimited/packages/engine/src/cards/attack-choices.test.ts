import { allCards, getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import {
  effectiveHp,
  effectiveKeywords,
  effectivePower,
  effectiveTraits,
  keywordValue,
} from "../state.ts";
import {
  P1,
  P2,
  SwuTestEngine,
  fixtureCard,
  damagedCard,
  exhaustedCard,
} from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));

const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];
const keywords = (g: SwuTestEngine, v: ReturnType<typeof hmw>) =>
  effectiveKeywords(g.state, g.findCard(v));
const power = (g: SwuTestEngine, v: ReturnType<typeof hmw>) =>
  effectivePower(g.state, g.findCard(v));
const hp = (g: SwuTestEngine, v: ReturnType<typeof hmw>) => effectiveHp(g.state, g.findCard(v));

function restored(g: SwuTestEngine) {
  return SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
}
function deploy(g: SwuTestEngine, n: number) {
  const leader = hmw(n);
  g.activateAbility(
    leader,
    leader.abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
  );
}

describe("CR 6.3.3–5 · nested choices and attacks", () => {
  it("a saved attack waits for Weakness before assigning either side's damage", () => {
    const game = create({
      playerOne: { groundArena: [hmw(65)] },
      playerTwo: { groundArena: [fixtureCard("first", hmw(93)), fixtureCard("second", hmw(93))] },
    });
    game.attack(hmw(65), "second");
    game.playerOne.expectPendingChoice("Resolve optional effect?");
    expect(game.findCard("second").damage).toBe(0);
    expect(game.findCard(hmw(65)).damage).toBe(0);
    const pass = restored(game);
    pass.playerOne.resolveNo();
    expect(pass.combatDamageTo(hmw(65))).toBe(8);
    expect(pass.findCard("second").damage).toBe(6);
    game.playerOne.resolveYes();
    expect(game.playerOne.expectPendingChoice("Choose a target").options.map((o) => o.id)).toEqual(
      expect.arrayContaining(["first", "second"]),
    );
    const resumed = restored(game);
    resumed.expectFailure(() => resumed.playerOne.resolveChoice("nobody"));
    resumed.expectFailure(() => resumed.playerTwo.resolveChoice("second"));
    resumed.expectFailure(() => resumed.playerOne.pass());
    resumed.playerOne.resolveChoice("second");
    game.playerOne.resolveChoice("second");
    expect(resumed.state).toEqual(game.state);
    expect(game.findCard("second").damage).toBe(6);
    expect(game.findCard("first").damage).toBe(0);
    expect(game.combatDamageTo(hmw(65))).toBe(7);
    expect(game.state.combat).toBeUndefined();
    expect(game.state.activePlayer).toBe(P2);
    expect(game.state.moveLog.filter((m) => m.type === "move.attack")).toHaveLength(1);
  });
  it("Ambush presents all legal defenders by instance, excluding hidden units and other arenas", () => {
    const g = create({
      playerOne: { hand: [hmw(118)], resource: 6 },
      playerTwo: {
        groundArena: [
          fixtureCard("one", hmw(116)),
          fixtureCard("two", hmw(116)),
          fixtureCard("hidden", hmw(162), { playedThisPhase: true }),
        ],
        spaceArena: [hmw(270)],
      },
    });
    g.playCard(hmw(118));
    g.playerOne.resolveYes();
    expect(g.playerOne.expectPendingChoice("Choose a defender").options.map((o) => o.id)).toEqual([
      "one",
      "two",
    ]);
    g.playerOne.resolveChoice("two");
    expect(g.findCard("one").zone).toBe("groundArena");
    expect(g.findCard("two").zone).toBe("discard");
    expect(enemyBase(g).damage).toBe(1);
    expect(g.findCard(hmw(118)).exhausted).toBe(true);
  });
  it("Fett's Firespray opens the base as an Ambush option, but Sentinel still restricts it", () => {
    const g = create({
      playerOne: { resource: 16, spaceArena: [hmw(53)], hand: [ic(142)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playCard(ic(142));
    g.playerOne.resolveYes();
    g.playerOne.resolveChoice(enemyBase(g).instanceId);
    expect(enemyBase(g).damage).toBe(5);
    const h = create({
      playerOne: { resource: 16, spaceArena: [hmw(53)], hand: [ic(142)] },
      playerTwo: { groundArena: [ic(50), hmw(82)] },
    });
    h.playCard(ic(142));
    h.playerOne.resolveYes();
    h.expectNoPendingChoices();
    expect(enemyBase(h).damage).toBe(0);
    expect(h.findCard(ic(142)).zone).toBe("discard");
  });
  it("an Ambush leader deploys ready, attacks with Raid, and a Shielded leader gets a Shield", () => {
    const g = create({
      playerOne: { leader: hmw(18), resource: 5 },
      playerTwo: { groundArena: [hmw(82)] },
    });
    deploy(g, 18);
    expect(g.findCard(hmw(18)).exhausted).toBe(false);
    g.playerOne.resolveYes();
    expect(g.findCard(hmw(82)).damage).toBe(4);
    expect(g.findCard(hmw(18)).exhausted).toBe(true);
    const h = create({ playerOne: { leader: hmw(5), resource: 7 } });
    deploy(h, 5);
    expect(h.findCard(hmw(5)).shield).toBe(1);
  });
  it("attack modifiers expire at the end of combat", () => {
    const g = create({
      playerOne: { groundArena: [ic(161)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.attack(ic(161), hmw(93));
    expect(g.combatDamageTo(ic(161))).toBe(6);
    expect(power(g, hmw(93))).toBe(8);
    for (const exhausted of [true, false]) {
      const h = create({
        playerOne: { groundArena: [ic(157)] },
        playerTwo: { groundArena: [fixtureCard("guard", hmw(93), { exhausted })] },
      });
      h.attack(ic(157), "guard");
      expect(h.combatDamageTo(ic(157))).toBe(exhausted ? 4 : 8);
    }
  });
  it("a first-attack ability cannot ready the unit twice", () => {
    const g = create({ playerOne: { groundArena: [ic(106)] } });
    g.attack(ic(106), enemyBase(g));
    expect(g.findCard(ic(106)).exhausted).toBe(false);
    g.playerTwo.takeInitiative();
    g.attack(ic(106), enemyBase(g));
    expect(g.findCard(ic(106)).exhausted).toBe(true);
    g.expectFailure(() => g.attack(ic(106), enemyBase(g)));
    expect(enemyBase(g).damage).toBe(10);
  });
  it("the chosen enemy neither deals nor receives combat damage", () => {
    const g = create({
      playerOne: { groundArena: [ic(35)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.attack(ic(35), hmw(93));
    g.playerOne.resolveYes();
    expect(g.findCard(ic(35)).damage).toBe(0);
    expect(g.findCard(hmw(93)).damage).toBe(0);
  });
  it("after combat, the second unit attacks a legal defender", () => {
    const g = create({ playerOne: { groundArena: [hmw(104), hmw(116)] } });
    g.attack(hmw(104), enemyBase(g));
    expect(enemyBase(g).damage).toBe(3);
    g.playerOne.resolveYes();
    expect(enemyBase(g).damage).toBe(5);
    expect(g.findCard(hmw(116)).exhausted).toBe(true);
  });
  it("power doubles on another unit, and is reflected in the public state", () => {
    const g = create({ playerOne: { groundArena: [ic(126), hmw(116)] } });
    g.attack(ic(126), enemyBase(g));
    g.playerOne.resolveYes();
    expect(power(g, hmw(116))).toBe(4);
    expect(power(g, ic(126))).toBe(6);
    expect(g.getProjectedState(P2).cards.find((c) => c.definitionId === hmw(116).id)).toMatchObject(
      { power: 4, hp: 4 },
    );
  });
  it("only the chosen friendly copy gets an Experience and Sentinel", () => {
    const g = create({
      playerOne: {
        resource: 16,
        hand: [ic(24)],
        groundArena: [fixtureCard("one", hmw(116)), fixtureCard("two", hmw(116))],
      },
    });
    g.playCard(ic(24));
    g.playerOne.resolveYes();
    g.playerOne.resolveChoice("two");
    expect(g.findCard("one").experience).toBe(0);
    expect(g.findCard("two").experience).toBe(1);
    expect(effectiveKeywords(g.state, g.findCard("two"))).toContain("sentinel");
    expect(effectiveKeywords(g.state, g.findCard("one"))).not.toContain("sentinel");
  });
});
