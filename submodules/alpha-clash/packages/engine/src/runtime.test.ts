import { describe, expect, it } from "vite-plus/test";
import {
  ambusher,
  atomicLance,
  bombardier,
  breaker,
  colossus,
  counterstrikeTrap,
  frontline,
  hawk,
  hotspur,
  insight,
  interrupt,
  juggernaut,
  lifegiver,
  phantom,
  powerGauntlet,
  powerUp,
  previewDeck,
  prismCannon,
  prismGuard,
  reaper,
  skirmisher,
  solarFlare,
  spellSentinel,
  bloodsportsChampion,
  titan,
  tormentor,
  vanguard,
  warden,
  warzone,
  fortify,
  rally,
} from "@tcg/alpha-clash-cards";
import { projectState } from "./index.ts";
import { Spec, spec, specState } from "./testing/index.ts";

describe("Alpha Clash engine - setup and turn flow", () => {
  it("deals opening hands of 8, allows one mulligan, and skips first-player draw", () => {
    const game = new Spec(specState({ p1: { deck: previewDeck() }, p2: { deck: previewDeck() } }));
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    expect(game.state.phase).toEqual({ name: "setup" });
    expect(p1.handCount()).toBe(8);
    expect(p2.handCount()).toBe(8);

    p1.declareMulligan(false);
    p2.declareMulligan(true);
    p2.mulligan();
    expect(game.state.players[p2.playerId].hasMulliganed).toBe(true);
    expect(p2.handCount()).toBe(8);
    expect(p2.mulliganFail()).toContain("one mulligan");

    const p1DeckSize = game.state.deckOrder[p1.playerId].length;
    game.startGame();
    expect(game.state.phase).toEqual({ name: "expansion", step: "resource" });
    expect(game.state.activePlayer).toBe(p1.playerId);
    expect(game.state.turnNumber).toBe(1);
    expect(game.state.deckOrder[p1.playerId].length).toBe(p1DeckSize);
    expect(game.state.portalOpen).toBe(false);
  });

  it("blocks a clash on the first player's first turn and ends the turn cleanly", () => {
    const game = spec({ p1: { deck: previewDeck() }, p2: { deck: previewDeck() } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.passRound();
    expect(p1.attackFail(p1.contender(), p2.contender())).toContain("first turn");
    p1.endTurn();
    expect(game.state.activePlayer).toBe(p2.playerId);
    expect(game.state.turnNumber).toBe(2);
    expect(game.state.players[p2.playerId].turnsTaken).toBe(1);
  });

  it("loses the game when drawing from an empty deck", () => {
    const game = Spec.fromFixture({
      playerTwo: { deck: [], hand: [] },
    });
    game.playerOne.endTurn();
    expect(game.state.phase).toEqual({
      name: "complete",
      winner: game.playerOne.playerId,
      reason: "decked",
    });
  });

  it("accepts a legal 50-card deck and rejects out-of-range ones (rule 100.2a, v8.0: 50-60)", () => {
    expect(() =>
      specState({ p1: { deck: previewDeck() }, p2: { deck: previewDeck() } }),
    ).not.toThrow();
    expect(() =>
      specState({ p1: { deck: previewDeck().slice(1) }, p2: { deck: previewDeck() } }),
    ).toThrow(/50-60/);
  });
});

describe("Alpha Clash engine - resources and playing cards", () => {
  it("deploys one resource per turn and pays costs by engaging resources", () => {
    const game = spec({
      p1: { deck: previewDeck(), hand: [vanguard, skirmisher, insight] },
      p2: { deck: previewDeck() },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const skirmisherCard = p1.hand(skirmisher);

    const deployed = p1.deploy(vanguard);
    expect(game.zone(deployed)).toBe("resource");
    expect(game.state.phase).toEqual({ name: "primary" });
    expect(p1.deployFail(skirmisherCard)).toContain("Resource Step");

    p1.play(skirmisherCard);
    expect(game.zone(skirmisherCard)).toBe("standby");
    p2.passRound();
    expect(game.zone(skirmisherCard)).toBe("clash");
    expect(game.ready(skirmisherCard)).toBe(true);
    expect(p1.ready(p1.at(vanguard, "resource"))).toBe(false);
    expect(p1.playFail(insight)).toContain("resources");
  });

  it("resolves Quick Actions through the Counter - Play window before the original card", () => {
    const game = Spec.fromFixture({
      playerOne: { hand: [insight], resource: 2 },
      playerTwo: { hand: [interrupt], resource: 2 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const p1Before = p1.handCount();
    const p2Before = p2.handCount();

    p1.play(insight);
    expect(game.window()).toEqual({ openFor: p2.playerId, kind: "counter-play" });
    p2.respond(interrupt);
    expect(game.window()).toEqual({ openFor: p1.playerId, kind: "counter-play" });
    p1.passRound();
    expect(p2.handCount()).toBe(p2Before);
    expect(p2.zone(interrupt)).toBe("oblivion");
    p2.passRound();
    expect(p1.handCount()).toBe(p1Before + 1);
    expect(p1.zone(insight)).toBe("oblivion");
    expect(game.window()).toBeNull();
  });

  it("activates the Portal by paying two resources and toggles it", () => {
    const game = Spec.fromFixture({ playerOne: { resource: 5 } });
    const p1 = game.playerOne;
    p1.activatePortal();
    expect(game.state.portalOpen).toBe(true);
    p1.activatePortal();
    expect(game.state.portalOpen).toBe(false);
  });
});

describe("Alpha Clash engine - clash resolution", () => {
  it("resolves an unobstructed clash against a Contender with mutual damage and resets", () => {
    const game = Spec.fromFixture({ playerOne: { clash: [skirmisher] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const attacker = p1.at(skirmisher, "clash");
    p1.attack(attacker, p2.contender());
    expect(game.state.phase).toEqual({ name: "clash" });
    expect(game.window()).toEqual({ openFor: p2.playerId, kind: "counter-attack" });
    expect(game.ready(attacker)).toBe(false);
    game.clashToDamage();
    expect(p2.health()).toBe(24);
    expect(game.zone(attacker)).toBe("oblivion");
    expect(game.state.clash).toBeNull();
    expect(game.state.phase).toEqual({ name: "primary" });
    expect(game.state.cards[p2.contender().instanceId].clashDamage).toBe(0);
  });

  it("deals the attacker's damage to each obstructor (4/4 vs two 2/2 = all defeated)", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [bombardier] },
      playerTwo: { clash: [skirmisher, skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [a, b] = p2.instances(skirmisher);
    p1.attack(bombardier, p2.contender(), "decline");
    p2.passRound();
    p2.obstruct([a, b]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(game.zone(a)).toBe("oblivion");
    expect(game.zone(b)).toBe("oblivion");
    expect(p1.zone(bombardier)).toBe("oblivion");
    expect(p2.health()).toBe(25);
  });

  it("applies Breakthrough excess to the defending Contender", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [breaker] },
      playerTwo: { clash: [skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.attack(breaker, p2.contender());
    p2.passRound();
    p2.obstruct([skirmisher]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(p2.zone(skirmisher)).toBe("oblivion");
    expect(p2.health()).toBe(23);
    expect(p1.zone(breaker)).toBe("clash");
    expect(p1.at(breaker, "clash").clashDamage).toBe(0);
  });

  it("lets Superspeed strike first so a defeated card deals no damage", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [phantom] },
      playerTwo: { clash: [skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.attack(phantom, p2.contender());
    p2.passRound();
    p2.obstruct([skirmisher]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(p2.zone(skirmisher)).toBe("oblivion");
    expect(p1.zone(phantom)).toBe("clash");
    expect(p2.health()).toBe(25);
  });

  it("protects an Undisputed attacker from being defeated on its controller's turn", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [juggernaut] },
      playerTwo: { clash: [vanguard, vanguard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [vanguardA, vanguardB] = p2.instances(vanguard);
    p1.attack(juggernaut, p2.contender());
    p2.passRound();
    p2.obstruct([vanguardA, vanguardB]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(game.zone(vanguardA)).toBe("oblivion");
    expect(game.zone(vanguardB)).toBe("oblivion");
    expect(p1.zone(juggernaut)).toBe("clash");
    expect(p1.at(juggernaut, "clash").clashDamage).toBe(0);
  });

  it("requires Close Combat to attack ready Clash cards", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher, hawk] },
      playerTwo: { clash: [vanguard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    expect(p1.attackFail(hawk, vanguard)).toContain("Close Combat");
    p1.attack(skirmisher, vanguard);
    game.clashToDamage();
    expect(p1.zone(skirmisher)).toBe("oblivion");
    expect(p2.zone(vanguard)).toBe("clash");
  });

  it("enforces Flight and Interception obstruction rules", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [hawk] },
      playerTwo: { clash: [skirmisher, vanguard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.attack(hawk, p2.contender());
    p2.passRound();
    expect(p2.obstructFail([skirmisher])).toContain("Flight or Interception");
    p2.obstruct([vanguard]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(p1.zone(hawk)).toBe("oblivion");
    expect(p2.zone(vanguard)).toBe("clash");
  });

  it("requires two or more obstructors against Torment", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [tormentor] },
      playerTwo: { clash: [skirmisher, skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [a, b] = p2.instances(skirmisher);
    p1.attack(tormentor, p2.contender());
    p2.passRound();
    expect(p2.obstructFail([a])).toContain("two or more");
    p2.obstruct([a, b]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(game.zone(a)).toBe("oblivion");
    expect(game.zone(b)).toBe("oblivion");
    expect(p1.zone(tormentor)).toBe("clash");
  });

  it("sends Necrotic survivors to Oblivion after the clash without defeating them", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [reaper] },
      playerTwo: { clash: [juggernaut] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.attack(reaper, p2.contender());
    p2.passRound();
    p2.obstruct([juggernaut]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(p1.zone(reaper)).toBe("oblivion");
    expect(p2.zone(juggernaut)).toBe("oblivion");
    expect(p2.health()).toBe(25);
  });

  it("allows one Clash Buff per player in the correct buff steps, once per target per turn", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher], hand: [powerUp], resource: [skirmisher] },
      playerTwo: { hand: [fortify], resource: 1 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const attacker = p1.at(skirmisher, "clash");
    p1.attack(attacker, p2.contender());
    p2.passRound();
    p2.passRound();
    expect(p2.playFail(fortify)).toContain("Clash Buff");
    p1.playAndResolve(powerUp, attacker);
    expect(p1.zone(powerUp)).toBe("oblivion");
    p2.playAndResolve(fortify, p2.contender());
    p1.passRound();
    p2.passRound();
    expect(p2.health()).toBe(24);
    expect(game.zone(attacker)).toBe("oblivion");
  });

  it("blocks a second Clash Buff on the same target within one turn (306.5)", () => {
    const game = Spec.fromFixture({
      playerOne: {
        clash: [skirmisher, hawk],
        hand: [powerUp, powerUp],
        resource: [skirmisher, hotspur],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const attacker = p1.at(skirmisher, "clash");
    p1.attack(attacker, p2.contender());
    p2.passRound();
    p2.passRound();
    p1.playAndResolve(powerUp, attacker);
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(game.zone(attacker)).toBe("oblivion");
    expect(game.state.clash).toBeNull();

    p1.attack(hawk, p2.contender());
    p2.passRound();
    p2.passRound();
    expect(p1.playFail(powerUp, attacker)).toContain("306.5");
  });
});

describe("Alpha Clash engine - accessories, ambush, and clashgrounds", () => {
  it("sets a Trap for free and activates it in the Counter - Attack step", () => {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: { clash: [skirmisher] },
      playerTwo: {
        accessory: [{ card: counterstrikeTrap, faceDown: true }],
        resource: 2,
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const trap = p2.at(counterstrikeTrap, "accessory");
    p1.attack(skirmisher, p2.contender());
    p2.respond(trap, p1.at(skirmisher, "clash"));
    p1.passRound();
    expect(p1.zone(skirmisher)).toBe("oblivion");
    expect(game.zone(trap)).toBe("oblivion");
    expect(game.state.clash).toBeNull();
    expect(game.state.phase).toEqual({ name: "primary" });
  });

  it("enters an Ambush Clash card into play when activated from the Accessory Zone", () => {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: { hand: [insight], resource: 2 },
      playerTwo: {
        accessory: [{ card: ambusher, faceDown: true }],
        resource: 2,
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const ambush = p2.at(ambusher, "accessory");
    p1.play(insight);
    p2.respond(ambush);
    p1.passRound();
    expect(game.zone(ambush)).toBe("clash");
    expect(game.faceDown(ambush)).toBe(false);
    expect(game.ready(ambush)).toBe(true);
    expect(game.state.cards[ambush.instanceId].enteredPlayOnTurn).toBe(3);
  });

  it("attaches Weapons with their attach cost and returns them when the host leaves play", () => {
    const game = Spec.fromFixture({
      playerOne: {
        clash: [skirmisher],
        hand: [powerGauntlet, solarFlare],
        resource: [
          lifegiver,
          rally,
          spellSentinel,
          bloodsportsChampion,
          skirmisher,
          hotspur,
          powerUp,
          breaker,
        ],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const host = p1.at(skirmisher, "clash");
    const gauntlet = p1.play(powerGauntlet);
    p2.passRound();
    expect(game.zone(gauntlet)).toBe("accessory");
    p1.attach(powerGauntlet, host);
    expect(game.atk(host)).toBe(4);
    expect(game.zone(gauntlet)).toBe("clash");
    p1.detach(powerGauntlet);
    expect(game.atk(host)).toBe(2);
    expect(game.zone(gauntlet)).toBe("accessory");
    p1.attach(powerGauntlet, host);
    p1.play(solarFlare, host);
    p2.passRound();
    expect(game.zone(host)).toBe("oblivion");
    expect(game.zone(gauntlet)).toBe("accessory");
    expect(game.state.cards[gauntlet.instanceId].attachedTo).toBeUndefined();
  });

  it("keeps a single active Clashground and applies its static effect", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher], hand: [frontline], resource: 2 },
      playerTwo: { hand: [warzone], resource: 3 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const host = p1.at(skirmisher, "clash");
    p1.play(frontline);
    p2.passRound();
    expect(p1.zone(frontline)).toBe("clashground");
    expect(game.dfn(host)).toBe(3);
    p1.endTurn();
    p2.passRound();
    p2.play(warzone);
    p1.passRound();
    expect(p1.zone(frontline)).toBe("oblivion");
    expect(p2.zone(warzone)).toBe("clashground");
    expect(game.atk(host)).toBe(1);
    expect(game.dfn(host)).toBe(2);
  });
});

describe("Alpha Clash engine - keywords and contender abilities", () => {
  it("applies Contender threshold abilities while at or below the threshold", () => {
    const boosted = Spec.fromFixture({
      playerOne: { clash: [skirmisher], health: 15 },
    });
    expect(boosted.atk(boosted.playerOne.at(skirmisher, "clash"))).toBe(3);
    const unboosted = Spec.fromFixture({
      playerOne: { clash: [skirmisher], health: 16 },
    });
    expect(unboosted.atk(unboosted.playerOne.at(skirmisher, "clash"))).toBe(2);
  });

  it("draws from the Contender threshold trigger when a friendly Clash card is defeated", () => {
    const game = Spec.fromFixture({
      playerOne: { hand: [solarFlare], resource: 2 },
      playerTwo: { clash: [skirmisher], health: 10 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const before = p2.handCount();
    p1.play(solarFlare, p2.at(skirmisher, "clash"));
    p2.passRound();
    expect(p2.zone(skirmisher)).toBe("oblivion");
    expect(p2.handCount()).toBe(before + 1);
  });

  it("stacks Enrage with non-clash damage until end of turn", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [hotspur], hand: [solarFlare], resource: 4 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const host = p1.at(hotspur, "clash");
    p1.play(solarFlare, host);
    p2.passRound();
    expect(game.atk(host)).toBe(5);
    expect(game.dfn(host)).toBe(1);
    p1.endTurn();
    expect(game.atk(host)).toBe(2);
    expect(game.dfn(host)).toBe(4);
  });

  it("heals the Contender through Recover when dealing clash damage", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [lifegiver], health: 20 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.attack(lifegiver, p2.contender());
    game.clashToDamage();
    expect(p2.health()).toBe(24);
    expect(p1.health()).toBe(21);
    expect(p1.zone(lifegiver)).toBe("clash");
    expect(game.dfn(p1.at(lifegiver, "clash"))).toBe(4);
  });

  it("applies Awe Factor to enemy Clash cards until end of turn", () => {
    const game = Spec.fromFixture({
      playerOne: { hand: [colossus], resource: 6 },
      playerTwo: { clash: [skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.play(colossus);
    p2.passRound();
    expect(game.atk(p2.at(skirmisher, "clash"))).toBe(0);
    p1.endTurn();
    expect(game.atk(p2.at(skirmisher, "clash"))).toBe(2);
  });

  it("resolves Barrage through a damage-division choice", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [bombardier] },
      playerTwo: { clash: [skirmisher, skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [a, b] = p2.instances(skirmisher);
    p1.attack(bombardier, p2.contender(), "pending");
    expect(game.state.pendingChoices).toHaveLength(1);
    expect(game.resolveDivisionFail({ [a.instanceId]: 0, [b.instanceId]: 4 })).toContain(
      "positive integer",
    );
    game.resolveDivision({ [a.instanceId]: 3, [b.instanceId]: 1 });
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.zone(a)).toBe("oblivion");
    expect(game.dfn(b)).toBe(1);
    p2.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(game.state.clash).toBeNull();
    expect(p2.health()).toBe(22);
    expect(p1.zone(bombardier)).toBe("clash");
    expect(p1.at(bombardier, "clash").clashDamage).toBe(0);
  });

  it("blocks opponent effect targeting through Safeguard and rejects illegal targets up front", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher], hand: [solarFlare, rally], resource: 4 },
      playerTwo: { clash: [vanguard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    expect(p1.playFail(solarFlare, vanguard)).toContain("legal target");
    expect(p1.zone(solarFlare)).toBe("hand");
    expect(game.dfn(p2.at(vanguard, "clash"))).toBe(4);
    p1.play(solarFlare, skirmisher);
    p2.passRound();
    expect(p1.zone(skirmisher)).toBe("oblivion");
    p1.play(rally);
    p2.passRound();
    expect(game.atk(p2.at(vanguard, "clash"))).toBe(3);
  });

  it("lets Contender Weapons power up Contender attacks", () => {
    const game = Spec.fromFixture({
      playerOne: { hand: [atomicLance], resource: [hotspur, breaker, powerUp, skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.play(atomicLance);
    p2.passRound();
    p1.attach(atomicLance, p1.contender());
    expect(game.atk(p1.contender())).toBe(5);
    p1.endTurn();
    p2.passRound();
    p2.endTurn();
    p1.passRound();
    p1.attack(p1.contender(), p2.contender());
    game.clashToDamage();
    expect(p2.health()).toBe(21);
    expect(p1.health()).toBe(29);
    expect(game.atk(p1.contender())).toBe(5);
  });
});

describe("Alpha Clash engine - endings and information safety", () => {
  it("ends the game on concede and hides information in projections", () => {
    const game = Spec.fromFixture({
      playerOne: {
        accessory: [{ card: powerUp, faceDown: true }],
        hand: [skirmisher],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const trap = p1.at(powerUp, "accessory");
    const cardInHand = p1.hand(skirmisher);
    p2.concede();
    expect(game.state.phase).toEqual({
      name: "complete",
      winner: p1.playerId,
      reason: "concede",
    });
    const projected = projectState(game.state, p2.playerId);
    const projectedTrap = projected.cards.find((card) => card.instanceId === trap.instanceId);
    expect(projectedTrap?.definitionId).toBeNull();
    expect(projectedTrap?.name).toBeNull();
    const projectedHand = projected.cards.find((card) => card.instanceId === cardInHand.instanceId);
    expect(projectedHand?.definitionId).toBeNull();
    const selfView = projectState(game.state, p1.playerId);
    expect(selfView.cards.find((card) => card.instanceId === trap.instanceId)?.faceDown).toBe(true);
  });
});

describe("Alpha Clash engine - review fixes", () => {
  it("clears non-clash damage when the phase changes (117.2a)", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [hotspur], hand: [solarFlare], resource: 2 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const host = p1.at(hotspur, "clash");
    p1.play(solarFlare, host);
    p2.passRound();
    expect(game.dfn(host)).toBe(1);
    p1.attack(host, p2.contender());
    expect(game.state.cards[host.instanceId].phaseDamage).toBe(0);
    expect(game.dfn(host)).toBe(4);
  });

  it("rejects duplicate obstructor declarations", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher] },
      playerTwo: { clash: [vanguard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const blocker = p2.at(vanguard, "clash");
    p1.attack(skirmisher, p2.contender());
    p2.passRound();
    expect(p2.obstructFail([blocker, blocker])).toContain("already obstructing");
  });

  it("treats an all-Superspeed clash as simultaneous (704.13e)", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [phantom] },
      playerTwo: { clash: [phantom] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const attacker = p1.at(phantom, "clash");
    const defender = p2.at(phantom, "clash");
    p1.attack(attacker, p2.contender());
    p2.passRound();
    p2.obstruct([defender]);
    p1.passRound();
    p2.passRound();
    p1.passRound();
    p2.passRound();
    expect(game.zone(attacker)).toBe("oblivion");
    expect(game.zone(defender)).toBe("oblivion");
    expect(p2.health()).toBe(25);
  });

  it("lets Fortitude block opposing static reductions (704.20b)", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [vanguard, skirmisher] },
      playerTwo: { hand: [warzone], resource: 3 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.endTurn();
    p2.passRound();
    p2.play(warzone);
    p1.passRound();
    expect(game.atk(p1.at(skirmisher, "clash"))).toBe(1);
    expect(game.atk(p1.at(vanguard, "clash"))).toBe(3);
    expect(game.dfn(p1.at(vanguard, "clash"))).toBe(4);
  });

  it("pays multicolor pips with backtracking", () => {
    const game = Spec.fromFixture({
      playerOne: {
        hand: [prismCannon],
        resource: [prismGuard, skirmisher],
      },
      playerTwo: { clash: [skirmisher] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.play(prismCannon, p2.at(skirmisher, "clash"));
    p2.passRound();
    expect(p2.zone(skirmisher)).toBe("oblivion");
    expect(p1.ready(p1.at(prismGuard, "resource"))).toBe(false);
    expect(p1.ready(p1.at(skirmisher, "resource"))).toBe(false);
  });

  it("rejects contenders inside the Main Deck (100.2a)", () => {
    expect(() =>
      specState({
        p1: { contender: titan, deck: [...previewDeck().slice(1), warden] },
        p2: { contender: warden, deck: previewDeck() },
      }),
    ).toThrow(/Contender/);
  });

  it("rejects attaching to a host that is not in play", () => {
    const game = Spec.fromFixture({
      playerOne: { hand: [powerGauntlet, skirmisher], resource: 4 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const host = p1.hand(skirmisher);
    const gauntlet = p1.play(powerGauntlet);
    p2.passRound();
    expect(p1.attachFail(gauntlet, host)).toContain("in play");
  });

  it("fires Trigger - Victory during the damage step (504.2f.1)", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [bloodsportsChampion] },
      playerTwo: { clash: [{ card: skirmisher, ready: false }] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const before = p1.handCount();
    p1.attack(bloodsportsChampion, p2.at(skirmisher, "clash"));
    game.clashToDamage();
    expect(p2.zone(skirmisher)).toBe("oblivion");
    expect(p1.handCount()).toBe(before + 1);
  });

  it("dispatches cardPlayed with its cardType", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [spellSentinel], hand: [insight, skirmisher], resource: 4 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const before = p1.handCount();
    p1.play(insight);
    p2.passRound();
    expect(p1.handCount()).toBe(before + 2);
    p1.play(skirmisher);
    p2.passRound();
    expect(p1.handCount()).toBe(before + 1);
  });

  it("exposes the response window and Standby in projections", () => {
    const game = Spec.fromFixture({
      playerOne: { hand: [insight], resource: 2 },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.play(insight);
    const projected = projectState(game.state, p2.playerId);
    expect(projected.responseWindow).toEqual({ openFor: p2.playerId, kind: "counter-play" });
    expect(projected.standby).toHaveLength(1);
    expect(projected.standby[0].controller).toBe(p1.playerId);
    expect(projected.standby[0].cardId).not.toBeNull();
  });
});
