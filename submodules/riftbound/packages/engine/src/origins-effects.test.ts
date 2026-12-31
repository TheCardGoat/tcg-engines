import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runeIds[cost.domains[0]], cost.power);
}
function play(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  fund(game, cardId);
  const id = game.id("p1", cardId, "hand");
  game.playerOne.play(id, { targets });
  return id;
}

describe("Origins shared effect coverage", () => {
  it("Legion entry triggers exclude their own play and activate on subsequent plays", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-243-298", "ogn-217-298", "ogn-218-298"], board: runeBoard(12) } },
      fields,
    );
    const darius = play(game, "ogn-243-298");
    expect(game.card(darius).ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
    const gloryseeker = play(game, "ogn-217-298");
    expect(game.card(gloryseeker).buff).toBe(0);
    game.resolveChain();
    expect(game.card(gloryseeker).buff).toBe(1);
    play(game, "ogn-218-298");
    game.resolveChain();
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(2);
  });

  it("Sun Disc requires Legion and readies only the next unit played", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: Array(3).fill("ogn-219-298"),
          board: [...runeBoard(12), { cardId: "ogn-021-298" }],
        },
      },
      fields,
    );
    const disc = game.id("p1", "ogn-021-298");
    game.playerOne.expectFailure({ type: "activate", card: disc, ability: 0 });
    play(game, "ogn-219-298");
    game.playerOne.activate(disc, 0);
    game.resolveChain();
    const next = play(game, "ogn-219-298");
    const last = play(game, "ogn-219-298");
    expect(game.card(next).ready).toBe(true);
    expect(game.card(last).ready).toBe(false);
  });

  it("Sun Disc counts its own play for Legion but requires a new play next turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-021-298", "ogn-219-298", "ogn-219-298"],
          board: runeBoard(12),
        },
      },
      fields,
    );
    const disc = play(game, "ogn-021-298");
    game.act("p1", { type: "activate", card: disc, ability: 0 });
    game.resolveChain();
    const next = play(game, "ogn-219-298");
    expect(game.state.cards[next].ready).toBe(true);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.state.cards[disc].ready).toBe(true);
    expect(game.attempt("p1", { type: "activate", card: disc, ability: 0 }).ok).toBe(false);
    play(game, "ogn-219-298");
    game.act("p1", { type: "activate", card: disc, ability: 0 });
    game.resolveChain();
    expect(game.state.cards[disc].ready).toBe(false);
  });

  it("Sprite Call from hand offers legal token locations and creates a ready Temporary Sprite", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-094-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    play(game, "ogn-094-298");
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({
      type: "token",
      locations: ["p1:base", "battlefield:0"],
    });
    game.playerOne.chooseLocation("battlefield:0");
    const sprite = game.id("p1", "ogn-274-298", "board");
    expect(game.card(sprite)).toMatchObject({ ready: true, location: "battlefield:0" });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.card(sprite).zone).toBe("board");
    game.resolveChain();
    expect(game.card(sprite).zone).toBe("removed");
  });

  it("Sprite Call from Hidden forces the token into that battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-094-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-094-298", "hand");
    game.playerOne.power(runeIds.mind);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain(); // Hold draw from this fixture's battlefield.
    game.playerOne.play(card);
    game.resolveChain();
    expect(game.state.prompt).toBeUndefined();
    const sprite = game.id("p1", "ogn-274-298", "board");
    expect(game.card(sprite)).toMatchObject({ ready: true, location: "battlefield:0" });
  });

  it("Sprite Mother places a ready token at its own location", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-106-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-106-298");
    game.resolveChain();
    expect(game.card(game.id("p1", "ogn-274-298", "board"))).toMatchObject({
      ready: true,
      location: "p1:base",
    });
  });

  it("Smoke Screen and Stupefy respect their Might floor; Stupefy still draws", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-093-298", "ogn-095-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-093-298", [[unit]]);
    game.resolveChain();
    expect(game.might(unit)).toBe(1);
    play(game, "ogn-095-298", [[unit]]);
    game.resolveChain();
    expect(game.might(unit)).toBe(1);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("Thousand-Tailed Watcher reduces every enemy unit, including units in base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-116-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const friendly = game.id("p1", "ogn-219-298", "board");
    const before = game.might(friendly);
    play(game, "ogn-116-298");
    game.resolveChain();
    expect(game.might(friendly)).toBe(before);
    for (const id of game.ids("p2", "ogn-219-298", "board")) expect(game.might(id)).toBe(1);
    const big = game.id("p2", "ogn-049-298", "board");
    expect(game.might(big)).toBe(Math.max(1, getGameplayCard("ogn-049-298").might! - 3));
  });

  it("Singularity accepts zero, one, or two distinct targets, never repeats one", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-105-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const first = game.id("p2", "ogn-219-298", "board"),
      second = game.id("p2", "ogn-049-298", "board");
    fund(game, "ogn-105-298");
    const card = game.id("p1", "ogn-105-298", "hand");
    expect(game.attempt("p1", { type: "play", card, targets: [[]] }).ok).toBe(true);
    game.playerOne.expectFailure({ type: "play", card, targets: [[first, first]] });
    game.playerOne.play(card, { targets: [[first, second]] });
    game.resolveChain();
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second).zone).toBe("trash");
  });

  it("Icathian Rain chooses six times and pays Deflect for every occurrence", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-248-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-013-298", "board"),
      card = game.id("p1", "ogn-248-298", "hand");
    fund(game, "ogn-248-298");
    const action = {
      type: "play" as const,
      card,
      targets: Array.from({ length: 6 }, () => [target]),
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runeIds.body, 6);
    game.act("p1", action);
    game.resolveChain();
    expect(
      game.state.events
        .filter((event) => event.type === "damage" && event.card === target)
        .map((event) => event.amount),
    ).toEqual([2, 2, 2, 2, 2, 2]);
    expect(game.card(target).zone).toBe("trash");
  });

  it("Arena Bar buffs an exhausted friendly unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-124-298" },
            { cardId: "ogn-219-298", ready: false },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      bar = game.id("p1", "ogn-124-298");
    game.playerOne.activate(bar, 0, { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit).buff).toBe(1);
    play(game, "ogn-146-298", [[unit]]);
    game.resolveChain();
    expect(game.card(unit).ready).toBe(true);
  });

  it("Morbid Return retrieves a friendly unit; Rebuke cannot return a unit from base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-170-298", "ogn-172-298"], board: runeBoard(12), trash: ["ogn-219-298"] },
        p2: {
          board: [{ cardId: "ogn-049-298" }, { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const recovered = game.id("p1", "ogn-219-298", "trash");
    play(game, "ogn-170-298", [[recovered]]);
    game.resolveChain();
    expect(game.card(recovered).zone).toBe("hand");
    fund(game, "ogn-172-298");
    const card = game.id("p1", "ogn-172-298", "hand");
    game.playerOne.expectFailure({ type: "play", card, targets: [[game.id("p2", "ogn-049-298")]] });
    const unit = game.id("p2", "ogn-088-298");
    game.playerOne.play(card, { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit).zone).toBe("hand");
  });

  it("Salvage may decline its kill, and always draws a card", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-224-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-224-298", [[]]);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
});

