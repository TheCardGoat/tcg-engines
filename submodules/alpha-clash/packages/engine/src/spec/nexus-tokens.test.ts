import { expect, it } from "vite-plus/test";
import { action, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import {
  staged,
  green,
  black,
  blue,
  white,
  red,
  select,
  triggers,
  roundTrip,
  spent,
  tokens,
  settle,
  resolve,
} from "./nexus-helpers.ts";

const backup = staged(56),
  assistant = staged(58),
  marcus = staged(49),
  dispatch = staged(50),
  informant = staged(54),
  cloak = staged(71),
  signal = staged(65),
  threat = staged(120),
  mob = staged(121),
  path = staged(27),
  shield = staged(29),
  valen = staged(89);
const goods = (g: Spec, p = "player-one") => tokens(g, "Illicit Goods", p);
const synth = (g: Spec, p = "player-one") => tokens(g, "Synthorian", p);
it.each([true, false])(
  "380.80f counts friendly and opposing Synthoria cards regardless of original tokens (%s)",
  (mixed) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [mob], resource: [blue, blue, blue], clash: mixed ? [hawk] : [] },
      playerTwo: { clash: [threat, hawk] },
    });
    g.playerOne.play(mob);
    triggers(g);
    expect(synth(g)).toHaveLength(mixed ? 0 : 2);
    for (const token of synth(g))
      expect(g.state.definitions[token.definitionId]).toMatchObject({
        cardType: "clash",
        colors: ["green"],
        planet: "Synthoria",
        attack: 0,
        defense: 1,
      });
    expect(g.playerOne.atk(mob)).toBe(mixed ? 5 : 7);
    expect(g.playerOne.dfn(mob)).toBe(mixed ? 5 : 7);
  },
);
it("603.1b creates a Synthorian only once even on a second Weapon attachment", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [threat], accessory: [shield], resource: Array(6).fill(black) },
  });
  expect(effectiveKeywords(g.state, g.playerOne.at(threat, "clash").instanceId)).toContain(
    "interception",
  );
  g.playerOne.attach(shield, threat);
  triggers(g);
  expect(synth(g)).toHaveLength(1);
  g.playerOne.detach(shield);
  g.playerOne.attach(shield, threat);
  triggers(g);
  expect(synth(g)).toHaveLength(1);
});
it.each(["player-one", "player-two"] as const)(
  "Synthorian Signal uses the incoming cost and the declared recipient %s",
  (recipient) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [valen], resource: [white, white] },
      playerTwo: {
        accessory: [{ card: signal, faceDown: true, setOnTurn: 1 }],
        resource: [green, green, green],
      },
    });
    g.playerOne.play(valen);
    g.run({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(signal, "accessory").instanceId,
      targetId: recipient,
    });
    triggers(g);
    expect(synth(g, recipient)).toHaveLength(2);
    expect(synth(g, recipient === "player-one" ? "player-two" : "player-one")).toHaveLength(0);
  },
);
it("380.80g gives each player a two-cost colorless Contraband Relic; only one player spends theirs", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [marcus], resource: [green, green, green, green, red], deck: [hawk] },
  });
  const id = g.playerOne.play(marcus).instanceId;
  triggers(g);
  for (const seat of ["player-one", "player-two"]) {
    const tokens = goods(g, seat);
    expect(tokens).toHaveLength(1);
    expect(g.state.definitions[tokens[0].definitionId]).toMatchObject({
      cardType: "accessory",
      subtype: "relic",
      additionalSubtypes: ["contraband"],
      cost: { total: 2 },
      colors: [],
    });
  }
  expect(effectiveKeywords(g.state, id)).not.toContain("close-combat");
  g.playerOne.activate(goods(g)[0], 0);
  triggers(g);
  expect(goods(g)).toHaveLength(0);
  expect(goods(g, "player-two")).toHaveLength(1);
  expect(g.playerOne.hand(hawk)).toBeDefined();
  expect(effectiveKeywords(g.state, id)).toContain("close-combat");
});
it("takes the new Goods or a different cheap Accessory while preserving ownership", () => {
  for (const card of [path, undefined]) {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [dispatch], resource: [green, green] },
      playerTwo: { accessory: [path] },
    });
    g.playerOne.play(dispatch);
    triggers(g);
    const obj = card ? g.playerTwo.at(card, "accessory") : goods(g, "player-two")[0];
    select(g, card?.name ?? "Illicit Goods");
    expect(g.state.cards[obj.instanceId]).toMatchObject({
      owner: "player-two",
      controller: "player-one",
    });
  }
});
it("the Informant creates Goods using the printed gems before taking the card", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [informant], resource: Array(4).fill(green) },
    playerTwo: { accessory: [shield] },
  });
  g.playerOne.play(informant, g.playerTwo.at(shield, "accessory"));
  triggers(g);
  expect(goods(g, "player-two")).toHaveLength(1);
  expect(g.playerOne.at(shield, "accessory").owner).toBe("player-two");
});
it("Backup grants one free Action only on the token it creates", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [backup], resource: [green, green], deck: [hawk] },
    playerTwo: { accessory: [path] },
  });
  g.playerOne.play(backup);
  triggers(g);
  select(g, "Create Illicit Goods");
  const token = goods(g)[0];
  expect(g.playerOne.activateFail(token, 1)).toMatch(/resources/);
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: token.instanceId,
    abilityIndex: 1,
    useFreeAction: true,
  });
  triggers(g);
  expect(goods(g)).toHaveLength(0);
  expect(g.playerOne.hand(hawk)).toBeDefined();
  expect(spent(g)).toEqual([green.id, green.id]);
});
it("the Assistant watches enemy tokens entering Oblivion before they cease to exist", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [assistant], resource: [green, green, green] },
    playerTwo: { resource: [red] },
  });
  g.playerOne.play(assistant);
  triggers(g);
  expect(goods(g, "player-two")).toHaveLength(1);
  g.playerTwo.turn();
  g.playerTwo.activate(goods(g, "player-two")[0], 0);
  triggers(g);
  expect(goods(g, "player-two")).toHaveLength(0);
  expect(g.playerOne.atk(assistant)).toBe(4);
  expect(g.playerOne.dfn(assistant)).toBe(4);
  g.playerTwo.endTurn();
  expect(g.playerOne.atk(assistant)).toBe(3);
});
it.each(["player-one", "player-two"] as const)(
  "The Cloak Room lets the player choose %s",
  (recipient) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [cloak], resource: [green, green] },
    });
    g.playerOne.play(cloak);
    settle(g);
    resolve(g, recipient);
    expect(goods(g, recipient)).toHaveLength(1);
  },
);
type Card = ReturnType<typeof staged>;
function stock(extra: Card[]) {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [marcus, marcus],
      resource: [...Array(8).fill(green), ...extra],
      deck: [hawk, red, white],
    },
  });
  for (let i = 0; i < 2; i++) {
    g.playerOne.play(marcus);
    triggers(g);
  }
  return g;
}
it("380.80g.1 rejects a reused color explicitly and automatic payment picks a fresh one", () => {
  const g = stock([red, red, blue]);
  g.playerOne.activate(goods(g)[0], 0);
  triggers(g);
  const next = roundTrip(g);
  const same = next.playerOne.instances(red).find((c) => c.zone === "resource" && c.ready);
  if (!same) throw Error("Missing red resource");
  expect(
    next.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: goods(next)[0].instanceId,
      abilityIndex: 0,
      resourcePayment: [{ cardId: same.instanceId, color: "red" }],
    }),
  ).toMatch(/color/);
  next.playerOne.activate(goods(next)[0], 0);
  triggers(next);
  expect(spent(next).slice(-2)).toEqual([red.id, blue.id]);
  expect(next.playerOne.handCount()).toBe(2);
});
it("380.80g.2 uses any two resources, including two of the same color. Its colors count until turn change", () => {
  const g = stock([red, red, red]);
  g.playerOne.activate(goods(g)[0], 1);
  triggers(g);
  expect(g.playerOne.activateFail(goods(g)[0], 0)).toMatch(/color/);
  g.playerTwo.turn();
  g.playerOne.turn();
  g.playerOne.activate(goods(g)[0], 0);
  triggers(g);
  expect(goods(g)).toHaveLength(0);
});
it("380.80g.3 a failed discard keeps the token, but the same Action is spent", () => {
  const g = stock([]);
  g.playerOne.activate(goods(g)[0], 2);
  triggers(g);
  expect(goods(g)).toHaveLength(2);
  expect(g.playerOne.activateFail(goods(g)[0], 2)).toMatch(/already/);
});

