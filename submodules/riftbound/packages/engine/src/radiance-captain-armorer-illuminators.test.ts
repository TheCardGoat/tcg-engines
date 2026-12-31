import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
const captain = "rad-129-167",
  armorer = "rad-130-167",
  illuminators = "rad-131-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  body = "ogn-126-298",
  portal = "rad-087-167",
  offer = "rad-101-167",
  recruit = "ven-t04";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("Trifarian Captain", () => {
  it.each(["unit", "gear", "decline"] as const)(
    "privately inspects four, revealing/drawing only its valid selection: %s",
    (choice) => {
      const valid = choice === "gear" ? "rad-123-167" : illuminators,
        g = new RiftboundTestEngine({
          p1: {
            hand: [captain],
            deck: [valid, "rad-128-167", "ogn-150-298", "rad-121-167", unit],
            board: resources(),
          },
        }),
        top = g.playerOne.state.deck.slice(0, 4),
        fifth = g.playerOne.state.deck[4];
      g.playerOne.energy(2);
      g.playerOne.play(g.id("p1", captain, "hand"));
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({ type: "inspectDeck", cards: top });
      for (const card of [...top.slice(1), fifth])
        g.playerOne.expectFailure({ type: "chooseCards", cards: [card] });
      const action = { type: "chooseCards" as const, cards: choice === "decline" ? [] : [top[0]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toEqual(action.cards);
      const log = g.state.moveLog.filter((row) => row.action === "chooseCards").at(-1)!;
      const expected =
        choice === "decline"
          ? { text: "Drew no card. Moved 4 cards to the bottom of the deck" }
          : {
              text: `Revealed ${getGameplayCard(valid).name} and drew it into hand. Moved 3 cards to the bottom of the deck`,
              revealedCardId: valid,
            };
      expect(log.public).toEqual(expected);
      expect(log.private).toEqual(expected);
      for (const viewer of ["p2", undefined] as const) {
        const row = projectGame(g.state, viewer).moveLog.find(
          (row) => row.sequence === log.sequence,
        );
        expect(row?.public).toEqual(expected);
        expect(row?.private).toBeUndefined();
      }
      expect(g.state.events.filter((event) => event.type === "draw")).toEqual(
        choice === "decline"
          ? []
          : [expect.objectContaining({ card: top[0], cardId: valid, player: "p1", amount: 1 })],
      );
      const draw = g.state.events.find((event) => event.type === "draw");
      expect(g.state.events.filter((event) => event.type === "inspectionRecycle")).toEqual([
        {
          sequence: expect.any(Number),
          type: "inspectionRecycle",
          player: "p1",
          amount: choice === "decline" ? 4 : 3,
          inspectionDrawSequence: draw?.sequence,
        },
      ]);
      expect(g.playerOne.state.deck[0]).toBe(fifth);
      for (const id of top)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(
          choice !== "decline" && id === top[0],
        );
    },
  );
});
describe("Battlefield Armorer", () => {
  it.each(["pay", "decline", "base", "enemy", "borrowed"] as const)(
    "returns only the friendly gear that died at a battlefield, to its owner: %s",
    (kind) => {
      const friendly = kind !== "enemy",
        field = kind !== "base",
        gear = field ? portal : "sfd-095-221",
        g = new RiftboundTestEngine(
          {
            p1: {
              hand: [offer],
              board: [
                ...resources(),
                { cardId: armorer },
                ...(friendly
                  ? [
                      {
                        cardId: gear,
                        location: field ? ("battlefield:0" as const) : ("p1:base" as const),
                        owner: kind === "borrowed" ? ("p2" as const) : ("p1" as const),
                      },
                    ]
                  : []),
              ],
            },
            p2: { board: !friendly ? [{ cardId: gear, location: "battlefield:0" }] : [] },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        target = g.id(friendly ? "p1" : "p2", gear, "board");
      g.playerOne.energy(2);
      g.playerOne.play(g.id("p1", offer, "hand"), { targets: [[target]] });
      g.settle({ triggerOrder: "listed" });
      if (friendly && field) {
        expect(g.state.prompt?.type).toBe("targets");
        const pay = kind !== "decline";
        if (pay) {
          g.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
          g.playerOne.energy(1);
        }
        const action = { type: "chooseTargets" as const, targets: [], payCost: pay };
        expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
        g.act("p1", action);
        g.settle({ triggerOrder: "listed" });
        expect(g.card(target).zone).toBe(pay ? "hand" : "trash");
        if (pay) expect(g.asPlayer(kind === "borrowed" ? "p2" : "p1").state.hand).toContain(target);
      } else {
        expect(g.state.prompt).toBeUndefined();
        expect(g.card(target).zone).toBe("trash");
      }
    },
  );
});
describe("Demacian Illuminators", () => {
  it.each([false, true])(
    "observes one simultaneous friendly death batch only if it survives: %s",
    (survives) => {
      const g = new RiftboundTestEngine(
          {
            p1: {
              hand: ["rad-079-167"],
              board: [
                ...resources(),
                ...Array.from({ length: 8 }, () => ({ cardId: body })),
                { cardId: illuminators, buff: survives ? 1 : 0 },
                { cardId: big },
                { cardId: recruit },
                { cardId: recruit },
              ],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        target = g.id("p1", big, "board");
      g.playerOne.energy(5);
      g.playerOne.power(body, 2);
      g.playerOne.play(g.id("p1", "rad-079-167", "hand"));
      g.settle({ triggerOrder: "listed" });
      if (survives) {
        expect(g.state.prompt?.type).toBe("targets");
        g.playerOne.chooseTargets([[target]]);
        g.settle({ triggerOrder: "listed" });
        expect(g.card(target).buff).toBe(1);
      } else expect(g.card(target).buff).toBe(0);
      expect(g.state.prompt).toBeUndefined();
    },
  );
  it("does not trigger for an enemy unit's death", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-079-167"],
          board: [
            ...resources(),
            ...Array.from({ length: 8 }, () => ({ cardId: body })),
            { cardId: illuminators, buff: 1 },
          ],
        },
        p2: { board: [{ cardId: recruit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.energy(5);
    g.playerOne.power(body, 2);
    g.playerOne.play(g.id("p1", "rad-079-167", "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
  });
});