describe("continuous auras and target restrictions", () => {
  it("Gust rechecks Might after an opponent increases its target's Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-169-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogn-058-298"],
          board: [
            { cardId: "ogn-052-298", location: "battlefield:0" },
            { cardId: "ogn-042-298" },
            { cardId: "ogn-042-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-052-298");
    play(game, "ogn-169-298", [[unit]]);
    game.pass();
    game.playerTwo.energy(2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit).zone).toBe("board");
    expect(game.might(unit)).toBe(4);
  });

  it("Assault and Shield auras apply to other allies here and stack with printed keywords", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-015-298" }, { cardId: "ogn-219-298" }] },
        p2: {
          board: [
            { cardId: "ogn-074-298", location: "battlefield:0" },
            { cardId: "ogn-052-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const farron = game.id("p1", "ogn-015-298"),
      sergeant = game.id("p1", "ogn-219-298", "board");
    const taric = game.id("p2", "ogn-074-298"),
      poro = game.id("p2", "ogn-052-298");
    game.playerOne.move([farron, sergeant], "battlefield:0");
    expect(keyword(game.state, game.card(farron), "assault")).toBe(0);
    expect(game.might(sergeant)).toBe(5);
    expect(keyword(game.state, game.card(taric), "shield")).toBe(1);
    expect(game.might(poro)).toBe(4);
  });

  it("losing Lee Sin's buffed-unit aura causes lethal damage to be checked again", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-151-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0", buff: 1, damage: 5 },
          ],
        },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-151-298"),
      ally = game.id("p1", "ogn-219-298", "board");
    expect(game.might(ally)).toBe(7);
    play(game, "ogn-229-298", [[lee]]);
    game.resolveChain();
    expect(game.card(lee).zone).toBe("trash");
    expect(game.card(ally).zone).toBe("trash");
  });

  it("Spirit's Refuge grants Deflect only where absent and stops applying when destroyed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-022-298"], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: "ogn-063-298" },
            { cardId: "ogn-013-298", buff: 1 },
            { cardId: "ogn-219-298", buff: 1 },
          ],
        },
      },
      fields,
    );
    const printed = game.id("p2", "ogn-013-298"),
      vanilla = game.id("p2", "ogn-219-298", "board");
    expect(keyword(game.state, game.card(printed), "deflect")).toBe(1);
    expect(keyword(game.state, game.card(vanilla), "deflect")).toBe(1);
    play(game, "ogn-022-298");
    game.resolveChain();
    expect(keyword(game.state, game.card(printed), "deflect")).toBe(1);
    expect(keyword(game.state, game.card(vanilla), "deflect")).toBe(0);
  });

  it("Gemcraft Seer's granted Vision triggers separately from printed Vision", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-100-298"],
          board: [...runeBoard(12), { cardId: "ogn-100-298" }],
          deck: ["ogn-219-298", "ogn-049-298", "ogn-088-298"],
        },
      },
      fields,
    );
    const top = game.playerOne.state.deck[0],
      next = game.playerOne.state.deck[1];
    play(game, "ogn-100-298");
    const prompt = game.state.prompt;
    if (prompt?.type !== "orderTriggers") throw new Error("Expected two Vision triggers");
    expect(prompt.ids).toHaveLength(2);
    game.playerOne.orderTriggers(prompt.ids);
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    game.playerOne.chooseCards([top]);
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [next] });
    game.playerOne.chooseCards([]);
    expect(game.playerOne.state.deck).toEqual([next, game.id("p1", "ogn-088-298", "deck"), top]);
  });

  it("spending Bilgewater Bully's buff removes its permission to move between battlefields", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298"],
          board: [{ cardId: "ogn-125-298", buff: 1, location: "battlefield:0" }],
        },
      },
      ["ogn-280-298", "ogn-294-298"],
    );
    const unit = game.id("p1", "ogn-125-298");
    const move = { type: "move" as const, cards: [unit], destination: "battlefield:1" as const };
    expect(game.attempt("p1", move).ok).toBe(true);
    game.playerOne.play(game.id("p1", "ogn-146-298", "hand"), {
      targets: [[unit]],
      costs: [[unit]],
    });
    game.resolveChain();
    expect(game.card(unit).ready).toBe(true);
    game.playerOne.expectFailure(move);
  });
});

