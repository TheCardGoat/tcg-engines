import { describe, test } from "bun:test";

function pending(rule: string) {
  test.todo(rule, () => {
    throw new Error(`Pending engine scenario: ${rule}`);
  });
}

// These acceptance criteria need a card, seat count or deck input absent from the current engine.
describe("Card procedures beyond the Prime Collective print-and-play deck", () => {
  pending("p19 · a card-initiated delve can occur on the player's first action");
});

describe("p23 · games with more than two players", () => {
  pending(
    "the token moves right at refresh, the player to the left is the rival, and ability priority moves clockwise from the first player or delve defender",
  );
  pending("only the discovering and defending players see a discovered card");
  pending(
    "free-for-all allows a delve on any opponent and victory with three agents from distinct players if able, or five total",
  );
  pending("a free-for-all player wins when their rival must draw from an empty Network at refresh");
  pending(
    "team partners sit opposite and win on six agents, with at least three supplied by each opposing player",
  );
  pending("a team wins when both opponents must draw from empty Networks at refresh");
});
