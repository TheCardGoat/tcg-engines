<script lang="ts">
import {
	LORCANA_SIMULATOR_VIEWS,
	LorcanaTabletopSimulator,
	type LorcanaSimulatorFixture,
	type LorcanaSimulatorView,
	type LorcanaZoneId,
	type SimulatorDebugAnimationPlayer,
	type SimulatorDebugAnimationRequest,
} from "$lib";
import type { LorcanaGameContext } from "@/features/simulator/context/game-context.svelte.js";
import { readStoredAnimationSpeed } from "@/features/settings/player-settings-store.svelte.js";
import type { PlayerInteractionView } from "@tcg/lorcana-interaction";
import type { AuthoritativeCommandStatus } from "@tcg/lorcana-engine";
import { LorcanaMultiplayerSimulatorAdapter } from "@/features/simulator-devtools/harness/lorcana-multiplayer-simulator-adapter.js";
import {
	PLAYER_ONE,
	PLAYER_TWO,
	type CanonicalPlayerId,
	type LorcanaBrowserHarness,
	type LorcanaBrowserHarnessAutomatedActionResult,
	type LorcanaBrowserHarnessConfig,
	type LorcanaBrowserHarnessExecuteResult,
	type LorcanaBrowserStatus,
} from "@/features/simulator-devtools/harness/browser-harness";
import { assertLorcanaSimulatorMoveId } from "@/features/simulator/model/contracts";
import { dispatchSimulatorMove } from "@/features/simulator/model/move-dispatch";
import LorcanaDebugControls from "@/features/simulator-devtools/harness/LorcanaDebugControls.svelte";
import { createHumanVsAiContext } from "@/features/simulator-devtools/vs-ai/context.js";
import type { AiPlayMode } from "@/features/simulator-devtools/vs-ai/types.js";
import type { HarnessAiController } from "@/features/simulator-devtools/harness/harness-ai-controller.svelte.js";
import {
	type BrowserTransportConfig,
	DEFAULT_DYNAMIC_CLOCK_CONFIG,
	LorcanaMultiplayerTestEngine,
	normalizeBrowserTransportConfig,
} from "@tcg/lorcana-engine/testing";
import { tick } from "svelte";
import { MatchChatController } from "@/features/match-chat/match-chat-controller.svelte.js";

interface Props {
	browserTransport?: BrowserTransportConfig;
	fixture: LorcanaSimulatorFixture;
	fixtureId?: string;
	view?: LorcanaSimulatorView;
	aiBot?: false | { initialPlayMode?: AiPlayMode; strategyId?: string };
	visualSetup?: false | ((harness: LorcanaBrowserHarness) => Promise<void> | void);
	commandStatusOverride?: AuthoritativeCommandStatus | null;
	supportReminderOverride?: boolean | null;
	staleRecoveryCompletionCountOverride?: number | null;
	enableMatchChat?: boolean;
}

const ZONE_IDS: readonly LorcanaZoneId[] = [
	"deck",
	"hand",
	"play",
	"inkwell",
	"discard",
	"limbo",
];

let {
    browserTransport = { mode: "async", latencyMs: 200, latencyModel: "rtt" },
	// browserTransport = { mode: "sync" },
	fixture,
	fixtureId = fixture.id,
	view = "playerOne",
	aiBot = {},
	visualSetup = false,
	commandStatusOverride = null,
	supportReminderOverride = null,
	staleRecoveryCompletionCountOverride = null,
	enableMatchChat = false,
}: Props = $props();

const aiOrchestratorStore = createHumanVsAiContext(null);

let resetRevision = $state(0);
let wrapperElement = $state<HTMLDivElement | null>(null);
let viewOverride = $state<LorcanaSimulatorView | null>(null);
let serializedState = $state<string>("No state available.");
let serializedBoardProjection = $state<string>(
	"No board projection available.",
);
let serializedInteractionPrompt = $state<string>(
	"No interaction prompt available.",
);
let debugStateId = $state<number | null>(null);
let visualSetupStatus = $state<"idle" | "running" | "done" | "error">("idle");
let visualSetupError = $state("");
let recoveredFeedbackOverride = $state<number | null>(null);
let recoveredFeedbackScheduled = false;

let aiController = $state<HarnessAiController | null>(null);
let aiControllerRevision = 0;

