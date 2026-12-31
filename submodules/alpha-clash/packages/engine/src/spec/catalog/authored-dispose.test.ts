import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const dispose = getCard("ac-ac6-034");
const black: AcActionCard = {
  id: "dispose-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const drawn = { ...black, id: "dispose-drawn", name: "Drawn" };
const sac: AcClashCard = {
  id: "dispose-sac",
  name: "Sacrifice",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 8,
};
const other: AcClashCard = { ...sac, id: "dispose-other", name: "Other", attack: 6 };
const target: AcClashCard = {
  ...sac,
  id: "dispose-target",
  name: "Target",
  attack: 1,
  defense: 12,
};
const safe: AcClashCard = {
  ...target,
  id: "dispose-safe",
  name: "Safeguard",
  keywords: ["safeguard"],
};
const weapon: AcAccessoryCard = {
  id: "dispose-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [
    {
      kind: "static",
      text: "Attached card +2/+0",
      statMod: { target: { type: "self" }, attack: 2, defense: 0 },
    },
  ],
};
const chosen = { type: "card", zones: ["clash"], chosen: true } as const;
const bounce: AcActionCard = {
  ...black,
  id: "dispose-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const negate: AcActionCard = { ...bounce, id: "dispose-negate", effects: [{ type: "negate" }] };
const pump: AcActionCard = {
  ...bounce,
  id: "dispose-pump",
  effects: [{ type: "modifyStats", target: chosen, attack: 2, defense: 0, duration: "endOfTurn" }],
};
const reduce: AcActionCard = {
  ...pump,
  id: "dispose-reduce",
  subtype: "basic",
  effects: [{ type: "modifyStats", target: chosen, attack: -4, defense: 0, duration: "endOfTurn" }],
};
const protect: AcActionCard = {
  ...black,
  id: "dispose-protect",
  effects: [{ type: "preventSendingToOblivion", target: chosen, duration: "endOfTurn" }],
};
const prevent: AcActionCard = {
  ...black,
  id: "dispose-prevent",
  effects: [
    {
      type: "preventNextDamage",
      target: chosen,
      amount: 20,
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
};
const tokenFactory: AcActionCard = {
  ...black,
  id: "dispose-token-factory",
  effects: [
    {
      type: "createTokens",
      controller: "friendly",
      amount: 1,
      token: { name: "Token Sacrifice", cardType: "clash", colors: [], attack: 5, defense: 1 },
    },
  ],
};
function fixture(source: AcClashCard = sac, count = 1, sources = true) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      black,
      drawn,
      sac,
      other,
      target,
      safe,
      source,
      weapon,
      bounce,
      negate,
      pump,
      reduce,
      protect,
      prevent,
      tokenFactory,
    ],
    playerOne: {
      hand: [dispose, protect, reduce, prevent, tokenFactory],
      clash: sources ? [source, other] : [],
      accessory: [weapon],
      resource: Array.from({ length: count }, () => black),
      deck: [drawn, black],
    },
    playerTwo: { clash: [target, safe], hand: [bounce, negate, pump], deck: [black, black] },
  });
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, def = target) {
  g.playerOne.play(
    dispose,
    g.asPlayer(def === target ? "player-two" : "player-one").at(def, "clash"),
  );
  settle(g);
}
function send(g: Spec, name = "Sacrifice") {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  const option = c.options.find((o) => o.label === name);
  if (!option) throw new Error("Missing selected card");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
function damage(g: Spec) {
  return g.playerTwo.at(target, "clash").phaseDamage;
}
it("uses the printed one-black Basic Action and conditional send/damage/draw", () => {
  expect(dispose).toMatchObject({
    cardType: "action",
    subtype: "basic",
    cost: { total: 1, pips: { black: 1 } },
  });
  expect(dispose.text).toContain("If you do");
  expect(dispose.text).toContain("Then draw");
});
it("declares damage target first, pays, then chooses a friendly Clash during resolution", () => {
  const g = fixture();
  g.playerOne.play(dispose, g.playerTwo.at(target, "clash"));
  expect(g.playerOne.at(sac, "clash")).toBeDefined();
  expect(g.playerOne.at(black, "resource").ready).toBe(false);
  settle(g);
  expect(damage(g)).toBe(0);
  send(g);
  expect(g.playerOne.at(sac, "oblivion")).toBeDefined();
  expect(damage(g)).toBe(3);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  expect(g.playerOne.at(dispose, "oblivion")).toBeDefined();
});
it("can choose another friendly Clash without declaring it at play time", () => {
  const g = fixture();
  play(g);
  send(g, "Other");
  expect(damage(g)).toBe(6);
  expect(g.playerOne.at(sac, "clash")).toBeDefined();
});
it("captures temporary attack power before the send clears the bonus", () => {
  const g = fixture();
  g.playerOne.play(dispose, g.playerTwo.at(target, "clash"));
  g.playerTwo.respond(pump, g.playerOne.at(sac, "clash"));
  settle(g);
  send(g);
  expect(damage(g)).toBe(5);
});
it("captures Weapon attack power before the attachment is detached", () => {
  const g = fixture();
  g.playerOne.attach(weapon, sac);
  play(g);
  send(g);
  expect(damage(g)).toBe(5);
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("a zero-power sent Clash deals zero but still draws", () => {
  const zero = { ...sac, attack: 0 };
  const g = fixture(zero);
  play(g);
  send(g);
  expect(damage(g)).toBe(0);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("negative power cannot deal damage but still draws after the send", () => {
  const g = fixture();
  g.playerOne.play(reduce, g.playerOne.at(sac, "clash"));
  settle(g);
  play(g);
  send(g);
  expect(damage(g)).toBe(0);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("a protected friendly send gives neither damage nor draw", () => {
  const g = fixture();
  g.playerOne.play(protect, g.playerOne.at(sac, "clash"));
  settle(g);
  play(g);
  send(g);
  expect(g.playerOne.at(sac, "clash")).toBeDefined();
  expect(damage(g)).toBe(0);
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
});
it("no friendly Clash can be sent, so damage and draw do not occur", () => {
  const g = fixture(sac, 1, false);
  play(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(damage(g)).toBe(0);
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
});
it("an illegal damage target at resolution prevents the entire paragraph", () => {
  const g = fixture();
  g.playerOne.play(dispose, g.playerTwo.at(target, "clash"));
  g.playerTwo.respond(bounce, g.playerTwo.at(target, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(sac, "clash")).toBeDefined();
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
});
it("negation prevents selection, sending, damage, and draw", () => {
  const g = fixture();
  g.playerOne.play(dispose, g.playerTwo.at(target, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(sac, "clash")).toBeDefined();
  expect(damage(g)).toBe(0);
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
});
it("damage prevention does not prevent the later draw", () => {
  const g = fixture();
  g.playerOne.play(prevent, g.playerTwo.at(target, "clash"));
  settle(g);
  play(g);
  send(g);
  expect(damage(g)).toBe(0);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("can target and send the same friendly Clash, then draw without damaging its new object", () => {
  const g = fixture();
  play(g, sac);
  send(g);
  expect(g.playerOne.at(sac, "oblivion")).toBeDefined();
  expect(g.playerOne.at(sac, "oblivion").phaseDamage).toBe(0);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("saved selection retains the declared damage target and captured power sequence", () => {
  const g = fixture();
  g.playerOne.attach(weapon, sac);
  play(g);
  const saved = Spec.fromState(structuredClone(g.state));
  send(saved);
  expect(damage(saved)).toBe(5);
  expect(saved.playerOne.at(drawn, "hand")).toBeDefined();
});
it("the private send choice cannot be answered by the opponent or with an opposing Clash", () => {
  const g = fixture();
  play(g);
  const c = g.state.pendingChoices[0];
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "0" }),
  ).toBeTruthy();
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerTwo.at(target, "clash").instanceId,
    }),
  ).toBeTruthy();
  send(g);
});
it.each(["contender", "weapon", "safeguard", "missing"] as const)(
  "rejects %s damage target before payment",
  (kind) => {
    const g = fixture();
    const target =
      kind === "contender"
        ? g.playerTwo.contender()
        : kind === "weapon"
          ? g.playerOne.at(weapon, "accessory")
          : kind === "safeguard"
            ? g.playerTwo.at(safe, "clash")
            : undefined;
    expect(g.playerOne.playFail(dispose, target)).toBeTruthy();
    expect(g.playerOne.at(black, "resource").ready).toBe(true);
  },
);
it("requires its black resource", () => {
  const g = fixture(sac, 0);
  expect(g.playerOne.playFail(dispose, g.playerTwo.at(target, "clash"))).toBeTruthy();
});

it("uses a sent Clash token's power before that token ceases to exist", () => {
  const g = fixture();
  g.playerOne.play(tokenFactory);
  settle(g);
  const token = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "clash");
  if (!token) throw new Error("Missing token");
  play(g);
  send(g, "Token Sacrifice");
  expect(damage(g)).toBe(5);
  expect(g.state.cards[token.instanceId]?.zone).not.toBe("clash");
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("lethal damage defeats the target and still draws", () => {
  const g = fixture();
  g.state.definitions[target.id] = { ...target, defense: 2 };
  play(g);
  send(g);
  expect(g.playerTwo.at(target, "oblivion")).toBeDefined();
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
