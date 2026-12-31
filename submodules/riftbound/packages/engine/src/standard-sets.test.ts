import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  createStandardEvent,
  selectStandardEventDeck,
  startStandardEvent,
  createStandardEventMatch,
  deckIssues,
  releasedStandardSets,
} from "./index.ts";
import { deck, pool } from "./match-test-helpers.ts";

function originsDeck() {
  const cards = pool.filter((id) => id.startsWith("ogn-")).slice(0, 13);
  return { ...deck(), main: cards.flatMap((id) => [id, id, id]), sideboard: [] };
}
const radiance = "rad-164-167";
function register(date: string, card = radiance) {
  const standardSets = releasedStandardSets(date);
  let event = createStandardEvent(["A", "B"], "competitive", {
    standardSets,
    banList: "2026-09-18",
  });
  const list = originsDeck();
  list.battlefields = [card, ...list.battlefields.slice(1)];
  for (const seat of ["A", "B"]) event = selectStandardEventDeck(event, seat, list, true);
  return startStandardEvent(event);
}
it("Radiance enters English Standard on October 23 and its showcase field follows the regular printing", () => {
  for (const id of [radiance, "rad-184-167"]) {
    expect(() => register("2026-10-22", id)).toThrow(
      "No legal Standard printing for Packed Amphitheater",
    );
    const event = register("2026-10-23", id);
    const match = createStandardEventMatch(JSON.parse(JSON.stringify(event)), ["A", "B"], {
      seed: 7,
      bestOf: 3,
      designatedPlayer: "p1",
    });
    expect(match.registered.p1.battlefields).toContain(id);
    expect(match.standardSets).toEqual(["ogn", "ogs", "sfd", "unl", "ven", "rad"]);
  }
});
it("a Radiance rune reprint is legal before release through its Origins name", () => {
  const list = originsDeck();
  list.runes = ["rad-r02a", ...list.runes.slice(1)];
  expect(
    deckIssues(list, true, "standard", "2026-09-18", releasedStandardSets("2026-10-16")),
  ).toEqual([]);
});
it("an out-of-range Radiance reprint cannot introduce Sett Kingpin into an otherwise ineligible set pool", () => {
  const list = { ...originsDeck(), sideboard: ["rad-183-167"] };
  const message = `No legal Standard printing for ${getGameplayCard("rad-183-167").name}`;
  expect(deckIssues(list, true, "standard", "2026-09-18", ["rad"])).toContain(message);
  expect(
    deckIssues(list, true, "standard", "2026-09-18", releasedStandardSets("2026-10-22")),
  ).not.toContain(message);
});
it("a local release calendar admits Radiance on the regional launch day and leaves unlisted sets unavailable", () => {
  const region = { ogn: "2025-10-31", rad: "2026-10-24" };
  expect(releasedStandardSets("2026-10-23", region)).toEqual(["ogn"]);
  expect(releasedStandardSets("2026-10-24", region)).toEqual(["ogn", "rad"]);
  expect(releasedStandardSets("2026-11-23", { ogn: "2026-09-18" })).toEqual(["ogn"]);
  expect(() => releasedStandardSets("2026-02-30", region)).toThrow("local calendar date");
});

it("the November Rules Hub admits a six-set Standard deck while still enforcing the individual card bans", () => {
  const standardSets = releasedStandardSets("2026-11-23");
  const list = {
    ...originsDeck(),
    sideboard: ["ogs-005-024", "sfd-033-221", "unl-033-219", "ven-024-166", "rad-026-167"],
  };
  let event = createStandardEvent(["A", "B"], "competitive", { standardSets });
  expect(() =>
    selectStandardEventDeck(
      event,
      "A",
      {
        ...list,
        sideboard: [...list.sideboard, "sfd-048-221"],
      },
      true,
    ),
  ).toThrow("Banned in standard: Stellacorn Herder");
  for (const player of ["A", "B"]) event = selectStandardEventDeck(event, player, list, true);
  const match = createStandardEventMatch(startStandardEvent(event), ["A", "B"], {
    seed: 5,
    bestOf: 3,
    designatedPlayer: "p1",
  });
  expect(match.registered.p1.sideboard).toEqual(list.sideboard);
  expect(match.registered.p2.sideboard).toEqual(list.sideboard);
});

it("Korean Standard admits Proving Grounds at launch and Spiritforged on December 11 through event registration", () => {
  expect(releasedStandardSets("2026-09-17", "korea")).toEqual([]);
  expect(releasedStandardSets("2026-09-18", "korea")).toEqual(["ogn", "ogs"]);
  const list = { ...originsDeck(), sideboard: ["ogs-005-024", "sfd-033-221"] };
  const eventOn = (date: string) =>
    createStandardEvent(["A", "B"], "competitive", {
      standardSets: releasedStandardSets(date, "korea"),
      banList: "2026-09-18",
    });
  const early = eventOn("2026-12-10");
  expect(() => selectStandardEventDeck(early, "A", list, true)).toThrow(
    `No legal Standard printing for ${getGameplayCard("sfd-033-221").name}`,
  );
  let event = eventOn("2026-12-11");
  for (const seat of ["A", "B"]) event = selectStandardEventDeck(event, seat, list, true);
  const match = createStandardEventMatch(startStandardEvent(event), ["A", "B"], {
    seed: 8,
    bestOf: 3,
    designatedPlayer: "p1",
  });
  expect(match.standardSets).toEqual(["ogn", "ogs", "sfd"]);
  expect(match.registered.p1.sideboard).toEqual(list.sideboard);
});
