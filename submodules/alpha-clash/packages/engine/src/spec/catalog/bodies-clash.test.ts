import { expect, it } from "vite-plus/test";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../../testing/index.ts";
import {
  CLASH_CARDS,
  drainChoices,
  enterPlayTargetRequirement,
  expectedSelfStats,
  planSweep,
  playFromP1,
  probeForRequirement,
  startSweep,
} from "./helpers.ts";

/**
 * Per-card body sweep: every canonical Clash definition is played through a
 * real validated-deck game. Each card must enter the Clash Zone, honor its
 * printed stat line, strike the defending Contender (whose defense absorbs
 * first, rule 117.1a), and honor its own defense against the Contender's
 * counterstrike and follow-up attack.
 */

function finishDefeatChoices(game: Spec): void {
  for (let i = 0; i < 12 && game.state.pendingDefeats.length; i += 1) {
    drainChoices(game, "no");
    const choice = game.state.pendingChoices[0];
    if (choice?.kind !== "target") break;
    const target = choice.candidates[0];
    if (!target) throw new Error("Defeat choice has no legal target");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: target,
    });
  }
}

function clashBody(definition: AcClashCard): void {
  if (definition.id === "ac-ac4-157") {
    const donor: AcClashCard = {
      id: "body-inevitable-flight",
      name: "Donor",
      cardType: "clash",
      colors: ["blue"],
      cost: { total: 0 },
      attack: 1,
      defense: 10,
      keywords: ["flight"],
    };
    const damage: AcActionCard = {
      id: "body-inevitable-damage",
      name: "Damage",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [
        {
          type: "dealDamage",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          damageType: "non-clash",
          amount: 5,
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [donor, damage],
      playerOne: { clash: [definition, definition], hand: [damage] },
      playerTwo: { clash: [donor] },
    });
    const copies = game.instances(definition).filter((card) => card.zone === "clash");
    expect(effectiveKeywords(game.state, copies[1].instanceId)).toContain("flight");
    game.playerOne.play(damage, copies[1]);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(copies[1]).toMatchObject({ zone: "resource", ready: false });
    expect(copies[0].zone).toBe("clash");
    return;
  }
  if (definition.id === "ac-ac4-094") {
    const damage: AcActionCard = {
      id: "body-plans-damage",
      name: "Damage",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [
        {
          type: "dealDamage",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          damageType: "non-clash",
          amount: 2,
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [damage],
      playerOne: { clash: [definition, definition], hand: [damage] },
    });
    const copies = game.instances(definition).filter((card) => card.zone === "clash");
    game.playerOne.play(damage, copies[1]);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(copies[1]).toMatchObject({ zone: "resource", ready: false });
    expect(copies[0].zone).toBe("clash");
    return;
  }
  if (definition.id === "ac-ac4-128") {
    const red: AcActionCard = {
      id: "body-badge-red",
      name: "Red",
      cardType: "action",
      subtype: "basic",
      colors: ["red"],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      definitions: [red],
      playerOne: { hand: [definition], resource: [red, red, red] },
    });
    game.playerOne.play(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    const badge = Object.values(game.state.cards).find(
      (c) => c.isToken && game.state.definitions[c.definitionId].name === "Badge",
    );
    if (!badge) throw new Error("Moxie did not create Badge");
    expect(badge.zone).toBe("accessory");
    game.run({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: badge.instanceId,
      targetId: game.playerOne.at(definition, "clash").instanceId,
    });
    expect(game.playerOne.atk(game.playerOne.at(definition, "clash"))).toBe(3);
    expect(game.playerOne.dfn(game.playerOne.at(definition, "clash"))).toBe(2);
    expect(badge.attachedTo).toBe(game.playerOne.at(definition, "clash").instanceId);
    return;
  }
  if (definition.id === "ac-sotv-011") {
    const ground: AcClashgroundCard = {
      id: "body-growing-ground",
      name: "Ground",
      cardType: "clashground",
      colors: ["green"],
      cost: { total: 0 },
    };
    const hero: AcContenderCard = {
      id: "body-growing-hero",
      name: "Hero",
      cardType: "contender",
      colors: [],
      health: 30,
      attack: 0,
      defense: 0,
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [ground, hero],
      playerOne: {
        contender: hero,
        hand: [definition],
        oblivion: [ground],
        resource: Array.from({ length: 6 }, () => definition),
      },
      playerTwo: { contender: hero },
    });
    const played = game.playerOne.play(definition, game.playerOne.at(ground, "oblivion"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    game.resolveTriggerTargets();
    expect(game.zone(played)).toBe("clash");
    expect(game.atk(played)).toBe(definition.attack);
    expect(game.dfn(played)).toBe(definition.defense);
    expect(game.playerOne.at(ground, "clashground").ready).toBe(true);
    game.playerOne.attack(played, game.playerTwo.contender());
    game.clashToDamage();
    expect(game.playerTwo.health()).toBe(30 - definition.attack);
    expect(game.zone(played)).toBe("clash");
    return;
  }

  if (
    definition.playCondition?.condition.type === "selfInZone" &&
    definition.playCondition.condition.zone === "oblivion"
  ) {
    const game = Spec.fromFixture({
      playerOne: { oblivion: [definition], resource: Array.from({ length: 10 }, () => definition) },
    });
    const played = game.playerOne.playFromOblivion(definition);
    game.playerTwo.passRound();
    expect(game.zone(played)).toBe("clash");
    expect(game.atk(played)).toBe(definition.attack);
    expect(game.dfn(played)).toBe(definition.defense);
    return;
  }
  if (definition.playCondition?.condition.type === "cardCount") {
    const game = Spec.fromFixture({
      playerOne: {
        contender: getCard("ac-ac7-001"),
        hand: [definition],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    const played = game.playerOne.play(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(played)).toBe("clash");
    expect(game.atk(played)).toBe(definition.attack);
    expect(game.dfn(played)).toBe(definition.defense);
    return;
  }
  if (definition.playCondition?.condition.type === "contenderHasSymbol") {
    const role = contender({
      id: "role-body-fixture",
      name: "Role fixture",
      colors: definition.colors,
      affiliation: "harbinger",
      health: 30,
      attack: 1,
      defense: 0,
      text: "",
      symbols: [definition.playCondition.condition.symbol],
    });
    const game = Spec.fromFixture({
      playerOne: {
        contender: role,
        hand: [definition],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    const played = game.playerOne.play(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(played)).toBe("clash");
    expect(game.atk(played)).toBe(definition.attack);
    expect(game.dfn(played)).toBe(definition.defense);
    return;
  }
  const requirement = enterPlayTargetRequirement(definition);
  // Every required Enter target binds to a quiet probe: debuffing selectors
  // would otherwise target the card itself and rule-303.5 it on entry.
  const probe = requirement
    ? probeForRequirement(requirement, new Set([definition.name]))
    : undefined;
  const sweep = startSweep(planSweep(probe ? [probe, definition] : [definition]));
  const { game, p1, p2 } = sweep;
  // Play-gated cards ("only play this card if the Portal is open") get the
  // Portal opened for the generic probe.
  if (definition.playCondition) game.state.portalOpen = true;
  const probeCard = probe ? playFromP1(sweep, probe) : undefined;
  // Target preference: the defending Contender when the selector allows one,
  // then the card itself, then a quiet probe played for the purpose.
  const target = requirement
    ? requirement.cardTypes?.includes("contender")
      ? p2.contender()
      : probeCard
    : undefined;
  // Dynamo is the only ready Clash card in this fixture. Decline its optional
  // entry payment so the body probe can attack with it.
  const played = playFromP1(sweep, definition, {
    target,
    modal: definition.id === "ac-ac4-049" ? 1 : 0,
  });
  if ((definition.defense ?? 0) === 0) {
    // Rule 303.5 - a Clash card with zero defense dies the moment it is in
    // play; its Enter effects still resolved before this point.
    expect(game.zone(played)).toBe("oblivion");
    return;
  }
  // Self-sweeping attackers ("Then send this card to Oblivion") may leave
  // play with their own damage resolution; plain attackers stay.
  const sweepsSelf = (definition.abilities ?? []).some(
    (ability) =>
      ability.kind === "triggered" &&
      ability.trigger.event === "dealtClashDamageToContender" &&
      (ability.effects ?? []).some(
        (effect) => effect.type === "sendToOblivion" && effect.target.type === "self",
      ),
  );
  expect(["clash", "oblivion"]).toContain(game.zone(played));
  // Enter effects can declare a target at resolution time (rule 113.6).
  for (let i = 0; i < 12; i += 1) {
    drainChoices(game, "no");
    const choice = game.state.pendingChoices[0];
    if (choice?.kind !== "target") break;
    const target = choice.candidates.includes(played.instanceId)
      ? played.instanceId
      : choice.candidates[0];
    if (!target) throw new Error("Enter choice has no legal target");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: target,
    });
  }
  const self = expectedSelfStats(definition);
  expect(p1.atk(played)).toBe((definition.attack ?? 0) + self.attack);
  expect(p1.dfn(played)).toBe((definition.defense ?? 0) + self.defense);
  if (sweepsSelf) {
    // Self-sweeping attackers leave play with their own damage rider; the
    // generic clash section doesn't apply to them.
    return;
  }

  // Attack-restricted attackers ("can only attack Clash cards") don't fit
  // the generic Contender strike; their authored tests cover targeting.
  const attackRestricted = (definition.abilities ?? []).some(
    (ability) => ability.kind === "static" && ability.attackRestriction !== undefined,
  );
  if (attackRestricted) {
    return;
  }

  if (definition.keywords?.includes("observant")) {
    // Rule 704.12b - Observant cards can't attack the turn they enter play.
    p1.endTurn();
    p2.passRound();
    p2.endTurn();
    p1.passRound();
  }
  const warden = p2.contender();
  // Baseline after the card's Enter effects have settled; the clash clears
  // non-clash damage when it begins, so defense reads again at strike time.
  const before = p2.health();
  p1.attack(played, warden);
  drainChoices(game, "no");
  if (!game.state.clash) {
    expect(game.zone(played)).toBe("oblivion");
    expect(p2.health()).toBe(before);
    return;
  }
  p2.passRound();
  const strike = p1.atk(played);
  const wardenDfn = p1.dfn(warden);
  const guarded = p1.dfn(played);
  game.clashToDamage();
  // Damage-step triggers (for example "deals clash damage to a Contender")
  // can leave optional choices pending; decline them in the bare sweep.
  drainChoices(game, "no");
  finishDefeatChoices(game);
  expect(p2.health()).toBe(before - Math.max(0, strike - wardenDfn));

  // Rule 504.2f - an unobstructed Contender target strikes back with its own
  // attack, so low-defense attackers fall here and the rest keep fighting.
  // Undisputed is read live so authored conditional grants (for example
  // "While the Portal is closed, this card gets Undisputed") count too.
  const playedInstance = game.instances(played).find((card) => card.zone === "clash");
  const savedByUndisputed =
    playedInstance !== undefined &&
    effectiveKeywords(game.state, playedInstance.instanceId).includes("undisputed") &&
    guarded <= 2;
  if (guarded > 2) {
    expect(game.zone(played)).toBe("clash");
    expect(p1.ready(played)).toBe(false);
    p1.endTurn();
    // End-of-turn triggers can leave optional choices pending; decline them
    // in the bare sweep.
    drainChoices(game, "no");
    p2.passRound();
    if (p1.ready(played)) {
      // Turn-start readying keeps Zephyrion out of a non-Close-Combat attack.
      expect(p2.attackFail(warden, played)).toContain("Ready Clash cards");
      return;
    }
    const wardenBefore = p2.health();
    p2.attack(warden, played);
    drainChoices(game, "no");
    p1.passRound();
    const counter = p1.atk(played);
    const guardedAgain = p1.dfn(played);
    game.clashToDamage();
    drainChoices(game, "no");
    finishDefeatChoices(game);
    expect(p2.health()).toBe(wardenBefore - Math.max(0, counter - wardenDfn));
    expect(game.zone(played)).toBe(guardedAgain > 2 ? "clash" : "oblivion");
  } else if (savedByUndisputed) {
    // Rule 704.20b - Undisputed cards under their controller's active turn
    // survive lethal clash damage.
    expect(game.zone(played)).toBe("clash");
  } else {
    expect(game.zone(played)).toBe("oblivion");
  }
}

it("covers every canonical Clash definition exactly once", () => {
  expect(new Set(CLASH_CARDS.map((definition) => definition.id)).size).toBe(CLASH_CARDS.length);
  expect(CLASH_CARDS.length).toBeGreaterThan(400);
});

// Fully-authored cards are covered by authored.test.ts instead; their
// Enter effects change the standard body flow.
const AUTHORED_ONLY = new Set([
  "ac-ac7-088", // Windhoof, Arrowstorm: Enter requires a declared white Weapon; covered in authored.test.
  "ac-st3-007", // Warcry, Faithful Protector: errata'd counter-attack + engaged broadcast, covered in authored.test.
  "ac-ac2-009",
  "ac-ac2-007",
  "ac-ac2-031",
  "ac-ac2-035",
  "ac-ac2-083",
  "ac-ac2-125",
  "ac-ac3-121",
  "ac-ac4-013",
  "ac-ac4-094",
  "ac-ac6-122",
  "ac-ac2-032",
  "ac-ac2-054",
  "ac-ac2-060",
  "ac-ac3-040",
  "ac-ac4-045",
  // War's mandatory Attack trigger taxes the defender (send a Clash card
  // to Oblivion or take two damage), so the bare Contender strike no
  // longer matches; authored-ac2 covers the body and the tax.
  "ac-ac2-123",
  "ac-ac2-129",
]);

for (const definition of CLASH_CARDS) {
  if (AUTHORED_ONLY.has(definition.id)) continue;
  it(`${definition.id} ${definition.name}: body behavior`, () => {
    clashBody(definition);
  });
}
