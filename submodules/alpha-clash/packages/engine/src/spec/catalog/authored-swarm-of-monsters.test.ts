import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac3-020");
const hero: AcContenderCard = {
  id: "swarm-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  affiliation: "discarded",
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "swarm-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const incoming: AcClashCard = {
  ...body,
  id: "swarm-incoming",
  name: "Incoming",
  abilities: [
    {
      kind: "triggered",
      text: "Enter: gain three health",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
    {
      kind: "triggered",
      text: "Defeat: gain four health",
      trigger: { event: "defeated" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
    },
  ],
};
const discarded: AcClashCard = {
  ...body,
  id: "swarm-discarded",
  name: "Discarded",
  affiliation: "discarded",
};
const resource: AcActionCard = {
  id: "swarm-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "swarm-buff",
  name: "Buff",
  subtype: "clash-buff",
  cost: { total: 1 },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
      },
      attack: 1,
      defense: 1,
      duration: "endOfClash",
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "swarm-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const control: AcActionCard = {
  ...negate,
  id: "swarm-control",
  name: "Control",
  effects: [
    {
      type: "takeControl",
      target: {
        type: "card",
        controller: "opponent",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
      },
    },
  ],
};
function game(
  open = true,
  eligibility: "hero" | "clash" | "resource" | "oblivion" | "none" = "hero",
  irrefutable = false,
  resources = 4,
) {
  const h: AcContenderCard = {
    ...hero,
    affiliation: eligibility === "hero" ? "discarded" : undefined,
  };
  const entry: AcClashCard = { ...incoming, keywords: irrefutable ? ["irrefutable"] : [] };
  return Spec.fromFixture({
    turnNumber: 2,
    portalOpen: open,
    definitions: [h, body, entry, discarded, resource, buff, negate, control],
    playerOne: {
      contender: h,
      health: 20,
      clash: [body],
      hand: [entry, resource, buff, negate, control],
      resource: [resource, resource, resource],
    },
    playerTwo: {
      contender: h,
      health: 20,
      clash: eligibility === "clash" ? [body, discarded] : [body],
      resource: [
        ...Array.from({ length: resources }, () => resource),
        ...(eligibility === "resource" ? [discarded] : []),
      ],
      oblivion: eligibility === "oblivion" ? [discarded] : [],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      hand: [entry, buff],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec) {
  const card = g.playerOne.play(incoming);
  g.playerTwo.respond(trap);
  return card;
}
function toBuff(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
it.each(["hero", "clash"] as const)(
  "Swarm sends the incoming card instead of entry with a Discarded %s",
  (eligibility) => {
    const g = game(true, eligibility);
    const card = respond(g);
    settle(g);
    expect(g.zone(card)).toBe("oblivion");
    expect(g.playerOne.health()).toBe(20);
    expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(1);
    expect(
      g.state.moveLog.some((e) => e.public && e.message.includes("is sent to Oblivion instead")),
    ).toBe(true);
  },
);
it("Swarm's open Portal restriction blocks only the opponent's Clash Buff before payment", () => {
  const g = game();
  respond(g);
  settle(g);
  toBuff(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(buff, g.playerOne.at(body, "clash"))).toContain(
    "prevents playing Clash Buffs",
  );
  expect(g.state).toEqual(before);
  g.playerOne.passRound();
  g.playerTwo.play(buff, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.atk(body)).toBe(3);
});
it("Swarm still sends with a closed Portal but allows the opponent's Buff", () => {
  const g = game(false);
  const card = respond(g);
  settle(g);
  expect(g.zone(card)).toBe("oblivion");
  toBuff(g);
  g.playerOne.play(buff, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.atk(body)).toBe(3);
});
it("Irrefutable enters and triggers Enter while the Portal buff restriction still applies", () => {
  const g = game(true, "hero", true);
  const card = respond(g);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.playerOne.health()).toBe(23);
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(0);
  toBuff(g);
  expect(g.playerOne.playFail(buff, g.playerOne.at(body, "clash"))).toContain(
    "prevents playing Clash Buffs",
  );
});
it("Negating Swarm cancels both replacement and restriction", () => {
  const g = game();
  const card = respond(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.playerOne.health()).toBe(23);
  toBuff(g);
  g.playerOne.play(buff, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.atk(body)).toBe(3);
});
it.each(["resource", "oblivion", "none"] as const)(
  "Discarded eligibility excludes %s cards and fails before payment",
  (eligibility) => {
    const g = game(true, eligibility);
    g.playerOne.play(incoming);
    const before = structuredClone(g.state);
    g.playerTwo.respondFail(trap);
    expect(g.state).toEqual(before);
  },
);
it("Swarm cannot answer a non-Clash play", () => {
  const g = game();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap);
  expect(g.state).toEqual(before);
});
it("Swarm cannot answer its controller's own Clash play", () => {
  const g = game();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.play(incoming);
  g.playerOne.passRound();
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap);
  expect(g.state).toEqual(before);
});
it("Insufficient payment leaves Swarm set and the incoming play intact", () => {
  const g = game(true, "hero", false, 2);
  g.playerOne.play(incoming);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap);
  expect(g.state).toEqual(before);
});
it("Removing the qualifying Discarded card after activation does not cancel Swarm", () => {
  const g = game(true, "clash");
  const card = respond(g);
  g.playerOne.respond(control, g.playerTwo.at(discarded, "clash"));
  settle(g);
  expect(g.zone(card)).toBe("oblivion");
  expect(g.playerOne.at(discarded, "clash").controller).toBe("player-one");
});
it("Swarm replacement and player restriction survive saved-state copies and expire", () => {
  const g = game();
  const card = respond(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.zone(card)).toBe("oblivion");
  expect(g.zone(card)).toBe("standby");
  const resolved = Spec.fromState(structuredClone(copy.state));
  toBuff(resolved);
  expect(resolved.playerOne.playFail(buff, resolved.playerOne.at(body, "clash"))).toContain(
    "prevents playing Clash Buffs",
  );
  for (let n = 0; resolved.state.clash && n < 20; n++) {
    const clash = resolved.state.clash;
    if (resolved.state.responseWindow)
      resolved.asPlayer(resolved.state.responseWindow.openFor).passRound();
    else
      resolved
        .asPlayer(
          clash.step === "attackerBuff" ||
            (clash.step === "beforeDamage" && !clash.attackerPassedBeforeDamage)
            ? "player-one"
            : "player-two",
        )
        .passRound();
  }
  expect(resolved.state.clash).toBeNull();
  resolved.playerOne.endTurn();
  resolved.playerTwo.passRound();
  expect(resolved.playerOne.contender().temporaryMods.some((m) => m.preventClashBuffs)).toBe(false);
  resolved.playerTwo.endTurn();
  resolved.playerOne.passRound();
  toBuff(resolved);
  resolved.playerOne.play(buff, resolved.playerOne.at(body, "clash"));
  settle(resolved);
  expect(resolved.playerOne.atk(body)).toBe(3);
});
it("The armed entry replacement remains on the original Standby play in a saved copy", () => {
  const g = game();
  const card = respond(g);
  g.playerOne.passRound();
  expect(g.zone(card)).toBe("standby");
  expect(
    g.state.standby.find((item) => item.cardId === card.instanceId)?.sendInsteadOfEntering,
  ).toBe(true);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.zone(card)).toBe("oblivion");
  expect(copy.playerOne.health()).toBe(20);
  expect(g.zone(card)).toBe("standby");
});
