import { StrictMode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  type GameState,
  type Action,
  type PaymentPlanResult,
  type PlayerId,
} from "@tcg/riftbound-engine";
import type {
  DecisionRequest,
  DecisionResponse,
  DecisionWorker,
} from "../../simulator/bot/decision-worker";
import { prepareHumanPayment, type PaymentRequest } from "./payment-preview";
import { usePaymentPreview } from "./use-payment-preview";

class PaymentWorker implements DecisionWorker<PaymentRequest, PaymentPlanResult, null> {
  static ports: PaymentWorker[] = [];
  onmessage: ((event: MessageEvent<DecisionResponse<PaymentPlanResult>>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  postMessage = vi.fn<(request: DecisionRequest<PaymentRequest, null>) => void>();
  terminate = vi.fn();
  constructor() {
    PaymentWorker.ports.push(this);
  }
  request() {
    return this.postMessage.mock.calls.at(-1)![0];
  }
  reply() {
    const request = this.request();
    this.onmessage?.(
      new MessageEvent("message", {
        data: {
          id: request.id,
          output: prepareHumanPayment(request.input),
        },
      }),
    );
  }
}
beforeEach(() => {
  vi.useFakeTimers();
  PaymentWorker.ports = [];
  vi.stubGlobal("Worker", PaymentWorker);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function fixture(strict = false) {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-136-298", "ogn-136-298"],
      board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }],
    },
  });
  const ids = game.ids("p1", "ogn-136-298", "hand");
  const action: Action = { type: "play", card: ids[0], location: "p1:base" };
  const initial: {
    state: GameState;
    action: Action | null;
    enabled: boolean;
    viewerId: PlayerId;
  } = {
    state: game.state,
    action,
    enabled: true,
    viewerId: "p1",
  };
  const view = renderHook(
    (props: typeof initial) =>
      usePaymentPreview(props.state, props.action, props.enabled, props.viewerId),
    {
      initialProps: initial,
      ...(strict ? { wrapper: StrictMode } : {}),
    },
  );
  return { view, initial, ids, port: () => PaymentWorker.ports.at(-1)! };
}

it("keeps confirmation pending until the current worker returns a native payment", async () => {
  const f = fixture();
  expect(f.view.result.current).toMatchObject({ pending: true });
  expect(f.port().request().input).toEqual({
    state: f.initial.state,
    action: f.initial.action,
    viewerId: "p1",
  });
  await act(async () => f.port().reply());
  expect(f.view.result.current).toMatchObject({ pending: false, result: { status: "ready" } });
  const result = f.view.result.current?.result;
  if (result?.status !== "ready") throw new Error("Expected a ready native plan");
  expect(result.actions.map((action) => action.type)).toEqual(["rune", "rune", "play"]);
});

it.each(["cancel", "different card", "new board", "disabled"])(
  "ignores retired results after %s",
  async (change) => {
    const f = fixture();
    const old = f.port();
    const rune = Object.values(f.initial.state.cards).find((card) => card.cardId === "ogn-126-298");
    if (!rune) throw new Error("Expected a rune");
    const paid = applyAction(f.initial.state, "p1", {
      type: "rune",
      card: rune.id,
      mode: "energy",
    });
    if (!paid.ok) throw new Error(paid.error);
    const next =
      change === "cancel"
        ? { ...f.initial, action: null }
        : change === "different card"
          ? {
              ...f.initial,
              action: { type: "play" as const, card: f.ids[1], location: "p1:base" as const },
            }
          : change === "new board"
            ? { ...f.initial, state: paid.state }
            : { ...f.initial, enabled: false };
    f.view.rerender(next);
    expect(old.terminate).toHaveBeenCalledOnce();
    await act(async () => old.reply());
    expect(f.view.result.current?.result).toBeUndefined();
    if (change === "cancel" || change === "disabled") expect(f.view.result.current).toBeNull();
    else {
      expect(f.view.result.current?.pending).toBe(true);
      await act(async () => f.port().reply());
      const result = f.view.result.current?.result;
      if (result?.status !== "ready") throw new Error("Expected replacement plan");
      expect(result.actions.at(-1)).toEqual(next.action);
    }
  },
);

it.each(["timeout", "execution", "unreadable", "malformed"])(
  "recovers from %s by reopening without accepting an old reply",
  async (failure) => {
    const f = fixture();
    const old = f.port();
    await act(async () => {
      if (failure === "timeout") await vi.advanceTimersByTimeAsync(15000);
      else if (failure === "execution") old.onerror?.(new ErrorEvent("error"));
      else if (failure === "malformed") {
        const event = new MessageEvent("message", {
          data: { id: old.request().id, output: prepareHumanPayment(old.request().input) },
        });
        Object.defineProperty(event, "data", { value: { id: old.request().id } });
        old.onmessage?.(event);
      } else old.onmessageerror?.(new MessageEvent("messageerror"));
    });
    expect(f.view.result.current?.pending).toBe(false);
    expect(f.view.result.current?.error).toContain("Cancel and try again");
    expect(f.view.result.current?.result).toBeUndefined();
    expect(old.terminate).toHaveBeenCalledOnce();
    f.view.rerender({ ...f.initial, action: null });
    f.view.rerender(f.initial);
    expect(f.view.result.current?.pending).toBe(true);
    await act(async () => old.reply());
    expect(f.view.result.current?.result).toBeUndefined();
    await act(async () => f.port().reply());
    expect(f.view.result.current).toMatchObject({ pending: false, result: { status: "ready" } });
  },
);

it("disposes StrictMode's retired worker and the live worker on unmount", async () => {
  const f = fixture(true);
  expect(PaymentWorker.ports).toHaveLength(2);
  expect(PaymentWorker.ports[0].terminate).toHaveBeenCalledOnce();
  await act(async () => PaymentWorker.ports[0].reply());
  expect(f.view.result.current?.result).toBeUndefined();
  const live = f.port();
  f.view.unmount();
  expect(live.terminate).toHaveBeenCalledOnce();
  await act(async () => live.reply());
  expect(vi.getTimerCount()).toBe(0);
});

it("discards a reply already queued when the dialog is cancelled", async () => {
  const f = fixture();
  await act(async () => {
    f.port().reply();
    f.view.rerender({ ...f.initial, action: null });
  });
  expect(f.view.result.current).toBeNull();
  f.view.rerender(f.initial);
  expect(f.view.result.current).toMatchObject({ pending: true });
  expect(f.view.result.current?.result).toBeUndefined();
});

it("retires the previous seat's payment and rejects spending that seat's cards", async () => {
  const f = fixture();
  const old = f.port();
  f.view.rerender({ ...f.initial, viewerId: "p2" });
  expect(old.terminate).toHaveBeenCalledOnce();
  expect(f.port().request().input.viewerId).toBe("p2");
  await act(async () => old.reply());
  expect(f.view.result.current).toMatchObject({ pending: true });
  expect(f.view.result.current?.result).toBeUndefined();
  await act(async () => f.port().reply());
  expect(f.view.result.current?.pending).toBe(false);
  expect(f.view.result.current?.result?.status).toBe("unavailable");
  f.view.rerender(f.initial);
  await act(async () => f.port().reply());
  expect(f.view.result.current).toMatchObject({ pending: false, result: { status: "ready" } });
});
