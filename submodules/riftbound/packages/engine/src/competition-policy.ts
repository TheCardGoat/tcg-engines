/** Tournament 104. Only trusted competition setup supplies official source documents. */
export interface PolicyClause<T> {
  document: string;
  revision: string;
  value: T;
}

export interface EventPolicyAddendum<T> extends PolicyClause<T> {
  eventId: string;
}

function applicableClause<T>(
  base: PolicyClause<T>,
  eventId?: string,
  addendum?: EventPolicyAddendum<T>,
): PolicyClause<T> {
  return eventId && addendum?.eventId === eventId ? addendum : base;
}

export function resolveCompetitionClause<T>(sources: {
  core: PolicyClause<T>;
  tournament: readonly (PolicyClause<T> & { language: string })[];
  eventId?: string;
  addendum?: EventPolicyAddendum<T>;
}): PolicyClause<T> {
  // A translation cannot introduce a clause absent from the authoritative English policy.
  return applicableClause(
    sources.tournament.find((clause) => clause.language.split("-")[0].toLowerCase() === "en") ??
      sources.core,
    sources.eventId,
    sources.addendum,
  );
}

export type DrawnBattlefieldReuse = "immediate" | "deferred";
export interface MatchCompetition {
  eventId: string;
  drawnStarterAddendum?: EventPolicyAddendum<"retain" | "random">;
  drawnSideboardingAddendum?: EventPolicyAddendum<boolean>;
  drawnBattlefieldAddendum?: EventPolicyAddendum<DrawnBattlefieldReuse>;
}

export function drawnBattlefieldPolicy(
  policy: "core" | "tournament",
  competition?: MatchCompetition,
): PolicyClause<DrawnBattlefieldReuse> {
  const core = { document: "Core 488", revision: "2026-10-09", value: "deferred" } as const;
  if (policy === "core") return core;
  return resolveCompetitionClause<DrawnBattlefieldReuse>({
    core,
    tournament: [
      {
        document: "Tournament 406.1.b",
        revision: "2026-10-09",
        language: "en",
        value: "immediate",
      },
    ],
    eventId: competition?.eventId,
    addendum: competition?.drawnBattlefieldAddendum,
  });
}

/** Tournament 403.10 and 407.4 apply independently of the battlefield clause. */
export function drawnGamePreparation(competition?: MatchCompetition) {
  function resolve<T>(document: string, value: T, addendum?: EventPolicyAddendum<T>) {
    const english = { document, revision: "2026-10-09", language: "en", value };
    return applicableClause(english, competition?.eventId, addendum).value;
  }
  return {
    starter: resolve("Tournament 407.4", "retain", competition?.drawnStarterAddendum),
    sideboarding: resolve("Tournament 403.10", false, competition?.drawnSideboardingAddendum),
  };
}
