import { expect, it } from "vite-plus/test";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
  AcCountAmount,
  AcDamageDealtAmount,
  AcStatAmount,
  AcEffect,
} from "@tcg/alpha-clash-types";
import type { SweepCard } from "./helpers.ts";
import { effectiveKeywords, type RuntimeCard } from "../../index.ts";
import { Spec } from "../../testing/test-engine.ts";
import { contender, getCard } from "@tcg/alpha-clash-cards";
import {
  ACCESSORY_CARDS,
  ACTION_CARDS,
  attachPlanPips,
  CLASHGROUND_CARDS,
  effectsOf,
  drainChoices,
  enterPlayTargetRequirement,
  parsedAbilities,
  planSweep,
  probeForRequirement,
  playFromP1,
  resolvePlay,
  startSweep,
  VANILLA_ACCESSORY,
  VANILLA_CLASH,
  playFromP2,
} from "./helpers.ts";

/**
 * Per-card body sweep for Accessories, Clashgrounds, and Actions: every
 * canonical definition is played through a real validated-deck game and must
 * reach the zone its card type dictates; Weapons must attach to (and detach
 * from) a host, moving to the Clash Zone while attached.
 */

function staticSelfMod(definition: SweepCard):
  | {
      attack?: AcStatAmount | AcCountAmount | AcDamageDealtAmount;
      defense?: AcStatAmount | AcCountAmount | AcDamageDealtAmount;
    }
  | undefined {
  return parsedAbilities(definition)
    .filter(
      (ability) =>
        ability.kind === "static" &&
        !(
          ability.condition?.type === "hostControlledBy" &&
          ability.condition.controller === "opponent"
        ),
    )
    .map((ability) => (ability.kind === "static" ? ability.statMod : undefined))
    .find((mod) => mod !== undefined && mod.target.type === "self");
}

function statNumber(
  amount: AcStatAmount | AcCountAmount | AcDamageDealtAmount | undefined,
): number {
  return typeof amount === "number" ? amount : 0;
}

/**
 * A printed attach restriction ("can only be attached to a [Kilimanjaro]
 * Contender") filters legal hosts; the generic body probe legalizes its
 * default host by patching the state-local definition copy to satisfy the
 * restriction's name, symbol, and affiliation requirements.
 */
function legalizeRestrictedHost(game: Spec, definition: AcAccessoryCard, host: RuntimeCard): void {
  const restriction = "attachRestriction" in definition ? definition.attachRestriction : undefined;
  if (!restriction) return;
  const hostSelector = restriction.host;
  const base = game.state.definitions[host.definitionId];
  const overrides =
    hostSelector.type === "card"
      ? {
          ...(hostSelector.nameIncludes !== undefined ? { name: hostSelector.nameIncludes } : {}),
          ...(hostSelector.characterNames?.[0] !== undefined &&
          (base.cardType === "clash" || base.cardType === "contender")
            ? { characterName: hostSelector.characterNames[0] }
            : {}),
          ...(hostSelector.planets?.[0] !== undefined ? { planet: hostSelector.planets[0] } : {}),
          ...(hostSelector.characterName !== undefined &&
          (base.cardType === "clash" || base.cardType === "contender")
            ? { characterName: hostSelector.characterName }
            : {}),
          ...(hostSelector.affiliations?.[0] !== undefined &&
          (base.cardType === "contender" || base.cardType === "clash")
            ? { affiliation: hostSelector.affiliations[0] }
            : {}),
          ...(hostSelector.symbols !== undefined
            ? {
                symbols: [...new Set([...(base.symbols ?? []), ...hostSelector.symbols])],
              }
            : {}),
        }
      : {};
  game.state.definitions[host.definitionId] = { ...base, ...overrides };
}

