export interface DamageStrike {
  /** Simultaneous local contacts when no public source trajectory is supplied. */
  localImpacts?: boolean;
  /** Preserve distinct ordered outcomes, including repeated hits on the same target. */
  sequentialTargets?: boolean;
  key: number;
  fromX: number;
  fromY: number;
  /** Equal group indexes land together; increasing indexes are separate beats. */
  targets: {
    x: number;
    y: number;
    amount: number;
    group?: number;
    impactElement?: Element;
    origin?: { x: number; y: number };
  }[];
}
export interface CardDeparture {
  key: number;
  instanceId: string;
  fromX: number;
  fromY: number;
  fromWidth: number;
  fromHeight: number;
  toX: number;
  toY: number;
  artUrl?: string;
  name: string | null;
}
