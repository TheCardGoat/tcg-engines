import { describe, expect, it } from "vite-plus/test";
import { action, allCards, clashCard } from "@tcg/alpha-clash-cards";
import {
  effectiveAttack,
  effectiveDefense,
  keywordValue,
  hasKeyword,
  previewResourceCost,
} from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const card = (name: string) => {
  const result = allCards().find((c) => c.name === name);
  if (!result) throw Error(name);
  return result;
};
const war = card("War, Legion Commander"),
  valen = card("Valen Solariel, Healer of Eldralore"),
  kili = card("Kilimanjaro, Power Erupting"),
  bloodlust = card("War, Bloodlust Commander"),
  gauntlets = card("War's Gauntlets"),
  modern = card("Modern Bardaga"),
  beginning = card("The Beginning of the End"),
  suite = card("Clarity's Suite"),
  ashes = card("Life From Ashes"),
  envoy = card("Clarity, Omniscient Envoy"),
  zephyrion = card("Master Zephyrion, Holding the Line"),
  chains = card("Chains of Dominion"),
  chaos = card("Chaos Ensues"),
  badOmen = card("Clarity, Bad Omen"),
  queen = card("Death, Queen of the Dark"),
  endless = card("Endless Cycle"),
  fire = card("Consuming Fire"),
  dragon = card("Anzudak, in the Mix"),
  danger = card("Danger Detected"),
  kick = card("Cleansing Whirlwind Kick"),
  haven = card("Haven, the Resourceful Helper"),
  gur = card("Gur, Savage Aggressor"),
  trap = card("Sharpshooter Moxie"),
  red = card("War, Strife Bringer"),
  blue = card("Cybernetic Recall");
const drawTwo = action({
  id: "s3-draw",
  name: "Draw fixture",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "friendly", amount: 2 }],
});
const heal = action({
  id: "s3-heal",
  name: "Heal fixture",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
});
const maker = action({
  id: "s3-tokens",
  name: "Token fixture",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "createTokens",
      amount: 2,
      token: {
        cardType: "clash",
        name: "War Minion",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      },
    },
  ],
});
function settle(game: Spec, accept = false): void {
  for (let n = 0; n < 250; n++) {
    const c = game.state.pendingChoices[0];
    if (c) {
      const base = { type: "resolveChoice" as const, playerId: c.playerId, choiceId: c.id };
      if (c.kind === "modal" && c.triggerOrder) {
        const order = c.triggerOrder;
        game.run({
          ...base,
          orderedIds: order.batch
            .filter((t) => t.controller === c.playerId && !order.orderedIds.includes(t.id))
            .map((t) => t.id),
        });
      } else if (c.kind === "ordering")
        game.run({ ...base, orderedIds: c.candidates.map((t) => t.id) });
      else if (c.kind === "option") game.run({ ...base, optionId: accept ? "yes" : "no" });
      else if (c.kind === "modal") game.run({ ...base, optionId: c.options[0]!.id });
      else if (c.kind === "target") game.run({ ...base, optionId: c.candidates[0]! });
      else if (c.kind === "count") game.run({ ...base, optionId: "0" });
      else game.run({ ...base, division: {} });
    } else if (game.state.responseWindow) game.asPlayer(game.state.responseWindow.openFor).pass();
    else return;
  }
  throw Error("Resolution did not settle");
}
function answer(game: Spec, label: string): void {
  const c = game.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error(`Expected modal, got ${c?.kind}`);
  const option = c.options.find((o) => o.label.includes(label));
  if (!option) throw Error(`Missing ${label}`);
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
}
const tokens = (g: Spec) =>
  Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash" && !c.tokenLeftPlay);
const ready = (g: Spec) =>
  Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
  ).length;
