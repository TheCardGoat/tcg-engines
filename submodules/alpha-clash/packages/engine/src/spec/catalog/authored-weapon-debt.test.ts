import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const cao = getCard("ac-ac3-064"),
  moxie = getCard("ac-ac3-012"),
  talisman = getCard("ac-ac3-018"),
  vest = getCard("ac-ac3-023");
const body: AcClashCard = {
  id: "weapon-debt-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const second: AcClashCard = { ...body, id: "weapon-debt-second", name: "Second" };
const newcomer: AcClashCard = { ...body, id: "weapon-debt-newcomer", name: "Newcomer" };
const hero: AcContenderCard = {
  id: "weapon-debt-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black"],
  affiliation: "rogue",
  attack: 1,
  defense: 0,
  health: 30,
};
const resource: AcActionCard = {
  id: "weapon-debt-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black", "white", "green"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "weapon-debt-buff",
  name: "Buff",
  subtype: "clash-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "contenderOrClash", controller: "friendly", chosen: true },
      attack: 1,
      defense: 1,
      duration: "endOfClash",
    },
  ],
};
const weapon: AcAccessoryCard = {
  id: "weapon-debt-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const w2: AcAccessoryCard = { ...weapon, id: "weapon-debt-w2", name: "Weapon Two" };
const w3: AcAccessoryCard = { ...weapon, id: "weapon-debt-w3", name: "Weapon Three" };
const w4: AcAccessoryCard = { ...weapon, id: "weapon-debt-w4", name: "Weapon Four" };
const black: AcAccessoryCard = {
  ...weapon,
  id: "weapon-debt-black",
  name: "Black Weapon",
  attachCost: { black: 2 },
};
const costly: AcAccessoryCard = {
  ...black,
  id: "weapon-debt-costly",
  name: "Costly",
  attachCost: { black: 3 },
};
const contenderWeapon: AcAccessoryCard = {
  ...black,
  id: "weapon-debt-contender",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const free: AcActionCard = {
  ...resource,
  id: "weapon-debt-free",
  name: "Free Attach",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["accessory"],
        controller: "friendly",
        chosen: true,
      },
      host: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        nameIncludes: "Moxie",
      },
    },
  ],
};
const suppress: AcActionCard = {
  ...resource,
  id: "weapon-debt-suppress",
  name: "Suppress",
  effects: [
    { type: "suppressAbilities", target: { type: "card", zones: ["clash"], chosen: true } },
  ],
};
function settle(game: Spec) {
  for (let i = 0; i < 20 && game.state.responseWindow && !game.state.pendingChoices.length; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(game);
}
function weapons(host = cao) {
  return Spec.fromFixture({
    definitions: [
      weapon,
      w2,
      w3,
      w4,
      black,
      costly,
      contenderWeapon,
      body,
      resource,
      hero,
      free,
      suppress,
    ],
    playerOne: {
      contender: hero,
      clash: [host],
      accessory: [weapon, w2, w3, w4, black, costly, contenderWeapon],
      hand: [free, suppress],
      resource: [resource],
      deck: [resource, resource, resource],
    },
    playerTwo: { deck: [resource, resource, resource] },
  });
}
it("Cao Ling can attach two Weapons, gains Superspeed, and rejects a third", () => {
  const game = weapons();
  game.playerOne.attach(weapon, cao);
  expect(effectiveKeywords(game.state, game.playerOne.at(cao, "clash").instanceId)).not.toContain(
    "superspeed",
  );
  game.playerOne.attach(w2, cao);
  expect(effectiveKeywords(game.state, game.playerOne.at(cao, "clash").instanceId)).toContain(
    "superspeed",
  );
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(w3, cao)).toContain("already");
  expect(game.state).toEqual(before);
  game.playerOne.detach(w2);
  expect(effectiveKeywords(game.state, game.playerOne.at(cao, "clash").instanceId)).not.toContain(
    "superspeed",
  );
});
it("Suppressing Cao Ling removes the permission to attach a second Weapon", () => {
  const game = weapons();
  game.playerOne.attach(weapon, cao);
  game.playerOne.playAndResolve(suppress, game.playerOne.at(cao, "clash"));
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(w2, cao)).toContain("already");
  expect(game.state).toEqual(before);
});
it("Effect-based attachments use Moxie's unlimited Weapon limit", () => {
  const game = weapons(moxie);
  game.playerOne.attach(weapon, moxie);
  game.playerOne.attach(w2, moxie);
  game.playerOne.attach(w3, moxie);
  game.playerOne.playAndResolve(free, game.playerOne.at(w4, "accessory"));
  expect(game.playerOne.at(w4, "clash").attachedTo).toBe(
    game.playerOne.at(moxie, "clash").instanceId,
  );
});
it("The ordinary one-Weapon limit still applies", () => {
  const game = weapons(body);
  game.playerOne.attach(weapon, body);
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(w2, body)).toContain("already");
  expect(game.state).toEqual(before);
});
it.each([0, 1, 2, 3, 4])(
  "Moxie's Attack offers the draw only with at least three Weapons: %s",
  (count) => {
    const game = weapons(moxie);
    for (const card of [weapon, w2, w3, w4].slice(0, count)) game.playerOne.attach(card, moxie);
    const before = game.playerOne.handCount();
    game.playerOne.attack(moxie, game.playerTwo.contender());
    if (count >= 3) {
      answer(game, "yes");
      expect(game.playerOne.handCount()).toBe(before + 1);
    } else {
      expect(game.state.pendingChoices).toHaveLength(0);
      expect(game.playerOne.handCount()).toBe(before);
    }
  },
);
function discountGame(accept = true) {
  const game = weapons(moxie);
  game.playerOne.attack(moxie, game.playerTwo.contender());
  game.clashToDamage();
  answer(game, accept ? "yes" : "no");
  if (game.state.clash) game.clashToDamage();
  return game;
}
it("Moxie's damage trigger reduces the next Weapon's BB attach cost by B", () => {
  const game = discountGame();
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(costly, moxie)).toBeTruthy();
  expect(game.state).toEqual(before);
  game.playerOne.attach(black, moxie);
  expect(game.playerOne.at(resource, "resource").ready).toBe(false);
  expect(game.state.nextAttachReduction[game.playerOne.playerId]).toBeUndefined();
});
it("The next-Weapon discount also applies to a Contender Weapon", () => {
  const game = discountGame();
  game.playerOne.attach(contenderWeapon, game.playerOne.contender());
  expect(game.playerOne.at(resource, "resource").ready).toBe(false);
  expect(game.state.nextAttachReduction[game.playerOne.playerId]).toBeUndefined();
});
it("Declining Moxie's damage trigger grants no discount", () => {
  const game = discountGame(false);
  expect(game.playerOne.attachFail(black, moxie)).toBeTruthy();
});
it("A free attachment consumes the next-Weapon discount", () => {
  const game = discountGame();
  game.playerOne.playAndResolve(free, game.playerOne.at(black, "accessory"));
  expect(game.playerOne.at(black, "clash").attachedTo).toBe(
    game.playerOne.at(moxie, "clash").instanceId,
  );
  expect(game.state.nextAttachReduction[game.playerOne.playerId]).toBeUndefined();
  expect(game.playerOne.at(resource, "resource").ready).toBe(true);
});
it("An unused next-attach discount expires when the turn ends", () => {
  const game = discountGame();
  game.playerOne.endTurn();
  expect(game.state.nextAttachReduction[game.playerOne.playerId]).toBeUndefined();
});
it("A copied state retains Moxie's next-attach discount", () => {
  const game = discountGame();
  const copy = Spec.fromState(structuredClone(game.state));
  game.playerOne.attach(black, moxie);
  copy.playerOne.attach(black, moxie);
  expect(copy.state).toEqual(game.state);
});
it("Tactical Vest gives defense while attached and detaches only at its controller's turn start", () => {
  const game = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: {
      contender: hero,
      accessory: [vest],
      resource: [resource],
      deck: [resource, resource],
    },
    playerTwo: { deck: [resource, resource] },
  });
  expect(game.playerOne.dfn(vest)).toBe(0);
  game.playerOne.attach(vest, game.playerOne.contender());
  expect(game.playerOne.dfn(game.playerOne.contender())).toBe(1);
  game.playerOne.endTurn();
  expect(game.playerOne.dfn(game.playerOne.contender())).toBe(1);
  game.playerTwo.passRound();
  game.playerTwo.endTurn();
  expect(game.playerOne.at(vest, "accessory").attachedTo).toBeUndefined();
  expect(game.playerOne.dfn(game.playerOne.contender())).toBe(0);
  expect(game.playerOne.dfn(vest)).toBe(0);
});
it("Tactical Vest rejects a Contender without the allowed affiliation", () => {
  const wrong: AcContenderCard = { ...hero, id: "weapon-debt-wrong", affiliation: "harbinger" };
  const game = Spec.fromFixture({
    definitions: [wrong, resource],
    playerOne: { contender: wrong, accessory: [vest], resource: [resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(vest, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
function talismanGame() {
  return Spec.fromFixture({
    definitions: [resource, body, second, newcomer, buff],
    playerOne: {
      clash: [body, second],
      hand: [talisman, newcomer, resource, buff],
      resource: Array.from({ length: 8 }, () => resource),
      deck: [resource],
    },
    playerTwo: { clash: [body], hand: [buff], resource: [resource], deck: [resource] },
  });
}
it("Shadowforged Talisman's Enter buffs every friendly Clash card without a chosen target", () => {
  const game = talismanGame();
  game.playerOne.playAndResolve(talisman);
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.atk(second)).toBe(3);
  expect(game.playerTwo.atk(body)).toBe(2);
  game.playerOne.playAndResolve(newcomer);
  expect(game.playerOne.atk(newcomer)).toBe(2);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(2);
});
it("The Talisman blocks both players' Clash Buffs but permits Basic Actions", () => {
  const game = talismanGame();
  game.playerOne.playAndResolve(talisman);
  game.playerOne.playAndResolve(resource);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(buff, game.playerOne.at(body, "clash"))).toContain("prevents");
  expect(game.state).toEqual(before);
  game.playerOne.passRound();
  const beforeDefender = structuredClone(game.state);
  expect(game.playerTwo.playFail(buff, game.playerTwo.at(body, "clash"))).toContain("prevents");
  expect(game.state).toEqual(beforeDefender);
});
it("Removing the Talisman allows Clash Buffs again", () => {
  const bounce: AcActionCard = {
    ...resource,
    id: "weapon-debt-talisman-bounce",
    name: "Bounce",
    effects: [
      { type: "returnToHand", target: { type: "card", zones: ["accessory"], chosen: true } },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, body, buff, bounce],
    playerOne: {
      clash: [body],
      hand: [talisman, bounce, buff],
      resource: Array.from({ length: 8 }, () => resource),
    },
  });
  game.playerOne.playAndResolve(talisman);
  game.playerOne.playAndResolve(bounce, game.playerOne.at(talisman, "accessory"));
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(buff, game.playerOne.at(body, "clash"));
  expect(game.playerOne.atk(body)).toBe(4);
});
