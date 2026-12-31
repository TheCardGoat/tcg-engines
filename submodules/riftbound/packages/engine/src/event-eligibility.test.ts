import { describe, expect, it } from "vitest";
import {
  createStandardEvent,
  localPrizeComponentsUnderRule306,
  type EventEligibility,
  type EventLevel,
} from "./index.ts";

function register(eligibility: EventEligibility, level: EventLevel = "casual") {
  return createStandardEvent(["A", "B"], level, { eligibility });
}

describe("tournament eligibility at registration", () => {
  it("suspension excludes players and officials but does not disqualify unrelated entrants", () => {
    for (const id of ["A", "J"])
      expect(() => register({ officials: ["J"], facts: { [id]: { suspended: true } } })).toThrow(
        id + ": Suspended",
      );
    expect(
      register({ officials: ["J"], facts: { X: { suspended: true } } }).entrants.map((p) => p.id),
    ).toEqual(["A", "B"]);
  });
  it("only an imposed interim suspension bars registration at the named competition", () => {
    for (const participant of ["A", "J"]) {
      const eligibility = (competition: string, interimSuspensions: string[]) => ({
        officials: ["J"],
        discipline: { competition, cases: [{ participant, interimSuspensions }] },
      });
      expect(register(eligibility("open", [])).entrants).toHaveLength(2);
      expect(register(eligibility("other", ["open"])).entrants).toHaveLength(2);
      expect(() => register(eligibility("open", ["open"]))).toThrow(participant + ": Suspended");
    }
  });
  it("a final decision replaces only its own interim suspension at registration", () => {
    const record = {
      participant: "A",
      interimSuspensions: ["open"],
      finalDecision: { suspendedFrom: ["regional"] },
    };
    const discipline = { competition: "open", cases: [record] };
    expect(register({ discipline }).entrants).toHaveLength(2);
    expect(() => register({ discipline: { ...discipline, competition: "regional" } })).toThrow(
      "A: Suspended",
    );
    expect(() => register({ discipline, facts: { A: { suspended: true } } })).toThrow(
      "A: Suspended",
    );
    expect(() =>
      register({
        discipline: {
          ...discipline,
          cases: [record, { participant: "A", interimSuspensions: ["open"] }],
        },
      }),
    ).toThrow("A: Suspended");
  });
  it("an official may play only with explicit non-premier permission at Casual OPL", () => {
    const roles = { officials: ["A"] };
    expect(() => register(roles)).toThrow("overlap");
    expect(() => register({ ...roles, premier: true, dualRolesAllowed: true })).toThrow("overlap");
    for (const level of ["professional", "competitive"] as const)
      expect(() => register({ ...roles, dualRolesAllowed: true }, level)).toThrow("Casual OPL");
    expect(
      register({ ...roles, qualifier: true, dualRolesAllowed: true }).requiresRegistration,
    ).toBe(false);
    expect(register({ officials: ["J"] }, "competitive").requiresRegistration).toBe(true);
  });
  it("guardian permission admits a twelve-year-old and is unnecessary at thirteen", () => {
    expect(() => register({ facts: { A: { age: 12 } } })).toThrow("guardian permission");
    const event = register({ facts: { A: { age: 12, guardianPermission: true }, B: { age: 13 } } });
    expect(event.entrants).toEqual([
      { id: "A", submitted: false },
      { id: "B", submitted: false },
    ]);
  });
  it("a play prohibition excludes that player even if invited but does not prohibit officiating", () => {
    for (const playerProhibition of [
      "riot",
      "officialPartner",
      "law",
      "organizer",
      "venue",
    ] as const) {
      expect(() =>
        register({ qualifyingPlayers: ["A", "B"], facts: { A: { playerProhibition } } }),
      ).toThrow("prohibited by " + playerProhibition);
      expect(
        register({ officials: ["J"], facts: { J: { playerProhibition } } }).entrants,
      ).toHaveLength(2);
    }
  });
  it("age addenda use inclusive bounds and require advance notice at low OPL", () => {
    const ageAddendum = { minimum: 16, maximum: 20, announcedInAdvance: false };
    const facts = { A: { age: 15 }, B: { age: 21 } };
    expect(register({ ageAddendum, facts }).entrants).toHaveLength(2);
    expect(() => register({ ageAddendum, facts }, "competitive")).toThrow(
      "A: Player does not meet the event age addendum",
    );
    ageAddendum.announcedInAdvance = true;
    expect(() => register({ ageAddendum, facts: { ...facts, A: { age: 16 } } })).toThrow(
      "B: Player does not meet the event age addendum",
    );
    expect(
      register({ ageAddendum, facts: { A: { age: 16 }, B: { age: 20 } } }).entrants,
    ).toHaveLength(2);
  });
  it("the premier organizer's owner may officiate but cannot enter as a player", () => {
    const owner = { ownsOrganizingOrganization: true };
    expect(() => register({ premier: true, facts: { A: owner } })).toThrow("owner may not play");
    expect(register({ qualifier: true, facts: { A: owner } }).entrants).toHaveLength(2);
    expect(
      register({ premier: true, officials: ["J"], facts: { J: owner } }).entrants,
    ).toHaveLength(2);
  });
  it("invitations and other qualifications are checked separately for each role", () => {
    const policy = { officials: ["J"], qualifyingPlayers: ["A", "B"], qualifyingOfficials: ["J"] };
    expect(register(policy).entrants).toHaveLength(2);
    expect(() => register({ ...policy, qualifyingPlayers: ["A", "J"] })).toThrow(
      "B: Player does not meet",
    );
    expect(() => register({ ...policy, qualifyingOfficials: ["A", "B"] })).toThrow(
      "J: Official does not meet",
    );
  });
  it("declared employees may play locally unless declined and may officiate at premier events", () => {
    const employee = { riotEmployee: true, declaredToOrganizer: true };
    expect(register({ facts: { A: employee } }).entrants).toHaveLength(2);
    expect(() => register({ facts: { A: { riotEmployee: true } } })).toThrow("declaration");
    expect(() =>
      register({ facts: { A: { ...employee, organizerDeclinedEmployee: true } } }),
    ).toThrow("organizer acceptance");
    for (const policy of [{ premier: true }, { qualifier: true }])
      expect(() => register({ ...policy, facts: { A: employee } })).toThrow(
        "Employees may not play",
      );
    expect(
      register({ premier: true, officials: ["J"], facts: { J: employee } }).entrants,
    ).toHaveLength(2);
  });
  it("otherwise eligible relatives and housemates may play locally and at premier or qualifier events", () => {
    const families = [{ relatedToRiotEmployee: true }, { livesWithRiotEmployee: true }];
    for (const family of families) {
      for (const designation of [{}, { premier: true }, { qualifier: true }]) {
        const facts = { A: { ...family, organizerDeclinedEmployee: true } };
        expect(register({ ...designation, facts }).entrants.map((e) => e.id)).toEqual(["A", "B"]);
        expect(() =>
          register({ ...designation, facts: { A: { ...family, suspended: true } } }),
        ).toThrow("Suspended");
      }
      expect(() =>
        register({
          premier: true,
          facts: { A: { ...family, riotEmployee: true, declaredToOrganizer: true } },
        }),
      ).toThrow("Employees may not play");
    }
  });
  it("rule 306 covers the product and cash portions of an earned local reward for employees and family", () => {
    const cash = { kind: "cash", amount: 25 };
    const product = { kind: "product", amount: 3 };
    const reward = [product, { kind: "invitation", amount: 1 }, cash];
    for (const affiliation of [
      { riotEmployee: true, declaredToOrganizer: true },
      { livesWithRiotEmployee: true },
      { relatedToRiotEmployee: true },
    ]) {
      const facts = { A: affiliation };
      const local = { local: true, facts };
      const event = register(local);
      expect(localPrizeComponentsUnderRule306(event.entrants[0].id, local, reward)).toEqual([
        product,
        cash,
      ]);
      expect(localPrizeComponentsUnderRule306("B", local, reward)).toEqual([]);
      expect(localPrizeComponentsUnderRule306("A", { ...local, local: false }, reward)).toEqual([]);
      for (const designation of [{ premier: true }, { qualifier: true }]) {
        const covered = localPrizeComponentsUnderRule306("A", { ...local, ...designation }, reward);
        expect(covered).toEqual(affiliation.riotEmployee ? [] : [product, cash]);
      }
      expect(event.entrants[0]).toEqual({ id: "A", submitted: false });
    }
  });
});
