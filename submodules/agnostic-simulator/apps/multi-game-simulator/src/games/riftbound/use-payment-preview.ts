import { createModuleWorker } from "../../simulator/bot/module-worker";
import workerUrl from "./payment-preview.worker.ts?worker&url";
import { useEffect, useMemo, useState } from "react";
import type { Action, GameState, PlayerId, PaymentPlanResult } from "@tcg/riftbound-engine";
import { createDecisionClient } from "../../simulator/bot/decision-worker";
import { prepareHumanPayment, type PaymentRequest } from "./payment-preview";

export function usePaymentPreview(
  state: GameState,
  action: Action | null,
  enabled: boolean,
  viewerId: PlayerId = "p1",
) {
  const request = useMemo<PaymentRequest | null>(
    () =>
      enabled && (action?.type === "play" || action?.type === "activate" || action?.type === "hide")
        ? { state, action, viewerId }
        : null,
    [state, action, enabled, viewerId],
  );
  const [reply, setReply] = useState<{
    request: PaymentRequest;
    result?: PaymentPlanResult;
    error?: string;
  } | null>(null);
  useEffect(() => {
    if (!request) return;
    let active = true;
    const client = createDecisionClient<PaymentRequest, PaymentPlanResult, null>({
      createWorker: () => createModuleWorker(workerUrl),
      context: () => null,
      fallback: prepareHumanPayment,
    });
    void client
      .request(request)
      .then((result) => {
        if (active && result) setReply({ request, result });
      })
      .catch(() => {
        if (active)
          setReply({
            request,
            error: "Payment could not be prepared. Cancel and try again, or fund runes manually.",
          });
      });
    return () => {
      active = false;
      client.dispose();
    };
  }, [request]);
  return request
    ? {
        pending: reply?.request !== request,
        result: reply?.request === request ? reply.result : undefined,
        error: reply?.request === request ? reply.error : undefined,
      }
    : null;
}
