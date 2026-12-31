import { expect, it } from "vite-plus/test";
import { action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const cadavros = getCard("ac-ac6-170"),
  dreadful = getCard("ac-ac2-009"),
  kili = getCard("ac-ac4-151");
const green = getCard("ac-ac2-025"),
  black = getCard("ac-ac4-008");
const front = contender({
  id: "cadavros-front",
  name: "Front",
  affiliation: "alpha",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
  symbols: [],
  otherFaceId: "cadavros-back",
});
const back = contender({
  ...front,
  id: "cadavros-back",
  name: "Back",
  affiliation: "alpha",
  symbols: ["savior"],
  otherFaceId: front.id,
});
const flipper = clashCard({
  id: "cadavros-flipper",
  name: "Flipper",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "triggered",
      text: "Flip the Contender",
      trigger: { event: "enterPlay" },
      observer: { controller: "friendly", nameIncludes: cadavros.name },
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
  ],
});
const kill = action({
  id: "dreadful-kill",
  name: "Defeat",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const send = action({
  id: "dreadful-send",
  name: "Send",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [front, back, flipper, kill, send];
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it.each(["yes", "no"])(
  "Cadavros allows its Savior draw to be %s after JSON continuation",
  (choice) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: back,
        hand: [cadavros],
        resource: [black, green, green],
        deck: [black],
      },
    });
    g.playerOne.play(cadavros);
    settle(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, choice);
    expect(saved.playerOne.handCount()).toBe(choice === "yes" ? 1 : 0);
    expect(saved.playerOne.atk(cadavros)).toBe(2);
    expect(saved.playerOne.dfn(cadavros)).toBe(3);
  },
);
it("Cadavros does not trigger when its Contender becomes a Savior only after entry", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: front,
      clash: [flipper],
      hand: [cadavros],
      resource: [black, green, green],
      deck: [black],
    },
  });
  g.playerOne.play(cadavros);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.contender().definitionId).toBe(back.id);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Cadavros rechecks Savior after an earlier trigger flips the Contender away", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: back,
      clash: [flipper],
      hand: [cadavros],
      resource: [black, green, green],
      deck: [black],
    },
  });
  g.playerOne.play(cadavros);
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal" || !choice.triggerOrder) throw Error("Expected trigger order");
  const option = choice.options.find((o) => o.label.includes("Flip the Contender"));
  if (!option) throw Error("Missing flip");
  answer(g, option.id);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Cadavros does not draw for a non-Savior Contender", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: front,
      hand: [cadavros],
      resource: [black, green, green],
      deck: [black],
    },
  });
  g.playerOne.play(cadavros);
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([cadavros, kili])(
  "$name's Bound applies to Resource Zone duplicates but permits a different Bound name",
  (card) => {
    const other = card === cadavros ? kili : cadavros;
    const g = Spec.fromFixture({
      phase: { name: "expansion", step: "resource" },
      playerOne: { hand: [card, other], resource: [card] },
    });
    const before = structuredClone(g.state);
    expect(g.playerOne.deployFail(card)).toContain("Bound");
    expect(g.state).toEqual(before);
    g.playerOne.deploy(other);
    expect(g.playerOne.zone(other)).toBe("resource");
  },
);
it.each([cadavros, kili])(
  "$name's Bound permits multiple copies in the Clash Zone after paying its colored cost",
  (card) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: front,
        clash: [card],
        hand: [card],
        resource: card === cadavros ? [black, green, green] : [black, green],
      },
    });
    g.playerOne.play(g.playerOne.at(card, "hand"));
    settle(g);
    expect(g.playerOne.instances(card).filter((c) => c.zone === "clash")).toHaveLength(2);
    expect(g.playerOne.dfn(g.playerOne.instances(card).find((c) => c.zone === "clash")!)).toBe(
      card === cadavros ? 3 : 2,
    );
  },
);
it.each([cadavros, kili, dreadful])(
  "$name rejects a missing black pip without mutation",
  (card) => {
    const g = Spec.fromFixture({ playerOne: { hand: [card], resource: [green, green, green] } });
    const before = structuredClone(g.state);
    expect(g.playerOne.playFail(card)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([false, true])(
  "Dreadful's optional Enter activation toggles an initially %s Portal without another payment",
  (open) => {
    const g = Spec.fromFixture({
      portalOpen: open,
      playerOne: { hand: [dreadful], resource: [black, green] },
    });
    g.playerOne.play(dreadful);
    settle(g);
    answer(g, "yes");
    expect(g.state.portalOpen).toBe(!open);
    expect(
      Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(0);
  },
);
it("Dreadful's Enter activation can be declined", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [dreadful], resource: [black, green] } });
  g.playerOne.play(dreadful);
  settle(g);
  answer(g, "no");
  expect(g.state.portalOpen).toBe(false);
});
it.each(["player-one", "player-two"] as const)(
  "Dreadful declares its %s Defeat target before resolution, then that player loses health and draws",
  (seat) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [dreadful], hand: [kill], deck: [black], health: 15 },
      playerTwo: { deck: [green], health: 15 },
    });
    g.playerOne.play(kill, g.playerOne.at(dreadful, "clash"));
    settle(g);
    const choice = g.state.pendingChoices[0];
    expect(choice).toMatchObject({ kind: "target", triggerTarget: expect.any(Object) });
    expect(g.playerOne.health()).toBe(15);
    expect(g.playerTwo.health()).toBe(15);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, saved.asPlayer(seat).contender().instanceId);
    expect(saved.asPlayer(seat).health()).toBe(13);
    expect(saved.asPlayer(seat).handCount()).toBe(1);
    expect(saved.asPlayer(seat === "player-one" ? "player-two" : "player-one").health()).toBe(15);
    expect(saved.playerOne.zone(dreadful)).toBe("oblivion");
    expect(saved.state.pendingChoices).toHaveLength(0);
  },
);
it("Dreadful does not fire Defeat when simply sent to Oblivion", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [dreadful], hand: [send], deck: [black] },
  });
  g.playerOne.play(send, g.playerOne.at(dreadful, "clash"));
  settle(g);
  expect(g.playerOne.zone(dreadful)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Dreadful's Contender target rejects opposing Safeguard without losing health or drawing", () => {
  const guarded = contender({
    ...front,
    id: "dreadful-guarded",
    name: "Guarded",
    affiliation: "alpha",
    otherFaceId: undefined,
    abilities: [
      {
        kind: "static",
        text: "Safeguard",
        grantKeyword: { keyword: "safeguard", target: { type: "self" } },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, guarded],
    playerOne: { clash: [dreadful], hand: [kill], deck: [black] },
    playerTwo: { contender: guarded, deck: [green] },
  });
  g.playerOne.play(kill, g.playerOne.at(dreadful, "clash"));
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "target") throw Error("Expected target");
  expect(choice.candidates).not.toContain(g.playerTwo.contender().instanceId);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: g.playerTwo.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});