describe("Season 3 printed behavior", () => {
  it("Bloodlust makes a Minion only with a Harbinger Contender", () => {
    for (const c of [war, valen]) {
      const g = Spec.fromFixture({
        definitions: [drawTwo, heal, maker],
        playerOne: { contender: c, clash: [bloodlust] },
      });
      g.playerOne.attack(bloodlust, g.playerTwo.contender());
      settle(g);
      expect(tokens(g)).toHaveLength(c === war ? 1 : 0);
    }
  });
  it("Modern Bardaga boosts a target and creates two globally tougher Minions", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { contender: war, hand: [modern], resource: [red, red], clash: [bloodlust] },
    });
    g.playerOne.playAndResolve(modern, bloodlust);
    settle(g);
    expect(tokens(g)).toHaveLength(2);
    for (const t of tokens(g)) expect(effectiveDefense(g.state, t.instanceId)).toBe(2);
    expect(effectiveAttack(g.state, g.playerOne.at(bloodlust, "clash").instanceId)).toBe(4);
  });
  it("Gauntlets adds a token to only the first creation while attached and Portal open", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      portalOpen: true,
      playerOne: {
        contender: war,
        accessory: [gauntlets],
        resource: [red, red],
        hand: [maker, maker],
      },
    });
    g.playerOne.attach(gauntlets, g.playerOne.contender());
    settle(g);
    for (const amount of [3, 5]) {
      g.playerOne.playAndResolve(g.playerOne.instances(maker).filter((c) => c.zone === "hand")[0]!);
      settle(g);
      expect(tokens(g)).toHaveLength(amount);
    }
  });
  it("Gauntlets rejects a non-War host", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { accessory: [gauntlets], resource: [red, red] },
    });
    expect(g.playerOne.attachFail(gauntlets, g.playerOne.contender())).toContain("attach");
  });
  it("Beginning is a Clashground, globally modifies Contenders and penalizes an empty selection", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      activePlayer: "player-two",
      playerOne: { clashground: [beginning] },
    });
    expect(beginning.cardType).toBe("clashground");
    g.playerTwo.endTurn();
    settle(g);
    expect(g.playerOne.health()).toBe(28);
    expect(effectiveAttack(g.state, g.playerOne.contender().instanceId)).toBe(4);
  });
  it("Suite can engage to heal a target after an opposing Clash enters", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      activePlayer: "player-two",
      playerOne: { health: 20, clashground: [suite] },
      playerTwo: { hand: [gur], resource: [gur] },
    });
    g.playerTwo.playAndResolve(gur);
    settle(g, true);
    expect(g.playerOne.health()).toBe(21);
    expect(g.ready(g.playerOne.at(suite, "clashground"))).toBe(false);
  });
  it("Life From Ashes heals the sent card controller for its specific pip count", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { contender: valen, hand: [ashes], resource: [haven, haven] },
      playerTwo: { health: 10, clash: [bloodlust] },
    });
    const target = g.playerTwo.at(bloodlust, "clash");
    g.playerOne.playAndResolve(ashes, target);
    settle(g);
    expect(g.zone(target)).toBe("oblivion");
    expect(g.playerTwo.health()).toBe(12);
  });
  it("Envoy always foretells and draws, and gains defense only with a five-health gap", () => {
    for (const health of [30, 25]) {
      const g = Spec.fromFixture({
        definitions: [drawTwo, heal, maker],
        playerOne: {
          health,
          hand: [envoy],
          resource: [haven, haven, haven, haven],
          deck: [gur, haven, blue],
        },
        playerTwo: { health: 30 },
      });
      const c = g.playerOne.playAndResolve(envoy);
      settle(g);
      expect(g.playerOne.instances(gur).filter((c) => c.zone === "hand")).toHaveLength(1);
      expect(effectiveDefense(g.state, c.instanceId)).toBe(health === 25 ? 6 : 4);
    }
  });
  it("Envoy defeat buffs surviving Rogues and grants Undisputed", () => {
    const attacker = clashCard({
      id: "s3-attacker",
      name: "Attacker fixture",
      affiliation: "alpha",
      colors: [],
      cost: { total: 0 },
      attack: 10,
      defense: 10,
      keywords: ["close-combat"],
    });
    const g = Spec.fromFixture({
      definitions: [attacker, drawTwo, heal, maker],
      activePlayer: "player-two",
      playerOne: { clash: [envoy, haven] },
      playerTwo: { clash: [attacker] },
    });
    g.playerTwo.attack(attacker, envoy);
    settle(g);
    g.clashToDamage();
    settle(g);
    expect(g.playerOne.instances(envoy).filter((c) => c.zone === "oblivion")).toHaveLength(1);
    const c = g.playerOne.at(haven, "clash");
    expect(effectiveAttack(g.state, c.instanceId)).toBe(2);
    expect(hasKeyword(g.state, c.instanceId, "undisputed")).toBe(true);
  });
  it("Zephyrion readies and gains +1/+1 on the opposing turn", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { clash: [{ card: zephyrion, ready: false }] },
    });
    g.playerOne.endTurn();
    settle(g);
    const c = g.playerOne.at(zephyrion, "clash");
    expect(g.ready(c)).toBe(true);
    expect(effectiveAttack(g.state, c.instanceId)).toBe(3);
    expect(effectiveDefense(g.state, c.instanceId)).toBe(5);
  });
  it("Valen grants Recover 1 on the first Action and the grant heals after clash damage", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { contender: valen, health: 10, clash: [haven], hand: [heal] },
      playerTwo: { contender: kili },
    });
    g.playerOne.playAndResolve(heal);
    settle(g);
    const c = g.playerOne.at(haven, "clash");
    expect(keywordValue(g.state, c.instanceId, "recover")).toBe(1);
    const before = g.playerOne.health();
    g.playerOne.attack(c, g.playerTwo.contender());
    settle(g);
    g.clashToDamage();
    settle(g);
    expect(g.playerOne.health()).toBe(before + 1);
  });
  it("Valen can draw at full health once when health would be gained", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { contender: valen, hand: [heal, heal], clash: [haven], deck: [blue, gur] },
    });
    g.playerOne.playAndResolve(g.playerOne.instances(heal).filter((c) => c.zone === "hand")[0]!);
    settle(g, true);
    expect(g.playerOne.health()).toBe(20);
    expect(g.playerOne.instances(blue).filter((c) => c.zone === "hand")).toHaveLength(1);
    g.playerOne.playAndResolve(g.playerOne.instances(heal).filter((c) => c.zone === "hand")[0]!);
    settle(g, true);
    expect(g.playerOne.instances(gur).filter((c) => c.zone === "hand")).toHaveLength(0);
  });
  it("Bad Omen charges separately for each card and stops unpaid draws", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [drawTwo], resource: [gur], deck: [haven, blue] },
      playerTwo: { clash: [badOmen] },
    });
    g.playerOne.playAndResolve(drawTwo);
    settle(g, true);
    expect(g.playerOne.instances(haven).filter((c) => c.zone === "hand")).toHaveLength(1);
    expect(g.playerOne.instances(blue).filter((c) => c.zone === "hand")).toHaveLength(0);
    expect(ready(g)).toBe(0);
  });
  it("declining Bad Omen prevents an empty-deck draw without spending resources", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [drawTwo], resource: [gur], deck: [] },
      playerTwo: { clash: [badOmen] },
    });
    g.playerOne.playAndResolve(drawTwo);
    settle(g);
    expect(ready(g)).toBe(1);
    expect(g.state.phase.name).not.toBe("complete");
  });
  it("Harvest of Souls waits for the active player's draw tax before the opponent draws", () => {
    const harvest = action({
      id: "s3-harvest",
      name: "Harvest fixture",
      colors: [],
      subtype: "basic",
      cost: { total: 0 },
      effects: [{ type: "eachPlayerBanishDraw" }],
    });
    const g = Spec.fromFixture({
      definitions: [harvest],
      playerOne: { hand: [harvest], oblivion: [gur], deck: [haven], resource: [gur] },
      playerTwo: { oblivion: [gur], deck: [blue], clash: [badOmen] },
    });
    g.playerOne.playAndResolve(harvest);
    answer(g, gur.name);
    answer(g, gur.name);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
    expect(g.playerTwo.instances(blue).filter((c) => c.zone === "hand")).toHaveLength(0);
    settle(g, true);
    expect(g.playerOne.instances(haven).filter((c) => c.zone === "hand")).toHaveLength(1);
    expect(g.playerTwo.instances(blue).filter((c) => c.zone === "hand")).toHaveLength(1);
    expect(ready(g)).toBe(0);
  });
  it("Chaos replaces the Draw Step with diminish two, choose one, and lose one health", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      activePlayer: "player-two",
      playerOne: { accessory: [chaos], health: 20, deck: [haven, blue, gur] },
    });
    g.playerTwo.endTurn();
    settle(g);
    expect(g.playerOne.instances(haven).filter((c) => c.zone === "hand")).toHaveLength(1);
    expect(g.playerOne.instances(blue).filter((c) => c.zone === "oblivion")).toHaveLength(1);
    expect(g.playerOne.instances(gur).filter((c) => c.zone === "deck")).toHaveLength(1);
    expect(g.playerOne.health()).toBe(19);
    expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  });
  it.each(["player-one", "player-two"] as const)(
    "finishes both Chaos replacement draws before discarding for %s's Amazon Rainforest",
    (groundController) => {
      const amazon = card("Amazon Rainforest");
      const g = Spec.fromFixture({
        activePlayer: "player-two",
        playerOne: {
          accessory: [chaos],
          hand: [kick],
          health: 20,
          deck: [haven, blue, gur, red, chains],
          ...(groundController === "player-one" ? { clashground: [amazon] } : {}),
        },
        playerTwo: groundController === "player-two" ? { clashground: [amazon] } : {},
      });
      g.playerTwo.endTurn();
      expect(g.state.pendingChoices).toHaveLength(1);
      answer(g, chaos.name);
      expect(g.state.pendingChoices).toHaveLength(1);
      expect(g.state.pendingChoices[0]?.prompt).toBe(
        "Put one card diminished this way into your hand",
      );
      answer(g, haven.name);
      expect(g.playerOne.health()).toBe(19);
      expect(g.playerOne.handCount()).toBe(2);
      answer(g, chaos.name);
      expect(g.state.pendingChoices).toHaveLength(1);
      expect(g.state.pendingChoices[0]?.prompt).toBe(
        "Put one card diminished this way into your hand",
      );
      answer(g, gur.name);
      expect(g.playerOne.health()).toBe(18);
      expect(g.state.drawnThisTurn["player-one"]).toBe(0);
      expect(g.playerOne.handCount()).toBe(3);
      const discard = g.state.pendingChoices[0];
      if (discard?.kind !== "target") throw Error("Expected Amazon's discard after both draws");
      expect(discard.playerId).toBe("player-one");
      expect(discard.sourceId).toBe(
        g.asPlayer(groundController).at(amazon, "clashground").instanceId,
      );
      expect(discard.candidates).toEqual(
        expect.arrayContaining([
          g.playerOne.at(haven, "hand").instanceId,
          g.playerOne.at(gur, "hand").instanceId,
          g.playerOne.at(kick, "hand").instanceId,
        ]),
      );
      g.run({
        type: "resolveChoice",
        playerId: discard.playerId,
        choiceId: discard.id,
        optionId: g.playerOne.at(gur, "hand").instanceId,
      });
      expect(g.playerOne.handCount()).toBe(2);
      expect(g.playerOne.at(gur, "oblivion").zone).toBe("oblivion");
      expect(g.playerOne.at(chains, "deck").zone).toBe("deck");
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
    },
  );
  it("two Amazons discard in sequence from the completed replacement draws, starting with an empty hand", () => {
    const amazon = card("Amazon Rainforest");
    const g = Spec.fromFixture({
      activePlayer: "player-two",
      playerOne: {
        accessory: [chaos],
        clashground: [amazon],
        health: 20,
        deck: [haven, blue, gur, red, bloodlust, kick, chains],
      },
      playerTwo: { clashground: [amazon] },
    });
    g.playerTwo.endTurn();
    for (const picked of [haven, gur, bloodlust]) {
      answer(g, chaos.name);
      answer(g, picked.name);
    }
    expect(g.playerOne.health()).toBe(17);
    expect(g.playerOne.handCount()).toBe(3);
    const discardedId = g.playerOne.at(haven, "hand").instanceId;
    for (const picked of [haven, gur]) {
      const discard = g.state.pendingChoices[0];
      if (discard?.kind !== "target") throw Error("Expected the next Amazon discard");
      expect(g.state.pendingChoices).toHaveLength(1);
      expect(discard.candidates).toHaveLength(g.playerOne.handCount());
      if (picked === gur) expect(discard.candidates).not.toContain(discardedId);
      g.run({
        type: "resolveChoice",
        playerId: discard.playerId,
        choiceId: discard.id,
        optionId: g.playerOne.at(picked, "hand").instanceId,
      });
    }
    expect(g.playerOne.at(bloodlust, "hand").zone).toBe("hand");
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.playerOne.at(chains, "deck").zone).toBe("deck");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
  });
  it("Chains banishes itself and schedules an extra turn then resumes alternation", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { accessory: [chains] },
    });
    g.playerOne.activate(chains);
    settle(g);
    expect(g.playerOne.instances(chains).filter((c) => c.zone === "banished")).toHaveLength(1);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.activePlayer).toBe("player-one");
    g.playerOne.pass();
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.activePlayer).toBe("player-two");
  });
  it("Queen discount counts distinct Death names instead of copies", () => {
    const d = card("Death, the Dreadful"),
      e = card("Death, the Endbringer");
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [queen], oblivion: [d, d, e, gur], resource: [gur, gur, gur, gur] },
    });
    const cmd = {
      type: "playCard" as const,
      playerId: "player-one" as const,
      cardId: g.playerOne.hand(queen).instanceId,
    };
    expect(previewResourceCost(g.state, cmd)).toMatchObject({ total: 4, pips: { black: 1 } });
    g.run(cmd);
    settle(g);
    expect(g.playerOne.instances(queen).filter((c) => c.zone === "clash")).toHaveLength(1);
  });
  it("Anzudak reduces a red pip independently for a Trap and a Clashground", () => {
    for (const n of [0, 1, 2]) {
      const g = Spec.fromFixture({
        definitions: [drawTwo, heal, maker],
        playerOne: {
          hand: [dragon],
          accessory: n >= 1 ? [{ card: trap, faceDown: true }] : [],
          clashground: n >= 2 ? [modern] : [],
          resource: [red, red, red, red, red, red],
        },
      });
      expect(
        previewResourceCost(g.state, {
          type: "playCard",
          playerId: "player-one",
          cardId: g.playerOne.hand(dragon).instanceId,
        }),
      ).toMatchObject({ total: 6 - n, pips: { red: 3 - n } });
    }
  });
  it("Consuming Fire Wrath bottoms Anzudak and sends a second Accessory", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [fire, dragon], resource: [red, red], deck: [gur] },
      playerTwo: { accessory: [chaos, kick] },
    });
    g.playerOne.playAndResolve(fire, chaos);
    answer(g, "Anzudak");
    settle(g);
    expect(g.playerTwo.instances(chaos).filter((c) => c.zone === "oblivion")).toHaveLength(1);
    expect(g.playerTwo.instances(kick).filter((c) => c.zone === "oblivion")).toHaveLength(1);
    expect(g.state.deckOrder["player-one"].at(-1)).toBe(g.playerOne.at(dragon, "deck").instanceId);
  });
  it("Danger returns a revealed Trap and makes its owner discard", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [danger], resource: [blue] },
      playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }], hand: [gur] },
    });
    const c = g.playerTwo.at(trap, "accessory");
    g.playerOne.playAndResolve(danger, c);
    const choice = g.state.pendingChoices[0]!;
    g.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: g.playerTwo.at(gur, "hand").instanceId,
    });
    settle(g);
    expect(g.zone(c)).toBe("hand");
    expect(g.playerTwo.instances(gur).filter((c) => c.zone === "oblivion")).toHaveLength(1);
  });
  it("Danger sends revealed Ambush without an extra discard", () => {
    const a = allCards().find((c) => c.cardType === "clash" && c.keywords?.includes("ambush"))!;
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [danger], resource: [blue] },
      playerTwo: { accessory: [{ card: a, faceDown: true, setOnTurn: 1 }], hand: [gur] },
    });
    const c = g.playerTwo.at(a, "accessory");
    g.playerOne.playAndResolve(danger, c);
    settle(g);
    expect(g.zone(c)).toBe("oblivion");
    expect(g.playerTwo.instances(gur).filter((c) => c.zone === "hand")).toHaveLength(1);
  });
  it("Endless declares four targets and returns them to each owner's deck", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [endless, endless], resource: 4, oblivion: [gur, blue] },
      playerTwo: { oblivion: [haven, red] },
    });
    const ids = [
      ...g.playerOne.instances(gur).filter((c) => c.zone === "oblivion"),
      ...g.playerOne.instances(blue).filter((c) => c.zone === "oblivion"),
      ...g.playerTwo.instances(haven).filter((c) => c.zone === "oblivion"),
      ...g.playerTwo.instances(red).filter((c) => c.zone === "oblivion"),
    ].map((c) => c.instanceId);
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.instances(endless).filter((c) => c.zone === "hand")[0]!.instanceId,
      targetId: ids[0],
      targetIds: ids.slice(1),
    });
    settle(g);
    for (const id of ids) expect(g.zone(g.state.cards[id])).toBe("deck");
    expect(
      g.playerOne.playFail(g.playerOne.instances(endless).filter((c) => c.zone === "hand")[0]!),
    ).toContain("only play one");
  });
  it("Manifest pays all four diminished cards and waives the resource cost", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: {
        hand: [endless],
        deck: [gur, gur, gur, gur, haven],
        oblivion: [blue, blue, blue, blue],
      },
    });
    const ids = g.playerOne
      .instances(blue)
      .filter((c) => c.zone === "oblivion")
      .map((c) => c.instanceId);
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.hand(endless).instanceId,
      targetId: ids[0],
      targetIds: ids.slice(1),
      manifest: true,
    });
    settle(g);
    expect(g.playerOne.instances(gur).filter((c) => c.zone === "oblivion")).toHaveLength(4);
    expect(g.state.manifestedThisTurn["player-one"]).toBe(true);
  });
  it("Manifest rejects a short deck without consuming the Action or cards", () => {
    const g = Spec.fromFixture({
      definitions: [drawTwo, heal, maker],
      playerOne: { hand: [endless], deck: [gur, gur, gur], oblivion: [blue, blue, blue, blue] },
    });
    const ids = g.playerOne
      .instances(blue)
      .filter((c) => c.zone === "oblivion")
      .map((c) => c.instanceId);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.hand(endless).instanceId,
        targetId: ids[0],
        targetIds: ids.slice(1),
        manifest: true,
      }),
    ).toContain("full payment");
    expect(g.playerOne.instances(gur).filter((c) => c.zone === "deck")).toHaveLength(3);
    expect(g.playerOne.instances(endless).filter((c) => c.zone === "hand")).toHaveLength(1);
  });
});