it("uses the last controller, not the owner, for an Accessory sent to Oblivion", () => {
  const transfer = action({
    id: "transfer",
    name: "Transfer",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects: [
      {
        type: "takeControl",
        recipient: "opponent",
        target: { type: "card", zones: ["accessory"], chosen: true },
      },
    ],
  });
  const remove = action({
    id: "remove",
    name: "Send",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects: [
      { type: "sendToOblivion", target: { type: "card", zones: ["accessory"], chosen: true } },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, transfer, remove],
    playerOne: { clash: [assistant], accessory: [path], hand: [transfer, remove] },
    playerTwo: { clash: [assistant] },
  });
  const id = g.playerOne.at(path, "accessory").instanceId;
  g.playerOne.play(transfer, g.state.cards[id]);
  triggers(g);
  expect(g.state.cards[id].controller).toBe("player-two");
  g.playerOne.play(remove, g.state.cards[id]);
  triggers(g);
  expect(g.state.cards[id]).toMatchObject({ controller: "player-one", zone: "oblivion" });
  expect(g.playerOne.atk(assistant)).toBe(4);
  expect(g.playerTwo.atk(assistant)).toBe(3);
});
it("380.80g.3 a successful discard spends the token without drawing", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [marcus, hawk], resource: [green, green, green, green] },
  });
  g.playerOne.play(marcus);
  triggers(g);
  g.playerOne.activate(goods(g)[0], 2);
  triggers(g);
  expect(g.playerOne.zone(hawk)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(0);
  expect(goods(g)).toHaveLength(0);
});