const gur = getCard("ac-ac3-007");
const incoming = clashCard({
  id: "gur-incoming",
  name: "Incoming Clash",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
});
it("Gur's Counter-Play uses its open-Portal condition without charging its normal play cost", () => {
  const g = Spec.fromFixture({
    definitions: [incoming],
    turnNumber: 3,
    portalOpen: true,
    playerOne: { hand: [incoming] },
    playerTwo: { accessory: [{ card: gur, faceDown: true, setOnTurn: 1 }] },
  });
  const id = g.playerTwo.at(gur, "accessory").instanceId;
  g.playerOne.play(incoming);
  g.playerTwo.respond(gur);
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  expect(saved.state.cards[id].zone).toBe("clash");
  expect(saved.state.cards[id].faceDown).toBe(false);
  expect(saved.state.cards[id].ready).toBe(true);
  expect(saved.playerTwo.atk(gur)).toBe(2);
  expect(saved.playerTwo.dfn(gur)).toBe(1);
});
it.each(["closed", "just-set", "hand", "attack"])(
  "Gur rejects an invalid Ambush activation: %s",
  (reason) => {
    const g = Spec.fromFixture({
      definitions: [incoming],
      turnNumber: 3,
      portalOpen: reason !== "closed",
      playerOne: { hand: [incoming], clash: [incoming] },
      playerTwo: {
        ...(reason === "hand"
          ? { hand: [gur] }
          : {
              accessory: [{ card: gur, faceDown: true, setOnTurn: reason === "just-set" ? 3 : 1 }],
            }),
        resource: [black],
      },
    });
    if (reason === "attack") g.playerOne.attack(incoming, g.playerTwo.contender());
    else g.playerOne.play(incoming);
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(gur)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Gur sets face down for free but normal hand play still requires its black resource", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [gur, gur] } });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(g.playerOne.instances(gur)[0])).toBeTruthy();
  expect(g.state).toEqual(before);
  g.playerOne.set(g.playerOne.instances(gur)[0]);
  expect(g.playerOne.at(gur, "accessory").faceDown).toBe(true);
  expect(g.playerOne.at(gur, "accessory").ready).toBe(true);
  const paid = Spec.fromFixture({ playerOne: { hand: [gur], resource: [black] } });
  paid.playerOne.play(gur);
  settle(paid);
  expect(paid.playerOne.zone(gur)).toBe("clash");
  expect(paid.state.pendingChoices).toHaveLength(0);
});
