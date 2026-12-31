import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  resolve,
  select,
  roundTrip,
  spent,
  triggers,
} from "./nexus-helpers.ts";

const compromise = gallery("ac5-029"),
  expert = gallery("ac5-033"),
  mark = gallery("ac5-039"),
  combat = gallery("ac5-041"),
  saving = gallery("ac5-042"),
  shot = gallery("ac5-044"),
  instinct = gallery("ac5-045");
const torque = getCard("ac-ac1-102"),
  weapon = getCard("ac-ac3-023"),
  ground = getCard("ac-ac5-004"),
  far = getCard("ac-ac6-003");
const shotArrow = action({
  id: "arrow",
  name: "Blunt Arrow",
  colors: ["green"],
  subtype: "basic",
  cost: { total: 1, pips: { green: 1 } },
  effects: [{ type: "activatePortal" }],
});
const blocker = clashCard({
  id: "block",
  name: "Blocker",
  colors: ["green"],
  cost: { total: 1 },
  attack: 1,
  defense: 10,
  affiliation: "alpha",
});
const definitions = [...stagedCardData, blocker, shotArrow];
it("AC1-102 loses the bonus after the clash when it survives the obstructor (608.2a)", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [torque] },
    playerTwo: { clash: [blocker] },
  });
  const atk = g.playerOne.atk(torque);
  g.playerOne.attack(torque, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([blocker]);
  triggers(g);
  expect(g.playerOne.atk(torque)).toBe(atk + 1);
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.zone(torque)).toBe("clash");
  expect(g.playerOne.atk(torque)).toBe(atk);
});
it.each([0, 3])(
  "AC5-029 uses the paid cost including the two mandatory black pips and keeps private choices separate (X=%i)",
  (x) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        resource: [black, black, red],
        hand: [compromise],
        deck: [red, green, black, blue],
      },
      playerTwo: { deck: [white, blue, red, black] },
    });
    const cards = Math.max(2, x);
    const before = g.state.deckOrder["player-one"].slice(),
      theirs = g.state.deckOrder["player-two"].slice();
    g.playerOne.play(compromise, undefined, x);
    triggers(g);
    expect(spent(g)).toHaveLength(cards);
    const modal = g.state.pendingChoices[0];
    if (modal?.kind !== "modal") throw Error("Missing first look");
    expect(modal.playerId).toBe("player-one");
    expect(modal.options).toHaveLength(cards + 1);
    expect(modal.options.some((o) => o.label === blue.name)).toBe(false);
    select(g, green.name);
    triggers(g);
    g = roundTrip(g);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    select(g, "Take no card");
    triggers(g);
    expect(g.state.deckOrder["player-one"]).toEqual([before[1], ...before.slice(cards)]);
    expect(g.state.deckOrder["player-two"]).toEqual(theirs.slice(cards));
    expect(g.state.cards[before[0]].zone).toBe("oblivion");
    expect(g.state.cards[theirs[0]].zone).toBe("oblivion");
    expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(0);
  },
);
it.each([false, true])(
  "AC5-033 distracts and changes attack only when a friendly Clashground exists (%s)",
  (control) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: expert,
        health: 15,
        resource: [black],
        accessory: [weapon],
        clashground: control ? [ground] : [],
        clash: [blocker],
      },
      playerTwo: { clash: [shot, { card: instinct, ready: false }] },
    });
    const before = g.playerTwo.atk(shot);
    g.playerOne.attach(weapon, g.playerOne.contender());
    triggers(g);
    expect(g.playerOne.atk(blocker)).toBe(2);
    expect(g.playerOne.activateFail(g.playerOne.contender(), 0, instinct)).toMatch(/target/);
    g.playerOne.activate(g.playerOne.contender(), 0, shot);
    triggers(g);
    expect(g.playerTwo.at(shot, "clash").distracted).toBe(true);
    expect(g.playerTwo.atk(shot)).toBe(before - (control ? 2 : 0));
  },
);
it("AC5-039 diminishes on entry, and can retrieve a Contender Weapon as the friendly ground leaves", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [mark], hand: [ground], oblivion: [weapon], resource: [black, black] },
    playerTwo: {
      hand: [far],
      resource: [black, black, black],
      deck: [red, green, blue, white, black],
    },
  });
  const top = g.state.deckOrder["player-two"].slice(0, 2);
  g.playerOne.play(ground);
  triggers(g);
  expect(top.map((id) => g.state.cards[id].zone)).toEqual(["oblivion", "oblivion"]);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.play(far);
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.hand(weapon)).toBeDefined();
});
it("AC5-041 only reveals the chosen non-Clash and orders all four remaining cards", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      resource: [green, green, green],
      hand: [combat],
      deck: [far, green, blue, blocker, shotArrow, weapon],
    },
  });
  const [a, b, c, d, e, f] = g.state.deckOrder["player-one"];
  g.playerOne.play(combat);
  triggers(g);
  const m = g.state.pendingChoices[0];
  if (m?.kind !== "modal") throw Error("Missing look");
  expect(m.options.map((o) => o.label)).toEqual([shotArrow.name, "Take no card"]);
  select(g, shotArrow.name);
  triggers(g);
  const next = g.state.pendingChoices[0];
  g.run({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: next.id,
    deckOrder: { top: [], bottom: [d, c, b, a] },
  });
  triggers(g);
  expect(g.state.deckOrder["player-one"]).toEqual([f, d, c, b, a]);
  expect(g.state.cards[e].zone).toBe("hand");
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(1);
});
it("AC5-042 discounts a friendly Arrow and weakens obstructors only through the clash", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [saving], clashground: [ground], hand: [shotArrow] },
    playerTwo: { clash: [shot] },
  });
  g.playerOne.play(shotArrow);
  triggers(g);
  expect(spent(g)).toHaveLength(0);
  expect(g.state.portalOpen).toBe(true);
  const before = g.playerTwo.atk(shot);
  g.playerOne.attack(saving, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([shot]);
  triggers(g);
  expect(g.playerTwo.atk(shot)).toBe(before - 2);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.atk(shot)).toBe(before);
});
it("AC5-044 recomputes stats and Interception on replacement by a friendly Clashground", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [shot], hand: [ground], resource: [black, black] },
    playerTwo: { clashground: [far] },
  });
  const id = g.playerOne.at(shot, "clash").instanceId;
  expect([g.playerOne.atk(shot), g.playerOne.dfn(shot)]).toEqual([7, 7]);
  expect(effectiveKeywords(g.state, id)).not.toContain("interception");
  g.playerOne.play(ground);
  triggers(g);
  expect([g.playerOne.atk(shot), g.playerOne.dfn(shot)]).toEqual([6, 6]);
  expect(effectiveKeywords(g.state, id)).toContain("interception");
});
it("AC5-045 distracts a ready Clash, draws, then replaces exactly one card on top", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [instinct], hand: [green, white], deck: [red, blue, black] },
    playerTwo: { contender: gallery("ac5-002"), clashground: [ground], clash: [blocker] },
  });
  const top = g.playerOne.hand(white).instanceId;
  g.playerOne.attack(instinct, g.playerTwo.contender());
  triggers(g);
  expect(g.playerTwo.at(blocker, "clash").distracted).toBe(true);
  g.clashToDamage();
  triggers(g);
  select(g, white.name);
  triggers(g);
  expect(g.playerOne.hand(red)).toBeDefined();
  expect(g.playerOne.hand(green)).toBeDefined();
  expect(g.state.deckOrder["player-one"][0]).toBe(top);
});

it("AC5-045 does not draw for damage fully prevented by the Contender's defense (117.2b)", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [instinct], hand: [green], deck: [red, white] },
    playerTwo: { clashground: [ground], clash: [blocker] },
  });
  const before = g.playerTwo.health(),
    top = g.state.deckOrder["player-one"][0];
  g.playerOne.attack(instinct, g.playerTwo.contender());
  triggers(g);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.health()).toBe(before);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"][0]).toBe(top);
  expect(g.playerOne.handCount()).toBe(1);
});
