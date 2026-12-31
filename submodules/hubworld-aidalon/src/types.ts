export type Seat = 0 | 1;
export const districts = ["archives", "council", "network"] as const;
export type District = (typeof districts)[number];
export type Timing = "action" | "instant" | "reaction" | "discover" | "confront";

export interface CardDefinition {
  id: string;
  name: string;
  subtitle?: string;
  type: "agent" | "obstacle" | "source" | "moment" | "seeker";
  cost?: number;
  barrier?: number;
  scrap?: number;
  unique?: boolean;
  rush?: number;
  cache?: number;
  refund?: number;
  collectShards?: number;
  collectCards?: number;
  shardLimit?: number;
  councilLimit?: number;
  cipher?: string;
  text?: string;
  image?: string;
  abilities?: readonly { timing: Timing; text: string; actions?: number; resolveConfront?: true }[];
}

export interface CardView {
  /** Current costs on a visible grid card, including active modifiers. */
  shardCost?: number;
  barrierCost?: number;
  scrapCost?: number;
  id: string;
  definition: CardDefinition | null;
  forged: boolean;
  exhausted: boolean;
  tokens: number;
}

export interface PlayerView {
  name: string;
  shards: number;
  heat: number;
  actions: number;
  seeker: CardView;
  grid: (CardView | null)[];
  council: CardView[];
  archives: CardView[];
  scrap: CardView[];
  score: CardView[];
  networkCount: number;
  /** Cards both seats have discovered and seen return to the top, in order. */
  knownNetwork?: CardDefinition[];
  /** Unordered faces known to remain in each shuffled district. */
  knownDistricts?: Partial<Record<"council" | "archives", CardDefinition[]>>;
}

export interface Move {
  id: string;
  kind: string;
  label: string;
  cardId?: string;
  slot?: number;
  from?: number;
  district?: District;
  selected?: boolean;
  targetSeat?: Seat;
}

export type Phase =
  | "mulligan"
  | "instant"
  | "action"
  | "encounter"
  | "passSlot"
  | "heat"
  | "breachComplete"
  | "engage"
  | "barrier"
  | "scrap"
  | "refresh"
  | "finished";
export interface PublicTarget {
  seat: Seat;
  slot?: number;
  district?: District;
}

export interface WindowContext {
  /** Set only when target locates the public source of a resolving ability. */
  abilitySource?: true;
  text: string;
  seat?: Seat;
  target?: PublicTarget;
}

export interface GameView {
  windowContext: WindowContext | null;
  round: number;
  phase: Phase | "ability" | "reaction";
  prompt: string;
  /** The searching seat can inspect the whole Network for the duration of a search. */
  search?: CardDefinition[];
  effect?: import("./cards/choices").CardChoice["kind"];
  active: Seat;
  actor: Seat;
  firstPlayer: Seat;
  winner: Seat | "draw" | null;
  players: [PlayerView, PlayerView];
  moves: Move[];
  log: string[];
  delve: { district: District; row: number; attacker: Seat } | null;
  engaged: CardView | null;
  setAside: CardView[];
}

export interface Card {
  id: string;
  def: string;
  forged: boolean;
  exhausted: boolean;
  tokens: number;
}
export interface Player {
  name: string;
  shards: number;
  heat: number;
  actions: number;
  actionsTaken: number;
  seeker: Card;
  grid: (Card | null)[];
  network: Card[];
  knownNetwork?: string[];
  oncePerRound?: Record<string, number>;
  knownDistricts?: Partial<Record<"council" | "archives", string[]>>;
  council: Card[];
  archives: Card[];
  scrap: Card[];
  score: Card[];
}
export interface Delve {
  attacker: Seat;
  district: District;
  row: number; // Front = 0. District = 3.
  engaged: Card | null;
  confront: boolean;
  engagementBarrier?: number;
  engagementScrap?: number;
  engagementMoved?: true;
  barrierBonuses?: Record<string, number>;
  triggerIndex: number;
  bottomFirst?: true;
  remaining: number;
  aside: Card[];
  outside?: {
    momentOwner?: Seat;
    resolvingMoment?: Card;
    phase: Phase;
    actor: Seat;
    delve: Delve | null;
    reactions: ReactionFrame[];
    pendingEvents: GameEvent[];
  };
}
export interface AbilityWindow {
  resolvingMoment?: Card;
  abilityIndex?: number;
  effect?: import("./cards/choices").CardChoice;
  source: string;
  resumeActor: Seat;
  text: string;
  controller: Seat;
  resume: "action" | "instant" | "trigger" | "repeat" | "cipher" | "refund" | "reaction";
}
export interface GameState {
  effectRequest?:
    | { type: "repeat"; index: number }
    | { type: "endDelve" | "avoid" }
    | { type: "redirect"; district: District; row: number }
    | { type: "discoverCouncil"; owner: Seat; count: number }
    | { type: "discover"; owner: Seat; cardId: string };
  version: 1;
  cardPool?: "registered";
  lastPublicAction?: { logIndex: number; seat: Seat; target?: PublicTarget };
  pendingEvents: GameEvent[];
  event?: GameEvent;
  reactions: ReactionFrame[];
  random: number;
  round: number;
  phase: Phase;
  active: Seat;
  actor: Seat;
  firstPlayer: Seat;
  winner: Seat | "draw" | null;
  players: [Player, Player];
  selected: string[];
  mulligansDone: number;
  awaitingRefreshDraw?: true;
  passes: number;
  nextWindow: "main" | "approach";
  windowLogStart?: number;
  delve: Delve | null;
  ability: AbilityWindow | null;
  log: string[];
}

export interface GameEvent {
  type:
    | "stage"
    | "forge"
    | "breach"
    | "round"
    | "shift"
    | "swap"
    | "reset"
    | "leaveGrid"
    | "moment"
    | "approach"
    | "passSlot"
    | "startDiscovery"
    | "engagement"
    | "trigger"
    | "discovered"
    | "endDelve";
  seat: Seat;
  cardId?: string;
  slot?: number;
  district?: District;
  abilityIndex?: number;
  canceled?: true;
  repeat?: true;
  /** An inner confront ability, separate from the discovery that called it. */
  asConfront?: true;
  resolvingMoment?: Card;
  /** Only cards present at the triggering event can use a deferred reaction. */
  sources?: string[];
  /** Stage event state at the time of staging. Older saves omit this field. */
  stagedForged?: boolean;
  used: string[];
}

// Reactions interrupt the current step. Popping its frame restores the decision owner.
export interface ReactionFrame {
  event: GameEvent;
  following: GameEvent[];
  resumeActor: Seat;
  priority: Seat;
  passes: number;
}
