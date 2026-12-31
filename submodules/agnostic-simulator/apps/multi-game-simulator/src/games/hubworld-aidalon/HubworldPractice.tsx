import { registerHubworldAudio } from "./audio";
import { useActionMotion } from "../../simulator/action-motion";
import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { useSimulatorAudio } from "../../simulator/audio";
import { planMove, planAutomaticMove } from "./motion";
import { useElementSize, useMediaQuery, useLocalStorage } from "@mantine/hooks";
import { Button, Modal } from "@mantine/core";
import {
  CardFace,
  CardFan,
  FaceDownCards,
  CardGrid,
  CardInspectionDialog,
  hiddenCardEntity,
  PostGameModal,
  SimulatorEntityVisualProvider,
  type SimulatorEntityVisualProps,
} from "@tcg/simulator-ui";
import {
  EllipsisVertical,
  Menu,
  BookOpen,
  Search,
  History,
  Layers3,
  Repeat2,
  Shield,
  Info,
  Zap,
  MousePointer2,
  Clock3,
  Anvil,
  Gem,
  Layers,
} from "lucide-react";
import {
  chooseBotMove,
  createGame,
  projectGame,
  starterDecks,
  type BotStrategy,
  type CardView,
  type GameView,
  type Move,
  type Seat,
} from "@tcg/hubworld-aidalon-engine";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { useSimulatorMotion } from "../../simulator/settings/useSimulatorMotion";
import { showMove, needsPriority } from "./feedback";
import { useRef, useEffect, useMemo, useState, type CSSProperties } from "react";
import { HubworldBoard, type BoardPick } from "./HubworldBoard";
import { cardEntity, CardPeek, CardTile, PrintedCard } from "./Cards";
import {
  isPriorityPass,
  newSession,
  playMove,
  readSession,
  saveSession,
  type Session,
  type PracticeMode,
  shouldYield,
} from "./session";
import { cardFaceUrl, skyrailArtUrl } from "./card-art";
import { availableActions } from "./decision-hint";
import { TableInput, PlacementHint, useTouchPreview } from "./TableInput";
import { PlayerHud } from "./PlayerHud";
import { CardMenu, type ContextCard } from "./CardMenu";
import {
  paths,
  rows,
  cardActionLabel,
  cardPlacements,
  isPlacement,
  type Placement,
} from "./card-actions";
import { OpeningCouncil } from "./OpeningCouncil";
import { MatchSetup } from "./MatchSetup";
import { NetworkInspection } from "./NetworkInspection";
import "./hubworld.css";
import "./skyrail.css";
import "./player-ticket.css";
import "./opening-council.css";
import "./inspection.css";
import "./result.css";
import "./mobile.css";
import {
  clampSoundVolume,
  DEFAULT_SIMULATOR_SETTINGS,
} from "../../simulator/settings/simulator-settings";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";

const defaults: [string, string] = [starterDecks[0].id, starterDecks[1].id];
const seatName = (seat: Seat) => `Player ${seat + 1}`;
const phases: Record<GameView["phase"], string> = {
  mulligan: "Opening hand",
  instant: "Instant window",
  action: "Main phase",
  encounter: "Encounter",
  passSlot: "Pass the slot",
  heat: "District breach",
  engage: "Engagement",
  barrier: "Barrier",
  scrap: "Scrap cost",
  refresh: "Refresh",
  finished: "Match complete",
  ability: "Card ability",
  reaction: "Reaction",
  breachComplete: "Complete the breach",
};

type Panel =
  | { type: "help" | "log" }
  | { type: "card"; card: CardView; closing?: boolean }
  | { type: "network"; seat: Seat }
  | { type: "zone"; title: string; cards: CardView[]; note?: string };
function shardsLabel(count: number) {
  return `${count} ${count === 1 ? "shard" : "shards"}`;
}
function AdvanceCountdown({ delay }: { delay: number }) {
  const [seconds, setSeconds] = useState(Math.ceil(delay / 1000));
  useEffect(() => {
    const end = performance.now() + delay;
    const timer = window.setInterval(() => {
      setSeconds(Math.max(1, Math.ceil((end - performance.now()) / 1000)));
    }, 200);
    return () => window.clearInterval(timer);
  }, [delay]);
  return <span aria-hidden="true">{seconds}s</span>;
}

function HubworldCardFace({ entity, density, className, faceProps }: SimulatorEntityVisualProps) {
  return (
    <div className={className}>
      <CardFace as="div" embedded entity={entity} density={density} {...faceProps} />
    </div>
  );
}

export default function HubworldPractice() {
  return (
    <SimulatorEntityVisualProvider renderer={HubworldCardFace}>
      <HubworldTable />
    </SimulatorEntityVisualProvider>
  );
}

function deferResult(cue: SimulatorAudioCueId) {
  return cue === "game.win" || cue === "game.loss";
}