// Taking control temporarily shows the AI seat. Keep the chosen debug view
// independent so a manual swap survives AI state updates.
const currentView = $derived(
	aiController?.state.mode === "takeover"
		? "playerTwo"
		: (viewOverride ?? (LORCANA_SIMULATOR_VIEWS.includes(view) ? view : "playerOne")),
);
const normalizedBrowserTransport = $derived(
	normalizeBrowserTransportConfig(browserTransport),
);
const aiBotEnabled = $derived(aiBot !== false);
const harnessChatController = new MatchChatController({
	gameId: "regression-fixture",
	canSend: true,
	sendMessage: () => {},
});

const testEngine = $derived.by(() => {
	void resetRevision;
	return LorcanaMultiplayerTestEngine.createWithFixture(
		fixture.playerOne,
		fixture.playerTwo,
		{
			browserTransport: normalizedBrowserTransport,
			capturePatches: false,
			initialView: view,
			optimizeInactiveClientProjection: true,
			seed: fixture.seed ?? "simulator-default",
			skipPreGame: fixture.skipPreGame ?? true,
			validateSync: false,
			debugServerCommunication: true,
			showLogs: true,
			logLevel: "trace",
			timeControl: fixture.timeControl ?? (aiBotEnabled
				? { mode: "none" }
				: { mode: "dynamic", config: DEFAULT_DYNAMIC_CLOCK_CONFIG }),
		},
	);
});

// Keep the fixture's Normal default without overwriting a player's saved speed.
const serverGameplaySettings = readStoredAnimationSpeed() ? undefined : ({ animationSpeed: "normal" } as const);

const adapter = $derived.by(
	() =>
		new LorcanaMultiplayerSimulatorAdapter(testEngine, {
			stateUpdateView: currentView,
		}),
);

const engine = $derived(testEngine.getEngineForView(currentView));

const readModel = $derived.by(() => ({
	getMoveLog: (limit?: number, viewOverride?: LorcanaSimulatorView) =>
		adapter.getMoveLog(limit, viewOverride ?? currentView),
	subscribeStateUpdates: (handler: (stateID: number) => void) =>
		adapter.subscribeStateUpdates(handler),
}));

function resolvePlayerId(targetView: LorcanaSimulatorView): string {
	if (targetView === "playerOne") {
		return PLAYER_ONE;
	}

	if (targetView === "playerTwo") {
		return PLAYER_TWO;
	}

	const board = adapter.getBoard("authoritative");
	return (
		board.priorityPlayer ??
		board.choosingFirstPlayer ??
		board.openingTurnPlayer ??
		PLAYER_ONE
	);
}

function getZoneCount(
	boardPlayer: Record<string, unknown>,
	zoneId: LorcanaZoneId,
): number {
	const cards = boardPlayer[zoneId];
	return Array.isArray(cards) ? cards.length : 0;
}

function toCanonicalPlayerId(
	playerId: string | null | undefined,
): CanonicalPlayerId | undefined {
	if (playerId === PLAYER_ONE || playerId === PLAYER_TWO) {
		return playerId;
	}

	return undefined;
}

function getStatus(targetView: LorcanaSimulatorView = "authoritative"): LorcanaBrowserStatus {
	const board = adapter.getBoard(targetView);
	const zoneCounts = Object.fromEntries(
		board.playerOrder.map((playerId) => {
			const boardPlayer = board.players[String(playerId)] ?? {};
			return [
				String(playerId),
				Object.fromEntries(
					ZONE_IDS.map((zoneId) => [
						zoneId,
						getZoneCount(boardPlayer as Record<string, unknown>, zoneId),
					]),
				),
			];
		}),
	) as LorcanaBrowserStatus["zoneCounts"];

	return {
		stateID: board.stateID,
		isMovePending: testEngine.getEngineForView(targetView).isMovePending(),
		openingTurnPlayer: toCanonicalPlayerId(
			board.openingTurnPlayer ?? undefined,
		),
		pendingMulligan: board.pendingMulligan.flatMap((playerId) => {
			const canonicalPlayerId = toCanonicalPlayerId(playerId);
			return canonicalPlayerId ? [canonicalPlayerId] : [];
		}),
		priorityPlayer: toCanonicalPlayerId(board.priorityPlayer ?? undefined),
		choosingFirstPlayer: toCanonicalPlayerId(
			board.choosingFirstPlayer ?? undefined,
		),
		phase: board.phase,
		gameSegment: board.gameSegment,
		turnNumber: board.turnNumber,
		zoneCounts,
	};
}

function getConfig(): LorcanaBrowserHarnessConfig {
	const transportConfig = normalizedBrowserTransport;
	return {
		fixtureId,
		latencyModel:
			transportConfig.mode === "async"
				? transportConfig.latencyModel
				: undefined,
		latencyMs:
			transportConfig.mode === "async" ? transportConfig.latencyMs : undefined,
		transport: transportConfig.mode,
		view: currentView,
	};
}

