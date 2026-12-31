import type { MantineColorScheme, MantineColorSchemeManager } from "@mantine/core";

const key = "mantine-color-scheme-value";
const valid = (value: unknown): value is MantineColorScheme =>
  value === "light" || value === "dark" || value === "auto";

/** Keep the theme usable when browser policy denies storage, including its getter. */
export function createColorSchemeStorage(): MantineColorSchemeManager {
  let listener: ((event: StorageEvent) => void) | undefined;
  const unsubscribe = () => {
    if (typeof window !== "undefined" && listener) window.removeEventListener("storage", listener);
    listener = undefined;
  };
  return {
    get(fallback) {
      try {
        const value = window.localStorage.getItem(key);
        return valid(value) ? value : fallback;
      } catch {
        return fallback;
      }
    },
    set(value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* Session theme remains usable. */
      }
    },
    clear() {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* Existing bytes remain untouched. */
      }
    },
    subscribe(onUpdate) {
      unsubscribe();
      if (typeof window === "undefined") return;
      listener = (event) => {
        if (event.key !== key || !valid(event.newValue)) return;
        try {
          if (event.storageArea === window.localStorage) onUpdate(event.newValue);
        } catch {
          /* Permission can change while an event is queued. */
        }
      };
      window.addEventListener("storage", listener);
    },
    unsubscribe,
  };
}