function HubworldTable() {
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    const props = [
      "ticket-identity",
      "ticket-priority",
      "symbols",
      "districts",
      "carriage",
      "key",
      "sign",
      "punch",
      "station",
      "railcar",
    ] as const;
    const assets = props.map((prop) => {
      const img = new Image();
      img.src = skyrailArtUrl(prop);
      return img.decode?.().catch(() => {});
    });
    const finish = () => {
      if (live) setLoaded(true);
    };
    if (assets.every((a) => !a)) finish();
    else void Promise.all(assets).then(finish);
    const timeout = setTimeout(finish, 4000);
    return () => {
      live = false;
      clearTimeout(timeout);
    };
  }, []);
  const [ready, setReady] = useState(false);
  const [reviewBoard, setReviewBoard] = useState(false);
  const returnButton = useRef<HTMLButtonElement>(null);
  const [setup, setSetup] = useState(false);
  const [decks, setDecks] = useState<[string, string]>(defaults);
  const [mode, setMode] = useState<PracticeMode>("bot");
  const [strategy, setStrategy] = useState<BotStrategy>("balanced");
  const [reviewedCard, setReviewedCard] = useState<string | null>(null);
  const [first, setFirst] = useState<Seat>(0);
  const [viewer, setViewer] = useState<Seat | null>(null);
  const [choosingMode, setChoosingMode] = useState(false);
  const [skippedForge, setSkippedForge] = useState<string[]>([]);
  const [passThroughRound, setPassThroughRound] = useState<Partial<Record<Seat, number>>>({});
  const [placing, setPlacing] = useState<{ card: CardView; kind: Placement } | null>(null);
  const [menu, setMenu] = useState<ContextCard | null>(null);
  const { settings, setSoundVolume } = useSimulatorSettings();
  const { speed, reducedMotion } = useSimulatorMotion();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    document.title = "Hubworld: Aidalon · Local practice";
    const restored = readSession();
    setSession(restored);
    if (restored) {
      setStrategy(restored.record.strategy ?? "balanced");
      setMode(restored.record.mode ?? "hotseat");
      setDecks(restored.record.decks);
      setFirst(restored.record.firstPlayer);
    }
    setReady(true);
  }, []);
  const inSetup = !session || setup;
  const preview = useMemo(() => createGame({ decks, firstPlayer: first, seed: 1 }), [decks, first]);
  const game = !inSetup && session ? session.state : preview;
  const botMode = (inSetup ? mode : session.record.mode) === "bot";
  const perspective = botMode ? 0 : (viewer ?? game.actor);
  const view = useMemo(() => projectGame(game, perspective), [game, perspective]);
  const [finishing, setFinishing] = useState(false);
  const privateSeat =
    ready && !inSetup && (view.winner === null || (botMode && finishing))
      ? botMode
        ? 0
        : viewer === view.actor
          ? viewer
          : null
      : null;
  const botTurn = botMode && !inSetup && view.actor === 1 && view.winner === null;
  const picks = privateSeat === view.actor ? view.moves : [];
  const priorityPass = view.moves.find(isPriorityPass);
  const passMove = !placing ? picks.find(isPriorityPass) : undefined;
  const sharedPass = !inSetup && !botMode && privateSeat === null ? priorityPass : undefined;
  const { ref: handRef, height: handHeight } = useElementSize();
  const { ref: oppositeRef, height: oppositeHeight } = useElementSize();
  const own = view.players[privateSeat ?? view.actor];
  const priorityMode = session?.record.priorityMode ?? "Smart";
  const scheduledPass = botMode && shouldYield(priorityMode, picks) ? passMove : undefined;
  const [audioOpen, setAudioOpen] = useState(false);
  const motion = useActionMotion(speed, inSetup ? "setup" : String(privateSeat));
  const { playCue } = useSimulatorAudio();
  useEffect(registerHubworldAudio, []);
  const [lastVolume, setLastVolume] = useLocalStorage({
    key: "tcg:hubworld-aidalon:sfx-volume-before-mute:v1",
    defaultValue: DEFAULT_SIMULATOR_SETTINGS.soundVolume,
  });
  function changeVolume(value: number) {
    if (value === 0 && settings.soundVolume > 0) setLastVolume(settings.soundVolume);
    setSoundVolume(value);
  }
  const [group, setGroup] = useState<Move[]>([]);
  const pending = useRef<{ before: GameView; move: Move; silent: boolean; label: string } | null>(
    null,
  );
  const reportId = useRef(0);
  const [report, setReport] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    const event = pending.current;
    pending.current = null;
    if (!event) {
      setReport(null);
      return;
    }
    const note = showMove(event.before, view, event.move, reducedMotion, () =>
      playCue("resource.gain"),
    );
    if (note || event.label) setReport({ id: ++reportId.current, text: note || event.label });
    const priority =
      needsPriority(event.before, view) && !scheduledPass
        ? window.setTimeout(
            () => playCue("choice.confirm"),
            event.silent ? 0 : cardMotionMs("tap", speed),
          )
        : undefined;
    const result =
      view.winner !== null && view.winner !== "draw"
        ? window.setTimeout(
            () => playCue(view.winner === 0 ? "game.win" : "game.loss"),
            reducedMotion ? 450 : 1620,
          )
        : undefined;
    return () => {
      clearTimeout(priority);
      clearTimeout(result);
    };
  }, [view]);

  useEffect(() => {
    if (!finishing) return;
    const timer = window.setTimeout(() => setFinishing(false), reducedMotion ? 750 : 2050);
    return () => window.clearTimeout(timer);
  }, [finishing, reducedMotion]);
  useEffect(() => {
    if (!report) return;
    const timer = setTimeout(() => setReport(null), 1500);
    return () => clearTimeout(timer);
  }, [report]);
  const opening = view.phase === "mulligan";
  const portrait = useMediaQuery("(max-width: 700px) and (orientation: portrait)");
  const mobileReview = !finishing && portrait && !inSetup && view.winner !== null;
  const mobile = portrait && !opening && (privateSeat !== null || mobileReview);
  const advance =
    botMode &&
    priorityMode !== "Manual" &&
    session?.record.advanceEmpty !== false &&
    view.phase === "passSlot" &&
    view.delve?.attacker === 0 &&
    view.delve.row < 3 &&
    !view.players[1].grid[view.delve.row * 3 + paths.indexOf(view.delve.district)]
      ? picks.find((m) => m.kind === "continue")
      : undefined;
  const [reading, setReading] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const paused = !loaded || toolsOpen || audioOpen || group.length > 0 || (!!advance && reading);
  const hold = paused || !!panel || !!menu || choosingMode;
  const advanceDelay = Math.max(
    mobile ? 3000 : 2400,
    motion.duration + cardMotionMs("settle", speed),
  );
  const missedForge = own.grid.find(
    (card) => card && !card.forged && skippedForge.includes(card.id),
  );
  const engagement = view.engaged?.id ?? null;
  const review =
    priorityMode === "Manual" && botTurn && engagement !== null && reviewedCard !== engagement;
  useEffect(() => {
    if (!engagement) setReviewedCard(null);
  }, [engagement]);
  useEffect(() => {
    if (!session || hold || (!botTurn && !scheduledPass && !advance) || review) return;
    const timer = window.setTimeout(
      () => {
        const move =
          advance ??
          scheduledPass ??
          chooseBotMove(projectGame(session.state, 1), session.record.strategy);
        if (!move) return;
        if (scheduledPass) {
          const ids = view.moves.flatMap((m) => (m.kind === "forge" && m.cardId ? [m.cardId] : []));
          if (ids.length) setSkippedForge((prev) => [...new Set([...prev, ...ids])]);
        }
        const next = playMove(session, move.id);
        if (next.state.winner !== null) setFinishing(true);
        setReading(false);
        const plan = planAutomaticMove(session.state, next.state, move);
        if (plan && next.state.winner !== null)
          plan.paths = plan.paths.filter((path) => !path.to.endsWith(":score"));
        const silent = !!scheduledPass || isPriorityPass(move);
        pending.current = {
          before: view,
          move,
          silent,
          label: silent ? "" : (plan?.label.replace(/^P2 · /, "Computer · ") ?? ""),
        };
        if (plan)
          motion.present(
            {
              ...plan,
              externalCaption: true,
              // The result follows the winning capture. All card contacts
              // use the same arrival batch as pass-and-play.
              externalAudio: deferResult,
            },
            "0",
          );
        setSession(next);
        setSaveError(!saveSession(next));
        setPlacing(null);
        setMenu(null);
      },
      Math.max(
        motion.duration + cardMotionMs("settle", speed),
        advance
          ? advanceDelay
          : scheduledPass
            ? view.moves.length > 1
              ? 650
              : 140
            : engagement
              ? 1850
              : view.phase === "mulligan"
                ? 450
                : 1000,
      ),
    );
    return () => window.clearTimeout(timer);
  }, [
    session,
    botTurn,
    review,
    scheduledPass,
    advanceDelay,
    view,
    engagement,
    advance,
    hold,
    motion.duration,
    motion.present,
    speed,
    botMode,
  ]);
  const touch = useTouchPreview(view, mobile || (portrait && opening));
  const [overview, setOverview] = useLocalStorage({
    key: "tcg.hubworld-aidalon.overview",
    defaultValue: false,
  });
  const toolsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!mobile) setToolsOpen(false);
  }, [mobile]);

  const placements = cardPlacements(picks, placing?.card.id, placing?.kind);
  const otherChoices = picks.filter(
    (m) =>
      !isPriorityPass(m) &&
      !m.cardId &&
      m.slot === undefined &&
      m.kind !== "draw" &&
      m.kind !== "gain" &&
      !m.district &&
      !(m.kind === "effect" && m.targetSeat !== undefined),
  );
  const north: Seat = perspective === 0 ? 1 : 0;
  const south: Seat = perspective;
  const delve = view.delve;
  const route = delve
    ? `${delve.attacker === south ? "Their" : "Your"} ${delve.district} · ${rows[delve.row] ?? "Breach"}`
    : null;
  const opponentCount = view.players[north].council.length;
  const cardBacks = useMemo(
    () =>
      Array.from({ length: opponentCount }, (_, index) => ({
        ...hiddenCardEntity(),
        id: `opponent-back-${index}`,
      })),
    [opponentCount],
  );
  const councilDelve = picks.find((move) => move.kind === "delve" && move.district === "council");
  function install(next: Session) {
    setSession(next);
    setSaveError(!saveSession(next));
  }
  function begin() {
    setReviewBoard(false);
    setFinishing(false);
    playCue("deck.shuffle");
    setGroup([]);
    setAudioOpen(false);
    install(newSession(decks, first, mode, strategy));
    setChoosingMode(false);
    setSkippedForge([]);
    setPassThroughRound({});
    setReviewedCard(null);
    setViewer(null);
    setPanel(null);
    setPlacing(null);
    setMenu(null);
    setSetup(false);
  }
  function play(id: string, yieldRound = false, dragged = false) {
    const move = picks.find((m) => m.id === id) ?? (sharedPass?.id === id ? sharedPass : undefined);
    if (!session || !move) return;
    let yields = passThroughRound;
    if (yieldRound && !botMode && privateSeat !== null && priorityPass?.id === id) {
      yields = { ...yields, [privateSeat]: view.round };
      setPassThroughRound(yields);
    }
    const next = playMove(session, id, yields);
    setReading(false);

    if (next.state.winner !== null) setFinishing(true);
    const audience =
      botMode || (next.state.winner === null && next.state.actor === privateSeat)
        ? privateSeat
        : null;
    const plan = planMove(session.state, next.state, move, audience, dragged && audience !== null);
    if (botMode && next.state.winner !== null)
      plan.paths = plan.paths.filter((path) => !path.to.endsWith(":score"));
    if (botMode) {
      pending.current = { before: view, move, silent: false, label: plan.label };
      plan.externalCaption = true;
      plan.externalAudio = deferResult;
    }
    motion.present(plan, String(botMode ? 0 : next.state.winner === null ? audience : null));
    setGroup([]);
    install(next);
    if (next.state.actor !== privateSeat || next.state.winner !== null) setViewer(null);
    setPlacing(null);
    setMenu(null);
    setPanel(null);
  }
  function selectCard(card: CardView, element: HTMLElement) {
    const choices = picks.filter((m) => m.cardId === card.id);
    const immediate = choices.find((m) => m.kind === "archive" || m.kind === "effect");
    if (immediate) {
      play(immediate.id);
      return;
    }
    if (!choices.length) {
      setPanel({ type: "card", card });
      return;
    }
    const kind = choices[0].kind;
    if (isPlacement(kind) && choices.every((move) => move.kind === kind)) {
      setMenu(null);
      setPlacing({ card, kind });
      return;
    }
    if (choices.length === 1) {
      play(choices[0].id);
      return;
    }
    setPlacing(null);
    setMenu({ card, element });
  }
  function pickBoard(pick: BoardPick, element: HTMLElement) {
    const seat = mobileReview && botMode ? south : privateSeat;
    if (seat === null) return;
    const player = view.players[pick.seat];
    if ("slot" in pick) {
      const match = [...placements, ...picks.filter((m) => m.kind === "effect")].find(
        (m) => m.slot === pick.slot && (m.targetSeat ?? seat) === pick.seat,
      );
      if (match) {
        play(match.id);
        return;
      }
      const card = player.grid[pick.slot];
      if (card) selectCard(card, element);
      return;
    }
    const district = pick.district;
    const action = picks.find(
      (m) =>
        (m.kind === "draw" && pick.seat === seat && district === "network") ||
        (m.district === district &&
          m.slot === undefined &&
          (m.targetSeat ?? 1 - seat) === pick.seat),
    );
    if (action) {
      play(action.id);
      return;
    }
    if (district === "network") {
      setPanel({ type: "network", seat: pick.seat });
      return;
    }
    const isOwn = pick.seat === seat;
    setPanel({
      type: "zone",
      title: `${seatName(pick.seat)} ${district}`,
      cards: isOwn ? player[district] : [],
      note: isOwn ? undefined : `${player[district].length} cards. The card faces are hidden.`,
    });
  }
  function changeMatch() {
    setViewer(null);
    setPanel(null);
    setPlacing(null);
    setMenu(null);
    setReviewBoard(false);
    setSetup(true);
  }
  const priorityWindow = view.phase === "instant" || view.phase === "reaction";
  const priorityLabel = botTurn
    ? "Computer acting"
    : priorityWindow
      ? "Your response"
      : "Your move";
  function hud(seat: Seat) {
    const seatTarget = picks.find(
      (m) => m.kind === "effect" && m.targetSeat === seat && m.slot === undefined && !m.district,
    );
    return (
      <PlayerHud
        seat={seat}
        player={view.players[seat]}
        bot={botMode}
        ownCouncil={privateSeat === seat}
        first={view.firstPlayer === seat}
        priority={privateSeat !== null && view.actor === seat ? priorityLabel : undefined}
        moves={privateSeat === seat && !placing ? picks : []}
        targetLabel={seatTarget?.label}
        onPlay={play}
        onSeeker={(card, element) => (seatTarget ? play(seatTarget.id) : selectCard(card, element))}
        onZone={(title, cards) => setPanel({ type: "zone", title, cards })}
      />
    );
  }
  const publicContext = priorityWindow || botTurn ? view.windowContext?.text : undefined;
  const phaseTitle = botTurn ? "Computer is playing" : phases[view.phase];
  const responses = picks.filter((move) => !isPriorityPass(move));
  const rival = view.players[view.actor === 0 ? 1 : 0];
  const barrier = view.engaged?.barrierCost ?? view.engaged?.definition?.barrier ?? 0;
  const blockedBarrier = view.phase === "barrier" && !picks.some((m) => m.kind === "payBarrier");
  const heatCost = rival.heat + 1;
  const blockedHeat = view.phase === "heat" && !picks.some((m) => m.kind === "heat");
  const onlyPass = !!passMove && responses.length === 0;
  const showChoices = !placing && responses.length > 0;

  const CueIcon = botTurn ? Clock3 : priorityWindow ? Zap : MousePointer2;
  function respond(m: Move) {
    const card = own.council.find((c) => c.id === m.cardId);
    if (card && isPlacement(m.kind)) {
      setGroup([]);
      setPlacing({ card, kind: m.kind });
      return;
    }
    play(m.id);
  }
  function handCard(card: CardView, index: number) {
    const actions = placing ? placements : picks;
    return (
      <CardTile
        key={card.id}
        mobile={mobile}
        anchor={south + ":council:" + index}
        card={card}
        selected={placing?.card.id === card.id || menu?.card.id === card.id}
        reason={
          placing
            ? "Choose a highlighted destination or cancel"
            : botTurn
              ? "Wait for the computer"
              : view.phase === "refresh"
                ? "Choose a card to archive"
                : card.definition?.type === "moment" && own.shards < (card.definition.cost ?? 0)
                  ? "Play needs " + card.definition.cost + " shards · Have " + own.shards
                  : priorityWindow
                    ? "Only eligible instants and reactions can be used now"
                    : view.phase !== "action"
                      ? "Finish " + phases[view.phase].toLowerCase() + " first"
                      : own.actions === 0
                        ? "No actions left"
                        : card.definition?.type === "moment"
                          ? "No eligible timing or target for this moment"
                          : "No legal destination for this card"
        }
        actionLabel={!placing || mobile ? cardActionLabel(card, actions) : undefined}
        dragCardId={
          picks.some((m) => m.cardId === card.id && isPlacement(m.kind)) ? card.id : undefined
        }
        onInspect={() => setPanel({ type: "card", card })}
        onPick={(element) => selectCard(card, element)}
      />
    );
  }
  function decisionCue() {
    if (finishing) return "Match complete";
    if (botTurn) return review ? "Review card" : "Opponent";
    if (scheduledPass)
      return responses.length
        ? "Passing · " + availableActions(responses, own.council).join(" · ")
        : "Passing…";
    if (placing)
      return `Choose a slot · ${placing.kind === "rush" ? shardsLabel(placing.card.definition?.rush ?? 0) : "1 action"}`;
    if (priorityWindow) {
      if (onlyPass) return mobile ? "Pass to continue" : "Use the Pass lever to continue";
      const labels = availableActions(responses, own.council);
      return (
        <span className="hwa-response-options">
          {labels.map((label) => {
            const options = responses.filter(
              (m) => availableActions([m], own.council)[0] === label.replace(/ \(\d+\)$/, ""),
            );
            const source = [...own.grid, ...own.council].find(
              (c) => c && c.id === options[0]?.cardId,
            );
            const caption =
              source &&
              options.every((m) => m.cardId === source.id) &&
              ["Forge", "Rush", "Use ability", "Play"].includes(label)
                ? cardActionLabel(source, options)
                : label;
            const Icon = label.startsWith("Forge")
              ? Anvil
              : label.startsWith("Collect")
                ? Gem
                : label.startsWith("Play")
                  ? Layers
                  : Zap;
            return (
              <button
                type="button"
                className="hwa-command"
                key={label}
                onClick={() => {
                  const choices = options.filter(
                    (m, i) =>
                      !isPlacement(m.kind) || options.findIndex((o) => o.cardId === m.cardId) === i,
                  );
                  if (choices.length === 1) respond(choices[0]);
                  else setGroup(choices);
                }}
              >
                <Icon aria-hidden size={15} />
                {mobile &&
                label === "Collect" &&
                options.length === 1 &&
                options[0].cardId === own.seeker.id &&
                own.seeker.definition?.collectShards ? (
                  <>Collect +{own.seeker.definition.collectShards} ♦</>
                ) : (
                  caption
                )}
              </button>
            );
          })}
          {!mobile && passMove && <small>or Pass ↘</small>}
        </span>
      );
    }
    if (view.phase === "action") {
      if (missedForge)
        return `Auto-passed Forge · ${missedForge.definition?.name} · Switch to Smart for the next window`;
      if (own.grid.some((card) => card && !card.forged)) return "Forge during an instant window";
      return mobile ? "Choose an action" : "Your move";
    }
    if (view.phase === "encounter" && view.delve && picks.some((m) => m.kind === "confront")) {
      const slot = view.delve.row * 3 + paths.indexOf(view.delve.district);
      const card = rival.grid[slot];
      const cost = card?.barrierCost ?? card?.definition?.barrier;
      return card?.definition?.barrier !== undefined && cost !== undefined
        ? `After abilities · Barrier ${shardsLabel(cost)} · Have ${own.shards}`
        : "Confront triggers abilities · No barrier";
    }
    if (view.phase === "refresh") {
      const limit = own.seeker.definition?.councilLimit ?? 5;
      const excess = own.council.length - limit;
      if (excess > 0)
        return `Archive ${excess} card${excess === 1 ? "" : "s"} · Council limit ${limit}`;
    }
    if (view.phase === "engage") return "Use ability?";
    if (view.phase === "scrap" && view.engaged) {
      const card = view.engaged;
      const cost = card.scrapCost ?? card.definition?.scrap;
      if (card.definition?.cipher)
        return `${picks.some((m) => m.kind === "take") ? "Cipher" : "Cannot secure"} · ${card.definition.cipher}${cost !== undefined && cost > own.shards && !(view.delve?.district === "archives" && view.delve.row === 3) ? " Need " + shardsLabel(cost) + " · Have " + own.shards : ""}`;
      if (picks.some((move) => move.kind === "take"))
        return card.definition?.type === "agent" ? "Agent" : "Discovery";
      const inArchives = view.delve?.district === "archives" && view.delve.row === 3;
      if (!inArchives && cost === undefined) return "No scrap value";
      if (!inArchives && cost !== undefined && cost > own.shards)
        return `Need ${shardsLabel(cost)} · Have ${own.shards}`;
      return "Leave card";
    }
    if (view.phase === "barrier" && !picks.some((move) => move.kind === "payBarrier")) {
      return `Barrier ${shardsLabel(barrier)} · Have ${own.shards}`;
    }
    if (mobile && view.delve) {
      if (view.phase === "passSlot") return advance ? "Auto-advance" : "Continue or retreat?";
      if (view.phase === "heat") return blockedHeat ? "Not enough shards" : "Generate heat?";
      if (view.phase === "encounter") return "Encounter";
    }
    if (view.delve && ["encounter", "passSlot", "heat"].includes(view.phase)) {
      const { district, row } = view.delve;
      const name = district[0].toUpperCase() + district.slice(1);
      return `${name} · ${["Front", "Middle", "Back", "Breach"][row]}`;
    }
    return view.prompt;
  }
  function choiceLabel(move: Move) {
    if (move.kind === "continue" && view.delve)
      return mobile ? "Advance" : `Advance → ${["Middle", "Back", "District"][view.delve.row]}`;
    if (move.kind === "retreat") return "Retreat";
    if (move.kind === "leave") return "Leave";
    if (move.kind === "avoid") return "Avoid";
    if (move.kind === "discover") return "Discover";
    const definition = view.engaged?.definition;
    if (move.kind === "skipTrigger") return "Skip";
    if (move.kind === "trigger" && definition) {
      const effect = move.label.replace(`${definition.name} · `, "");
      if (effect === "Use the same effect as the confront ability.") {
        return (
          definition.abilities?.find((ability) => ability.timing === "confront")?.text ?? effect
        );
      }
      return effect;
    }
    if (move.kind === "take" && definition) {
      const label = move.label
        .replace(` ${definition.name} ·`, " ·")
        .replace(/\b1 shards\b/, "1 shard");
      return mobile ? label.replace(/ shards?\b/, " ♦") : label;
    }
    if ((move.kind === "skipHeat" || move.kind === "heat") && view.delve) {
      const defender = view.players[north];
      const district = view.delve.district;
      const count = district === "network" ? defender.networkCount : defender[district].length;
      const pay = move.kind === "heat";
      const heat = defender.heat + Number(pay);
      const reveal = Math.min(count, heat);
      if (mobile)
        return `${pay ? "+1 heat · " + heat + " ♦" : "Breach"} → ${reveal} card${reveal === 1 ? "" : "s"}`;
      const cost = pay ? `+1 heat · ${heat} shard${heat === 1 ? "" : "s"}` : "Breach";
      return `${cost} → ${reveal} card${reveal === 1 ? "" : "s"}`;
    }
    return move.label.replace(/\b1 shards\b/g, "1 shard");
  }
  const trigger = mobile && otherChoices.find((m) => m.kind === "trigger");
  const cue = !opening && privateSeat !== null ? decisionCue() : null;
  const longCue = mobile && !!view.delve && typeof cue === "string" && cue.length > 34;
  const priorityPicker = botMode && !opening && view.winner === null && (
    <div className={mobile ? "hwa-pocket-priority" : "hwa-priority-picker"}>
      <button
        className="hwa-auto"
        type="button"
        aria-expanded={choosingMode}
        aria-label={`Priority: ${priorityMode}`}
        onClick={() => setChoosingMode(!choosingMode)}
      >
        {mobile ? `Priority: ${priorityMode} ▾` : priorityMode + " ▴"}
      </button>
      {choosingMode && session && (
        <div className="hwa-priority-list" role="group" aria-label="Priority modes">
          <strong>Priority · This match</strong>
          <label>
            <input
              type="checkbox"
              disabled={priorityMode === "Manual"}
              checked={priorityMode !== "Manual" && session.record.advanceEmpty !== false}
              onChange={(e) =>
                install({
                  ...session,
                  record: { ...session.record, advanceEmpty: e.target.checked },
                })
              }
            />{" "}
            Auto-advance empty rows
          </label>
          {(["Manual", "Smart", "Full auto-pass"] as const).map((modeName) => (
            <button
              key={modeName}
              type="button"
              aria-pressed={modeName === priorityMode}
              onClick={() => {
                install({
                  ...session,
                  record: { ...session.record, priorityMode: modeName },
                });
                setChoosingMode(false);
                if (modeName !== "Full auto-pass") setSkippedForge([]);
              }}
            >
              <b>{modeName}</b>
              <span>
                {modeName === "Smart"
                  ? "Pass only when you have no response."
                  : modeName === "Manual"
                    ? "Ask before every pass and pause to review discoveries."
                    : "Skip all instants and reactions, including Forge and Collect."}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
  const passButton = (
    <button
      type="button"
      className={mobile ? "hwa-command hwa-pocket-pass" : "hwa-ticket-punch"}
      disabled={!passMove}
      data-required={onlyPass || undefined}
      aria-label={passMove?.label ?? "Pass unavailable"}
      title={passMove?.label ?? "Pass unavailable"}
      onClick={() => passMove && play(passMove.id)}
    >
      <span>Pass</span>
    </button>
  );
  const opponentHand = !opening && (privateSeat !== null || mobileReview) && (
    <div
      className={mobile ? "hwa-pocket-rival" : "hwa-opponent-fan"}
      ref={oppositeRef}
      data-motion-anchor={north + ":council"}
    >
      {mobile ? (
        <FaceDownCards
          count={opponentCount}
          renderBack={() => <span className="hwa-pocket-back" />}
        />
      ) : (
        <div className="hwa-opponent-cards" aria-hidden>
          <CardFan
            entities={cardBacks}
            layoutOverride="desktop"
            cardWidth={oppositeHeight || 64}
            renderCard={() => <span className="hwa-opponent-back" />}
          />
        </div>
      )}
      <button
        aria-label={`Player ${north + 1} council, ${opponentCount} cards`}
        disabled={!!placing || mobileReview}
        aria-description={councilDelve?.label}
        aria-current={
          view.delve?.district === "council" &&
          view.delve.attacker !== north &&
          view.delve.row === 3
            ? "step"
            : undefined
        }
        data-delve={
          (view.delve?.district === "council" && view.delve.attacker !== north) || undefined
        }
        data-window-source={
          (view.windowContext?.target?.district === "council" &&
            view.windowContext.target.seat === north) ||
          undefined
        }
        onClick={(event) => pickBoard({ seat: north, district: "council" }, event.currentTarget)}
      >
        {opponentCount === 0 && <span>Empty hand</span>}
        {!placing && councilDelve && <span className="hwa-station-signal">Delve</span>}
      </button>
    </div>
  );
  return (
    <main
      ref={motion.root}
      className="hwa"
      data-mobile={mobile ? (overview ? "overview" : "tabs") : undefined}
      data-live={!inSetup || undefined}
      data-opening={(!inSetup && opening) || undefined}
      style={
        {
          "--skyrail-ticket-identity": `url("${skyrailArtUrl("ticket-identity")}")`,
          "--skyrail-ticket-priority": `url("${skyrailArtUrl("ticket-priority")}")`,
          "--skyrail-symbols": `url("${skyrailArtUrl("symbols")}")`,
          "--skyrail-districts": `url("${skyrailArtUrl("districts")}")`,
          "--skyrail-carriage": `url("${skyrailArtUrl("carriage")}")`,
          "--rail-key": `url("${skyrailArtUrl("key")}")`,
          "--rail-sign": `url("${skyrailArtUrl("sign")}")`,
          "--skyrail-punch": `url("${skyrailArtUrl("punch")}")`,
          "--skyrail-station": `url("${skyrailArtUrl("station")}")`,
        } as CSSProperties
      }
    >
      {motion.overlay}
      <header className={mobile ? "hwa-pocket-top" : "hwa-top"}>
        {mobile ? (
          <>
            <strong data-motion-anchor={north + ":hud"}>
              {view.players[north].seeker.definition?.name}
              <small>
                Round {view.round} · {mobileReview ? "Match complete" : priorityLabel}
              </small>
            </strong>
            <button aria-label="Log" onClick={() => setPanel({ type: "log" })}>
              <Menu size={20} />
            </button>
            <button aria-label="Table menu" popoverTarget="hwa-table-tools">
              <EllipsisVertical size={21} />
            </button>
          </>
        ) : (
          <div className="hwa-brand">
            <Layers3 size={27} />
            <div>
              <h1>Hubworld: Aidalon</h1>
              <p>{botMode ? "Computer opponent" : "Pass and play"}</p>
            </div>
          </div>
        )}
        <nav
          ref={toolsRef}
          id="hwa-table-tools"
          popover={mobile ? "auto" : undefined}
          onToggle={(e) => {
            setToolsOpen(e.newState === "open");
            if (e.newState === "closed") {
              setAudioOpen(false);
              setChoosingMode(false);
            }
          }}
          className={mobile ? "hwa-pocket-menu" : "hwa-tools"}
          aria-label="Table tools"
          onClick={(e) => {
            if (
              mobile &&
              e.target instanceof Element &&
              !e.target.closest(".hwa-volume") &&
              e.target.closest("button:not([aria-expanded])")
            )
              toolsRef.current?.hidePopover();
          }}
        >
          {mobile && (
            <>
              <button onClick={() => setOverview(!overview)}>
                {overview ? "Tabbed view" : "Overview"}
              </button>
              {privateSeat !== null && (
                <button
                  onClick={() =>
                    setPanel({ type: "zone", title: "Your council", cards: own.council })
                  }
                >
                  Inspect hand
                </button>
              )}
              {priorityPicker}
            </>
          )}
          <button
            title="Sound effects"
            aria-label="Sound effects"
            aria-expanded={audioOpen}
            onClick={() => setAudioOpen(!audioOpen)}
          >
            {settings.soundVolume ? "SFX" : "Off"}
          </button>
          {audioOpen && (
            <div className="hwa-volume">
              <label>
                Sound effects {settings.soundVolume}%
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.soundVolume}
                  onChange={(e) => changeVolume(Number(e.target.value))}
                />
              </label>
              <button
                onClick={() => {
                  changeVolume(
                    settings.soundVolume
                      ? 0
                      : clampSoundVolume(lastVolume) || DEFAULT_SIMULATOR_SETTINGS.soundVolume,
                  );
                }}
              >
                {settings.soundVolume ? "Mute" : "Unmute"}
              </button>
            </div>
          )}
          <button title="Rules" onClick={() => setPanel({ type: "help" })}>
            <BookOpen size={16} />
            <span>Rules</span>
          </button>
          {!mobile && !inSetup && (privateSeat !== null || view.winner !== null) && (
            <button title="Log" onClick={() => setPanel({ type: "log" })}>
              <History size={16} />
              <span>Log</span>
            </button>
          )}
          {!inSetup && !botMode && privateSeat !== null && (
            <button
              title="Hide private view"
              onClick={() => {
                setViewer(null);
                setMenu(null);
                setPlacing(null);
                setPanel(null);
              }}
            >
              <Shield size={16} />
              <span>Hide private view</span>
            </button>
          )}
          {!inSetup && (
            <button title="New match" onClick={changeMatch}>
              <Repeat2 size={16} />
              <span>New match</span>
            </button>
          )}
        </nav>
      </header>
      {!loaded ? (
        <div className="hwa-loading" role="status">
          Preparing the station…
        </div>
      ) : inSetup ? (
        <div className="hwa-lobby">
          {ready && (
            <MatchSetup
              decks={decks}
              onDecks={setDecks}
              first={first}
              onFirst={setFirst}
              mode={mode}
              onMode={setMode}
              strategy={strategy}
              onStrategy={setStrategy}
              onBegin={begin}
              onCancel={session ? () => setSetup(false) : undefined}
            />
          )}
        </div>
      ) : (
        <TableInput
          mobile={mobile}
          viewer={privateSeat}
          view={view}
          moves={picks}
          onMove={(id, dragged) => play(id, false, dragged)}
          reducedMotion={reducedMotion}
          onReject={() => playCue("effect.counter")}
          onPickup={() => {
            playCue("card.move");
            setPlacing(null);
            setMenu(null);
          }}
        >
          <div
            {...touch.handlers}
            className={mobile ? "hwa-pocket" : "hwa-arena"}
            data-motion={reducedMotion ? "off" : "on"}
            data-choosing={showChoices || undefined}
            data-finishing={finishing || undefined}
            data-local-seat={south}
          >
            {report && (
              <div role="status" className="hwa-report">
                <span key={report.id}>{report.text}</span>
              </div>
            )}
            {touch.preview && (
              <CardPeek src={touch.preview.src} side="board" touchY={touch.preview.y} />
            )}
            {group.length > 0 && (
              <div className="hwa-screen">
                <div className="hwa-dialog">
                  <h2>Choose a card</h2>
                  {group.map((m) => (
                    <button key={m.id} className="hwa-command" onClick={() => respond(m)}>
                      {isPlacement(m.kind)
                        ? own.council.find((c) => c.id === m.cardId)?.definition?.name +
                          " · " +
                          shardsLabel(
                            own.council.find((c) => c.id === m.cardId)?.definition?.rush ?? 0,
                          )
                        : m.label}
                    </button>
                  ))}
                  <button className="hwa-command" onClick={() => setGroup([])}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {opening && privateSeat !== null && (
              <OpeningCouncil
                key={privateSeat}
                view={view}
                viewer={privateSeat}
                moves={picks}
                onPlay={play}
                onInspect={(card) => setPanel({ type: "card", card })}
              />
            )}
            {!mobile && opponentHand}
            {!opening && (
              <div className={mobile ? "hwa-pocket-table" : "hwa-fit-frame"}>
                <div className={mobile ? undefined : "hwa-board-stack"}>
                  {!mobile && hud(north)}
                  <div className={mobile ? undefined : "hwa-board-box"}>
                    <HubworldBoard
                      mobile={
                        mobile ? { overview, viewer: south, onPlay: play, opponentHand } : undefined
                      }
                      masked={motion.masked}
                      reducedMotion={reducedMotion}
                      view={view}
                      viewer={mobileReview && botMode ? south : privateSeat}
                      selectedId={placing?.card.id ?? menu?.card.id}
                      moves={picks}
                      selectedPlacements={placements}
                      onSeeker={selectCard}
                      onInspect={(card) => setPanel({ type: "card", card })}
                      onZone={(title, cards) => setPanel({ type: "zone", title, cards })}
                      onInspectNetwork={(seat) => setPanel({ type: "network", seat })}
                      onPick={pickBoard}
                    />
                  </div>
                  {!mobile && hud(south)}
                </div>
              </div>
            )}
            {!opening && privateSeat !== null && (
              <section
                data-motion-anchor={south + ":council"}
                className={mobile ? "hwa-pocket-hand" : "hwa-hand"}
                aria-label="Your council"
                data-delve={
                  (view.delve?.district === "council" && view.delve.attacker !== south) || undefined
                }
                aria-current={
                  view.delve?.district === "council" &&
                  view.delve.attacker !== south &&
                  view.delve.row === 3
                    ? "step"
                    : undefined
                }
              >
                {mobile ? (
                  own.council.map(handCard)
                ) : (
                  <div className="hwa-hand-cards" ref={handRef}>
                    <CardFan
                      ariaLabel="Council cards"
                      fanStyle="spread"
                      entities={own.council.map(cardEntity)}
                      cardWidth={handHeight ? Math.min(230, handHeight * 0.5) : undefined}
                      availableHeight={handHeight}
                      selectedId={placing?.card.id ?? menu?.card.id}
                      renderCard={(_, index) => handCard(own.council[index], index)}
                    />
                  </div>
                )}
              </section>
            )}
            {!opening && privateSeat !== null && (
              <section
                className={mobile ? "hwa-pocket-rail" : "hwa-move-bar"}
                inert={finishing || undefined}
                onPointerMove={(e) => {
                  if (
                    advance &&
                    e.pointerType === "mouse" &&
                    Math.abs(e.movementX) + Math.abs(e.movementY) > 0
                  )
                    setReading(true);
                }}
                onPointerLeave={() => setReading(false)}
                onFocusCapture={(e) => {
                  if (e.target.matches(":focus-visible")) setReading(true);
                }}
                onBlurCapture={() => setReading(false)}
                data-priority={priorityWindow || undefined}
                aria-label="Match decisions"
                aria-live="polite"
              >
                <div
                  className={mobile ? "hwa-pocket-choices" : "hwa-desktop-choices"}
                  data-delve={mobile && route ? true : undefined}
                >
                  {view.setAside?.length > 0 && (
                    <button
                      className="hwa-set-aside"
                      data-motion-anchor="aside"
                      onClick={() =>
                        setPanel({ type: "zone", title: "Set aside", cards: view.setAside })
                      }
                    >
                      <img alt="" src={cardFaceUrl(view.setAside.at(-1)?.definition)} />
                      <span>
                        Set aside <b>{view.setAside.length}</b>
                      </span>
                    </button>
                  )}
                  <h2 data-phase={view.phase} data-bot-turn={botTurn || undefined}>
                    {(!priorityWindow || botTurn || scheduledPass || onlyPass || placing) && (
                      <CueIcon size={17} aria-hidden />
                    )}
                    <PlacementHint view={view} moves={picks}>
                      {trigger || longCue ? (
                        <details open key={view.log.length} className="hwa-pocket-explanation">
                          <summary>{longCue ? phaseTitle : cue}</summary>
                          <span className="hwa-pocket-context">
                            {trigger && <strong>{view.engaged?.definition?.name}</strong>}
                            {trigger ? choiceLabel(trigger) : cue}
                          </span>
                        </details>
                      ) : (
                        cue
                      )}
                    </PlacementHint>
                  </h2>
                  <details
                    className={mobile ? "hwa-pocket-name" : "hwa-move-info"}
                    data-motion-anchor={mobile ? south + ":hud" : undefined}
                    key={`${view.round}-${view.actor}-${view.phase}-${view.log.length}`}
                  >
                    <summary aria-label="Decision details" title="Decision details">
                      {mobile ? (
                        <>
                          <strong>{route ?? own.seeker.definition?.name}</strong>
                          {!route && <small>{priorityLabel}</small>}
                        </>
                      ) : (
                        <Info size={17} aria-hidden />
                      )}
                    </summary>
                    <div>
                      <strong>
                        Round {view.round} · {seatName(view.actor)} · {phaseTitle}
                      </strong>
                      {publicContext && <p>{publicContext}</p>}
                      {view.phase === "encounter" && (
                        <p>
                          {picks.some((m) => m.kind === "avoid") && "Avoid to bypass. "}
                          {picks.some((m) => m.kind === "discover")
                            ? "Discover reveals the card and may trigger abilities."
                            : "Confront resolves abilities, then any barrier."}
                        </p>
                      )}
                      {view.phase === "action" && !botTurn && (
                        <p>{availableActions(picks, own.council).join(" · ")}</p>
                      )}
                      {(priorityWindow || view.phase === "passSlot" || view.phase === "heat") && (
                        <p>{view.prompt}</p>
                      )}
                    </div>
                  </details>
                  <div className={mobile ? "hwa-pocket-actions" : "hwa-phase-actions"}>
                    {!botMode && passThroughRound[privateSeat] === view.round && (
                      <button
                        className="hwa-quiet"
                        onClick={() =>
                          setPassThroughRound({ ...passThroughRound, [privateSeat]: undefined })
                        }
                      >
                        Resume manual priority
                      </button>
                    )}
                    {view.engaged && (
                      <button
                        className="hwa-quiet"
                        aria-label={mobile ? "Inspect " + view.engaged.definition?.name : undefined}
                        onClick={() =>
                          view.engaged && setPanel({ type: "card", card: view.engaged })
                        }
                      >
                        <Search size={13} aria-hidden />{" "}
                        {mobile ? "Inspect" : (view.engaged.definition?.name ?? "Inspect card")}
                      </button>
                    )}
                    {review && (
                      <Button className="hwa-primary" onClick={() => setReviewedCard(engagement)}>
                        Continue computer turn
                      </Button>
                    )}
                    {advance && session && (
                      <button
                        className="hwa-command hwa-stop"
                        key={view.delve?.row}
                        data-held={hold || undefined}
                        aria-label="Stop auto-advance"
                        onClick={() =>
                          install({
                            ...session,
                            record: { ...session.record, advanceEmpty: false },
                          })
                        }
                      >
                        {mobile ? (
                          <>Stop {!hold && <AdvanceCountdown delay={advanceDelay} />}</>
                        ) : hold ? (
                          "Paused · Stop"
                        ) : (
                          "Stop auto-advance"
                        )}
                      </button>
                    )}
                    {placing && (
                      <button className="hwa-quiet" onClick={() => setPlacing(null)}>
                        Cancel
                      </button>
                    )}
                    {!botTurn && (blockedHeat || blockedBarrier) && (
                      <button className="hwa-quiet" disabled>
                        {blockedHeat ? "Generate heat" : "Pay barrier"} ·{" "}
                        {shardsLabel(blockedHeat ? heatCost : barrier)}
                      </button>
                    )}
                    {!botTurn &&
                      !placing &&
                      otherChoices.map((m) => (
                        <Button
                          key={m.id}
                          className="hwa-consent"
                          title={m.label}
                          data-choice={m.kind}
                          onClick={() => play(m.id)}
                        >
                          {mobile && m.kind === "trigger" ? "Use ability" : choiceLabel(m)}
                        </Button>
                      ))}
                    {!botMode && !placing && priorityPass && (
                      <button
                        className="hwa-quiet"
                        aria-label="Pass priority for this round"
                        title="Pass your remaining instant and reaction windows this round"
                        onClick={() => play(priorityPass.id, true)}
                      >
                        Pass round
                      </button>
                    )}
                  </div>
                </div>
                {mobile && passButton}
              </section>
            )}
            {!mobile && priorityPicker}
            {!mobile && !opening && passButton}
            {menu && privateSeat !== null && (
              <CardMenu
                source={menu}
                moves={picks.filter((m) => m.cardId === menu.card.id)}
                onClose={() => setMenu(null)}
                onMove={play}
                onPlace={(kind) => {
                  setPlacing({ kind, card: menu.card });
                  setMenu(null);
                }}
                onInspect={() => {
                  setPanel({ type: "card", card: menu.card });
                  setMenu(null);
                }}
              />
            )}
            {view.winner !== null ? (
              <>
                {mobileReview && (
                  <>
                    <section
                      className="hwa-pocket-hand"
                      aria-label={botMode ? "Your council" : "Final board"}
                    >
                      {botMode && view.players[south].council.map(handCard)}
                    </section>
                    <section className="hwa-pocket-rail" aria-label="Match review">
                      <strong>
                        {view.players[south].seeker.definition?.name} ·{" "}
                        {view.players[south].score.length}/3
                      </strong>
                      <button
                        className="hwa-command"
                        ref={returnButton}
                        onClick={() => setReviewBoard(false)}
                      >
                        Show result
                      </button>
                      {passButton}
                    </section>
                  </>
                )}
                {reviewBoard && !mobileReview && (
                  <Button
                    ref={returnButton}
                    className="hwa-return"
                    onClick={() => setReviewBoard(false)}
                  >
                    Show result
                  </Button>
                )}
                <PostGameModal
                  open={!finishing && !reviewBoard && panel === null}
                  returnFocusRef={returnButton}
                  onClose={() => setReviewBoard(true)}
                  className="hwa-summary"
                  outcome={
                    view.winner === "draw" ? "draw" : botMode && view.winner === 1 ? "loss" : "win"
                  }
                  celebrate={false}
                  title={
                    view.winner === "draw"
                      ? "Draw"
                      : botMode
                        ? view.winner === 0
                          ? "Victory"
                          : "Defeat"
                        : `${seatName(view.winner)} wins`
                  }
                  meta={
                    <div className="hwa-result-body">
                      <div className="hwa-route">Round {view.round}</div>
                      <div className="hwa-standings">
                        {([0, 1] as const).map((seat) => {
                          const player = view.players[seat];
                          return (
                            <div key={seat} data-won={seat === view.winner || undefined}>
                              <span className="hwa-opening-portrait">
                                <img alt="" src={cardFaceUrl(player.seeker.definition)} />
                              </span>
                              <small>
                                {botMode ? (seat === 0 ? "You" : "Computer") : seatName(seat)}
                              </small>
                              <strong>{player.seeker.definition?.name ?? player.name}</strong>
                              <b>{player.score.length}</b>
                            </div>
                          );
                        })}
                      </div>
                      <div className="hwa-route">Agent score</div>
                    </div>
                  }
                  reason={view.log.at(-1)}
                  actions={
                    <div className="hwa-result-actions">
                      <Button variant="default" onClick={() => setReviewBoard(true)}>
                        View board
                      </Button>
                      <Button variant="default" onClick={() => setPanel({ type: "log" })}>
                        Match log
                      </Button>
                      <Button className="hwa-primary" onClick={changeMatch}>
                        Play again
                      </Button>
                    </div>
                  }
                />
              </>
            ) : (
              privateSeat === null && (
                <div className="hwa-screen">
                  <div className="hwa-dialog">
                    <Shield />
                    <small>{sharedPass ? "Shared table" : "Private handoff"}</small>
                    <h2>
                      {sharedPass
                        ? `${seatName(view.actor)} has priority`
                        : `Pass to ${seatName(view.actor)}`}
                    </h2>
                    {sharedPass ? (
                      <>
                        <p>{view.windowContext?.text}</p>
                        <Button className="hwa-consent" onClick={() => play(sharedPass.id)}>
                          {sharedPass.label}
                        </Button>
                      </>
                    ) : (
                      <p>
                        Give the device to {view.players[view.actor].seeker.definition?.name}’s
                        player.
                      </p>
                    )}
                    <Button className="hwa-primary" onClick={() => setViewer(view.actor)}>
                      Open {seatName(view.actor)} view
                    </Button>
                  </div>
                </div>
              )
            )}
          </div>
        </TableInput>
      )}
      {saveError && (
        <p className="hwa-save-error" role="status">
          Match progress is available until you close or reload this page.
        </p>
      )}
      <CardInspectionDialog
        closeButtonProps={{ "aria-label": "Close card details" }}
        opened={panel?.type === "card" && !panel.closing}
        onClose={() => {
          if (panel?.type === "card") setPanel({ ...panel, closing: true });
        }}
        onExitTransitionEnd={() =>
          setPanel((current) => (current?.type === "card" && current.closing ? null : current))
        }
        title="Card details"
        presentation="immersive"
        accent="#e9b869"
        className="hwa-inspection"
        overlayProps={{ backgroundOpacity: 0.73, blur: 4 }}
        transitionProps={{
          duration: reducedMotion ? 0 : cardMotionMs("panel", settings.animationSpeed),
        }}
        data-motion={reducedMotion ? "off" : settings.animationSpeed}
        data-closing={(panel?.type === "card" && panel.closing) || undefined}
      >
        {panel?.type === "card" && <PrintedCard card={panel.card} />}
      </CardInspectionDialog>
      <Modal
        closeButtonProps={{ "aria-label": "Close" }}
        opened={panel !== null && panel.type !== "card"}
        onClose={() => setPanel(null)}
        centered
        size="lg"
        title={
          panel?.type === "help"
            ? "Rules"
            : panel?.type === "log"
              ? "Match log"
              : panel?.type === "network"
                ? `${seatName(panel.seat)} Network`
                : panel?.type === "zone"
                  ? panel.title
                  : "Card details"
        }
      >
        {panel?.type === "help" && (
          <div className="hwa-help">
            <p>
              Secure three opposing agents to win. Stage cards face down to defend your districts,
              and delve along an opposing path to discover cards.
            </p>
            <a
              href="https://earthbornegames.com/wp-content/uploads/HWA001_Quickstart-Guide_web.pdf"
              target="_blank"
              rel="noreferrer"
            >
              Quickstart guide
            </a>
            <a
              href="https://earthbornegames.com/wp-content/uploads/HWA001_Rulebook_web.pdf"
              target="_blank"
              rel="noreferrer"
            >
              Rulebook
            </a>
            <a href="https://rules.hubworldaidalon.com/" target="_blank" rel="noreferrer">
              Rules glossary
            </a>
          </div>
        )}
        {panel?.type === "network" && (
          <NetworkInspection
            seat={panel.seat}
            player={view.players[panel.seat]}
            onRead={(card) => setPanel({ type: "card", card })}
          />
        )}
        {panel?.type === "log" && (
          <ol className="hwa-log">
            {view.log.map((entry, i) => (
              <li key={i}>{entry}</li>
            ))}
          </ol>
        )}
        {panel?.type === "zone" &&
          (panel.cards.length ? (
            <CardGrid
              ariaLabel={panel.title}
              animated={false}
              showTitles
              getCardLabel={(entity) => entity.title}
              entities={panel.cards.map(cardEntity)}
              onSelect={(entity) => {
                const card = panel.cards.find((item) => item.id === entity.id);
                if (card) setPanel({ type: "card", card });
              }}
            />
          ) : (
            <p>{panel.note ?? "This area is empty."}</p>
          ))}
      </Modal>
    </main>
  );
}