function swapPlayers(): void {
	viewOverride = currentView === "playerTwo" ? "playerOne" : "playerTwo";
}

function setCurrentView(nextView: LorcanaSimulatorView): void {
	if (currentView === nextView) {
		return;
	}
	viewOverride = nextView;
}

function refreshDebugPayloads(): void {
	debugStateId = testEngine.getStateID();
	serializedState = JSON.stringify(testEngine.getAuthoritativeState(), null, 2);
	serializedBoardProjection = JSON.stringify(
		testEngine.getBoard(currentView),
		null,
		2,
	);
	serializedInteractionPrompt = JSON.stringify(
		interactionViewRef ?? gameContextRef?.interactionView ?? null,
		null,
		2,
	);
}

$effect(() => {
	if (!aiBotEnabled || aiBot === false) {
		aiController?.dispose();
		aiController = null;
		aiOrchestratorStore.set(null);
		return;
	}

	const revision = ++aiControllerRevision;
	let disposed = false;
	const server = testEngine.asServer();
	const initialPlayMode = aiBot.initialPlayMode;
	const requestedStrategyId = aiBot.strategyId;

	void Promise.all([
		import("@tcg/lorcana-engine"),
		import("@/features/simulator-devtools/harness/harness-ai-controller.svelte.js"),
	]).then(([engineModule, controllerModule]) => {
		if (disposed || revision !== aiControllerRevision) {
			return;
		}

		const controller = new controllerModule.HarnessAiController(server, {
			initialPlayMode,
			strategyId: requestedStrategyId ?? engineModule.DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
		});

		aiController?.dispose();
		aiController = controller;
		aiOrchestratorStore.set(controller);
	});

	return () => {
		disposed = true;
		if (revision === aiControllerRevision) {
			aiController?.dispose();
			aiController = null;
			aiOrchestratorStore.set(null);
		}
	};
});

$effect(() => {
	testEngine.setActiveClientView(currentView);
});

function resetToInitialFixture(): void {
	viewOverride = null;
	resetRevision += 1;
}

async function reset(): Promise<void> {
	resetRevision += 1;
	await tick();
	gameContextRef?.refreshFromReadModel("harness:reset");
}

async function execute(
	targetView: LorcanaSimulatorView,
	moveId: string,
	params: Record<string, unknown> = {},
): Promise<LorcanaBrowserHarnessExecuteResult> {
	const normalizedMoveId = assertLorcanaSimulatorMoveId(moveId);
	const result = dispatchSimulatorMove(
		testEngine.getEngineForView(targetView),
		resolvePlayerId(targetView),
		normalizedMoveId,
		params as never,
	);
	if (result.success && gameContextRef && targetView === currentView) {
		gameContextRef.refreshFromReadModel(`harness:${normalizedMoveId}`);
	}

	return {
		success: result.success,
		reason: result.success ? undefined : result.error,
		code: result.success ? undefined : result.errorCode,
	};
}

async function getBoard(targetView: LorcanaSimulatorView) {
	return adapter.getBoard(targetView);
}

async function takeAutomatedActionForCurrentActor(): Promise<LorcanaBrowserHarnessAutomatedActionResult> {
	const server = testEngine.asServer();
	const result = await server.takeAutomatedActionForCurrentActor();
	if (result.finalResult.success && gameContextRef) {
		gameContextRef.refreshFromReadModel("harness:takeAutomatedAction");
	}

	const state = server.getState();
	return {
		success: result.finalResult.success,
		fallbackTaken: result.fallbackTaken,
		gameOver: server.isGameOver(),
		winner: server.getWinner() ?? undefined,
		bagCount: state.G.triggeredAbilities?.bag.items.length ?? 0,
		pendingCount: state.G.pendingEffects.length,
	};
}

let gameContextRef = $state<LorcanaGameContext | null>(null);
let interactionViewRef = $state<PlayerInteractionView | null>(null);

$effect(() => {
	if (
		!gameContextRef ||
		staleRecoveryCompletionCountOverride === null ||
		recoveredFeedbackScheduled
	) return;
	recoveredFeedbackScheduled = true;
	const timer = setTimeout(() => {
		recoveredFeedbackOverride = staleRecoveryCompletionCountOverride;
	}, 1_200);
	return () => clearTimeout(timer);
});

async function runAnimation(): Promise<boolean> {
	return false;
}