function accessoryBody(definition: AcAccessoryCard): void {
  if (definition.conditionalAttachCost?.requiredPayment) {
    const send = definition.conditionalAttachCost.requiredPayment.kind === "send";
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-rogue",
      name: "Body Rogue",
      affiliation: "rogue",
    };
    const first = getCard("ac-ac1-099"),
      second = getCard("ac-ac1-027");
    const g = Spec.fromFixture({
      definitions: [host],
      playerOne: {
        clash: send ? [host, VANILLA_CLASH] : [],
        hand: [definition],
        oblivion: [first, second],
        resource: Array(5).fill(definition),
      },
    });
    const a = g.playerOne;
    a.playAndResolve(definition);
    g.resolveTriggerTargets();
    while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
    const weaponId = a.at(definition, "accessory").instanceId,
      targetId = send ? a.at(host, "clash").instanceId : a.contender().instanceId;
    const cmd = {
      type: "attachWeapon" as const,
      playerId: "player-one" as const,
      weaponId,
      targetId,
    };
    expect(g.fail(cmd)).toContain("cost");
    if (send) {
      const sendForAttachId = a.at(VANILLA_CLASH, "clash").instanceId;
      g.run({ ...cmd, sendForAttachId });
      expect(g.state.cards[sendForAttachId].zone).toBe("oblivion");
    } else {
      const banishForAttachIds = [first, second].map((c) => a.at(c, "oblivion").instanceId);
      const initial = a.health();
      g.run({ ...cmd, banishForAttachIds });
      expect(a.health()).toBe(initial - 1);
      expect(banishForAttachIds.every((id) => g.state.cards[id].zone === "banished")).toBe(true);
    }
    expect(g.state.cards[weaponId].attachedTo).toBe(targetId);
    return;
  }
  if (definition.id === "ac-ac5-110") {
    const seed: AcActionCard = {
      id: "body-gunned-seed",
      name: "Seed Bounty",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [
        {
          type: "addCounters",
          counter: "bounty",
          amount: 1,
          target: { type: "card", zones: ["clash"], controller: "friendly" },
        },
      ],
    };
    const probe: AcActionCard = {
      ...seed,
      id: `${seed.id}-probe`,
      name: "Play Probe",
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [seed, probe, VANILLA_CLASH],
      playerOne: { clash: [VANILLA_CLASH], hand: [seed, probe], deck: [seed, seed] },
      playerTwo: {
        resource: [definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(seed);
    settle();
    const target = game.playerOne.at(VANILLA_CLASH, "clash");
    game.playerOne.play(probe);
    game.playerTwo.respond(definition, target);
    settle();
    expect(target.ready).toBe(false);
    expect(game.state.deckOrder["player-one"]).toHaveLength(1);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac2-088") {
    const seed: AcActionCard = {
      id: "body-rock-seed",
      name: "Seed",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [
        {
          type: "addCounters",
          counter: "collection",
          amount: 5,
          target: { type: "card", zones: ["accessory"], chosen: true },
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [seed],
      playerOne: { accessory: [definition], hand: [seed], deck: [seed, seed, seed] },
      playerTwo: { deck: [seed, seed] },
    });
    const source = game.playerOne.at(definition, "accessory");
    game.playerOne.play(seed, source);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    game.playerOne.endTurn();
    game.playerTwo.turn("skip");
    game.playerTwo.endTurn();
    const top = game.state.deckOrder["player-one"][0];
    game.playerOne.activate(source, 0);
    expect(game.state.cards[top]).toMatchObject({ zone: "resource", ready: true });
    expect(game.state.phase).toEqual({ name: "primary" });
    return;
  }
  if (definition.id === "ac-ac5-051") {
    const loss: AcActionCard = {
      id: "body-justice-loss",
      name: "Lose",
      cardType: "action",
      subtype: "basic",
      colors: ["green"],
      cost: { total: 0 },
      effects: [{ type: "loseHealth", controller: "opponent", amount: 1 }],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [loss],
      playerOne: { hand: [loss], clash: [VANILLA_CLASH], accessory: [VANILLA_ACCESSORY] },
      playerTwo: {
        resource: [definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(loss);
    settle();
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    const target = game.playerOne.at(VANILLA_ACCESSORY, "accessory");
    game.playerTwo.respond(definition, target);
    settle();
    expect(game.zone(target)).toBe("oblivion");
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-053") {
    const ground: AcClashgroundCard = {
      id: "body-grapple-ground",
      name: "Ground",
      cardType: "clashground",
      colors: ["green"],
      cost: { total: 2 },
      abilities: [],
    };
    const old: AcClashgroundCard = { ...ground, id: "body-grapple-old", name: "Old" };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [ground, old],
      playerOne: { clash: [VANILLA_CLASH], clashground: [old] },
      playerTwo: {
        oblivion: [ground],
        resource: [definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(ground, "oblivion"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(ground, "clashground").ready).toBe(true);
    expect(game.playerOne.at(old, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-052") {
    const weapon: AcAccessoryCard = {
      cardType: "accessory",
      subtype: "contender-weapon",
      id: "body-bull-weapon",
      name: "Weapon",
      colors: ["green"],
      cost: { total: 0 },
      attachCost: {},
    };
    const attacker: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-bull-attacker",
      defense: 8,
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      activePlayer: "player-two",
      definitions: [weapon, attacker],
      playerOne: { clash: [attacker] },
      playerTwo: {
        accessory: [weapon, { card: definition, faceDown: true, setOnTurn: 1 }],
        resource: [definition, definition],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerTwo.attach(weapon, game.playerTwo.contender());
    settle();
    game.playerTwo.endTurn();
    game.playerOne.turn("skip");
    const target = game.playerOne.at(attacker, "clash");
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.respond(definition, target);
    settle();
    expect(game.playerOne.dfn(target)).toBe(3);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.additionalDiscard) {
    const game = Spec.fromFixture({
      playerOne: {
        hand: [definition, VANILLA_CLASH],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    const card = game.playerOne.at(definition, "hand");
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: card.instanceId,
      discardCostIds: [game.playerOne.at(VANILLA_CLASH, "hand").instanceId],
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(card)).toBe("accessory");
    expect(game.playerOne.zone(VANILLA_CLASH)).toBe("oblivion");
    return;
  }
  const subtype = definition.subtype;
  if (definition.id === "ac-ac5-026") {
    const revived: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-strategic-hunter",
      affiliation: "alpha-hunter",
      cost: { total: 2 },
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: true,
      definitions: [revived],
      playerOne: { clash: [VANILLA_CLASH] },
      playerTwo: {
        oblivion: [revived],
        resource: [definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(revived, "oblivion"));
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(revived, "clash").ready).toBe(false);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-139") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-armored-host",
      name: "Armored Host",
      attack: 3,
      defense: 10,
      abilities: [],
    };
    const weapon: AcAccessoryCard = {
      id: "body-armored-weapon",
      name: "Armored Weapon",
      cardType: "accessory",
      subtype: "weapon",
      colors: ["red"],
      cost: { total: 0 },
      attachCost: { red: 2 },
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, weapon],
      playerOne: { clash: [host] },
      playerTwo: {
        clash: [host],
        oblivion: [weapon],
        resource: [definition, definition, definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    game.playerOne.attack(game.playerOne.at(host, "clash"), game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(weapon, "oblivion"));
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(weapon, "accessory")).toBeDefined();
    const choice = game.state.pendingChoices[0];
    if (choice?.kind !== "modal") throw new Error("Missing paid attachment choice");
    const option = choice.options.find((entry) => entry.label === "Armored Weapon to Armored Host");
    if (!option) throw new Error("Missing legal attachment pair");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: option.id,
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(weapon, "clash").attachedTo).toBe(
      game.playerTwo.at(host, "clash").instanceId,
    );
    expect(game.playerTwo.atk(game.playerTwo.at(host, "clash"))).toBe(5);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-140") {
    const host: AcClashCard = { ...VANILLA_CLASH, id: "body-erupt-host", defense: 6 };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host],
      playerOne: { clash: [host] },
      playerTwo: {
        clash: [host],
        resource: [definition, definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    const attacker = game.playerOne.at(host, "clash"),
      defender = game.playerTwo.at(host, "clash");
    game.playerOne.attack(attacker, game.playerTwo.contender());
    game.run({
      type: "respond",
      playerId: "player-two",
      cardId: game.playerTwo.at(definition, "accessory").instanceId,
      targetId: "player-one",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.state.cards[attacker.instanceId].phaseDamage).toBe(2);
    expect(game.state.cards[defender.instanceId].phaseDamage).toBe(1);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-107") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-diminished-host",
      cost: { total: 3 },
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host],
      playerOne: {
        hand: [host],
        resource: [VANILLA_CLASH, VANILLA_CLASH, VANILLA_CLASH],
        deck: [VANILLA_CLASH, VANILLA_CLASH, VANILLA_CLASH, VANILLA_CLASH],
      },
      playerTwo: {
        resource: [definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    const deck = [...game.state.deckOrder["player-one"]];
    game.playerOne.play(host);
    game.run({
      type: "respond",
      playerId: "player-two",
      cardId: game.playerTwo.at(definition, "accessory").instanceId,
      targetId: "player-one",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.state.deckOrder["player-one"]).toEqual(deck.slice(3));
    for (const id of deck.slice(0, 3)) expect(game.state.cards[id].zone).toBe("oblivion");
    expect(game.playerOne.at(host, "clash")).toBeDefined();
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-086") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        hand: [VANILLA_CLASH],
        resource: Array.from({ length: 10 }, () => VANILLA_CLASH),
      },
      playerTwo: {
        resource: [definition, definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    game.playerOne.play(VANILLA_CLASH);
    const target = game.playerOne.at(VANILLA_CLASH, "standby");
    const deck = [...game.state.deckOrder["player-one"]];
    game.playerTwo.respond(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(target)).toBe("deck");
    expect(game.state.deckOrder["player-one"]).toEqual([target.instanceId, ...deck]);
    expect(game.state.clashEnteredThisTurn["player-one"]).toBe(0);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-081") {
    const host: AcClashCard = { ...VANILLA_CLASH, id: "body-scourge-host", attack: 5, defense: 10 };
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: false,
      definitions: [host],
      playerOne: { clash: [host] },
      playerTwo: {
        resource: [definition, definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    const target = game.playerOne.at(host, "clash");
    const attack = game.playerOne.atk(target);
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.respond(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.atk(target)).toBe(attack - 2);
    expect(game.playerTwo.contender().temporaryMods.some((mod) => mod.preventClashBuffs)).toBe(
      true,
    );
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    game.clashToDamage();
    expect(game.playerTwo.contender().temporaryMods.some((mod) => mod.preventClashBuffs)).toBe(
      false,
    );
    return;
  }
  if (definition.id === "ac-ac4-052") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        hand: [VANILLA_CLASH],
        resource: Array.from({ length: 10 }, () => VANILLA_CLASH),
      },
      playerTwo: {
        resource: [definition, definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    game.playerOne.play(VANILLA_CLASH);
    game.playerTwo.respond(definition, game.playerOne.at(VANILLA_CLASH, "standby"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(VANILLA_CLASH, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    expect(game.state.clashEnteredThisTurn["player-one"]).toBe(0);
    return;
  }
  if (definition.id === "ac-ac4-051") {
    const second: AcClashCard = { ...VANILLA_CLASH, id: "body-sound-second", name: "Second" };
    const third: AcClashCard = { ...VANILLA_CLASH, id: "body-sound-third", name: "Third" };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [second, third],
      playerOne: { clash: [VANILLA_CLASH, second, third] },
      playerTwo: {
        resource: [definition, definition, definition],
        accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
      },
    });
    const health = game.playerTwo.health();
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.run({
      type: "respond",
      playerId: "player-two",
      cardId: game.playerTwo.at(definition, "accessory").instanceId,
      modeIndex: 1,
      targetId: "player-one",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    game.clashToDamage();
    expect(game.playerTwo.health()).toBe(health);
    game.playerOne.attack(second, game.playerTwo.contender());
    game.clashToDamage();
    expect(game.playerOne.attackFail(third, game.playerTwo.contender())).toContain(
      "further attacks",
    );
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (subtype === "trap") {
    const game = Spec.fromFixture({ playerOne: { hand: [definition] } });
    const placed = game.playerOne.set(definition);
    expect(game.zone(placed)).toBe("accessory");
    expect(game.faceDown(placed)).toBe(true);
    return;
  }
  const attaches = subtype === "weapon" || subtype === "contender-weapon";
  const requirement = enterPlayTargetRequirement(definition);
  // An opposing-target requirement needs the probe on the other side of the
  // table, where "you don't control" selectors can reach it.
  const opposing = requirement != null && requirement.controller === "opponent" && !attaches;
  // Attaching Accessories can carry Enter requirements too (for example
  // "send a non-token Clash card you control to Oblivion") — probe for them
  // just like for plain Accessories.
  const probe =
    requirement && !opposing
      ? probeForRequirement(requirement, new Set([definition.name]))
      : undefined;
  const wantsOpponentProbe = opposing && requirement.cardTypes?.includes("clash") === true;
  const plays =
    subtype === "weapon" ? [VANILLA_CLASH, definition] : probe ? [probe, definition] : [definition];
  const sweep = startSweep(
    planSweep(plays, attaches ? { attachPips: attachPlanPips(definition) } : {}),
    wantsOpponentProbe ? planSweep([VANILLA_CLASH]) : undefined,
  );
  const { game, p1 } = sweep;
  const probeCard = probe ? playFromP1(sweep, probe) : undefined;
  const opponentProbeCard =
    wantsOpponentProbe && probe === undefined ? playFromP2(sweep, VANILLA_CLASH) : undefined;

  if (subtype === "weapon") {
    const host = playFromP1(sweep, VANILLA_CLASH);
    const weapon = playFromP1(sweep, definition);
    legalizeRestrictedHost(game, definition, host);
    // A host-conditional static ("If the attached Clash card is an [X] ...")
    // is satisfied by naming the host accordingly.
    const selfStatic = (definition.abilities ?? []).find(
      (ability) => ability.kind === "static" && ability.statMod?.target.type === "self",
    );
    const selfCondition =
      selfStatic?.kind === "static" && selfStatic.condition?.type === "hostNameIncludes"
        ? selfStatic.condition
        : undefined;
    if (selfCondition) {
      const hostCard = game.state.cards[game.state.players["player-one"].contenderId];
      void hostCard;
      const hostInstance = game.state.cards[host.instanceId];
      const hostDefinition = game.state.definitions[hostInstance.definitionId];
      game.state.definitions[hostInstance.definitionId] = {
        ...hostDefinition,
        name: selfCondition.nameIncludes,
      } as typeof hostDefinition;
    }
    expect(game.zone(weapon)).toBe("accessory");
    expect(weapon.faceDown).toBe(false);
    if (definition.cardType === "accessory" && definition.effectAttachOnly) {
      expect(p1.attachFail(weapon, host)).toContain("no attach cost");
      expect(weapon.attachedTo).toBeUndefined();
      return;
    }
    p1.attach(weapon, host);
    game.resolveTriggerTargets();
    expect(game.zone(weapon)).toBe("clash");
    const mod = staticSelfMod(definition);
    // Dragon Horn counts itself as the only distinct Accessory in this fixture.
    // Temper adds +1/+0 when Gearwin's Goggles attach (119.2e.1).
    const temperBonus = definition.id === "ac-ac7-168" ? 1 : 0;
    const distinctBonus = definition.id === "ac-ac7-067" ? 1 : 0;
    expect(p1.atk(host)).toBe(
      (VANILLA_CLASH.attack ?? 0) + statNumber(mod?.attack) + distinctBonus + temperBonus,
    );
    expect(p1.dfn(host)).toBe(
      (VANILLA_CLASH.defense ?? 0) + statNumber(mod?.defense) + distinctBonus,
    );
    p1.detach(weapon);
    expect(game.zone(weapon)).toBe("accessory");
    expect(p1.atk(host)).toBe(VANILLA_CLASH.attack ?? 0);
    expect(p1.dfn(host)).toBe(VANILLA_CLASH.defense ?? 0);
    return;
  }

  const played = playFromP1(sweep, definition, {
    target: requirement ? (probeCard ?? opponentProbeCard) : undefined,
  });
  expect(game.zone(played)).toBe("accessory");
  expect(played.faceDown).toBe(false);
  if (subtype === "contender-weapon") {
    const titan = p1.contender();
    legalizeRestrictedHost(game, definition, titan);
    const baseAtk = p1.atk(titan);
    const baseDfn = p1.dfn(titan);
    p1.attach(played, titan);
    game.resolveTriggerTargets();
    expect(game.zone(played)).toBe("accessory");
    const mod = staticSelfMod(definition);
    expect(p1.atk(titan)).toBe(baseAtk + statNumber(mod?.attack));
    expect(p1.dfn(titan)).toBe(baseDfn + statNumber(mod?.defense));
  }
}

function clashgroundBody(definition: SweepCard): void {
  if (
    definition.cardType === "clashground" &&
    definition.playCondition?.condition.type === "cardCount"
  ) {
    const game = Spec.fromFixture({
      playerOne: {
        contender: getCard("ac-ac7-001"),
        hand: [definition],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    const played = game.playerOne.play(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(played)).toBe("clashground");
    return;
  }
  // Enter effects with chosen card selectors ("target Clash card gets
  // -1/-1") demand a legal target at play time (rule 113.6b); a vanilla
  // Clash card hosts it.
  const selector = effectsOf(definition)
    .map((effect) =>
      "target" in effect && effect.target?.type === "card" ? effect.target : undefined,
    )
    .find((target) => target?.chosen);
  const hostDefinition = selector?.affiliations
    ? (probeForRequirement(selector, new Set([definition.name])) ?? VANILLA_CLASH)
    : VANILLA_CLASH;
  const needsClashHost = selector !== undefined || definition.id === "ac-ac7-175";
  const opposingHost = selector?.controller === "opponent";
  const sweep = startSweep(
    planSweep(needsClashHost && !opposingHost ? [hostDefinition, definition] : [definition]),
    opposingHost ? planSweep([hostDefinition]) : undefined,
  );
  const host = needsClashHost
    ? opposingHost
      ? playFromP2(sweep, hostDefinition)
      : playFromP1(sweep, hostDefinition)
    : undefined;
  const played = playFromP1(sweep, definition, { target: host });
  expect(sweep.game.zone(played)).toBe("clashground");
}

/** Choose an in-play legal target for an Action's chosen effect selectors. */
function actionTarget(
  sweep: ReturnType<typeof startSweep>,
  definition: SweepCard,
  host: RuntimeCard,
  trinket: RuntimeCard,
): RuntimeCard {
  const declared =
    definition.cardType === "action" ? definition.targetDeclaration?.target : undefined;
  const selector =
    declared ??
    effectsOf(definition)
      .flatMap((effect) => (effect.type === "chooseCount" ? effect.then : [effect]))
      .map((effect) =>
        "target" in effect &&
        effect.target &&
        (effect.target.type === "card" ||
          effect.target.type === "contender" ||
          effect.target.type === "contenderOrClash")
          ? effect.target
          : undefined,
      )
      .find((target) => target?.chosen);
  if (selector?.type === "contenderOrClash") return host;
  if (selector?.type === "contender")
    return selector.controller === "friendly" ? sweep.p1.contender() : sweep.p2.contender();
  const cardTypes = selector?.cardTypes ?? [];
  if (cardTypes.includes("clash")) return host;
  if (cardTypes.includes("accessory")) return trinket;
  return sweep.p2.contender();
}

function actionBody(definition: SweepCard): void {
  if (definition.id === "ac-sotv-034") {
    const trap = getCard("ac-ac1-019");
    const game = Spec.fromFixture({
      playerOne: { hand: [definition], resource: [definition] },
      playerTwo: { accessory: [{ card: trap, faceDown: true }] },
    });
    const target = game.playerTwo.at(trap, "accessory");
    const played = game.playerOne.playAndResolve(definition, target);
    expect(game.zone(target)).toBe("oblivion");
    expect(game.state.discardedThisTurn["player-two"]).toBe(1);
    expect(game.zone(played)).toBe("oblivion");
    return;
  }
  if (definition.id === "ac-ac1-041") {
    const host = getCard("ac-ac1-028");
    const game = Spec.fromFixture({
      definitions: [host],
      playerOne: { hand: [definition], clash: [host], resource: [definition], deck: [host] },
    });
    const target = game.playerOne.at(host, "clash");
    const attack = game.playerOne.atk(target);
    game.playerOne.playAndResolve(definition, target);
    drainChoices(game, "yes");
    expect(game.playerOne.atk(target)).toBe(attack + 1);
    expect(game.playerOne.at(host, "hand")).toBeDefined();
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac8-181") {
    const game = Spec.fromFixture({
      definitions: [VANILLA_CLASH, VANILLA_ACCESSORY],
      playerOne: { hand: [definition], resource: 2, oblivion: [VANILLA_CLASH, VANILLA_ACCESSORY] },
      playerTwo: { oblivion: [VANILLA_CLASH, VANILLA_ACCESSORY] },
    });
    const targets = [
      game.playerOne.at(VANILLA_CLASH, "oblivion"),
      game.playerOne.at(VANILLA_ACCESSORY, "oblivion"),
      game.playerTwo.at(VANILLA_CLASH, "oblivion"),
      game.playerTwo.at(VANILLA_ACCESSORY, "oblivion"),
    ];
    const played = game.playerOne.playAndResolve(
      definition,
      targets[0],
      undefined,
      targets.slice(1),
    );
    expect(game.zone(played)).toBe("oblivion");
    for (const target of targets) {
      expect(game.zone(target)).toBe("deck");
      expect(game.state.deckOrder[target.owner]).toContain(target.instanceId);
    }
    return;
  }
  if (definition.id === "ac-ac5-123") {
    const hero: AcContenderCard = {
      id: "body-berating-hero",
      name: "Red",
      cardType: "contender",
      colors: ["red"],
      health: 30,
      attack: 0,
      defense: 0,
    };
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-berating-host",
      attack: 0,
      defense: 1,
      abilities: [],
    };
    const enemy: AcClashCard = { ...host, id: "body-berating-enemy", attack: 2, defense: 3 };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, host, enemy],
      playerOne: { contender: hero, clash: [host], hand: [definition] },
      playerTwo: { clash: [enemy] },
    });
    game.playerOne.attack(host, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.obstruct([enemy]);
    game.playerOne.playAndResolve(definition, game.playerOne.at(host, "clash"));
    game.resolveTriggerOrder();
    game.clashToDamage();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "target") throw new Error("Expected granted Defeat target");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: game.playerTwo.at(enemy, "clash").instanceId,
    });
    expect(game.playerOne.at(host, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(enemy, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac5-124") {
    const hero: AcContenderCard = {
      id: "body-commend-hero",
      name: "Hunter",
      cardType: "contender",
      colors: ["blue"],
      affiliation: "alpha-hunter",
      health: 30,
      attack: 0,
      defense: 0,
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, VANILLA_CLASH],
      playerOne: {
        contender: hero,
        clash: [VANILLA_CLASH],
        hand: [definition],
        resource: [definition],
        deck: [definition],
      },
      playerTwo: { clash: [VANILLA_CLASH] },
    });
    const target = game.playerTwo.at(VANILLA_CLASH, "clash");
    const attack = game.playerTwo.atk(target);
    const defense = game.playerTwo.dfn(target);
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.obstruct([target]);
    game.playerOne.playAndResolve(definition, target);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerTwo.atk(target)).toBe(attack + 2);
    expect(game.playerTwo.dfn(target)).toBe(defense + 2);
    expect(game.state.discardedThisTurn["player-one"]).toBe(1);
    expect(game.state.deckOrder["player-one"]).toHaveLength(0);
    expect(game.state.pendingChoices).toHaveLength(0);
    return;
  }

  if (definition.id === "ac-ac5-116") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-slip-host",
      cost: { total: 2 },
      affiliation: "discarded",
      keywords: ["ambush"],
      counterTags: ["counter-attack"],
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, VANILLA_CLASH],
      playerOne: { clash: [VANILLA_CLASH] },
      playerTwo: {
        clash: [{ card: host, ready: false }],
        hand: [definition],
        resource: [definition, definition],
      },
    });
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(host, "clash"));
    settle();
    const optional = game.state.pendingChoices[0];
    game.run({
      type: "resolveChoice",
      playerId: optional.playerId,
      choiceId: optional.id,
      optionId: "yes",
    });
    settle();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Expected resource selection");
    const done = choice.options.find((entry) => entry.label === "Done");
    if (!done) throw new Error("Expected Done option");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: done.id,
    });
    settle();
    expect(game.playerTwo.at(host, "accessory")).toMatchObject({
      faceDown: true,
      ready: false,
      setOnTurn: 3,
    });
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-039") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: { clash: [VANILLA_CLASH] },
      playerTwo: { hand: [definition], resource: [definition, definition], deck: [VANILLA_CLASH] },
    });
    const hero = game.playerTwo.contender();
    const attack = game.playerTwo.atk(hero);
    const defense = game.playerTwo.dfn(hero);
    game.playerOne.attack(VANILLA_CLASH, hero);
    game.playerTwo.respond(definition);
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "1",
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.state.deckOrder["player-two"]).toHaveLength(0);
    expect(game.playerTwo.atk(hero)).toBe(attack + 1);
    expect(game.playerTwo.dfn(hero)).toBe(defense);
    return;
  }
  if (definition.id === "ac-ac6-038") {
    const attacker: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-shadows-attacker",
      cost: { total: 3 },
      abilities: [],
    };
    const sacrifice: AcClashCard = {
      ...attacker,
      id: "body-shadows-sac",
      name: "Shadows Sacrifice",
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [attacker, sacrifice],
      playerOne: { clash: [attacker] },
      playerTwo: {
        hand: [definition],
        resource: [definition, definition, definition],
        clash: [sacrifice],
      },
    });
    game.playerOne.attack(game.playerOne.at(attacker, "clash"), game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerOne.at(attacker, "clash"));
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Expected sacrifice choice");
    const option = choice.options.find((option) => option.label === "Shadows Sacrifice");
    if (!option) throw new Error("Missing sacrifice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: option.id,
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(sacrifice, "oblivion")).toBeDefined();
    expect(game.playerOne.at(attacker, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-037") {
    const host: AcClashCard = { ...VANILLA_CLASH, id: "body-old-host", abilities: [] };
    const weapon: AcAccessoryCard = {
      id: "body-old-weapon",
      name: "Old Weapon",
      cardType: "accessory",
      subtype: "weapon",
      colors: [],
      cost: { total: 0 },
      attachCost: {},
    };
    const game = Spec.fromFixture({
      definitions: [host, weapon],
      playerOne: {
        hand: [definition],
        resource: [definition, definition],
        clash: [host],
        accessory: [weapon],
      },
    });
    game.playerOne.attach(weapon, game.playerOne.at(host, "clash"));
    game.playerOne.playAndResolve(definition, game.playerOne.at(weapon, "clash"));
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.at(weapon, "oblivion")).toBeDefined();
    expect(game.playerOne.at(weapon, "oblivion").attachedTo).toBeUndefined();
    expect(game.playerOne.at(host, "clash")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-036") {
    const game = Spec.fromFixture({
      playerOne: { hand: [definition], resource: [definition, definition] },
    });
    const hero = game.playerOne.contender();
    const health = game.playerOne.health();
    game.state.cards[hero.instanceId].ready = false;
    game.playerOne.playAndResolve(definition);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.health()).toBe(health - 3);
    expect(game.playerOne.contender().ready).toBe(true);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-035") {
    const target: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-devastating-target",
      attack: 1,
      defense: 8,
      abilities: [],
    };
    const other: AcClashCard = { ...target, id: "body-devastating-other", attack: 4 };
    const game = Spec.fromFixture({
      definitions: [target, other],
      playerOne: { hand: [definition], resource: [definition, definition, definition] },
      playerTwo: { clash: [target, other] },
    });
    const id = game.playerTwo.at(target, "clash").instanceId;
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-two",
      targetIds: [id],
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.atk(other)).toBe(2);
    const choice = game.state.pendingChoices[0];
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.state.cards[id].zone).toBe("oblivion");
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-034") {
    const sacrifice: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-dispose-sac",
      name: "Dispose Sacrifice",
      attack: 3,
      defense: 8,
      abilities: [],
    };
    const target: AcClashCard = { ...sacrifice, id: "body-dispose-target", name: "Dispose Target" };
    const game = Spec.fromFixture({
      definitions: [sacrifice, target],
      playerOne: {
        hand: [definition],
        clash: [sacrifice],
        resource: [definition],
        deck: [VANILLA_CLASH],
      },
      playerTwo: { clash: [target] },
    });
    game.playerOne.play(definition, game.playerTwo.at(target, "clash"));
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Expected send choice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: choice.options[0].id,
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(sacrifice, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(target, "clash").phaseDamage).toBe(3);
    expect(game.playerOne.at(VANILLA_CLASH, "hand")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-147") {
    const first: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-useful-a",
      name: "Useful A",
      affiliation: "alpha-hunter",
      cost: { total: 1 },
      abilities: [],
    };
    const second: AcClashCard = {
      ...first,
      id: "body-useful-b",
      name: "Useful B",
      cost: { total: 2 },
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [first, second, VANILLA_CLASH],
      playerOne: { clash: [VANILLA_CLASH] },
      playerTwo: {
        hand: [definition],
        resource: [definition, definition, definition, definition],
        deck: [first, second, first],
      },
    });
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.playerTwo.respond(definition);
    settle();
    const optional = game.state.pendingChoices[0];
    game.run({
      type: "resolveChoice",
      playerId: optional.playerId,
      choiceId: optional.id,
      optionId: "yes",
    });
    settle();
    for (const label of ["Useful A", "Useful B"]) {
      const choice = game.state.pendingChoices[0];
      if (choice.kind !== "modal") throw new Error("Expected entry choice");
      const option = choice.options.find((option) => option.label === label);
      if (!option) throw new Error("Missing entry option");
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: option.id,
      });
      settle();
    }
    expect(game.playerTwo.at(first, "clash").temporaryMods).toContainEqual({
      attack: 2,
      defense: 2,
      expires: "endOfTurn",
    });
    expect(game.playerTwo.at(second, "clash").temporaryMods).toContainEqual({
      attack: 2,
      defense: 2,
      expires: "endOfTurn",
    });
    expect(
      Object.values(game.state.cards).filter((card) => card.isToken && card.zone === "accessory"),
    ).toHaveLength(2);
    expect(game.playerTwo.at(definition, "banished")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-146") {
    const probe: AcActionCard = {
      id: "body-service-probe",
      name: "Resource Probe",
      cardType: "action",
      subtype: "basic",
      colors: [],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [probe],
      playerOne: { hand: [definition], resource: [definition, definition], deck: [probe] },
      playerTwo: { resource: [probe], deck: [probe] },
    });
    const first = game.playerOne.at(definition, "resource");
    const second = game.playerTwo.at(probe, "resource");
    const topOne = game.state.deckOrder["player-one"][0];
    const topTwo = game.state.deckOrder["player-two"][0];
    game.playerOne.play(definition, first, undefined, [second]);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(first.zone).toBe("deck");
    expect(second.zone).toBe("deck");
    expect(game.state.cards[topOne]).toMatchObject({ zone: "resource", ready: false });
    expect(game.state.cards[topTwo]).toMatchObject({ zone: "resource", ready: false });
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-032") {
    const weapon: AcAccessoryCard = {
      id: "body-cog-weapon",
      name: "Weapon",
      cardType: "accessory",
      subtype: "weapon",
      colors: [],
      cost: { total: 0 },
      attachCost: {},
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [weapon],
      playerOne: { clash: [VANILLA_CLASH], accessory: [weapon] },
      playerTwo: {
        accessory: [{ card: definition, faceDown: true, setOnTurn: 2 }],
        resource: [definition],
      },
    });
    const defender = game.playerTwo.contender();
    const defense = game.playerTwo.dfn(defender);
    game.playerOne.attach(weapon, VANILLA_CLASH);
    game.playerOne.attack(VANILLA_CLASH, defender);
    game.playerTwo.respond(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.dfn(defender)).toBe(defense + 2);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-141") {
    const weapon: AcAccessoryCard = {
      id: "body-sky-weapon",
      name: "Contender Weapon",
      cardType: "accessory",
      subtype: "contender-weapon",
      colors: [],
      cost: { total: 0 },
      attachCost: {},
    };
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-sky-attacker",
      defense: 8,
      keywords: ["flight"],
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 2,
      activePlayer: "player-two",
      definitions: [weapon, body],
      playerOne: { clash: [body] },
      playerTwo: {
        accessory: [weapon, { card: definition, faceDown: true, setOnTurn: 1 }],
        resource: [definition],
      },
    });
    game.playerTwo.attach(weapon, game.playerTwo.contender());
    game.playerTwo.endTurn();
    game.playerOne.turn("skip");
    game.playerOne.attack(body, game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerOne.at(body, "clash"));
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Expected Weapon choice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: choice.options[0].id,
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
    expect(game.playerOne.at(body, "clash").phaseDamage).toBe(2);
    expect(
      game.playerOne.at(body, "clash").temporaryMods.some((mod) => mod.stripKeyword === "flight"),
    ).toBe(true);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-140") {
    const relic: AcAccessoryCard = {
      id: "body-remote-relic",
      name: "Relic",
      cardType: "accessory",
      subtype: "relic",
      colors: [],
      cost: { total: 0 },
    };
    const weapon: AcAccessoryCard = {
      ...relic,
      id: "body-remote-weapon",
      name: "Weapon",
      subtype: "weapon",
      attachCost: {},
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [relic, weapon, VANILLA_CLASH],
      playerOne: { clash: [VANILLA_CLASH], accessory: [weapon] },
      playerTwo: {
        accessory: [relic, { card: definition, faceDown: true, setOnTurn: 1 }],
        resource: [definition],
      },
    });
    game.playerOne.attach(weapon, VANILLA_CLASH);
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(relic, "accessory"), [
      game.playerOne.at(weapon, "clash"),
    ]);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(relic, "oblivion")).toBeDefined();
    expect(game.playerOne.at(weapon, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-118") {
    const probe: AcActionCard = {
      id: "body-beginning-probe",
      name: "Pending Play",
      cardType: "action",
      subtype: "basic",
      colors: [],
      cost: { total: 0 },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [probe],
      playerOne: { hand: [probe], deck: [probe] },
      playerTwo: { hand: [definition], resource: Array.from({ length: 4 }, () => definition) },
    });
    game.playerOne.play(probe);
    game.playerTwo.respond(definition, game.playerOne.at(probe, "standby"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(probe, "oblivion")).toBeDefined();
    expect(game.state.deckOrder["player-one"]).toHaveLength(1);
    expect(game.playerTwo.at(definition, "banished")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-117") {
    const relic: AcAccessoryCard = {
      id: "body-feels-relic",
      name: "Relic",
      cardType: "accessory",
      subtype: "relic",
      colors: [],
      cost: { total: 0 },
    };
    const seed: AcActionCard = {
      id: "body-feels-seed",
      name: "Seed Collection",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [
        {
          type: "addCounters",
          counter: "collection",
          amount: 2,
          target: {
            type: "card",
            cardTypes: ["accessory"],
            zones: ["accessory"],
            controller: "opponent",
          },
        },
      ],
    };
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-feels-clash",
      cost: { total: 3 },
      abilities: [],
    };
    const probe: AcActionCard = {
      ...seed,
      id: `${seed.id}-probe`,
      name: "Play Probe",
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [seed, probe, relic, body, VANILLA_CLASH],
      playerOne: { clash: [body], hand: [seed, probe] },
      playerTwo: { hand: [definition], accessory: [relic], resource: [definition, definition] },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(seed);
    settle();
    game.playerOne.play(probe);
    game.playerTwo.respond(definition, game.playerTwo.at(relic, "accessory"), [
      game.playerOne.at(body, "clash"),
    ]);
    settle();
    expect(game.playerTwo.at(relic, "accessory").counters.collection).toBe(0);
    expect(game.playerOne.at(body, "hand")).toBeDefined();
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac5-088") {
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-life-clash",
      cost: { total: 5 },
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [body],
      playerOne: { clash: [body] },
      playerTwo: {
        oblivion: [body],
        hand: [definition],
        resource: Array.from({ length: 5 }, () => definition),
      },
    });
    game.playerOne.attack(body, game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(body, "oblivion"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(body, "clash").ready).toBe(true);
    expect(game.playerTwo.at(definition, "banished")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-059") {
    const body: AcClashCard = { ...VANILLA_CLASH, id: "body-trying-clash", abilities: [] };
    const ground: AcClashgroundCard = {
      id: "body-trying-ground",
      name: "Ground",
      cardType: "clashground",
      colors: [],
      cost: { total: 5 },
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [body, ground],
      playerOne: { clash: [body] },
      playerTwo: {
        clash: [{ card: body, ready: false }],
        hand: [definition, ground],
        resource: Array.from({ length: 4 }, () => definition),
      },
    });
    game.playerOne.attack(body, game.playerTwo.contender());
    game.playerTwo.respond(definition, game.playerTwo.at(ground, "hand"), [
      game.playerTwo.at(body, "clash"),
    ]);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(ground, "clashground")).toBeDefined();
    expect(game.playerTwo.at(body, "clash").ready).toBe(true);
    expect(game.playerTwo.at(definition, "banished")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-113") {
    const body: AcClashCard = { ...VANILLA_CLASH, id: "body-ramp-resource", abilities: [] };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [body],
      playerOne: { hand: [definition, body], resource: [definition, definition] },
    });
    game.playerOne.play(definition);
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Expected hand selection");
    const option = choice.options.find((entry) => entry.label === body.name);
    if (!option) throw new Error("Expected Body option");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: option.id,
    });
    expect(game.playerOne.at(body, "resource").ready).toBe(true);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-114") {
    const body: AcClashCard = { ...VANILLA_CLASH, id: "body-interest-target", abilities: [] };
    const seed: AcActionCard = {
      id: "body-interest-seed",
      name: "Seed",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [
        {
          type: "addCounters",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          counter: "streak",
          amount: 2,
        },
        {
          type: "addCounters",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          counter: "bounty",
          amount: 1,
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [body, seed],
      playerOne: {
        clash: [body],
        hand: [seed, definition],
        resource: [definition, definition, definition],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(seed, game.playerOne.at(body, "clash"));
    settle();
    game.playerOne.play(definition, game.playerOne.at(body, "clash"));
    settle();
    expect(game.playerOne.at(body, "clash").counters).toEqual({ streak: 4, bounty: 2 });
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-095") {
    const hero: AcContenderCard = {
      id: "body-streaking-hero",
      name: "Hero",
      cardType: "contender",
      colors: ["blue"],
      health: 30,
      attack: 3,
      defense: 0,
    };
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-streaking-attacker",
      attack: 2,
      defense: 20,
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, body],
      playerOne: { contender: hero, clash: [body], hand: [definition] },
    });
    game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(definition, game.playerOne.at(body, "clash"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(body, "clash").counters.streak).toBe(1);
    expect(game.playerOne.atk(game.playerOne.at(body, "clash"))).toBe(3);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-056") {
    const body: AcClashCard = { ...VANILLA_CLASH, id: "body-avenging-attacker", abilities: [] };
    const target: AcClashCard = { ...body, id: "body-avenging-target" };
    const ground: AcClashgroundCard = {
      id: "body-avenging-ground",
      name: "Ground",
      cardType: "clashground",
      colors: ["green"],
      cost: { total: 0 },
      abilities: [],
    };
    const trap: AcAccessoryCard = {
      id: "body-avenging-trap",
      name: "Trap",
      cardType: "accessory",
      subtype: "trap",
      colors: ["green"],
      cost: { total: 0 },
      counterTags: ["counter-attack"],
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [body, target, ground, trap],
      playerOne: {
        clash: [body],
        clashground: [ground],
        hand: [definition],
        resource: [definition, definition, definition],
      },
      playerTwo: { clash: [target], accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
    });
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      modeIndex: 2,
      targetId: game.playerOne.at(body, "clash").instanceId,
      targetIds: [game.playerTwo.at(trap, "accessory").instanceId],
    });
    settle();
    expect(game.playerTwo.at(trap, "oblivion")).toBeDefined();
    game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.contender());
    settle();
    const choice = game.state.pendingChoices[0];
    if (!choice) throw new Error("Expected distraction choice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: game.playerTwo.at(target, "clash").instanceId,
    });
    settle();
    expect(game.playerTwo.at(target, "clash").distracted).toBe(true);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-089") {
    const sent: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-sacrifice-sent",
      defense: 20,
      abilities: [],
    };
    const protectedCard: AcClashCard = { ...sent, id: "body-sacrifice-protected" };
    const hit: AcActionCard = {
      id: "body-sacrifice-hit",
      name: "Hit",
      cardType: "action",
      subtype: "basic",
      colors: ["white"],
      cost: { total: 0 },
      effects: [
        {
          type: "dealDamage",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          amount: 4,
          damageType: "non-clash",
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      activePlayer: "player-two",
      definitions: [sent, protectedCard, hit],
      playerOne: {
        clash: [sent, protectedCard],
        hand: [definition],
        resource: [definition, definition, definition],
        deck: [definition],
      },
      playerTwo: { hand: [hit] },
    });
    game.playerTwo.play(hit, game.playerOne.at(protectedCard, "clash"));
    game.run({
      type: "respond",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: game.playerOne.at(sent, "clash").instanceId,
      targetIds: [game.playerOne.at(protectedCard, "clash").instanceId],
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(sent, "oblivion")).toBeDefined();
    expect(game.playerOne.at(protectedCard, "clash").phaseDamage).toBe(0);
    expect(game.state.drawnThisTurn["player-one"]).toBe(1);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-038") {
    const hero: AcContenderCard = {
      id: "body-vengeance-hero",
      name: "Hero",
      cardType: "contender",
      colors: ["green"],
      affiliation: "rogue",
      health: 30,
      attack: 3,
      defense: 0,
    };
    const attacker: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-vengeance-attacker",
      attack: 3,
      defense: 10,
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, attacker],
      playerOne: {
        contender: hero,
        clash: [attacker],
        hand: [definition],
        resource: [definition],
        deck: [definition],
      },
      playerTwo: { contender: hero },
    });
    game.playerOne.attack(game.playerOne.at(attacker, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(definition, game.playerOne.at(attacker, "clash"));
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    settle();
    expect(game.playerOne.atk(game.playerOne.at(attacker, "clash"))).toBe(5);
    expect(game.playerOne.dfn(game.playerOne.at(attacker, "clash"))).toBe(11);
    expect(game.state.drawnThisTurn["player-one"]).toBe(0);
    game.clashToDamage();
    settle();
    expect(game.state.drawnThisTurn["player-one"]).toBe(1);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-083") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-poleax-host",
      attack: 3,
      defense: 5,
      abilities: [],
    };
    const attacker: AcClashCard = { ...host, id: "body-poleax-attacker", attack: 5, defense: 3 };
    const game = Spec.fromFixture({
      turnNumber: 3,
      activePlayer: "player-two",
      definitions: [host, attacker],
      playerOne: { clash: [attacker] },
      playerTwo: { clash: [host], accessory: [definition], resource: [definition, definition] },
    });
    game.playerTwo.attach(definition, game.playerTwo.at(host, "clash"));
    expect(game.playerTwo.atk(game.playerTwo.at(host, "clash"))).toBe(4);
    game.playerTwo.endTurn();
    game.playerOne.turn("skip");
    game.playerOne.attack(game.playerOne.at(attacker, "clash"), game.playerTwo.contender());
    game.playerTwo.activate(definition, 1, game.playerTwo.at(host, "clash"));
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (!choice) throw new Error("Expected Poleax send choice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    expect(game.playerTwo.atk(game.playerTwo.at(host, "clash"))).toBe(3);
    game.playerTwo.obstruct([game.playerTwo.at(host, "clash")]);
    game.clashToDamage();
    expect(game.playerOne.at(attacker, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(host, "clash")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-058") {
    const first: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-ricochet-first",
      name: "First",
      defense: 6,
      abilities: [],
    };
    const second: AcClashCard = { ...first, id: "body-ricochet-second", name: "Second" };
    const ground: AcClashgroundCard = {
      id: "body-ricochet-ground",
      name: "Ground",
      cardType: "clashground",
      colors: ["green"],
      cost: { total: 0 },
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [first, second, ground],
      playerOne: {
        hand: [definition],
        resource: [definition, definition, definition],
        clashground: [ground],
      },
      playerTwo: { clash: [first, second] },
    });
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: game.playerTwo.at(first, "clash").instanceId,
      targetIds: [game.playerTwo.at(second, "clash").instanceId],
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(first, "clash").phaseDamage).toBe(2);
    expect(game.playerTwo.at(second, "clash").phaseDamage).toBe(2);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-087") {
    const small: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-reanimation-small",
      cost: { total: 1 },
      abilities: [],
    };
    const large: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-reanimation-large",
      cost: { total: 3 },
      abilities: [],
    };
    const grant: AcActionCard = {
      id: "body-reanimation-grant",
      name: "Grant",
      cardType: "action",
      subtype: "basic",
      colors: ["white"],
      cost: { total: 0 },
      effects: [
        {
          type: "grantPlayFromOblivion",
          target: {
            type: "card",
            cardTypes: ["action"],
            zones: ["oblivion"],
            controller: "friendly",
            chosen: true,
          },
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [small, large, grant],
      playerOne: {
        hand: [grant],
        oblivion: [definition, small, large],
        resource: [definition, definition],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(grant, game.playerOne.at(definition, "oblivion"));
    settle();
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "oblivion").instanceId,
      targetId: game.playerOne.at(small, "oblivion").instanceId,
      targetIds: [game.playerOne.at(large, "oblivion").instanceId],
    });
    settle();
    expect(game.playerOne.at(small, "clash").ready).toBe(true);
    expect(game.playerOne.at(large, "hand")).toBeDefined();
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-085") {
    const trap: AcAccessoryCard = {
      id: "body-homefield-trap",
      name: "Trap",
      cardType: "accessory",
      subtype: "trap",
      colors: ["white"],
      cost: { total: 3 },
      counterTags: ["counter-play"],
      effects: [{ type: "loseHealth", controller: "opponent", amount: 4 }],
    };
    const original: AcActionCard = {
      id: "body-homefield-original",
      name: "Original",
      cardType: "action",
      subtype: "basic",
      colors: ["white"],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [trap, original],
      playerOne: { hand: [original, definition], resource: [definition] },
      playerTwo: {
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
        resource: [definition, definition, definition],
      },
    });
    const health = game.playerOne.health();
    game.playerOne.play(original);
    const target = game.playerTwo.at(trap, "accessory");
    game.playerTwo.respond(trap);
    game.playerOne.respond(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.health()).toBe(health);
    expect(game.zone(target)).toBe("oblivion");
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-086") {
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-pacify-evelon",
      planet: "Evelon",
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [body],
      playerOne: { clash: [body], hand: [definition], resource: [definition, definition] },
    });
    const target = game.playerOne.at(body, "clash");
    game.playerOne.play(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.attackFail(target, game.playerTwo.contender())).toContain(
      "prevents this card from attacking",
    );
    expect(target.temporaryMods.some((m) => m.preventObstructing)).toBe(true);
    game.playerOne.endTurn();
    game.playerTwo.turn("skip");
    game.playerTwo.endTurn();
    game.playerOne.turn("skip");
    expect(target.temporaryMods.some((m) => m.preventAttacking || m.preventObstructing)).toBe(
      false,
    );
    game.playerOne.attack(target, game.playerTwo.contender());
    expect(game.state.clash?.attackerId).toBe(target.instanceId);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-065") {
    const hero = contender({
      id: "body-envision-hero",
      name: "Clarity, Ageless Defender",
      affiliation: "harbinger",
      colors: ["white"],
      health: 30,
      attack: 0,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero],
      playerOne: {
        contender: hero,
        health: 20,
        hand: [definition],
        resource: [definition],
        clash: [VANILLA_CLASH],
        deck: [VANILLA_CLASH, VANILLA_ACCESSORY],
      },
      playerTwo: { contender: hero, health: 20 },
    });
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      modeIndex: 0,
      targetId: game.playerTwo.contender().instanceId,
    });
    settle();
    expect(game.playerTwo.health()).toBe(20);
    while (game.state.pendingChoices.length) {
      const choice = game.state.pendingChoices[0]!;
      if (choice.kind !== "modal") throw new Error("Expected Foretell choice");
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: choice.options[0]?.id,
      });
      settle();
    }
    expect(game.playerOne.health()).toBe(22);
    expect(game.playerTwo.health()).toBe(18);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-057") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        hand: [definition],
        resource: [definition, definition],
        deck: [VANILLA_CLASH, VANILLA_CLASH],
      },
      playerTwo: { hand: [VANILLA_CLASH], deck: [VANILLA_CLASH] },
    });
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(definition);
    settle();
    while (game.state.pendingChoices.length) {
      const choice = game.state.pendingChoices[0]!;
      if (choice.kind !== "target") throw new Error("Expected discard target");
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: choice.candidates[0],
      });
      settle();
    }
    expect(game.state.drawnThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
    expect(game.state.discardedThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
    expect(game.playerOne.handCount()).toBe(0);
    expect(game.playerTwo.handCount()).toBe(1);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-066") {
    const hero = contender({
      id: "body-negating-hero",
      name: "White Hero",
      affiliation: "rogue",
      colors: ["white"],
      health: 30,
      attack: 0,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero],
      playerOne: {
        contender: hero,
        hand: [definition],
        resource: [definition],
        clash: [VANILLA_CLASH],
      },
      playerTwo: { contender: hero },
    });
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    const target = game.playerOne.contender();
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: target.instanceId,
      targetIds: [target.instanceId],
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.atk(target)).toBe(1);
    expect(game.playerOne.dfn(target)).toBe(1);
    expect(target.temporaryMods.some((m) => m.damageBarrier?.remaining === 2)).toBe(true);
    expect(game.playerOne.handCount()).toBe(1);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-060") {
    const hit: AcActionCard = {
      cardType: "action",
      subtype: "basic",
      id: "body-roll-hit",
      name: "Hit",
      colors: ["green"],
      cost: { total: 0 },
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "opponent" },
          amount: 5,
          damageType: "non-clash",
        },
      ],
    };
    const hero = contender({
      id: "body-roll-hero",
      name: "Hero",
      affiliation: "rogue",
      colors: ["green"],
      health: 30,
      attack: 0,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hit, hero],
      playerOne: { hand: [hit] },
      playerTwo: {
        contender: hero,
        hand: [definition],
        resource: [definition, definition, definition],
      },
    });
    game.playerOne.play(hit);
    game.playerTwo.respond(definition, game.playerTwo.contender());
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.health()).toBe(28);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-037") {
    const hero = contender({
      id: "body-bait-hero",
      name: "Green Hero",
      affiliation: "rogue",
      colors: ["green"],
      health: 30,
      attack: 0,
      defense: 0,
    });
    const replacement: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-bait-replacement",
      defense: 5,
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, replacement],
      playerOne: { contender: hero, clash: [VANILLA_CLASH] },
      playerTwo: {
        contender: hero,
        clash: [replacement],
        hand: [definition],
        resource: [definition],
      },
    });
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.passRound();
    game.playerTwo.play(definition, game.playerTwo.at(replacement, "clash"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.state.clash?.targetId).toBe(game.playerTwo.at(replacement, "clash").instanceId);
    expect(game.playerTwo.dfn(game.playerTwo.at(replacement, "clash"))).toBe(7);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-031") {
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-discarded",
      affiliation: "discarded",
      attack: 2,
      defense: 5,
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: true,
      definitions: [body],
      playerOne: { hand: [definition], clash: [body], resource: [definition, definition] },
      playerTwo: { clash: [body] },
    });
    game.playerOne.play(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.atk(game.playerOne.at(body, "clash"))).toBe(3);
    expect(game.playerOne.dfn(game.playerOne.at(body, "clash"))).toBe(6);
    expect(game.playerTwo.atk(game.playerTwo.at(body, "clash"))).toBe(3);
    expect(game.playerTwo.dfn(game.playerTwo.at(body, "clash"))).toBe(6);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-030") {
    const victim: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-touch-victim",
      cost: { total: 2 },
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [victim],
      playerOne: { hand: [definition], resource: [definition, definition] },
      playerTwo: { clash: [victim] },
    });
    const target = game.playerTwo.at(victim, "clash");
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: target.instanceId,
      targetIds: [game.playerTwo.contender().instanceId],
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    settle();
    expect(game.state.cards[target.instanceId].controller).toBe("player-one");
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    game.playerOne.endTurn();
    settle();
    game.playerTwo.turn("skip");
    expect(game.state.cards[target.instanceId].controller).toBe("player-two");
    return;
  }
  if (definition.id === "ac-ac5-007") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-rank-host",
      affiliation: "alpha-hunter",
      attack: 2,
      defense: 5,
      abilities: [],
    };
    const hero = contender({
      id: "body-rank-hero",
      name: "Hunter",
      affiliation: "alpha-hunter",
      health: 30,
      colors: ["black"],
      attack: 0,
      defense: 0,
    });
    const weapon: AcAccessoryCard = {
      cardType: "accessory",
      colors: ["black"],
      id: "body-rank-weapon",
      name: "Weapon",
      subtype: "weapon",
      cost: { total: 1 },
      attachCost: { red: 3 },
      abilities: [],
    };
    const resource: AcActionCard = {
      id: "body-rank-resource",
      name: "Black",
      cardType: "action",
      subtype: "basic",
      colors: ["black"],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, hero, weapon, resource],
      playerOne: {
        contender: hero,
        hand: [definition],
        clash: [host],
        accessory: [weapon],
        resource: [resource],
        deck: [resource, resource],
      },
      playerTwo: { contender: hero, deck: [resource, resource] },
    });
    game.playerOne.attack(game.playerOne.at(host, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: game.playerOne.at(host, "clash").instanceId,
      targetIds: [game.playerOne.at(weapon, "accessory").instanceId],
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (!choice || choice.kind !== "modal") throw new Error("Rank Up attachment choice missing");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: choice.options[0].id,
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.atk(game.playerOne.at(host, "clash"))).toBe(4);
    expect(game.playerOne.dfn(game.playerOne.at(host, "clash"))).toBe(6);
    expect(game.playerOne.at(weapon, "clash").attachedTo).toBe(
      game.playerOne.at(host, "clash").instanceId,
    );
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac5-006") {
    const resource: AcActionCard = {
      id: "body-deflating-resource",
      name: "Black",
      cardType: "action",
      subtype: "basic",
      colors: ["black"],
      cost: { total: 0 },
      effects: [],
    };
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-deflating-host",
      attack: 3,
      defense: 2,
      abilities: [],
    };
    const attacker: AcClashCard = { ...host, id: "body-deflating-attacker", defense: 10 };
    const hero = contender({
      id: "body-deflating-hero",
      name: "Black Hero",
      colors: ["black"],
      affiliation: "alpha",
      health: 30,
      attack: 0,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, host, attacker, hero],
      playerOne: {
        contender: hero,
        hand: [definition],
        clash: [attacker],
        resource: [resource],
        deck: [resource, resource],
      },
      playerTwo: { contender: hero, clash: [host], deck: [resource, resource] },
    });
    game.playerOne.attack(game.playerOne.at(attacker, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: game.playerTwo.at(host, "clash").instanceId,
      resourcePayment: [
        { cardId: game.playerOne.at(resource, "resource").instanceId, color: "black" },
      ],
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(host, "oblivion")).toBeDefined();
    expect(game.state.deckOrder["player-one"]).toHaveLength(1);
    expect(game.state.deckOrder["player-two"]).toHaveLength(2);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-006" || definition.id === "ac-ac4-158") {
    const resource: AcActionCard = {
      id: "body-pressure-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["black"],
      cost: { total: 0 },
      effects: [],
    };
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-pressure-host",
      attack: 2,
      defense: 6,
      abilities: [],
    };
    const hero = contender({
      id: "body-pressure-hero",
      name: "Black Hero",
      colors: ["black"],
      affiliation: "alpha",
      health: 30,
      attack: 0,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, host, hero],
      playerOne: {
        contender: hero,
        hand: [definition, resource],
        clash: [host],
        resource: [resource],
        oblivion: Array.from({ length: 14 }, () => resource),
        deck: [resource, resource],
      },
      playerTwo: { contender: hero },
    });
    const target = game.playerOne.at(host, "clash");
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(definition, target);
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (choice?.kind !== "option") throw new Error("Missing discard option");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.handCount()).toBe(2);
    expect(game.atk(target)).toBe(4);
    expect(game.dfn(target)).toBe(8);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-115") {
    const resource: AcActionCard = {
      id: "body-shocking-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [],
    };
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-shocking-host",
      name: "Shocking Host",
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: true,
      definitions: [resource, host],
      playerOne: {
        hand: [definition],
        clash: [host],
        resource: Array.from({ length: 6 }, () => resource),
        deck: [resource, resource],
      },
      playerTwo: { hand: [resource], clash: [host, host], deck: [resource, resource] },
    });
    const selected = game.playerTwo.at(resource, "hand");
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-two",
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choose = (label: string, playerId: string) => {
      const c = game.state.pendingChoices[0];
      if (c?.kind !== "modal") throw new Error("Missing Shocking Revelation choice");
      expect(c.playerId).toBe(playerId);
      const option = c.options.find((o) => o.label === label);
      if (!option) throw new Error(`Missing ${label}`);
      game.run({
        type: "resolveChoice",
        playerId: c.playerId,
        choiceId: c.id,
        optionId: option.id,
      });
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    choose("Resource", "player-one");
    expect(game.state.deckOrder["player-two"].at(-1)).toBe(selected.instanceId);
    choose("Shocking Host", "player-two");
    choose("Draw one card", "player-one");
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.controller === "player-two" && c.zone === "clash",
      ),
    ).toHaveLength(1);
    expect(game.state.deckOrder["player-one"]).toHaveLength(1);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-143") {
    const resource: AcActionCard = {
      id: "body-chaos-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["red"],
      cost: { total: 0 },
      effects: [],
    };
    const seed: AcActionCard = {
      ...resource,
      id: "body-chaos-seed",
      effects: [
        {
          type: "createTokens",
          controller: "friendly",
          amount: 1,
          token: {
            name: "Seed",
            cardType: "clash",
            affiliation: "harbinger",
            colors: ["red"],
            attack: 1,
            defense: 1,
          },
        },
      ],
    };
    const hero = contender({
      id: "body-chaos-hero",
      name: "Other",
      colors: ["red"],
      affiliation: "harbinger",
      health: 30,
      attack: 1,
      defense: 0,
      abilities: [],
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: true,
      definitions: [resource, seed, hero],
      playerOne: {
        contender: hero,
        hand: [seed, definition],
        resource: [resource, resource, resource],
      },
      playerTwo: { contender: hero, health: 20 },
    });
    game.playerOne.playAndResolve(seed);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    const token = Object.values(game.state.cards).find(
      (card) => card.isToken && card.controller === "player-one",
    );
    if (!token) throw new Error("Missing Clash token");
    game.playerOne.playAndResolve(definition, token, undefined, [game.playerTwo.contender()]);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerTwo.health()).toBe(18);
    expect(game.state.cards[token.instanceId]).toBeUndefined();
    expect(
      Object.values(game.state.cards).filter(
        (card) => card.isToken && card.controller === "player-one",
      ),
    ).toHaveLength(2);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-058") {
    const resource: AcActionCard = {
      id: "body-rotten-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["green"],
      cost: { total: 0 },
      effects: [],
    };
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-rotten-enter",
      abilities: [
        {
          kind: "triggered",
          text: "Enter: gain one health",
          trigger: { event: "enterPlay" },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
        },
      ],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, body],
      playerOne: {
        health: 20,
        hand: [definition],
        resource: Array.from({ length: 5 }, () => resource),
      },
      playerTwo: { clash: [body] },
    });
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-two",
    });
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Missing Enter choice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: choice.options[1].id,
    });
    expect(game.playerOne.health()).toBe(21);
    expect(game.playerTwo.at(body, "clash").controller).toBe("player-two");
    expect(game.state.clashEnteredThisTurn["player-two"]).toBe(0);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-085") {
    const resource: AcActionCard = {
      id: "body-victory-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["white"],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: true,
      definitions: [resource],
      playerOne: {
        hand: [definition],
        resource: [resource, resource, resource],
        clash: [VANILLA_CLASH],
      },
      playerTwo: { clash: [VANILLA_CLASH] },
    });
    const host = game.playerOne.at(VANILLA_CLASH, "clash");
    const opponent = game.playerTwo.at(VANILLA_CLASH, "clash");
    game.playerOne.playAndResolve(definition, host, undefined, [opponent]);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.atk(host)).toBe(VANILLA_CLASH.attack + 1);
    expect(opponent.ready).toBe(false);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-112") {
    const resource: AcActionCard = {
      id: "body-creation-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      portalOpen: false,
      definitions: [resource],
      playerOne: { hand: [definition], resource: [resource, resource, resource], deck: [resource] },
    });
    game.playerOne.playAndResolve(definition);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.state.deckOrder["player-one"]).toEqual([]);
    expect(
      game.playerOne.instances(resource).filter((card) => card.zone === "resource"),
    ).toHaveLength(4);
    expect(
      game.playerOne
        .instances(resource)
        .filter((card) => card.zone === "resource")
        .every((card) => !card.ready),
    ).toBe(true);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-111") {
    const body: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-gambit-harbinger",
      affiliation: "harbinger",
      cost: { total: 4 },
    };
    const resource: AcActionCard = {
      id: "body-gambit-resource",
      name: "Resource",
      cardType: "action",
      subtype: "basic",
      colors: ["blue"],
      cost: { total: 0 },
      effects: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, body],
      playerOne: { hand: [definition], resource: [resource, resource] },
      playerTwo: { deck: [resource, resource, body] },
    });
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-two",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.at(body, "clash").ready).toBe(false);
    expect(
      game.playerTwo.instances(resource).filter((card) => card.zone === "oblivion"),
    ).toHaveLength(2);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-114") {
    const hero = contender({
      id: "body-presence-genesis",
      name: "Genesis, Emissary of Chaos",
      colors: ["blue"],
      affiliation: "harbinger",
      health: 30,
      attack: 1,
      defense: 0,
    });
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-presence-host",
      attack: 4,
      defense: 10,
      keywords: ["flight"],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host],
      playerOne: { clash: [host] },
      playerTwo: { contender: hero, hand: [definition], resource: [definition, definition] },
    });
    const target = game.playerOne.at(host, "clash");
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.respond(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(effectiveKeywords(game.state, target.instanceId)).toEqual([]);
    game.clashToDamage();
    expect(game.playerTwo.health()).toBe(30);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-106") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-balance-host",
      abilities: [{ kind: "static", text: "Two Weapons", clashWeaponLimit: 2 }],
    };
    const weapon: AcAccessoryCard = {
      id: "body-balance-weapon",
      name: "Weapon",
      cardType: "accessory",
      subtype: "weapon",
      colors: [],
      cost: { total: 0 },
      attachCost: {},
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, weapon],
      playerOne: { clash: [host], accessory: [weapon, weapon] },
      playerTwo: { hand: [definition], resource: [definition, definition] },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    const weapons = Object.values(game.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "accessory",
    );
    for (const w of weapons) {
      game.playerOne.attach(w, host);
      settle();
    }
    const target = game.playerOne.at(host, "clash");
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.respond(definition, target);
    settle();
    for (const w of weapons) {
      expect(game.zone(w)).toBe("accessory");
      expect(game.state.cards[w.instanceId].attachedTo).toBeUndefined();
    }
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-122" || definition.id === "ac-ac4-162") {
    const hero = contender({
      id: "body-kill-hero",
      name: "Red Hero",
      colors: ["red"],
      affiliation: "alpha",
      health: 30,
      attack: 1,
      defense: 0,
    });
    const weapon: AcAccessoryCard = {
      id: "body-kill-weapon",
      name: "Weapon",
      cardType: "accessory",
      subtype: "weapon",
      colors: ["red"],
      cost: { total: 0 },
      attachCost: {},
      abilities: [],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [weapon],
      playerOne: {
        contender: hero,
        hand: [definition],
        resource: [definition],
        clash: [VANILLA_CLASH],
        accessory: [weapon, weapon],
        deck: [weapon],
      },
      playerTwo: { contender: hero, clash: [VANILLA_CLASH] },
    });
    const target = game.playerTwo.at(VANILLA_CLASH, "clash");
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.obstruct([target]);
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    settle();
    game.playerOne.play(definition, target);
    settle();
    expect(game.zone(target)).toBe("oblivion");
    expect(game.playerOne.handCount()).toBe(1);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-092" || definition.id === "ac-ac4-161") {
    const hero = contender({
      id: "body-sadistic-hero",
      name: "Blue Hero",
      affiliation: "alpha",
      colors: ["blue"],
      health: 30,
      attack: 1,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        contender: hero,
        hand: [definition],
        resource: [definition, definition],
        clash: [VANILLA_CLASH],
      },
      playerTwo: { contender: hero },
    });
    const target = game.playerOne.at(VANILLA_CLASH, "clash");
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(target)).toBe("resource");
    expect(game.state.cards[target.instanceId].ready).toBe(false);
    expect(game.state.clash).toBeNull();
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-087") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: { clash: [VANILLA_CLASH, VANILLA_CLASH] },
      playerTwo: {
        hand: [definition],
        clash: [VANILLA_CLASH],
        resource: [definition, definition, definition],
      },
    });
    const target = game.playerTwo.at(VANILLA_CLASH, "clash");
    const defense = game.playerTwo.dfn(target);
    game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
    game.run({
      type: "respond",
      playerId: "player-two",
      cardId: game.playerTwo.at(definition, "hand").instanceId,
      targetId: "player-one",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.dfn(target)).toBe(defense + 2);
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-083") {
    const draw: AcActionCard = {
      id: "body-might-draw",
      name: "Draw Probe",
      cardType: "action",
      subtype: "basic",
      colors: [],
      cost: { total: 0 },
      effects: [{ type: "draw", controller: "friendly", amount: 2 }],
    };
    const game = Spec.fromFixture({
      definitions: [draw],
      playerOne: {
        hand: [definition, draw],
        resource: [definition, definition],
        clash: [VANILLA_CLASH],
        deck: [draw, draw],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(draw);
    settle();
    const target = game.playerOne.at(VANILLA_CLASH, "clash");
    const attack = game.playerOne.atk(target),
      defense = game.playerOne.dfn(target);
    game.playerOne.play(definition, target);
    settle();
    expect(game.playerOne.atk(target)).toBe(attack + 2);
    expect(game.playerOne.dfn(target)).toBe(defense + 2);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-064" || definition.id === "ac-ac4-160") {
    const shadowlight = getCard("ac-ac4-060");
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        contender: shadowlight,
        hand: [definition],
        resource: [definition],
        clash: [VANILLA_CLASH],
        deck: [VANILLA_CLASH],
      },
    });
    const target = game.playerOne.at(VANILLA_CLASH, "clash");
    const attack = game.playerOne.atk(target);
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(definition, target);
    while (game.state.responseWindow && !game.state.pendingChoices.length)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    drainChoices(game, "no");
    expect(game.playerOne.atk(target)).toBe(attack - 3);
    expect(game.playerOne.handCount()).toBe(1);
    expect(game.playerOne.contender().definitionId).toBe(shadowlight.id);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    game.clashToDamage();
    expect(game.playerOne.atk(target)).toBe(attack);
    return;
  }
  if (definition.id === "ac-ac4-037" || definition.id === "ac-ac4-159") {
    const hero = contender({
      id: "body-dragon-hero",
      name: "Dragonheart Probe",
      colors: ["green"],
      affiliation: "alpha",
      health: 30,
      attack: 1,
      defense: 0,
    });
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        contender: hero,
        hand: [definition],
        resource: [definition],
        clash: [VANILLA_CLASH],
        deck: [VANILLA_CLASH, definition],
      },
    });
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(definition, game.playerOne.contender());
    while (game.state.responseWindow) {
      drainChoices(game, "yes");
      if (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    }
    drainChoices(game, "yes");
    expect(game.playerOne.atk(game.playerOne.contender())).toBe(3);
    expect(game.playerOne.dfn(game.playerOne.contender())).toBe(2);
    expect(game.playerOne.at(definition, "hand")).toBeDefined();
    expect(game.playerOne.at(VANILLA_CLASH, "deck")).toBeDefined();
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac4-031") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-fire-host",
      name: "Captured Body Clash",
      colors: ["blue"],
      cost: { total: 2, pips: { blue: 2 } },
    };
    const bounce: AcActionCard = {
      id: "body-fire-bounce",
      name: "Return Probe",
      cardType: "action",
      subtype: "basic",
      colors: [],
      cost: { total: 0 },
      effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, bounce],
      playerOne: {
        hand: [definition, bounce],
        resource: [definition, definition, definition, definition],
      },
      playerTwo: { hand: [VANILLA_CLASH], oblivion: [host] },
    });
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-two",
    });
    settle();
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "modal") throw new Error("Missing Resurging Fire selection");
    const option = choice.options.find((option) => option.label === host.name);
    if (!option) throw new Error("Missing opposing Oblivion Clash");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: option.id,
    });
    const recovered = game.playerTwo.at(host, "oblivion");
    game.run({ type: "playCard", playerId: "player-one", cardId: recovered.instanceId });
    settle();
    expect(game.state.cards[recovered.instanceId].controller).toBe("player-one");
    expect(game.state.cards[recovered.instanceId].owner).toBe("player-two");
    expect(game.state.cards[recovered.instanceId].zone).toBe("clash");
    game.playerOne.play(bounce, recovered);
    settle();
    expect(game.state.cards[recovered.instanceId].zone).toBe("banished");
    return;
  }

  if (definition.id === "ac-ac4-028") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-ember-host",
      cost: { total: 2 },
      keywords: ["flight"],
    };
    const discard: AcActionCard = {
      id: "body-ember-discard",
      name: "Discard Probe",
      cardType: "action",
      subtype: "basic",
      colors: [],
      cost: { total: 0 },
      effects: [{ type: "discard", controller: "friendly", amount: 1 }],
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, discard],
      playerOne: {
        hand: [definition, discard, host],
        resource: [definition, definition, definition, definition],
      },
    });
    const settle = () => {
      while (game.state.responseWindow && !game.state.pendingChoices.length)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(discard);
    settle();
    const choice = game.state.pendingChoices[0];
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: game.playerOne.at(host, "hand").instanceId,
    });
    settle();
    const health = game.playerOne.health();
    game.playerOne.play(definition);
    settle();
    const selection = game.state.pendingChoices[0];
    if (selection.kind !== "modal") throw new Error("Missing Emberforge selection");
    const selected = selection.options.find((option) => option.label === host.name);
    if (!selected) throw new Error("Missing discarded Clash");
    game.run({
      type: "resolveChoice",
      playerId: selection.playerId,
      choiceId: selection.id,
      optionId: selected.id,
    });
    expect(game.playerOne.health()).toBe(health - 2);
    const returned = game.playerOne.at(host, "clash");
    expect(effectiveKeywords(game.state, returned.instanceId)).not.toContain("flight");
    expect(returned.temporaryMods.some((mod) => mod.preventAttacking)).toBe(true);
    expect(returned.temporaryMods.some((mod) => mod.banishOnLeave)).toBe(true);
    return;
  }

  if (definition.id === "ac-ac7-105" || definition.id === "ac-ac7-106") {
    const host: AcClashCard = { ...VANILLA_CLASH, id: "body-arrow-grace-host", defense: 8 };
    const spare: AcClashCard = { ...host, id: "body-arrow-spare", name: "Spare" };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, spare],
      playerOne: { clash: [host, spare] },
      playerTwo: { hand: [definition], resource: [definition, definition] },
    });
    game.playerOne.attack(host, game.playerTwo.contender());
    const target = game.playerOne.at(definition.id === "ac-ac7-105" ? spare : host, "clash");
    const health = game.playerTwo.health();
    game.playerTwo.respond(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    if (definition.id === "ac-ac7-105") expect(target.ready).toBe(false);
    else {
      expect(game.playerTwo.health()).toBe(health - 2);
      expect(game.playerOne.dfn(target)).toBe(5);
    }
    expect(game.playerTwo.at(definition, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac4-084") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-fortification-host",
      name: "Conquest, Probe",
      affiliation: "harbinger",
    };
    const game = Spec.fromFixture({
      definitions: [host],
      playerOne: { hand: [definition], resource: [definition, definition], clash: [host] },
    });
    const target = game.playerOne.at(host, "clash");
    const attack = game.playerOne.atk(target);
    game.playerOne.playAndResolve(definition, target);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.atk(target)).toBe(attack + 1);
    expect(effectiveKeywords(game.state, target.instanceId)).toContain("undisputed");
    return;
  }
  if (definition.id === "ac-ac6-067") {
    const host: AcClashCard = { ...VANILLA_CLASH, id: "body-flight-host", symbols: ["dragon"] };
    const game = Spec.fromFixture({
      definitions: [host],
      playerOne: { hand: [definition], resource: [definition, definition], clash: [host] },
    });
    const hero = game.playerOne.contender();
    const attack = game.playerOne.atk(hero);
    game.playerOne.playAndResolve(definition);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.atk(hero)).toBe(attack + 1);
    expect(effectiveKeywords(game.state, hero.instanceId)).toContain("flight");
    return;
  }
  if (definition.id === "ac-ac7-103") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-wind-host",
      name: "Windhoof, Probe",
      cost: { total: 3 },
    };
    const game = Spec.fromFixture({
      definitions: [host],
      playerOne: {
        hand: [definition],
        resource: [definition, definition, definition],
        clash: [{ card: host, ready: false }],
        deck: [VANILLA_CLASH],
      },
    });
    game.playerOne.playAndResolve(definition, host);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.at(host, "clash").ready).toBe(true);
    expect(game.playerOne.handCount()).toBe(1);
    return;
  }

  if (definition.id === "ac-ac7-035") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: {
        hand: [definition],
        resource: [definition, definition, definition, definition],
        clash: [{ card: VANILLA_CLASH, ready: false }],
      },
      playerTwo: { clash: [{ card: VANILLA_CLASH, ready: false }] },
    });
    game.playerOne.play(definition);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(VANILLA_CLASH, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(VANILLA_CLASH, "oblivion")).toBeDefined();
    expect(game.state.defeatedThisTurn).toHaveLength(2);
    return;
  }

  if (definition.id === "ac-ac5-115") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: { hand: [definition], resource: [definition, definition] },
      playerTwo: { clash: [{ card: VANILLA_CLASH, ready: false }] },
    });
    const target = game.playerTwo.at(VANILLA_CLASH, "clash");
    game.playerOne.play(definition, target);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(target)).toBe("hand");
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }
  if (definition.id === "ac-ac6-098") {
    const game = Spec.fromFixture({
      turnNumber: 3,
      playerOne: { hand: [definition], resource: [definition, definition, definition, definition] },
      playerTwo: { deck: [VANILLA_CLASH, VANILLA_CLASH, VANILLA_CLASH] },
    });
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-two",
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerTwo.handCount()).toBe(3);
    expect(game.playerOne.at(definition, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac4-030" || definition.id === "ac-vtd1-016-p-black") {
    const enemy: AcClashCard = { ...VANILLA_CLASH, id: "body-demise-enemy", name: "Enemy" };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [enemy],
      playerOne: {
        clash: [VANILLA_CLASH],
        hand: [definition],
        resource: [definition, definition, definition],
      },
      playerTwo: { clash: [enemy] },
    });
    const played = game.playerOne.play(definition, VANILLA_CLASH, undefined, [enemy]);
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(played)).toBe("oblivion");
    expect(game.playerOne.at(VANILLA_CLASH, "oblivion")).toBeDefined();
    expect(game.playerTwo.at(enemy, "oblivion")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac3-053") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-gamma-host",
      name: "Magnate, Probe",
      attack: 4,
      defense: 10,
    };
    const game = Spec.fromFixture({
      turnNumber: 3,
      definitions: [host, VANILLA_ACCESSORY],
      playerOne: { clash: [host], hand: [definition], resource: [definition] },
      playerTwo: { hand: [VANILLA_ACCESSORY] },
    });
    const played = game.playerOne.play(definition, game.playerOne.at(host, "clash"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.zone(played)).toBe("oblivion");
    game.playerOne.attack(host, game.playerTwo.contender());
    game.clashToDamage();
    expect(game.state.moveLog.some((entry) => entry.type === "effect.revealHand")).toBe(true);
    drainChoices(game, "yes");
    expect(game.playerTwo.at(VANILLA_ACCESSORY, "banished")).toBeDefined();
    return;
  }

  if (definition.id === "ac-ac3-135") {
    const factory: AcActionCard = {
      id: "body-supernova-factory",
      name: "Factory",
      cardType: "action",
      subtype: "basic",
      colors: ["red"],
      cost: { total: 0 },
      effects: [
        {
          type: "createTokens",
          amount: 7,
          token: { name: "Nova", cardType: "accessory", colors: ["red"] },
        },
      ],
    };
    const game = Spec.fromFixture({
      definitions: [factory],
      playerOne: {
        hand: [factory, definition],
        resource: Array.from({ length: 7 }, () => factory),
        deck: [factory, factory, factory],
      },
    });
    const settle = () => {
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
    };
    game.playerOne.play(factory);
    settle();
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      modeIndices: [1, 2],
      sendCostCardIds: Object.values(game.state.cards)
        .filter((card) => card.isToken)
        .map((card) => card.instanceId),
    });
    settle();
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    expect(game.state.deckOrder["player-one"]).toHaveLength(1);
    expect(Object.values(game.state.cards).some((card) => card.isToken)).toBe(false);
    return;
  }

  if (definition.cardType === "action" && definition.selfCostIncrease) {
    // A hand-count cost needs a controlled hand, rather than the sweep's resource hand.
    const game = Spec.fromFixture({
      playerOne: { hand: [definition], resource: Array.from({ length: 10 }, () => definition) },
    });
    const played = game.playerOne.playAndResolve(definition);
    expect(game.zone(played)).toBe("oblivion");
    return;
  }
  if (definition.id === "ac-ac2-042") {
    const harbinger: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-dark-harbinger",
      name: "Harbinger",
      affiliation: "harbinger",
    };
    const game = Spec.fromFixture({
      definitions: [harbinger],
      playerOne: {
        hand: [definition],
        clash: [harbinger],
        resource: Array.from({ length: 10 }, () => definition),
      },
      playerTwo: { clash: [VANILLA_CLASH] },
    });
    game.playerOne.playAndResolve(definition, game.playerOne.at(harbinger, "clash"), undefined, [
      game.playerTwo.at(VANILLA_CLASH, "clash"),
    ]);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }

  if (definition.cardType === "action" && definition.subtype === "quick") {
    if (
      definition.responseCondition?.type === "answeredPlayCardType" &&
      definition.responseCondition.subtypes?.includes("clash-buff")
    ) {
      const buff: AcActionCard = {
        id: "body-response-buff",
        name: "Response Buff",
        cardType: "action",
        subtype: "clash-buff",
        colors: [],
        cost: { total: 0 },
        effects: [],
      };
      const game = Spec.fromFixture({
        definitions: [buff],
        playerOne: { clash: [VANILLA_CLASH], hand: [buff] },
        playerTwo: {
          clash: [VANILLA_CLASH],
          hand: [definition],
          resource: Array.from({ length: 10 }, () => definition),
        },
      });
      game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
      game.playerTwo.passRound();
      game.playerTwo.passRound();
      game.playerOne.play(buff);
      game.playerTwo.respond(definition, game.playerTwo.at(VANILLA_CLASH, "clash"));
      while (game.state.responseWindow) {
        drainChoices(game, "no");
        if (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
      }
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac2-045") {
      const weapon: AcAccessoryCard = {
        id: "body-confiscate-weapon",
        name: "Weapon Probe",
        cardType: "accessory",
        subtype: "weapon",
        colors: [],
        cost: { total: 0 },
        attachCost: {},
      };
      const game = Spec.fromFixture({
        definitions: [weapon],
        playerOne: { hand: [weapon] },
        playerTwo: { hand: [definition], resource: Array(10).fill(definition) },
      });
      game.playerOne.play(weapon);
      game.playerTwo.respond(definition);
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac2-073") {
      const ground = CLASHGROUND_CARDS[0];
      const game = Spec.fromFixture({
        playerOne: { clash: [VANILLA_CLASH] },
        playerTwo: {
          clashground: [ground],
          hand: [definition],
          resource: Array(10).fill(definition),
        },
      });
      game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
      game.playerTwo.respond(definition, game.playerTwo.at(ground, "clashground"));
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac3-029") {
      const weapon: AcAccessoryCard = {
        id: "body-quick-draw-weapon",
        name: "Quick Draw Weapon Probe",
        cardType: "accessory",
        subtype: "weapon",
        colors: [],
        cost: { total: 0 },
        attachCost: {},
      };
      const game = Spec.fromFixture({
        definitions: [weapon, VANILLA_CLASH],
        playerOne: { clash: [VANILLA_CLASH] },
        playerTwo: {
          clash: [{ card: VANILLA_CLASH, ready: false }],
          accessory: [weapon],
          hand: [definition],
          resource: Array.from({ length: 10 }, () => definition),
        },
      });
      const host = game.playerTwo.at(VANILLA_CLASH, "clash");
      const attached = game.playerTwo.at(weapon, "accessory");
      game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), host);
      game.playerTwo.respond(definition, attached, [host]);
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(attached.attachedTo).toBe(host.instanceId);
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      game.clashToDamage();
      expect(attached.attachedTo).toBeUndefined();
      expect(attached.zone).toBe("accessory");
      return;
    }
    if (definition.id === "ac-ac3-132") {
      const action: AcActionCard = {
        id: "body-metal-action",
        name: "Action",
        cardType: "action",
        subtype: "basic",
        colors: [],
        cost: { total: 0 },
        effects: [
          {
            type: "dealDamage",
            target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
            amount: 0,
            damageType: "non-clash",
          },
        ],
      };
      const weapon: AcAccessoryCard = {
        id: "body-metal-weapon",
        name: "Weapon",
        cardType: "accessory",
        subtype: "weapon",
        colors: [],
        cost: { total: 3 },
        attachCost: { red: 9 },
      };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [action, weapon],
        playerOne: { hand: [action] },
        playerTwo: {
          clash: [VANILLA_CLASH],
          resource: [definition, definition],
          accessory: [weapon, { card: definition, faceDown: true, setOnTurn: 1 }],
        },
      });
      const host = game.playerTwo.at(VANILLA_CLASH, "clash");
      const w = game.playerTwo.at(weapon, "accessory");
      game.playerOne.play(action, host);
      game.playerTwo.respond(definition, w);
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(w.attachedTo).toBe(host.instanceId);
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac2-091") {
      const action: AcActionCard = {
        id: "body-side-action",
        name: "Action",
        cardType: "action",
        subtype: "basic",
        colors: [],
        cost: { total: 0 },
        effects: [],
      };
      const trap: AcAccessoryCard = {
        id: "body-side-trap",
        name: "Trap",
        cardType: "accessory",
        subtype: "trap",
        colors: [],
        cost: { total: 0 },
        counterTags: ["counter-play"],
        effects: [],
      };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [action, trap],
        playerOne: {
          hand: [action],
          resource: [action, action],
          accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
        },
        playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
      });
      game.playerOne.play(action);
      game.playerTwo.respond(trap);
      game.playerOne.respond(definition);
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.at(trap, "accessory").faceDown).toBe(true);
      expect(game.playerTwo.at(trap, "accessory").setOnTurn).toBe(3);
      expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac3-103") {
      const buff: AcActionCard = {
        id: "body-nano-buff",
        name: "Buff",
        cardType: "action",
        subtype: "clash-buff",
        colors: [],
        cost: { total: 0 },
        effects: [],
      };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [buff],
        playerOne: { clash: [VANILLA_CLASH], hand: [buff] },
        playerTwo: {
          resource: [definition, definition],
          accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
        },
      });
      game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
      game.playerTwo.passRound();
      game.playerTwo.passRound();
      const played = game.playerOne.play(buff);
      game.playerTwo.respond(definition);
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.state.deckOrder["player-one"][0]).toBe(played.instanceId);
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac3-130") {
      const action: AcActionCard = {
        id: "body-barbed-action",
        name: "Action",
        cardType: "action",
        subtype: "basic",
        colors: ["red"],
        cost: { total: 0 },
        effects: [],
      };
      const trap: AcAccessoryCard = {
        id: "body-barbed-trap",
        name: "Trap",
        cardType: "accessory",
        subtype: "trap",
        colors: [],
        cost: { total: 0 },
        counterTags: ["counter-play"],
        effects: [],
      };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [action, trap],
        playerOne: {
          hand: [action],
          resource: [action],
          accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
        },
        playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
      });
      const health = game.playerTwo.health();
      game.playerOne.play(action);
      game.playerTwo.respond(trap);
      game.run({
        type: "respond",
        playerId: "player-one",
        cardId: game.playerOne.at(definition, "accessory").instanceId,
        targetId: "player-two",
      });
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.health()).toBe(health - 1);
      expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac4-023") {
      const payment: AcActionCard = {
        id: "body-purging-payment",
        name: "Payment",
        cardType: "action",
        subtype: "basic",
        colors: ["black"],
        cost: { total: 0 },
        effects: [],
      };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [payment],
        playerOne: { clash: [VANILLA_CLASH] },
        playerTwo: {
          hand: [payment],
          resource: [payment],
          accessory: [{ card: definition, faceDown: true, setOnTurn: 1 }],
        },
      });
      game.playerOne.attack(game.playerOne.at(VANILLA_CLASH, "clash"), game.playerTwo.contender());
      game.run({
        type: "respond",
        playerId: "player-two",
        cardId: game.playerTwo.at(definition, "accessory").instanceId,
        targetId: "player-one",
        discardCostIds: [game.playerTwo.at(payment, "hand").instanceId],
      });
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.at(payment, "oblivion").zone).toBe("oblivion");
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac3-080") {
      const weapon: AcAccessoryCard = {
        id: "body-ancient-weapon",
        name: "Weapon",
        cardType: "accessory",
        subtype: "weapon",
        colors: [],
        cost: { total: 0 },
        attachCost: {},
      };
      const send: AcActionCard = {
        id: "body-ancient-send",
        name: "Send Weapon",
        cardType: "action",
        subtype: "basic",
        colors: [],
        cost: { total: 0 },
        effects: [
          { type: "sendToOblivion", target: { type: "card", zones: ["accessory"], chosen: true } },
        ],
      };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [weapon, send, VANILLA_CLASH],
        playerOne: { clash: [VANILLA_CLASH], hand: [send] },
        playerTwo: { hand: [definition], accessory: [weapon], resource: [definition, definition] },
      });
      const settleStandby = () => {
        while (game.state.responseWindow)
          game.asPlayer(game.state.responseWindow.openFor).passRound();
      };
      const attacker = game.playerOne.at(VANILLA_CLASH, "clash");
      const selectedWeapon = game.playerTwo.at(weapon, "accessory");
      game.playerOne.attack(attacker, game.playerTwo.contender());
      game.playerTwo.respond(definition, attacker, [selectedWeapon]);
      settleStandby();
      expect(game.zone(attacker)).toBe("banished");
      game.playerOne.play(send, selectedWeapon);
      settleStandby();
      expect(game.zone(attacker)).toBe("clash");
      expect(attacker.ready).toBe(true);
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac4-059" || definition.id === "ac-ac4-145") {
      const target: AcAccessoryCard | AcClashgroundCard =
        definition.id === "ac-ac4-059"
          ? {
              id: "body-grasp-accessory",
              name: "Accessory",
              cardType: "accessory",
              subtype: "relic",
              colors: [],
              cost: { total: 1 },
            }
          : {
              id: "body-obliteration-ground",
              name: "Ground",
              cardType: "clashground",
              colors: [],
              cost: { total: 0 },
            };
      const game = Spec.fromFixture({
        turnNumber: 3,
        definitions: [target, VANILLA_CLASH],
        playerOne: { clash: [VANILLA_CLASH] },
        playerTwo: {
          hand: [definition],
          resource: [definition, definition],
          ...(target.cardType === "accessory"
            ? { accessory: [target] }
            : { clashground: [target] }),
        },
      });
      const selected = game.playerTwo.at(
        target,
        target.cardType === "accessory" ? "accessory" : "clashground",
      );
      game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
      game.playerTwo.respond(definition, selected);
      for (let n = 0; n < 30 && game.state.responseWindow; n++)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.zone(selected)).toBe("oblivion");
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (
      definition.counterTags?.includes("counter-attack") &&
      !definition.counterTags.includes("counter-play")
    ) {
      const selector = effectsOf(definition)
        .map((effect) =>
          "target" in effect &&
          effect.target &&
          (effect.target.type === "card" ||
            effect.target.type === "contender" ||
            effect.target.type === "contenderOrClash")
            ? effect.target
            : undefined,
        )
        .find((target) => target?.chosen);
      const counterHost: AcClashCard = {
        ...VANILLA_CLASH,
        id: "body-counter-host",
        name: "Counter Host",
        defense: 8,
        ...(selector?.type === "card"
          ? { keywords: selector.keywords, affiliation: selector.affiliations?.[0] }
          : {}),
      };
      const game = Spec.fromFixture({
        definitions: [counterHost],
        playerOne: { clash: [counterHost] },
        playerTwo: {
          clash: [counterHost],
          hand: [definition],
          resource: Array.from({ length: 10 }, () => definition),
        },
      });
      game.playerOne.attack(counterHost, game.playerTwo.contender());
      const targetPlayer = selector?.controller === "friendly" ? game.playerTwo : game.playerOne;
      game.playerTwo.respond(
        definition,
        selector?.type === "contender"
          ? targetPlayer.contender()
          : targetPlayer.at(counterHost, "clash"),
      );
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      const banishesSource = (effect: AcEffect): boolean =>
        (effect.type === "banish" && effect.target.type === "source") ||
        (effect.type === "effectGroup" && effect.effects.some(banishesSource));
      const destination = effectsOf(definition).some(banishesSource) ? "banished" : "oblivion";
      expect(game.playerTwo.at(definition, destination).zone).toBe(destination);
      return;
    }

    if (definition.id === "ac-ac2-120") {
      const action: AcActionCard = {
        id: "body-copy-action",
        name: "Copy Probe",
        cardType: "action",
        subtype: "basic",
        colors: [],
        cost: { total: 0 },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      };
      const game = Spec.fromFixture({
        portalOpen: true,
        definitions: [action],
        playerOne: { hand: [action], deck: [VANILLA_CLASH] },
        playerTwo: {
          hand: [definition],
          resource: [definition, definition],
          deck: [VANILLA_CLASH],
        },
      });
      const original = game.playerOne.play(action);
      game.playerTwo.respond(definition, original);
      for (let n = 0; n < 30 && game.state.responseWindow; n++)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.handCount()).toBe(1);
      expect(game.playerOne.handCount()).toBe(1);
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (definition.id === "ac-ac3-109") {
      const host: AcClashCard = {
        ...VANILLA_CLASH,
        id: "body-shield-host",
        name: "Mean-Streak, Body Probe",
      };
      const game = Spec.fromFixture({
        definitions: [host],
        playerOne: { hand: [VANILLA_CLASH], resource: Array(10).fill(VANILLA_CLASH) },
        playerTwo: { clash: [host], hand: [definition], resource: Array(10).fill(definition) },
      });
      game.playerOne.play(VANILLA_CLASH);
      game.playerTwo.respond(definition, game.playerTwo.at(host, "clash"));
      while (game.state.responseWindow)
        game.asPlayer(game.state.responseWindow.openFor).passRound();
      expect(game.playerTwo.at(definition, "oblivion").zone).toBe("oblivion");
      return;
    }
    const game = Spec.fromFixture({
      playerOne: {
        hand: [VANILLA_CLASH],
        resource: Array.from({ length: 10 }, () => VANILLA_CLASH),
      },
      playerTwo: {
        clash: [VANILLA_CLASH],
        hand: [definition],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    game.playerOne.play(VANILLA_CLASH);
    const responseSelector = effectsOf(definition)
      .map((effect) =>
        "target" in effect &&
        (effect.target?.type === "card" || effect.target?.type === "contender")
          ? effect.target
          : undefined,
      )
      .find((target) => target?.chosen);
    game.playerTwo.respond(
      definition,
      responseSelector?.type === "contender"
        ? game.playerTwo.contender()
        : responseSelector
          ? game.playerTwo.at(VANILLA_CLASH, "clash")
          : undefined,
    );
    while (game.state.responseWindow) {
      drainChoices(game, "no");
      if (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    }
    drainChoices(game, "no");
    expect(game.zone(game.playerTwo.at(definition, "oblivion"))).toBe("oblivion");
    return;
  }
  if (definition.id === "ac-ac3-087") {
    const hero = contender({
      id: "body-augmented-hero",
      name: "Blue Rogue",
      affiliation: "rogue",
      colors: ["blue"],
      health: 30,
      attack: 0,
      defense: 0,
    });
    const game = Spec.fromFixture({
      playerOne: {
        contender: hero,
        hand: [definition],
        clash: [VANILLA_CLASH],
        resource: [definition],
        deck: [VANILLA_CLASH, VANILLA_CLASH],
      },
    });
    const target = game.playerOne.at(VANILLA_CLASH, "clash");
    const defense = game.playerOne.dfn(target);
    game.playerOne.attack(target, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.run({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.at(definition, "hand").instanceId,
      targetId: "player-one",
      modeIndex: 0,
    });
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.dfn(target)).toBe(defense + 2);
    expect(game.playerOne.handCount()).toBe(2);
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  if (definition.id === "ac-ac6-005" || definition.id === "ac-ac6-006") {
    const hero = contender({
      id: "body-smash-hero",
      name: "Smash Hero",
      affiliation: "rogue",
      colors: [],
      health: 30,
      attack: 3,
      defense: 1,
    });
    const game = Spec.fromFixture({
      playerOne: { contender: hero, hand: [definition], resource: [definition] },
    });
    const attacker = game.playerOne.contender();
    game.playerOne.attack(attacker, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.playAndResolve(definition, attacker);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.atk(attacker)).toBe(definition.id === "ac-ac6-005" ? 4 : 5);
    expect(game.playerOne.dfn(attacker)).toBe(definition.id === "ac-ac6-005" ? 2 : 3);
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  if (definition.cardType === "action" && definition.subtype === "clash-buff") {
    const black = contender({
      id: "test-black-contender",
      symbols: ["destroyer", "alpha", "rogue"],
      name: "Haven, Clash Buff contender fixture",
      colors: definition.colors,
      health: 30,
      attack: 1,
      defense: 0,
      affiliation: definition.id === "ac-ac3-004" ? "discarded" : "harbinger",
      text: "",
    });
    const game = Spec.fromFixture({
      playerOne: {
        contender: black,
        hand: [definition],
        clash: [VANILLA_CLASH],
        resource: Array.from({ length: 10 }, () => definition),
      },
      ...(definition.id === "ac-ac3-113" ? { playerTwo: { clash: [VANILLA_CLASH] } } : {}),
    });
    game.playerOne.attack(VANILLA_CLASH, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.playAndResolve(
      definition,
      game.playerOne.at(VANILLA_CLASH, "clash"),
      undefined,
      definition.id === "ac-ac3-060"
        ? [game.playerOne.contender()]
        : definition.id === "ac-ac3-113"
          ? [game.playerTwo.at(VANILLA_CLASH, "clash")]
          : undefined,
    );
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    drainChoices(game, "no");
    while (game.state.responseWindow) {
      game.asPlayer(game.state.responseWindow.openFor).passRound();
      drainChoices(game, "no");
    }
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  if (definition.id === "ac-ac3-051") {
    const hero = contender({
      id: "body-expedition-hero",
      name: "Magnate, Body Probe",
      affiliation: "alpha",
      colors: [],
      health: 30,
      attack: 1,
      defense: 0,
    });
    const game = Spec.fromFixture({
      definitions: [hero],
      playerOne: { contender: hero, hand: [definition] },
    });
    game.playerOne.playAndResolve(definition, game.playerOne.contender());
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  if (definition.id === "ac-ac3-052" || definition.id === "ac-ac3-050") {
    const host: AcClashCard = {
      ...VANILLA_CLASH,
      id: "body-magnate-host",
      name: "Magnate, Body Probe",
    };
    const game = Spec.fromFixture({
      definitions: [host],
      playerOne: { clash: [host], hand: [definition], resource: Array(10).fill(definition) },
    });
    game.playerOne.playAndResolve(definition, game.playerOne.at(host, "clash"));
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    drainChoices(game, "no");
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  const controlEffect = effectsOf(definition).find((effect) => effect.type === "takeControl");
  if (controlEffect?.type === "takeControl" && controlEffect.target.type === "card") {
    const probe = probeForRequirement(controlEffect.target, new Set([definition.name]));
    if (!probe) throw new Error("No legal control-change probe for " + definition.name);
    const game = Spec.fromFixture({
      definitions: [probe],
      playerOne: { hand: [definition], resource: Array.from({ length: 10 }, () => definition) },
      playerTwo: { clash: [probe] },
    });
    const target = game.playerTwo.at(probe, "clash");
    game.playerOne.playAndResolve(definition, target);
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(target.controller).toBe(game.playerOne.playerId);
    expect(target.owner).toBe(game.playerTwo.playerId);
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  const oblivionTarget = effectsOf(definition)
    .map((effect) =>
      "target" in effect && effect.target?.type === "card" ? effect.target : undefined,
    )
    .find((target) => target?.chosen && target.zones?.includes("oblivion"));
  if (oblivionTarget) {
    const probe = probeForRequirement(oblivionTarget, new Set([definition.name]));
    if (!probe) throw new Error("No legal Oblivion probe for " + definition.name);
    const game = Spec.fromFixture({
      definitions: [probe],
      playerOne: {
        hand: [definition],
        oblivion: [probe],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    game.playerOne.play(definition, game.playerOne.at(probe, "oblivion"));
    while (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).passRound();
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  const subtypeTarget = effectsOf(definition)
    .map((effect) =>
      "target" in effect && effect.target?.type === "card" ? effect.target : undefined,
    )
    .find((target) => target?.chosen && target.subtypes?.length);
  if (subtypeTarget) {
    const probe = probeForRequirement(subtypeTarget, new Set([definition.name]));
    if (!probe || probe.cardType !== "accessory")
      throw new Error("No legal subtype probe for " + definition.name);
    const game = Spec.fromFixture({
      definitions: [probe],
      playerOne: {
        hand: [definition],
        accessory: [probe],
        resource: Array.from({ length: 10 }, () => definition),
      },
    });
    game.playerOne.playAndResolve(definition, game.playerOne.at(probe, "accessory"));
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  const opposingClashTarget = effectsOf(definition)
    .map((effect) =>
      "target" in effect && effect.target?.type === "card" ? effect.target : undefined,
    )
    .find(
      (target) =>
        target?.chosen && target.controller === "opponent" && target.cardTypes?.includes("clash"),
    );
  if (opposingClashTarget) {
    const probe = probeForRequirement(opposingClashTarget, new Set([definition.name]));
    if (!probe) throw new Error("No legal opposing Clash probe for " + definition.name);
    const game = Spec.fromFixture({
      definitions: [probe],
      playerOne: { hand: [definition], resource: Array.from({ length: 10 }, () => definition) },
      playerTwo: { clash: [probe] },
    });
    game.playerOne.playAndResolve(definition, game.playerTwo.at(probe, "clash"));
    game.resolveTriggerOrder();
    game.resolveTriggerTargets();
    expect(game.playerOne.at(definition, "oblivion").zone).toBe("oblivion");
    return;
  }
  const needsAccessory = effectsOf(definition).some(
    (effect) =>
      "target" in effect &&
      effect.target?.type === "card" &&
      (effect.target.cardTypes ?? []).includes("accessory"),
  );
  const plays = needsAccessory
    ? [VANILLA_ACCESSORY, VANILLA_CLASH, definition]
    : [VANILLA_CLASH, definition];
  const sweep = startSweep(planSweep(plays));
  const host = playFromP1(sweep, VANILLA_CLASH);
  const trinket = needsAccessory ? playFromP1(sweep, VANILLA_ACCESSORY) : host;
  const target =
    definition.cardType === "action" && definition.targetDeclaration?.min === 0
      ? undefined
      : definition.id === "ac-ac6-033"
        ? host
        : actionTarget(sweep, definition, host, trinket);
  const played = sweep.p1.play(
    definition,
    target,
    undefined,
    undefined,
    undefined,
    definition.cardType === "action" && definition.modes ? 0 : undefined,
  );
  resolvePlay(sweep, "no");
  expect(sweep.game.zone(played)).toBe("oblivion");
}

it("covers every canonical Accessory, Clashground, and Action exactly once", () => {
  const rest = [...ACCESSORY_CARDS, ...CLASHGROUND_CARDS, ...ACTION_CARDS];
  expect(new Set(rest.map((definition) => definition.id)).size).toBe(rest.length);
  expect(rest.length).toBeGreaterThan(250);
});

for (const definition of ACCESSORY_CARDS) {
  it(`${definition.id} ${definition.name}: body behavior`, () => {
    accessoryBody(definition);
  });
}

for (const definition of CLASHGROUND_CARDS) {
  it(`${definition.id} ${definition.name}: body behavior`, () => {
    clashgroundBody(definition);
  });
}

for (const definition of ACTION_CARDS) {
  it(`${definition.id} ${definition.name}: body behavior`, () => {
    actionBody(definition);
  });
}
