import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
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

import { effectiveKeywords, effectivePower } from "../state.ts";

function use(
  g: SwuTestEngine,
  card: ReturnType<typeof ic>,
  face: "leader" | "leaderUnit" | undefined = undefined,
) {
  const index = card.abilities!.findIndex((a) => a.trigger?.event === "action" && a.face === face);
  expect(index).toBeGreaterThanOrEqual(0);
  return g.playerOne.activateAbility(card, index);
}

describe("HMW and IC27 · attacks during an effect", () => {
  it("a second attack uses the same unit and can target only a unit", () => {
    const g = create({
      playerOne: { resource: 8, hand: [hmw(149)], groundArena: [hmw(116), hmw(93)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playerOne.playCard(hmw(149));
    const first = g.expectPendingChoice("Choose an attacker");
    expect(first.options.map((x) => x.id)).toEqual([
      g.findCard(hmw(116)).instanceId,
      g.findCard(hmw(93)).instanceId,
    ]);
    g.resolveChoice(g.findCard(hmw(116)).instanceId);
    g.expectPendingChoice("Choose a defender");
    g.resolveChoice(enemyBase(g).instanceId);
    expect(enemyBase(g).damage).toBe(2);
    expect(g.findCard(hmw(82)).damage).toBe(2);
    expect(g.findCard(hmw(116))).toMatchObject({ attacksThisPhase: 2, damage: 1, exhausted: true });
    expect(g.findCard(hmw(93)).exhausted).toBe(false);
    expect(g.activePlayerId).toBe(P2);
  });
  it("an attacker defeated in the first attack cannot be replaced", () => {
    const g = create({
      playerOne: { resource: 8, hand: [hmw(149)], groundArena: [hmw(116), hmw(82)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playCard(hmw(149));
    g.resolveChoice(g.findCard(hmw(116)).instanceId);
    g.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    expect(g.findCard(hmw(93)).damage).toBe(2);
    expect(g.findCard(hmw(82)).exhausted).toBe(false);
  });
  it("the space attack must occur before the ground bonus", () => {
    for (const present of [true, false]) {
      const g = create({
        playerOne: {
          resource: 8,
          hand: [ic(95)],
          groundArena: [hmw(116)],
          spaceArena: present ? [hmw(270)] : [],
        },
      });
      g.playCard(ic(95));
      expect(enemyBase(g).damage).toBe(present ? 7 : 0);
      expect(g.findCard(hmw(116)).exhausted).toBe(present);
      expect(effectivePower(g.state, g.findCard(hmw(116)))).toBe(2);
    }
  });
  it("moving between arenas changes eligible attackers", () => {
    const g = create({ playerOne: { resource: 8, hand: [hmw(50)], spaceArena: [hmw(270)] } });
    g.playCard(hmw(50));
    expect(g.findCard(hmw(270)).zone).toBe("groundArena");
    g.resolveChoice("yes");
    expect(enemyBase(g).damage).toBe(5);
  });
  it("a unit-only attack can use an exhausted unit and cannot hit the base", () => {
    for (const defender of [true, false]) {
      const g = create({
        playerOne: {
          resource: 8,
          hand: [ic(94)],
          groundArena: [exhaustedCard("attacker", hmw(116))],
        },
        playerTwo: { groundArena: defender ? [hmw(82)] : [] },
      });
      g.playCard(ic(94));
      expect(g.findCard("attacker").attacksThisPhase ?? 0).toBe(Number(defender));
      expect(enemyBase(g).damage).toBe(0);
    }
  });
  it("Strike First prevents a defeated unit from returning damage", () => {
    const g = create({
      playerOne: { resource: 8, hand: [ic(175)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(104)] },
    });
    g.playCard(ic(175));
    g.resolveChoice(g.findCard(hmw(104)).instanceId);
    expect(g.findCard(hmw(104)).zone).toBe("discard");
    expect(g.findCard(hmw(116)).damage).toBe(0);
  });
  it("a temporary Saboteur can bypass Sentinel and remove all Shields", () => {
    const g = create({
      playerOne: { resource: 8, hand: [ic(176)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(89), fixtureCard("defender", hmw(82), { shield: 2 })] },
    });
    g.playCard(ic(176));
    g.resolveChoice(g.findCard("defender").instanceId);
    expect(g.findCard("defender")).toMatchObject({ shield: 0, damage: 4 });
    expect(effectiveKeywords(g.state, g.findCard(hmw(116)))).not.toContain("saboteur");
  });
  it("Mon Mothma grants another attacker Overwhelm for just one attack", () => {
    const g = create({
      playerOne: { resource: 8, hand: [ic(77)], groundArena: [exhaustedCard("other", hmw(93))] },
      playerTwo: { groundArena: [hmw(116)] },
    });
    g.playCard(ic(77));
    g.resolveChoice("yes");
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    expect(enemyBase(g).damage).toBe(4);
    expect(effectiveKeywords(g.state, g.findCard("other"))).not.toContain("overwhelm");
  });
  it("the damaged, Creature and Heroic restrictions filter the attacker before selection", () => {
    const g = create({
      playerOne: {
        resource: 14,
        leader: hmw(6),
        hand: [ic(134), hmw(239)],
        groundArena: [hmw(82), hmw(83), damagedCard("damaged", hmw(116), 2)],
      },
    });
    g.playCard(hmw(239));
    expect(enemyBase(g).damage).toBe(6);
    g.playerTwo.takeInitiative();
    use(g, hmw(6), "leader");
    expect(enemyBase(g).damage).toBe(10);
    expect(effectivePower(g.state, g.findCard("damaged"))).toBe(2);
    g.playCard(ic(134));
    expect(enemyBase(g).damage).toBe(10);
    const h = create({
      playerOne: {
        resource: 7,
        hand: [ic(134)],
        groundArena: [hmw(82), damagedCard("wounded", hmw(116))],
      },
    });
    h.playCard(ic(134));
    expect(enemyBase(h).damage).toBe(4);
  });
  it("a shared trait requires a second friendly unit", () => {
    for (const shared of [true, false]) {
      const g = create({
        playerOne: {
          resource: 7,
          hand: [hmw(266)],
          groundArena: [hmw(93)],
          spaceArena: shared ? [exhaustedCard("friend", hmw(270))] : [],
        },
        playerTwo: { spaceArena: [ic(15)] },
      });
      g.playCard(hmw(266));
      expect(enemyBase(g).damage).toBe(shared ? 10 : 8);
    }
  });
  it("Raid can become Restore or the reverse, only while attacking", () => {
    for (const mode of ["raid", "restore"]) {
      const attacker = mode === "raid" ? hmw(167) : hmw(73);
      const g = create({
        playerOne: {
          leader: hmw(1),
          base: damagedCard("home", hmw(19), 5),
          groundArena: [attacker],
        },
      });
      use(g, hmw(1), "leader");
      g.resolveChoice(mode);
      expect(enemyBase(g).damage).toBe(3);
      expect(g.findCard("home").damage).toBe(mode === "raid" ? 2 : 5);
      expect(effectiveKeywords(g.state, g.findCard(attacker))).toContain(mode);
    }
  });
  it("Mace spends a resource before granting Restore 2", () => {
    const g = create({
      playerOne: {
        leader: ic(4),
        resource: 1,
        base: damagedCard("home", hmw(19), 4),
        groundArena: [hmw(73)],
      },
    });
    use(g, ic(4), "leader");
    expect(g.state.players[P1].readyResources).toBe(0);
    expect(g.findCard("home").damage).toBe(1);
  });
  it("Ventress can ready a resource only if the chosen attacker survived", () => {
    for (const live of [true, false]) {
      const g = create({
        playerOne: {
          leader: ic(7),
          resource: [exhaustedCard("supply", hmw(270))],
          groundArena: [hmw(116)],
        },
        playerTwo: { groundArena: [hmw(93)] },
      });
      use(g, ic(7), "leader");
      g.resolveChoice(live ? enemyBase(g).instanceId : g.findCard(hmw(93)).instanceId);
      if (live) g.resolveChoice("yes");
      expect(g.activePlayerId).toBe(P2);
      expect(g.findCard("supply").exhausted).toBe(!live);
    }
  });
  it("Chewbacca's deployed action refreshes at the start of the next round", () => {
    const g = create({
      playerOne: { groundArena: [exhaustedCard("Chewie", hmw(9))], deck: 4 },
      playerTwo: { groundArena: [hmw(82)], deck: 4 },
    });
    use(g, hmw(9), "leaderUnit");
    expect(g.findCard(hmw(82)).damage).toBe(3);
    g.playerTwo.pass();
    g.expectFailure(() => use(g, hmw(9), "leaderUnit"));
    g.pass();
    for (let i = 0; i < 2; i++)
      g.resolveChoice("skip", { as: g.expectPendingChoice("Resource a card?").playerId });
    use(g, hmw(9), "leaderUnit");
    expect(g.findCard(hmw(82)).damage).toBe(6);
  });
  it("Hunter may select the same mode twice", () => {
    const g = create({ playerOne: { resource: 16, hand: [hmw(35)] } });
    g.playCard(hmw(35));
    for (let i = 1; i <= 2; i++) {
      g.resolveChoice("shield");
      expect(g.findCard(hmw(35)).shield).toBe(i);
    }
    expect(g.activePlayerId).toBe(P2);
  });
  it("playing Luminara triggers her own ability but opponent plays do not", () => {
    const g = create({
      playerOne: { resource: 16, hand: [hmw(124)], groundArena: [hmw(116)] },
      playerTwo: { resource: 7, hand: [hmw(82)] },
    });
    g.playCard(hmw(124));
    g.resolveChoice("yes");
    expect(enemyBase(g).damage).toBe(4);
    g.playerTwo.playCard(hmw(82));
    expect(g.activePlayerId).toBe(P1);
    expect(g.getProjectedState(P1).choice).toBeUndefined();
  });
});

it("Nightfall deals one damage before checking the Endor condition", () => {
  for (const endor of [false, true]) {
    const g = create({
      playerOne: {
        base: endor ? hmw(22) : hmw(19),
        resource: 7,
        hand: [hmw(193)],
        groundArena: [hmw(116)],
      },
      playerTwo: { groundArena: [hmw(82), hmw(93)] },
    });
    g.playCard(hmw(193));
    g.expectPendingChoice("Choose a target");
    g.resolveChoice(g.findCard(hmw(82)).instanceId);
    expect(g.findCard(hmw(82)).damage).toBe(1);
    if (endor) {
      g.resolveChoice("yes");
      g.resolveChoice(enemyBase(g).instanceId);
    }
    expect(enemyBase(g).damage).toBe(endor ? 4 : 0);
    expect(g.activePlayerId).toBe(P2);
  }
});
