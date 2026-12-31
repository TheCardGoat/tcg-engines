import { expect, test, vi } from "vite-plus/test";
import { TransferSettlement } from "../src/transfer-settlement";

test("waits for every renderer and measured arrival, including early contacts", () => {
  const done = vi.fn();
  const barrier = new TransferSettlement(
    [
      { renderer: "cards", target: "a" },
      { renderer: "runes", target: "b" },
    ],
    done,
  );
  barrier.landed("cards", "a");
  barrier.ready("cards", ["a"]);
  expect(done).not.toHaveBeenCalled();
  barrier.ready("runes", ["b"]);
  expect(done).not.toHaveBeenCalled();
  barrier.landed("runes", "b");
  barrier.landed("runes", "b");
  expect(done).toHaveBeenCalledOnce();
});
test("unmeasured and instant transfers settle on readiness without timers", () => {
  const done = vi.fn();
  const barrier = new TransferSettlement(
    [{ renderer: "cards", target: "a" }, { renderer: "cards" }],
    done,
  );
  barrier.ready("cards", []);
  expect(done).toHaveBeenCalledOnce();
});
test("cancellation prevents late contacts from advancing the stage", () => {
  const done = vi.fn();
  const barrier = new TransferSettlement([{ renderer: "cards", target: "a" }], done);
  barrier.ready("cards", ["a"]);
  barrier.cancel();
  barrier.landed("cards", "a");
  expect(done).not.toHaveBeenCalled();
});
