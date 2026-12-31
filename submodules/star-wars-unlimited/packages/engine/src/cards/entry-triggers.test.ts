import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";
import { effectiveKeywords, effectivePower } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

const ownBase = (g: SwuTestEngine) => g.playerOne.cardsIn("base")[0];
describe("When played, deployed, and created", () => {
  it("a player can decline Trap Field for the first Beast then use it against the second", () => {
    const g = create({
      playerOne: { resource: 8, hand: [hmw(171)] },
      playerTwo: { resource: 12, hand: [hmw(195)] },
    });
    g.playerOne.playCard(hmw(171));
    g.playerTwo.playCard(hmw(195));
    const [ready] = g.playerTwo.cardsIn("groundArena").filter((c) => !c.exhausted);
    g.playerOne.chooseAbility("(" + ready.instanceId + ")");
    g.playerOne.resolveChoice("no");
    expect(g.findCard(hmw(171)).zone).toBe("base");
    g.playerOne.resolveChoice("yes");
    expect(ownBase(g).upgrades).toHaveLength(0);
    expect(g.findCard(hmw(171)).zone).toBe("discard");
    expect(g.playerTwo.cardsIn("groundArena")).toHaveLength(1);
    expect(g.playerTwo.cardsIn("groundArena")[0].exhausted).toBe(false);
  });
  it("Cody's watch grants Experience to a deployed leader as well as a played trooper", () => {
    const g = create({
      playerOne: {
        leader: ic(4),
        resource: 12,
        groundArena: [ic(76)],
        hand: [ic(189)],
        deck: [hmw(116)],
      },
    });
    g.playerOne.playCard(ic(189));
    expect(g.findCard(ic(189)).experience).toBe(1);
    g.playerTwo.pass();
    g.playerOne.activateAbility(
      ic(4),
      ic(4).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    g.playerOne.chooseAbility("Clone Commander Cody");
    expect(g.findCard(ic(4)).experience).toBe(1);
    expect(g.findCard(ic(76)).experience).toBe(0);
  });
  for (const choice of ["pay", "exhaust", "unfunded"]) {
    it("the deploying player decides whether to pay Phee's cost when possible, " + choice, () => {
      const initial = choice === "unfunded" ? 1 : 6;
      const g = create({
        playerOne: { resource: 6, readyResources: initial, leader: hmw(7) },
        playerTwo: { groundArena: [hmw(214)], resource: 3 },
      });
      g.playerOne.activateAbility(
        hmw(7),
        hmw(7).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
      );
      if (choice !== "unfunded") {
        g.playerOne.expectPendingChoice("Choose one");
        expect(g.getProjectedState(P2).choice).toBeUndefined();
        g.playerOne.resolveChoice(choice);
      }
      expect(g.pendingChoice).toBeUndefined();
      expect(g.findCard(hmw(7)).exhausted).toBe(choice !== "pay");
      expect(g.state.players[P1].readyResources).toBe(choice === "pay" ? 4 : initial);
      expect(g.state.players[P2].readyResources).toBe(3);
    });
  }
  it("Disposable B1 counts created units and does not count the first unit itself", () => {
    const g = create({
      playerOne: {
        resource: 20,
        hand: [fixtureCard("first", hmw(103)), hmw(195), fixtureCard("second", hmw(103))],
        deck: [hmw(116)],
      },
    });
    g.playerOne.playCard("first");
    expect(g.findCard(hmw(116)).zone).toBe("deck");
    g.playerTwo.takeInitiative();
    g.playerOne.playCard(hmw(195));
    g.playerOne.playCard("second");
    expect(g.findCard(hmw(116)).zone).toBe("hand");
  });
  it("Pelta heals two different targets and Grievous stops the base heal on either side", () => {
    for (const blocked of [true, false]) {
      const g = create({
        playerOne: {
          resource: 12,
          base: damagedCard("damaged", hmw(20), 5),
          groundArena: [damagedCard("ally", hmw(93), 4)],
          hand: [hmw(91)],
        },
        playerTwo: { groundArena: blocked ? [hmw(159)] : [] },
      });
      g.playerOne.playCard(hmw(91));
      g.resolveChoice(g.findCard("ally").instanceId);
      expect(g.findCard("ally").damage).toBe(2);
      expect(ownBase(g).damage).toBe(blocked ? 5 : 3);
    }
  });
  it("Rebel attacks combine Raid and Saboteur from Tantive, while Nute only grants Restore to other Separatists", () => {
    const g = create({
      playerOne: {
        base: damagedCard("wounded", hmw(19), 5),
        groundArena: [ic(13), hmw(121), hmw(103)],
        spaceArena: [ic(160)],
      },
    });
    expect(effectiveKeywords(g.state, g.findCard(ic(160)))).not.toContain("raid");
    expect(effectiveKeywords(g.state, g.findCard(hmw(121)))).toContain("saboteur");
    expect(effectiveKeywords(g.state, g.findCard(ic(13)))).not.toContain("restore");
    g.playerOne.attack(hmw(121), enemyBase(g).instanceId);
    expect(enemyBase(g).damage).toBe(9);
    g.playerTwo.pass();
    g.playerOne.attack(hmw(103), enemyBase(g).instanceId);
    expect(ownBase(g).damage).toBe(4);
  });
  it("Razor Crest removes the defeated unit's trigger on either side but no card in hand is affected", () => {
    for (const suppressed of [true, false]) {
      const g = create({
        playerOne: { spaceArena: [hmw(203), ...(suppressed ? [ic(172)] : [])] },
        playerTwo: { spaceArena: [ic(116)], deck: [hmw(82)] },
      });
      g.playerOne.attack(hmw(203), ic(116));
      expect(g.findCard(ic(116)).zone).toBe("discard");
      expect(g.findCard(hmw(82)).zone).toBe(suppressed ? "deck" : "hand");
    }
  });
  it("K-2SO damages all enemy units in both arenas and the enemy base, including lethal damage", () => {
    const g = create({
      playerOne: { groundArena: [hmw(93), hmw(82)], spaceArena: [hmw(270)] },
      playerTwo: { groundArena: [ic(124), hmw(116)] },
    });
    g.playerOne.attack(hmw(93), ic(124));
    expect(g.findCard(hmw(270)).zone).toBe("discard");
    expect(g.findCard(hmw(82)).damage).toBe(5);
    expect(g.findCard(hmw(116)).damage).toBe(0);
    expect(ownBase(g).damage).toBe(5);
    expect(enemyBase(g).damage).toBe(0);
  });
  it("a non-unique target of Dragonboat loses stats, a unique one also exhausts", () => {
    for (const [target, unique] of [
      [hmw(82), true],
      [hmw(93), false],
    ] as const) {
      const g = create({
        playerOne: { hand: [hmw(231)], resource: 12 },
        playerTwo: { groundArena: [target] },
      });
      g.playerOne.playCard(hmw(231));
      g.playerOne.resolveChoice("yes");
      g.resolveChoice(g.findCard(target).instanceId);
      expect(g.findCard(target).exhausted).toBe(unique);
      expect(effectivePower(g.state, g.findCard(target))).toBe(target.power! - 1);
    }
  });
});
describe("Conditional costs and limits", () => {
  it("only two namesakes can pay for Keeper's boost and Overwhelm ends with the attack", () => {
    for (const count of [1, 2]) {
      const g = create({
        playerOne: {
          groundArena: [fixtureCard("keeper", hmw(41))],
          hand: [...Array.from({ length: count }, () => hmw(41)), hmw(82)],
        },
        playerTwo: { groundArena: [hmw(116)] },
      });
      g.playerOne.attack("keeper", hmw(116));
      if (count === 2) {
        g.playerOne.chooseAbility("Restore");
        g.playerOne.resolveChoice("yes");
      }
      expect(g.pendingChoice).toBeUndefined();
      expect(g.playerOne.cardsIn("discard")).toHaveLength(count === 2 ? 2 : 0);
      expect(g.findCard(hmw(82)).zone).toBe("hand");
      expect(enemyBase(g).damage).toBe(count === 2 ? 16 : 0);
      expect(effectiveKeywords(g.state, g.findCard("keeper"))).not.toContain("overwhelm");
      expect(effectivePower(g.state, g.findCard("keeper"))).toBe(5);
    }
  });
  it("Emerie's discount survives an event and applies to exactly one unit, only for a friendly victim", () => {
    for (const ally of [true, false]) {
      const g = create({
        playerOne: {
          resource: 24,
          hand: [hmw(130), ic(54), hmw(270), hmw(203)],
          groundArena: [hmw(82)],
        },
        playerTwo: { groundArena: [hmw(93)] },
      });
      g.playerOne.playCard(hmw(130));
      g.playerOne.resolveChoice("yes");
      const target = g.findCard(ally ? hmw(82) : hmw(93));
      g.resolveChoice(target.instanceId);
      expect(target.damage).toBe(1);
      g.playerTwo.takeInitiative();
      g.playerOne.playCard(ic(54));
      g.resolveChoice(g.findCard(hmw(130)).instanceId);
      const before = g.state.players[P1].readyResources;
      g.playerOne.playCard(hmw(270));
      expect(before - g.state.players[P1].readyResources).toBe(ally ? 2 : 3);
      expect(g.state.players[P1].nextUnitDiscount).toBeUndefined();
    }
  });
  it("Jango discards a chosen card before selecting an event from discard, including the newly discarded event", () => {
    const g = create({
      playerOne: { groundArena: [hmw(93)] },
      playerTwo: { groundArena: [ic(144)], hand: [ic(54), hmw(116)], discard: [hmw(195)] },
    });
    g.playerOne.attack(hmw(93), ic(144));
    g.playerTwo.resolveChoice("yes");
    g.playerTwo.resolveChoice(g.findCard(ic(54)).instanceId);
    const options = g.playerTwo.expectPendingChoice().options.map((o) => o.id);
    expect(options).toContain(g.findCard(ic(54)).instanceId);
    expect(options).not.toContain(g.findCard(ic(144)).instanceId);
    g.playerTwo.resolveChoice(g.findCard(hmw(195)).instanceId);
    expect(g.findCard(hmw(195)).zone).toBe("hand");
    expect(g.findCard(ic(54)).zone).toBe("discard");
  });
  it("Wicket compares the costs of attacker and defender before paying exhaustion", () => {
    const g = create({
      playerOne: { leader: hmw(14), groundArena: [hmw(116)], deck: [hmw(203)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playerOne.attack(hmw(116), hmw(93));
    g.playerOne.resolveChoice("yes");
    expect(g.findCard(hmw(14)).exhausted).toBe(true);
    expect(g.findCard(hmw(203)).zone).toBe("hand");
  });
  it("Arena Nexu can attack twice and receives the optional ready only once per round", () => {
    const g = create({ playerOne: { groundArena: [hmw(182)] } });
    g.playerOne.attack(hmw(182), enemyBase(g).instanceId);
    g.playerOne.resolveChoice("yes");
    expect(g.findCard(hmw(182)).damage).toBe(3);
    expect(g.findCard(hmw(182)).exhausted).toBe(false);
    g.playerTwo.pass();
    g.playerOne.attack(hmw(182), enemyBase(g).instanceId);
    expect(g.pendingChoice).toBeUndefined();
    expect(g.findCard(hmw(182)).exhausted).toBe(true);
    expect(enemyBase(g).damage).toBe(10);
  });
});
