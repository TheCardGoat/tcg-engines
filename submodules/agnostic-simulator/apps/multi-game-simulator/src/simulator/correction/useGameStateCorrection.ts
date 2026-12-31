import { useCallback, useEffect, useRef, useState } from "react";
import type { PendingProposal, PlayableGameSlug } from "@tcg/protocol";
import { acquireRootGatewayHandle } from "../../lib/gateway/root-socket";

type MatchToolAction =
  | "enable_manual_mode"
  | "disable_manual_mode"
  | "enable_free_text_chat"
  | "undo";

function toolAction(action: string, includeChatAndUndo: boolean): action is MatchToolAction {
  return (
    action === "enable_manual_mode" ||
    action === "disable_manual_mode" ||
    (includeChatAndUndo && (action === "enable_free_text_chat" || action === "undo"))
  );
}

/** Shared proposal lifecycle. The server is the sole source of correction permission. */
export function useGameStateCorrection(options: {
  gameSlug: PlayableGameSlug;
  gameId: string | undefined;
  viewerId: string | undefined;
  stateVersion: number;
  connected: boolean;
  includeChatAndUndo?: boolean;
  onError: (message: string) => void;
}) {
  const {
    gameSlug,
    gameId,
    viewerId,
    stateVersion,
    connected,
    includeChatAndUndo = false,
  } = options;
  const [enabled, setEnabled] = useState(false);
  const [proposal, setProposal] = useState<PendingProposal | null>(null);
  const lastProposalId = useRef<string | undefined>(undefined);
  const lastEditId = useRef<string | undefined>(undefined);
  const errorRef = useRef(options.onError);
  errorRef.current = options.onError;
  useEffect(() => {
    setEnabled(false);
    setProposal(null);
    if (!gameId || !viewerId) return;
    const handle = acquireRootGatewayHandle(gameSlug);
    const resolved = (payload: { gameId: string; actionType: string; resolution: string }) => {
      if (payload.gameId !== gameId || !toolAction(payload.actionType, includeChatAndUndo)) return;
      setProposal((current) => (current?.actionType === payload.actionType ? null : current));
      if (
        payload.resolution === "accepted" &&
        (payload.actionType === "enable_manual_mode" ||
          payload.actionType === "disable_manual_mode")
      )
        setEnabled(payload.actionType === "enable_manual_mode");
    };
    const reportError = (payload: { correlationId?: string; message: string }) => {
      if (
        payload.correlationId &&
        (payload.correlationId === lastProposalId.current ||
          payload.correlationId === lastEditId.current)
      ) {
        errorRef.current(payload.message);
      }
    };
    const unsubscribers = [
      handle.on("error", reportError),
      handle.on("gateway_error", reportError),
      handle.on("move_rejected", (payload) => {
        if (
          payload.gameId === gameId &&
          payload.correlationId &&
          payload.correlationId === lastEditId.current
        )
          errorRef.current(payload.reason);
      }),
      handle.on("game_joined", (payload) => {
        if (payload.gameId !== gameId) return;
        setEnabled(payload.manualModeEnabled === true);
        setProposal(
          payload.pendingProposal &&
            toolAction(payload.pendingProposal.actionType, includeChatAndUndo)
            ? payload.pendingProposal
            : null,
        );
      }),
      handle.on("proposal_received", (payload) => {
        if (payload.gameId === gameId && toolAction(payload.actionType, includeChatAndUndo))
          setProposal({ ...payload, actionType: payload.actionType });
      }),
      handle.on("proposal_resolved", resolved),
      handle.on("proposal_expired", (payload) => {
        if (payload.gameId === gameId && toolAction(payload.actionType, includeChatAndUndo))
          setProposal((current) => (current?.actionType === payload.actionType ? null : current));
      }),
      handle.on("proposal_send:response", (response) => {
        if (response.status === "err") {
          errorRef.current(response.data.message);
          return;
        }
        if ("resolution" in response.data) resolved(response.data);
        else if (
          response.data.gameId === gameId &&
          toolAction(response.data.actionType, includeChatAndUndo)
        )
          setProposal({ ...response.data, actionType: response.data.actionType });
      }),
      handle.on("proposal_accept:response", (response) => {
        if (response.status === "err") errorRef.current(response.data.message);
        else resolved(response.data);
      }),
      handle.on("proposal_decline:response", (response) => {
        if (response.status === "err") errorRef.current(response.data.message);
        else resolved(response.data);
      }),
    ];
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      handle.release();
    };
  }, [gameId, gameSlug, viewerId, includeChatAndUndo]);
  useEffect(() => {
    if (!proposal) return;
    const timeout = window.setTimeout(
      () => setProposal((current) => (current?.deadline === proposal.deadline ? null : current)),
      Math.max(0, proposal.deadline - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [proposal]);
  const sendProposal = useCallback(
    (
      actionType: MatchToolAction,
      event: "proposal_send" | "proposal_accept" | "proposal_decline" = "proposal_send",
      undoScope?: PendingProposal["undoScope"],
    ) => {
      if (!gameId || !viewerId || !connected) return false;
      const handle = acquireRootGatewayHandle(gameSlug);
      if (handle.wouldHoldEmit()) {
        handle.release();
        return false;
      }
      lastProposalId.current = crypto.randomUUID();
      handle.emit(event, {
        gameId,
        actionType,
        correlationId: lastProposalId.current,
        ...(undoScope ? { undoScope } : {}),
      });
      handle.release();
      return true;
    },
    [gameId, gameSlug, viewerId, connected],
  );
  const execute = useCallback(
    (moveType: string, payload: Record<string, unknown>) => {
      if (!enabled || !connected || !gameId || !viewerId) return false;
      const handle = acquireRootGatewayHandle(gameSlug);
      if (handle.wouldHoldEmit()) {
        handle.release();
        return false;
      }
      lastEditId.current = crypto.randomUUID();
      handle.emit("execute_move", {
        gameId,
        expectedVersion: stateVersion,
        moveType,
        payload,
        correlationId: lastEditId.current,
      });
      handle.release();
      return true;
    },
    [enabled, connected, gameId, gameSlug, stateVersion, viewerId],
  );
  return {
    enabled,
    proposal,
    execute,
    request: () => sendProposal("enable_manual_mode"),
    exit: () => sendProposal("disable_manual_mode"),
    requestChat: () => sendProposal("enable_free_text_chat"),
    requestUndo: (scope: "last_move" | "turn_start") =>
      sendProposal("undo", "proposal_send", scope),
    accept: () =>
      proposal &&
      toolAction(proposal.actionType, includeChatAndUndo) &&
      proposal.senderPlayerId !== viewerId &&
      sendProposal(proposal.actionType, "proposal_accept"),
    decline: () =>
      proposal &&
      toolAction(proposal.actionType, includeChatAndUndo) &&
      proposal.senderPlayerId !== viewerId &&
      sendProposal(proposal.actionType, "proposal_decline"),
  };
}