function handleRunAnimation(
	animation: SimulatorDebugAnimationRequest,
): boolean {
	if (!gameContextRef) {
		return false;
	}
	return gameContextRef.runAnimation(animation);
}

function handleRunQuestAnimation(
	cardId: string,
	player: SimulatorDebugAnimationPlayer,
	loreGained: number,
): boolean {
	if (!gameContextRef) {
		return false;
	}
	const side =
		player === "player_one" ? ("playerOne" as const) : ("playerTwo" as const);
	return gameContextRef.runQuestAnimation(cardId, side, loreGained);
}

function handleRunChallengeAnimation(
	attackerId: string,
	defenderId: string,
	player: SimulatorDebugAnimationPlayer,
	preview: {
		attackerDamageDealt: number;
		defenderDamageDealt: number;
		defenderKind: "character" | "location";
		attackerWouldBeBanished: boolean;
		defenderWouldBeBanished: boolean;
		attackerDamageIsReduced: boolean;
		defenderDamageIsReduced: boolean;
	},
): boolean {
	if (!gameContextRef) {
		return false;
	}
	const side =
		player === "player_one" ? ("playerOne" as const) : ("playerTwo" as const);
	return gameContextRef.runChallengeAnimation(
		attackerId,
		defenderId,
		side,
		preview,
	);
}

const browserHarness: LorcanaBrowserHarness = {
	getConfig,
	reset,
	execute,
	takeAutomatedActionForCurrentActor,
	getBoard,
	getStatus: async (targetView) => getStatus(targetView),
	runAnimation,
};

$effect(() => {
	const setup = visualSetup;
	if (!setup || visualSetupStatus !== "idle") {
		return;
	}

	visualSetupStatus = "running";
	void Promise.resolve(setup(browserHarness))
		.then(() => {
			visualSetupStatus = "done";
			visualSetupError = "";
			refreshDebugPayloads();
		})
		.catch((error: unknown) => {
			visualSetupStatus = "error";
			visualSetupError = error instanceof Error ? error.message : String(error);
		});
});

$effect(() => {
	refreshDebugPayloads();

	const unsubscribe =
		currentView === "authoritative"
			? testEngine.getServerEngine().onStateUpdate(() => {
					refreshDebugPayloads();
				})
			: testEngine.getClientEngine(currentView)?.engine.onStateUpdate(() => {
					refreshDebugPayloads();
				}) ?? (() => {});

	return () => {
		unsubscribe();
	};
});

$effect(() => {
	window.__lorcanaTestHarness = browserHarness;

	return () => {
		if (window.__lorcanaTestHarness === browserHarness) {
			delete window.__lorcanaTestHarness;
		}
	};
});
</script>

<div
	data-testid="lorcana-test-harness"
	class="relative h-full w-full"
	bind:this={wrapperElement}
>
  <LorcanaTabletopSimulator
    {engine}
    {readModel}
    {serverGameplaySettings}
    bind:gameContext={gameContextRef}
    bind:interactionView={interactionViewRef}
    {commandStatusOverride}
    {supportReminderOverride}
    staleRecoveryCompletionCountOverride={recoveredFeedbackOverride}
    matchChatController={enableMatchChat ? harnessChatController : null}
  />

  <LorcanaDebugControls
    {wrapperElement}
    {fixtureId}
    view={currentView}
    stateId={debugStateId}
    {serializedState}
    {serializedBoardProjection}
    {serializedInteractionPrompt}
    onViewChange={setCurrentView}
    onSwapPlayers={swapPlayers}
    onReset={resetToInitialFixture}
    onRefresh={refreshDebugPayloads}
    onRunAnimation={handleRunAnimation}
    onRunQuestAnimation={handleRunQuestAnimation}
    onRunChallengeAnimation={handleRunChallengeAnimation}
  />

  {#if visualSetupStatus === "running"}
    <div
      data-testid="visual-setup-status"
      class="pointer-events-none absolute left-4 top-4 z-[2147483647] border border-[#3f3f46] bg-[#09090b]/95 px-3 py-2 text-sm font-medium text-[#f4f4f5] shadow-xl shadow-black"
    >
      Preparing visual check
    </div>
  {:else if visualSetupStatus === "error"}
    <div
      data-testid="visual-setup-error"
      class="pointer-events-none absolute left-4 top-4 z-[2147483647] max-w-md border border-[#7f1d1d] bg-[#450a0a]/95 px-3 py-2 text-sm font-medium text-[#fee2e2] shadow-xl shadow-black"
    >
      Visual check failed: {visualSetupError}
    </div>
  {/if}

</div>