it("Kilimanjaro retains all three threshold triggers when the healing trigger raises health above 15", () => {
  const ally = card("Kilimanjaro, Harnessing Power");
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: {
      contender: kili,
      health: 15,
      clash: [ally],
      oblivion: Array(20).fill(gur),
      deck: [blue, haven],
    },
  });
  g.playerTwo.endTurn();
  settle(g, true);
  expect(g.playerOne.health()).toBe(16);
  expect(g.playerOne.instances(blue).filter((c) => c.zone === "hand")).toHaveLength(1);
  expect(effectiveAttack(g.state, g.playerOne.at(ally, "clash").instanceId)).toBe(4);
  expect(effectiveDefense(g.state, g.playerOne.at(ally, "clash").instanceId)).toBe(4);
});
it("Kilimanjaro attack only grants power when the card actually discarded is a Clash", () => {
  for (const chosen of [gur, blue]) {
    const g = Spec.fromFixture({
      playerOne: { contender: kili, hand: [blue], deck: [gur, haven] },
    });
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    for (let n = 0; n < 30; n++) {
      const c = g.state.pendingChoices[0];
      if (c?.kind === "target" && c.discard) {
        g.run({
          type: "resolveChoice",
          playerId: c.playerId,
          choiceId: c.id,
          optionId: g.playerOne.at(chosen, "hand").instanceId,
        });
        break;
      }
      if (c?.kind === "option")
        g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "yes" });
      else if (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).pass();
      else throw Error("Expected discard choice");
    }
    settle(g);
    expect(effectiveAttack(g.state, g.playerOne.contender().instanceId)).toBe(
      chosen === gur ? 2 : 1,
    );
  }
});
it("Cleansing Whirlwind Kick pays engagement and suppresses an attacking Clash until turn end", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { accessory: [kick] },
    playerTwo: { clash: [gur] },
  });
  g.playerTwo.attack(gur, g.playerOne.contender());
  g.playerOne.activate(kick, 0, gur);
  settle(g);
  expect(g.ready(g.playerOne.at(kick, "accessory"))).toBe(false);
  expect(hasKeyword(g.state, g.playerTwo.at(gur, "clash").instanceId, "ambush")).toBe(false);
});
it("Valen Quick Action trigger pays an engage cost and grants Daunting below 12 health", () => {
  const quick = action({
    id: "s3-quick",
    name: "Quick fixture",
    colors: [],
    subtype: "quick",
    cost: { total: 0 },
    counterTags: ["counter-play"],
    effects: [],
  });
  const g = Spec.fromFixture({
    definitions: [quick],
    activePlayer: "player-two",
    playerOne: { contender: valen, health: 12, clash: [haven], hand: [quick] },
    playerTwo: { hand: [gur], resource: [gur] },
  });
  g.playerTwo.play(gur);
  g.playerOne.respond(quick);
  settle(g);
  expect(g.ready(g.playerOne.contender())).toBe(false);
  expect(hasKeyword(g.state, g.playerOne.at(haven, "clash").instanceId, "daunting")).toBe(true);
});
it("unattached Gauntlets does not increase token creation even with the Portal open", () => {
  const g = Spec.fromFixture({
    definitions: [maker],
    portalOpen: true,
    playerOne: { contender: war, accessory: [gauntlets], hand: [maker] },
  });
  g.playerOne.playAndResolve(maker);
  settle(g);
  expect(tokens(g)).toHaveLength(2);
});
it("Gauntlets discounts its red attach cost for War Minions already controlled", () => {
  const g = Spec.fromFixture({
    definitions: [maker],
    playerOne: { contender: war, accessory: [gauntlets], hand: [maker] },
  });
  g.playerOne.playAndResolve(maker);
  settle(g);
  g.playerOne.attach(gauntlets, g.playerOne.contender());
  settle(g);
  expect(g.playerOne.at(gauntlets, "accessory").attachedTo).toBe(
    g.playerOne.contender().instanceId,
  );
});
it("Gauntlets permits a Javelin as the extra attachment and rejects an unrelated additional weapon", () => {
  const javelin = card("Force Javelin"),
    other = card("Clarity's 1911");
  const g = Spec.fromFixture({
    playerOne: {
      contender: war,
      accessory: [gauntlets, javelin, other],
      resource: [red, red, red, red, red, red, red, red],
    },
  });
  g.playerOne.attach(gauntlets, g.playerOne.contender());
  settle(g);
  g.playerOne.attach(javelin, g.playerOne.contender());
  settle(g);
  expect(g.playerOne.at(javelin, "accessory").attachedTo).toBe(g.playerOne.contender().instanceId);
  expect(g.playerOne.attachFail(other, g.playerOne.contender())).toBeTruthy();
});
it("Beginning can send one Clash and one Accessory and avoids the health penalty only if both move", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { clashground: [beginning] },
    playerTwo: { clash: [gur], accessory: [chaos] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerTwo.instances(gur).filter((c) => c.zone === "oblivion")).toHaveLength(1);
  expect(g.playerTwo.instances(chaos).filter((c) => c.zone === "oblivion")).toHaveLength(1);
  expect(g.playerOne.health()).toBe(30);
});
it("Beginning reduces colored play pips for War Minions and locks only opposing Clashgrounds", () => {
  const g = Spec.fromFixture({
    definitions: [maker],
    playerOne: { contender: war, hand: [maker, beginning], resource: Array(7).fill(red) },
    playerTwo: { hand: [modern], resource: [red, red] },
  });
  g.playerOne.playAndResolve(maker);
  settle(g);
  const command = {
    type: "playCard" as const,
    playerId: "player-one" as const,
    cardId: g.playerOne.hand(beginning).instanceId,
  };
  expect(previewResourceCost(g.state, command)).toMatchObject({ total: 7, pips: { red: 5 } });
  g.run(command);
  settle(g);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.pass();
  expect(g.playerTwo.playFail(modern)).toContain("prevents you from playing Clashgrounds");
});
it("Anzudak's Wrath reveal queues its optional draw after the resolving Fire effect", () => {
  const g = Spec.fromFixture({
    playerOne: { hand: [fire, dragon], resource: [red, red], deck: [gur] },
    playerTwo: { accessory: [chaos, kick] },
  });
  g.playerOne.playAndResolve(fire, chaos);
  answer(g, "Anzudak");
  settle(g, true);
  expect(g.playerOne.instances(gur).filter((c) => c.zone === "hand")).toHaveLength(1);
  expect(g.playerTwo.instances(kick).filter((c) => c.zone === "oblivion")).toHaveLength(1);
});
it("Bad Omen leaves the ordinary Draw Step free", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { deck: [haven], resource: [gur] },
    playerTwo: { clash: [badOmen] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerOne.instances(haven).filter((c) => c.zone === "hand")).toHaveLength(1);
  expect(ready(g)).toBe(1);
});
it("multiple Chaos copies replace one draw once, with the affected player choosing the copy", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { accessory: [chaos, chaos], health: 20, deck: [haven, blue, gur, red] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerOne.health()).toBe(19);
  expect(g.playerOne.instances(gur).filter((c) => c.zone === "deck")).toHaveLength(1);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});

it("older snapshots without extra-turn and Manifest fields can advance through public commands", () => {
  const g = Spec.fromFixture({});
  Reflect.deleteProperty(g.state, "extraTurns");
  Reflect.deleteProperty(g.state, "manifestedThisTurn");
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.activePlayer).toBe("player-two");
  expect(g.state.extraTurns).toEqual([]);
  expect(g.state.manifestedThisTurn).toEqual({ "player-one": false, "player-two": false });
});

it("Anzudak's two optional red discounts can be declined independently", () => {
  for (const index of [0, 1]) {
    const g = Spec.fromFixture({
      playerOne: {
        hand: [dragon],
        accessory: [{ card: trap, faceDown: true }],
        clashground: [modern],
        resource: Array(6).fill(red),
      },
    });
    const command = {
      type: "playCard" as const,
      playerId: "player-one" as const,
      cardId: g.playerOne.hand(dragon).instanceId,
      declinedConditionalDiscounts: [index],
    };
    expect(previewResourceCost(g.state, command)).toMatchObject({ total: 5, pips: { red: 2 } });
    g.run(command);
    settle(g);
    expect(ready(g)).toBe(1);
  }
});
