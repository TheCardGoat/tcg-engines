import { afterEach, expect, it, vi } from "vitest";
import { createColorSchemeStorage } from "./color-scheme-storage";
const key = "mantine-color-scheme-value";
afterEach(() => vi.restoreAllMocks());
it("ignores queued events during getter denial and resumes cross-tab updates", () => {
  const manager = createColorSchemeStorage();
  const update = vi.fn();
  const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
  if (!descriptor) throw Error("Missing descriptor");
  manager.subscribe(update);
  try {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    });
    expect(manager.get("dark")).toBe("dark");
    expect(() => manager.set("light")).not.toThrow();
    expect(() => manager.clear()).not.toThrow();
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: "light" }));
    expect(update).not.toHaveBeenCalled();
  } finally {
    Object.defineProperty(window, "localStorage", descriptor);
  }
  window.dispatchEvent(
    new StorageEvent("storage", { key, newValue: "light", storageArea: window.localStorage }),
  );
  expect(update).toHaveBeenCalledExactlyOnceWith("light");
  manager.unsubscribe();
  window.dispatchEvent(
    new StorageEvent("storage", { key, newValue: "dark", storageArea: window.localStorage }),
  );
  expect(update).toHaveBeenCalledOnce();
});
it("preserves stored theme on failed writes and ignores other storage areas and invalid values", () => {
  const manager = createColorSchemeStorage();
  const update = vi.fn();
  manager.subscribe(update);
  manager.set("dark");
  expect(manager.get("light")).toBe("dark");
  window.dispatchEvent(
    new StorageEvent("storage", { key, newValue: "light", storageArea: window.sessionStorage }),
  );
  window.dispatchEvent(
    new StorageEvent("storage", { key, newValue: "bad", storageArea: window.localStorage }),
  );
  expect(update).not.toHaveBeenCalled();
  const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  manager.set("light");
  expect(manager.get("light")).toBe("dark");
  write.mockRestore();
  manager.clear();
  expect(manager.get("auto")).toBe("auto");
  manager.unsubscribe();
});
