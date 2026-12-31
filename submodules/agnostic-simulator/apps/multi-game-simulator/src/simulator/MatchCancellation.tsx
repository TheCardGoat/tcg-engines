import type { GameSlug } from "@tcg/simulator-contract";
import { Button, Modal, Textarea } from "@mantine/core";
import { useEffect, useState } from "react";
import type { PendingProposal } from "@tcg/protocol";
import { acquireRootGatewayHandle } from "../lib/gateway/root-socket";
import { matchReturnUrl } from "../routes/match-return-url";

/** Shared consent UI: asking or declining does not interrupt gameplay. */
export function MatchCancellation({
  gameSlug,
  gameId,
  actorId,
  tournament,
}: {
  gameSlug: GameSlug;
  gameId: string;
  actorId: string;
  tournament: boolean;
}) {
  const [opened, setOpened] = useState(false);
  const [reason, setReason] = useState("");
  const [proposal, setProposal] = useState<PendingProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  useEffect(() => {
    const handle = acquireRootGatewayHandle(gameSlug);
    const received = (p: PendingProposal) => {
      if (p.actionType !== "cancel_match") return;
      setProposal(p);
      setOpened(true);
    };
    const off = [
      handle.on("game_joined", (p) => {
        if (p.gameId === gameId && p.pendingProposal) received(p.pendingProposal);
      }),
      handle.on("proposal_received", (p) => {
        if (p.gameId === gameId && p.actionType === "cancel_match")
          received({ ...p, actionType: "cancel_match" });
      }),
      handle.on("proposal_send:response", (p) => {
        if (p.status === "err") {
          setError(p.data.message);
          return;
        }
        if (
          p.data.gameId === gameId &&
          p.data.actionType === "cancel_match" &&
          "deadline" in p.data
        )
          received({ ...p.data, actionType: "cancel_match" });
      }),
      handle.on("proposal_resolved", (p) => {
        if (p.gameId === gameId && p.actionType === "cancel_match") {
          setProposal(null);
          setOpened(false);
        }
      }),
      handle.on("proposal_expired", (p) => {
        if (p.gameId === gameId && p.actionType === "cancel_match") {
          setProposal(null);
          setError("The cancellation request expired.");
        }
      }),
      handle.on("game_ended", (p) => {
        if (p.gameId === gameId) {
          setEnded(true);
          setCancelled(p.reason === "mutual_cancellation");
          setOpened(p.reason === "mutual_cancellation");
        }
      }),
      handle.on("proposal_accept:response", (p) => {
        if (p.status === "err") setError(p.data.message);
      }),
    ];
    return () => {
      off.forEach((fn) => fn());
      handle.release();
    };
  }, [gameSlug, gameId]);
  const send = (event: "proposal_send" | "proposal_accept" | "proposal_decline") => {
    const handle = acquireRootGatewayHandle(gameSlug);
    handle.emit(event, {
      correlationId: crypto.randomUUID(),
      gameId,
      actionType: "cancel_match",
      ...(event === "proposal_send" ? { reason: reason.trim() } : {}),
    });
    handle.release();
    setError(null);
  };
  return (
    <>
      {!ended && (
        <Button
          variant="subtle"
          size="xs"
          style={{ position: "fixed", bottom: 8, right: 8, zIndex: 100 }}
          onClick={() => setOpened(true)}
        >
          Request cancellation
        </Button>
      )}
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={cancelled ? "Match cancelled" : "Request match cancellation"}
      >
        {cancelled ? (
          <>
            <p>
              {tournament
                ? "An agreed tournament cancellation counts as a draw. The reason is recorded in the results channel."
                : "This match does not count as a win or loss and does not change ratings."}
            </p>
            <Button component="a" href={matchReturnUrl(gameSlug, window.location.search)}>
              Return
            </Button>
          </>
        ) : proposal ? (
          <>
            <p>{proposal.reason}</p>
            {proposal.senderPlayerId === actorId ? (
              <p>Waiting for your opponent. Play can continue.</p>
            ) : (
              <>
                <p>
                  {tournament
                    ? "Accepting records a tournament draw."
                    : "Accepting cancels the match without changing ratings."}
                </p>
                <Button onClick={() => send("proposal_accept")}>Accept cancellation</Button>
                <Button variant="default" onClick={() => send("proposal_decline")}>
                  Reject and continue
                </Button>
              </>
            )}
          </>
        ) : (
          <>
            <Textarea
              label="Reason"
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.currentTarget.value)}
            />
            <Button disabled={!reason.trim()} onClick={() => send("proposal_send")}>
              Send request
            </Button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </Modal>
    </>
  );
}
