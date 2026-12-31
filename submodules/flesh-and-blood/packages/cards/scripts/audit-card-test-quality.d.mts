export type BehaviorReviewSignal = "title" | "expected-error" | "note";
export interface CardTestQualityIssue {
  readonly code: string;
  readonly message: string;
  readonly line: number;
  readonly column: number;
}

export function behaviorReviewSignals(source: string): BehaviorReviewSignal[];
export function cardTestsForReview(
  packageRoot: string,
  units: Iterable<string>,
): { unit: string; signals: BehaviorReviewSignal[] }[];
export function auditCardTestSource(
  source: string,
  fileName?: string,
  cardFile?: string,
): CardTestQualityIssue[];
export function auditCardTests(options?: {
  packageRoot?: string;
}): (CardTestQualityIssue & { file: string })[];
