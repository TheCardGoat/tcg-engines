import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveKeywords } from "../../state.ts";
const rifle = getCard("ac-ac3-021"),
  club = getCard("ac-ac3-022");
const host: AcClashCard = {
  id: "rifle-host",
  name: "Hunter",
  cardType: "clash",
  affiliation: "alpha-hunter",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const foe: AcClashCard = { ...host, id: "rifle-foe", name: "Foe", affiliation: "alpha" };
const second: AcClashCard = { ...foe, id: "rifle-second", name: "Second" };
const other: AcClashCard = { ...second, id: "rifle-other", name: "Other" };
const safe: AcClashCard = { ...foe, id: "rifle-safe", name: "Safe", keywords: ["safeguard"] };
const fragile: AcClashCard = { ...foe, id: "rifle-fragile", name: "Fragile", defense: 1 };
const resource: AcActionCard = {
  id: "rifle-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const detach: AcActionCard = {
  ...resource,
  id: "rifle-detach",
  name: "Detach",
  effects: [
    {
      type: "detach",
      target: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"], chosen: true },
    },
  ],
};
const krung: AcContenderCard = {
  id: "club-krung",
  name: "Krung, Test",
  cardType: "contender",
  colors: ["black"],
  health: 30,
  attack: 2,
  defense: 0,
};
const rival: AcContenderCard = { ...krung, id: "club-rival", name: "Rival", attack: 0 };
const discarded: AcClashCard = {
  ...host,
  id: "club-discarded",
  name: "Discarded",
  affiliation: "discarded",
};
const ambush: AcClashCard = {
  ...discarded,
  id: "club-ambush",
  name: "Ambush",
  keywords: ["ambush"],
  counterTags: ["counter-attack"],
};
const wrongAmbush: AcClashCard = {
  ...ambush,
  id: "club-wrong",
  name: "Wrong Ambush",
  affiliation: "rogue",
};
const protectedClub: AcAccessoryCard = {
  id: "club-guard",
  name: "Guard",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Weapons cannot be sent",
      moveGuard: {
        target: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"] },
        destinations: ["oblivion"],
      },
    },
  ],
};
function option(game: Spec, label: string) {
  const choice = game.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Expected selection");
  const chosen = choice.options.find((option) => option.label === label);
  if (!chosen) throw new Error(`Missing ${label}`);
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: chosen.id,
  });
}
function labels(game: Spec) {
  const c = game.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected selection");
  return c.options.map((o) => o.label);
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function choose(game: Spec, id: string) {
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).toContain(id);
  answer(game, id);
}
function rifleGame(obstruct = true, attached = true) {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [host, foe, second, other, safe, fragile, resource, detach],
    playerOne: { clash: [foe, second, safe, fragile], deck: [resource] },
    playerTwo: {
      clash: [host, other],
      accessory: [rifle],
      resource: [resource, resource],
      hand: [detach],
      deck: [resource],
    },
  });
  if (attached) game.playerTwo.attach(rifle, host);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(foe, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  game.playerTwo.obstruct(obstruct ? [host] : [other]);
  return game;
}
it("Assault Rifle grants Interception only while attached", () => {
  const game = Spec.fromFixture({
    definitions: [host, resource, detach],
    playerOne: {
      clash: [host],
      accessory: [rifle],
      resource: [resource, resource],
      hand: [detach],
    },
  });
  expect(effectiveKeywords(game.state, game.playerOne.at(host, "clash").instanceId)).not.toContain(
    "interception",
  );
  game.playerOne.attach(rifle, host);
  expect(effectiveKeywords(game.state, game.playerOne.at(host, "clash").instanceId)).toContain(
    "interception",
  );
  game.playerOne.playAndResolve(detach, game.playerOne.at(rifle, "clash"));
  expect(effectiveKeywords(game.state, game.playerOne.at(host, "clash").instanceId)).not.toContain(
    "interception",
  );
});
it("Assault Rifle rejects a host without Alpha Hunter affiliation", () => {
  const game = Spec.fromFixture({
    definitions: [foe, resource],
    playerOne: { clash: [foe], accessory: [rifle], resource: [resource, resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(rifle, foe)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it.each([0, 1, 2, 3])(
  "Assault Rifle permits %s distinct targets and deals exactly one to each",
  (count) => {
    const game = rifleGame();
    const ids = [
      game.playerOne.at(foe, "clash"),
      game.playerOne.at(second, "clash"),
      game.playerTwo.at(host, "clash"),
    ];
    for (const card of ids.slice(0, count)) {
      option(game, game.state.definitions[card.definitionId].name);
      if (game.state.pendingChoices.length)
        expect(labels(game)).not.toContain(game.state.definitions[card.definitionId].name);
    }
    if (count < 3) option(game, "Done");
    for (const [index, card] of ids.entries()) expect(card.phaseDamage).toBe(index < count ? 1 : 0);
    expect(game.playerOne.at(safe, "clash").phaseDamage).toBe(0);
  },
);
it("Assault Rifle excludes opposing Safeguard but allows friendly Safeguard", () => {
  const friendly: AcClashCard = { ...host, keywords: ["safeguard"] };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [friendly, foe, safe, resource],
    playerOne: { clash: [foe, safe], deck: [resource] },
    playerTwo: {
      clash: [friendly],
      accessory: [rifle],
      resource: [resource, resource],
      deck: [resource],
    },
  });
  game.playerTwo.attach(rifle, friendly);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(foe, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  game.playerTwo.obstruct([friendly]);
  expect(labels(game)).not.toContain(safe.name);
  expect(labels(game)).toContain(friendly.name);
  option(game, friendly.name);
  option(game, "Done");
  expect(game.playerTwo.at(friendly, "clash").phaseDamage).toBe(1);
});
it("Assault Rifle does not deal partial damage while targets are still being chosen", () => {
  const game = rifleGame();
  option(game, foe.name);
  expect(game.playerOne.at(foe, "clash").phaseDamage).toBe(0);
  const copy = Spec.fromState(structuredClone(game.state));
  for (const current of [game, copy]) {
    option(current, host.name);
    option(current, "Done");
  }
  expect(copy.state).toEqual(game.state);
});
it("Assault Rifle can defeat a one-defense target with non-clash damage", () => {
  const game = rifleGame();
  option(game, fragile.name);
  option(game, "Done");
  expect(game.playerOne.at(fragile, "oblivion").zone).toBe("oblivion");
});
it("Assault Rifle does not trigger when another host obstructs", () => {
  expect(rifleGame(false).state.pendingChoices).toHaveLength(0);
});
it("An unattached Assault Rifle does not grant an Obstruct trigger", () => {
  expect(rifleGame(true, false).state.pendingChoices).toHaveLength(0);
});
function clubGame(guard = false) {
  return Spec.fromFixture({
    definitions: [krung, rival, discarded, host, ambush, wrongAmbush, resource, protectedClub],
    playerOne: {
      contender: krung,
      clash: [discarded, host],
      accessory: guard ? [club, protectedClub] : [club],
      resource: [resource, resource],
      oblivion: [ambush, wrongAmbush, discarded],
      deck: [resource, resource],
    },
    playerTwo: { contender: rival, clash: [discarded], deck: [resource, resource] },
  });
}
it("Rallying War Club requires Krung and grants its attached attack bonus", () => {
  const game = clubGame();
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  game.playerOne.attach(club, game.playerOne.contender());
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(3);
  const wrong = Spec.fromFixture({
    definitions: [resource, rival],
    playerOne: { contender: rival, accessory: [club], resource: [resource, resource] },
  });
  expect(wrong.playerOne.attachFail(club, wrong.playerOne.contender())).toBeTruthy();
});
it("Sending Rallying War Club on its host's attack grants Torment only to current friendly Discarded Clash cards", () => {
  const game = clubGame();
  game.playerOne.attach(club, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, "yes");
  expect(game.playerOne.at(club, "oblivion").attachedTo).toBeUndefined();
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  expect(effectiveKeywords(game.state, game.playerOne.at(discarded, "clash").instanceId)).toContain(
    "torment",
  );
  expect(effectiveKeywords(game.state, game.playerOne.at(host, "clash").instanceId)).not.toContain(
    "torment",
  );
  expect(
    effectiveKeywords(game.state, game.playerTwo.at(discarded, "clash").instanceId),
  ).not.toContain("torment");
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(
    effectiveKeywords(game.state, game.playerOne.at(discarded, "clash").instanceId),
  ).not.toContain("torment");
});
it("Declining Rallying War Club's send keeps the Weapon and grants no Torment", () => {
  const game = clubGame();
  game.playerOne.attach(club, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, "no");
  expect(game.playerOne.at(club, "accessory").attachedTo).toBe(
    game.playerOne.contender().instanceId,
  );
  expect(
    effectiveKeywords(game.state, game.playerOne.at(discarded, "clash").instanceId),
  ).not.toContain("torment");
});
it("Rallying War Club grants no Torment when its send is prevented", () => {
  const game = clubGame(true);
  game.playerOne.attach(club, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, "yes");
  expect(game.playerOne.at(club, "accessory").attachedTo).toBeDefined();
  expect(
    effectiveKeywords(game.state, game.playerOne.at(discarded, "clash").instanceId),
  ).not.toContain("torment");
});
it("Rallying War Club does not trigger when a different friendly Clash attacks", () => {
  const game = clubGame();
  game.playerOne.attach(club, game.playerOne.contender());
  game.playerOne.attack(host, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
function startClubTurn(attached = true) {
  const game = clubGame();
  if (attached) game.playerOne.attach(club, game.playerOne.contender());
  game.playerOne.endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
  game.playerTwo.passRound();
  game.playerTwo.endTurn();
  return game;
}
it("Rallying War Club sets only a Discarded Ambush Clash directly from Oblivion at its own turn start", () => {
  const game = startClubTurn();
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected start target");
  const id = game.playerOne.at(ambush, "oblivion").instanceId;
  expect(c.candidates).toEqual([id]);
  const handCount = game.playerOne.handCount();
  choose(game, id);
  const card = game.playerOne.at(ambush, "accessory");
  expect(card.faceDown).toBe(true);
  expect(card.ready).toBe(true);
  expect(card.setOnTurn).toBe(game.state.turnNumber);
  expect(game.playerOne.handCount()).toBe(handCount + 1);
  expect(game.playerOne.hand(resource).definitionId).toBe(resource.id);
});
it("An unattached Rallying War Club has no turn-start set effect", () => {
  expect(startClubTurn(false).state.pendingChoices).toHaveLength(0);
});
it("Rallying War Club's Oblivion target choice survives a copied state", () => {
  const game = startClubTurn(),
    copy = Spec.fromState(structuredClone(game.state));
  const id = game.playerOne.at(ambush, "oblivion").instanceId;
  choose(game, id);
  choose(copy, id);
  expect(copy.state).toEqual(game.state);
});
it("Assault Rifle's Interception permits a non-flying host to obstruct Flight", () => {
  const flying: AcClashCard = { ...foe, keywords: ["flight"] };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [host, flying, resource],
    playerOne: { clash: [flying], deck: [resource] },
    playerTwo: {
      clash: [host],
      accessory: [rifle],
      resource: [resource, resource],
      deck: [resource],
    },
  });
  game.playerTwo.attach(rifle, host);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(flying, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  game.playerTwo.obstruct([host]);
  option(game, "Done");
  expect(game.state.clash?.obstructors).toContain(game.playerTwo.at(host, "clash").instanceId);
});
it("Rallying War Club's Torment rejects a single obstructor in a real clash", () => {
  const game = clubGame();
  game.playerOne.attach(club, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, "yes");
  game.clashToDamage();
  game.playerOne.attack(game.playerOne.at(discarded, "clash"), game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  expect(game.playerTwo.obstructFail([discarded])).toContain("Torment");
});
it("An Ambush set by Rallying War Club can answer an attack on the following turn", () => {
  const game = startClubTurn();
  choose(game, game.playerOne.at(ambush, "oblivion").instanceId);
  game.playerOne.passRound();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.attack(discarded, game.playerOne.contender());
  game.playerOne.respond(ambush);
  game.playerTwo.passRound();
  expect(game.playerOne.at(ambush, "clash").faceDown).toBe(false);
});
