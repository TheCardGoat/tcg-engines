export type EventLevel = "casual" | "competitive" | "professional";

/** 702.1 and 703.1 use the same thresholds within their separate warning histories. */
export function upgradesEventWarning(
  level: EventLevel | undefined,
  previousCategory: number,
  previousTotal: number,
): boolean {
  return (
    previousCategory >= 2 ||
    (level === "competitive" && previousTotal >= 5) ||
    (level === "professional" && previousTotal >= 4)
  );
}

interface ParticipantFacts {
  suspended?: boolean;
  playerProhibition?: "riot" | "officialPartner" | "law" | "organizer" | "venue";
  age?: number;
  guardianPermission?: boolean;
  ownsOrganizingOrganization?: boolean;
  riotEmployee?: boolean;
  relatedToRiotEmployee?: boolean;
  livesWithRiotEmployee?: boolean;
  declaredToOrganizer?: boolean;
  organizerDeclinedEmployee?: boolean;
}

/** Eligibility facts come from the organizer. Do not publish them with the event roster. */
export interface EventEligibility {
  /** Organizer-supplied case records under 705.2.d–e. An empty final decision lifts interim measures. */
  discipline?: {
    competition: string;
    cases: readonly {
      participant: string;
      interimSuspensions: readonly string[];
      finalDecision?: { suspendedFrom: readonly string[] };
    }[];
  };
  premier?: boolean;
  qualifier?: boolean;
  officials?: readonly string[];
  dualRolesAllowed?: boolean;
  facts?: Readonly<Record<string, ParticipantFacts>>;
  ageAddendum?: { minimum?: number; maximum?: number; announcedInAdvance: boolean };
  qualifyingPlayers?: readonly string[];
  qualifyingOfficials?: readonly string[];
}

function riotAffiliation(facts: ParticipantFacts): "employee" | "family" | undefined {
  if (facts.riotEmployee) return "employee";
  if (facts.relatedToRiotEmployee || facts.livesWithRiotEmployee) return "family";
}

/** Which earned local reward components are explicitly claimable under 306.2.a. */
export function localPrizeComponentsUnderRule306<T extends { kind: string }>(
  player: string,
  policy: EventEligibility & { local: boolean },
  earned: readonly T[],
): T[] {
  const affiliation = riotAffiliation(participantFacts(policy, player));
  if (!policy.local || !affiliation) return [];
  if (affiliation === "employee" && (policy.premier || policy.qualifier)) return [];
  return earned.filter(({ kind }) => kind === "product" || kind === "cash");
}

function participantFacts(policy: EventEligibility, id: string): ParticipantFacts {
  return policy.facts && Object.hasOwn(policy.facts, id) ? policy.facts[id] : {};
}

/** Tournament 301–306. Premier and qualifier are independent event designations. */
export function validateEventRoster(
  players: readonly string[],
  level: EventLevel,
  policy: EventEligibility,
): void {
  const officials = new Set(policy.officials);
  const entrants = new Set(players);
  for (const id of new Set([...entrants, ...officials])) {
    const facts = participantFacts(policy, id);
    const employee = riotAffiliation(facts) === "employee";
    const plays = entrants.has(id);
    const officiates = officials.has(id);
    const reject = (reason: string): never => {
      throw new Error(`${id}: ${reason}`);
    };
    const discipline = policy.discipline;
    const caseSuspension = discipline?.cases.some(
      (record) =>
        record.participant === id &&
        (record.finalDecision?.suspendedFrom ?? record.interimSuspensions).includes(
          discipline.competition,
        ),
    );
    if (facts.suspended || caseSuspension)
      reject("Suspended participants cannot play or officiate");
    if (plays && officiates) {
      if (policy.premier || !policy.dualRolesAllowed)
        reject("Player and official roles cannot overlap at this event");
      if (level !== "casual") reject("A participating official requires Casual OPL");
    }
    if (officiates && policy.qualifyingOfficials && !policy.qualifyingOfficials.includes(id))
      reject("Official does not meet this event's qualification criteria");
    if (employee && (!facts.declaredToOrganizer || facts.organizerDeclinedEmployee))
      reject("Employee participation requires declaration and organizer acceptance");
    if (!plays) continue;
    if (employee && (policy.premier || policy.qualifier))
      reject("Employees may not play in premier or qualifier competitions");
    if (policy.premier && facts.ownsOrganizingOrganization)
      reject("The organizing organization's owner may not play in its premier competition");
    if (facts.playerProhibition) reject(`Play is prohibited by ${facts.playerProhibition}`);
    if (policy.qualifyingPlayers && !policy.qualifyingPlayers.includes(id))
      reject("Player does not meet this event's qualification criteria");
    if (facts.age !== undefined && (!Number.isInteger(facts.age) || facts.age < 0))
      reject("Invalid player age");
    if (facts.age !== undefined && facts.age < 13 && !facts.guardianPermission)
      reject("Players under thirteen need guardian permission");
    const limits = policy.ageAddendum;
    if (limits && (level !== "casual" || limits.announcedInAdvance)) {
      if (
        facts.age === undefined ||
        facts.age < (limits.minimum ?? 0) ||
        facts.age > (limits.maximum ?? Infinity)
      )
        reject("Player does not meet the event age addendum");
    }
  }
}