const broker = staged(35),
  buff = staged(37),
  take = staged(69);
it("a gift readies one chosen resource once and the Action does not need an empty resource", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      contender: broker,
      resource: [
        { card: green, ready: false },
        { card: blue, ready: false },
      ],
    },
  });
  g.playerOne.activate(broker, 1);
  triggers(g);
  expect(goods(g, "player-two")).toHaveLength(1);
  select(g, blue.name);
  expect(spent(g)).toEqual([green.id]);
  expect(g.playerOne.activateFail(broker, 1)).toMatch(/already/);
});
it("changing the controller of an existing card also readies a resource", () => {
  const giver = staged(10);
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { contender: broker, hand: [giver], resource: [black], deck: [hawk] },
  });
  g.playerOne.play(giver);
  triggers(g);
  expect(g.playerTwo.at(giver, "clash")).toBeDefined();
  select(g, black.name);
  expect(spent(g)).toHaveLength(0);
});
it.each([20, 21])(
  "Lead Broker uses the active health threshold for defense and Counter - Attack (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      activePlayer: "player-two",
      playerOne: { contender: broker, health, deck: [blue] },
      playerTwo: { clash: [valen], accessory: [shield], resource: [black, black], hand: [green] },
    });
    expect(g.playerOne.dfn(broker)).toBe(health === 20 ? 1 : 0);
    g.playerTwo.attach(shield, valen);
    g.playerTwo.attack(valen, g.playerOne.contender());
    if (health === 21) {
      expect(g.playerOne.activateFail(broker, 3, g.playerTwo.at(valen, "clash"))).toBeTruthy();
      return;
    }
    g.playerOne.activate(broker, 3, g.playerTwo.at(valen, "clash"));
    triggers(g);
    expect(g.playerTwo.zone(shield)).toBe("accessory");
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.playerOne.contender().ready).toBe(false);
  },
);
it("Take This returns the pending card and bars both copies for that player only this turn", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [valen, valen], resource: Array(5).fill(white) },
    playerTwo: { hand: [take], resource: [green, green, green] },
  });
  const id = g.playerOne.play(valen).instanceId;
  g.playerTwo.respond(take, g.state.cards[id]);
  triggers(g);
  expect(goods(g)).toHaveLength(1);
  expect(g.playerOne.zone(valen)).toBe("hand");
  expect(g.playerOne.playFail(valen)).toMatch(/name/);
  g.playerTwo.turn();
  g.playerOne.turn();
  g.playerOne.play(valen);
  triggers(g);
  expect(g.playerOne.at(valen, "clash")).toBeDefined();
});
it.each([0, 1])(
  "Less is More applies the declared mode %i and draws after counting the gift",
  (modeIndex) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [buff], resource: [green], clash: [valen], deck: [blue] },
      playerTwo: { accessory: [path] },
    });
    g.playerOne.attack(valen, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    const targetId = g.playerOne.at(valen, "clash").instanceId;
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.hand(buff).instanceId,
      targetId,
      modeIndex,
      targetIds: modeIndex === 0 ? ["player-two"] : [],
    });
    triggers(g);
    expect(g.playerOne.atk(valen)).toBe(modeIndex === 1 ? 4 : 2);
    expect(g.playerOne.dfn(valen)).toBe(modeIndex === 0 ? 3 : 2);
    expect(goods(g, "player-two")).toHaveLength(modeIndex);
    expect(g.playerOne.handCount()).toBe(modeIndex);
  },
);