describe("combat-filtered effects", () => {
  it("Warwick kills only damaged enemies at the battlefield he attacks", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-159-298" }] },
        p2: {
          board: [
            { cardId: "ogn-219-298", damage: 1, location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", damage: 1, location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const damaged = game.id("p2", "ogn-219-298", "board"),
      fresh = game.id("p2", "ogn-049-298"),
      elsewhere = game.id("p2", "ogn-088-298");
    game.playerOne.move([game.id("p1", "ogn-159-298")], "battlefield:0");
    game.resolveChain();
    expect(game.card(damaged).zone).toBe("trash");
    expect(game.card(fresh).zone).toBe("board");
    expect(game.card(elsewhere).zone).toBe("board");
  });

  it("Cannon Barrage damages all enemies in combat without affecting other units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-127-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-052-298", location: "battlefield:0" },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board"),
      defender = game.id("p2", "ogn-088-298");
    fund(game, "ogn-127-298");
    game.playerOne.move([attacker], "battlefield:0");
    game.playerOne.play(game.id("p1", "ogn-127-298", "hand"));
    game.resolveChain();
    expect(game.card(defender).damage).toBe(2);
    expect(game.card(attacker).damage).toBe(0);
    expect(game.card(game.id("p2", "ogn-049-298")).damage).toBe(0);
  });
});
