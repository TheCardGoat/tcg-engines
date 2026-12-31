import { it, expect } from "vite-plus/test";
import { getCard, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  triggers,
  roundTrip,
  spent,
  settle,
  resolve,
  select,
} from "./nexus-helpers.ts";
const voice = gallery("sotv-051"),
  track = gallery("sotv-036"),
  formed = gallery("sotv-017");
const harbinger = getCard("ac-ac2-098");
const summon = gallery("st4-002"),
  small = gallery("st4-005");
const body = clashCard({
  id: "body",
  name: "Body",
  colors: [],
  affiliation: "rogue",
  attack: 2,
  defense: 3,
  cost: { total: 0 },
});
const subject = clashCard({
  ...body,
  id: "subject",
  name: "The Absence, Subject",
  affiliation: "rogue",
  characterName: "The Absence",
});
const decoy = clashCard({
  ...body,
  id: "decoy",
  name: "Pestilence, Decoy",
  affiliation: "rogue",
  characterName: "Faker",
});
const play = action({
  id: "main",
  name: "Main",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const definitions = [...stagedCardData, body, subject, decoy, play];
it("SotV-051 retains its printing and uses AC7-001's reviewed Portal ability", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: voice, clash: [subject, body], resource: [black, blue] },
  });
  expect(voice.abilities).toEqual(getCard("ac-ac7-001").abilities);
  expect(voice.id).not.toBe("ac-ac7-001");
  g.playerOne.activatePortal();
  settle(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "target") throw Error("Expected target");
  const id = g.playerOne.at(subject, "clash").instanceId;
  expect(p.candidates).toContain(id);
  expect(p.candidates).not.toContain(g.playerOne.at(body, "clash").instanceId);
  resolve(g, id);
  triggers(g);
  expect(g.playerOne.atk(subject)).toBe(3);
});
it.each([true, false])(
  "SotV-036 declares exactly X distinct targets and checks Harbinger before readying one (%s)",
  (allied) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [play], clash: [body, decoy] },
      playerTwo: {
        contender: allied ? harbinger : voice,
        resource: [blue, red],
        hand: [track],
        clash: [{ card: subject, ready: false }],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.play(play);
    const id = a.at(body, "clash").instanceId;
    const command = {
      type: "respond",
      playerId: "player-two",
      cardId: b.hand(track).instanceId,
      targetId: id,
      xValue: 2,
    } as const;
    expect(g.fail(command)).toBeTruthy();
    expect(g.fail({ ...command, targetIds: [id] })).toBeTruthy();
    g.run({ ...command, targetIds: [a.at(decoy, "clash").instanceId] });
    triggers(g);
    if (allied) {
      g = roundTrip(g);
      select(g, subject.name);
      triggers(g);
    }
    expect(g.playerOne.ready(body)).toBe(false);
    expect(g.playerOne.ready(decoy)).toBe(false);
    expect(g.playerTwo.ready(subject)).toBe(allied);
  },
);
it.each(["all", "no counters", "closed", "no harbinger", "cheaper"])(
  "SotV-017 checks declared X, only removes friendly Toxic, and resolves both conditions (%s)",
  (mode) => {
    const count = mode === "cheaper" ? 2 : 3;
    const toxic = mode === "no counters" ? 0 : 2;
    let g = Spec.fromFixture({
      definitions,
      portalOpen: mode !== "closed",
      playerOne: {
        contender: mode === "no harbinger" ? voice : harbinger,
        resource: [green, red, blue],
        hand: [formed],
        clash: [
          { card: body, counters: { toxic } },
          { card: decoy, counters: { toxic, streak: 1 } },
        ],
        oblivion: [summon, small, decoy],
        deck: [white, black],
      },
      playerTwo: { clash: [{ card: subject, counters: { toxic: 4 } }] },
    });
    const a = g.playerOne;
    expect(a.playFail(formed, a.at(decoy, "oblivion"), count)).toBeTruthy();
    expect(a.playFail(formed, a.at(summon, "oblivion"), 2)).toBeTruthy();
    if (count === 2) return;
    a.play(formed, a.at(summon, "oblivion"), count);
    triggers(g);
    if (toxic)
      for (const card of [body, decoy, body]) {
        select(g, card.name);
        triggers(g);
        g = roundTrip(g);
      }
    expect(spent(g)).toHaveLength(3);
    expect(g.playerOne.at(summon, "clash")).toBeTruthy();
    expect(g.playerOne.at(body, "clash").counters.toxic ?? 0).toBe(0);
    expect(g.playerOne.at(decoy, "clash").counters.streak).toBe(1);
    expect(g.playerOne.at(decoy, "clash").counters.toxic ?? 0).toBe(toxic ? 1 : 0);
    expect(g.playerTwo.at(subject, "clash").counters.toxic).toBe(4);
    expect(g.playerOne.zone(white)).toBe(mode === "no harbinger" ? "deck" : "hand");
    if (mode !== "closed") {
      select(g, small.name);
      triggers(g);
    }
    expect(g.playerOne.zone(small)).toBe(mode === "closed" ? "oblivion" : "hand");
  },
);
