import {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cardMotionMs, type AnimationSpeed } from "@tcg/simulator-runtime/animation";

const media = "(prefers-reduced-motion: reduce)";
function subscribe(listener: () => void) {
  const query = window.matchMedia?.(media);
  query?.addEventListener("change", listener);
  return () => query?.removeEventListener("change", listener);
}
const readReducedMotion = () => window.matchMedia?.(media).matches ?? false;
const serverReducedMotion = () => false;

interface PresentationSettings {
  speed: AnimationSpeed;
  soundEnabled: boolean;
  reducedMotion: boolean;
  systemReducedMotion: boolean;
  setSoundEnabled: (value: boolean) => void;
  setReducedMotion: (value: boolean) => void;
}
const defaultSettings: PresentationSettings = {
  speed: "normal",
  soundEnabled: true,
  reducedMotion: false,
  systemReducedMotion: false,
  setSoundEnabled: () => {},
  setReducedMotion: () => {},
};
const Settings = createContext<PresentationSettings | null>(null);

/** Also cover menus mounted in portals. Removing the provider removes its rules. */
function motionStyles(speed: AnimationSpeed) {
  const durations = (
    [
      "control",
      "panel",
      "transfer",
      "entrance",
      "feedback",
      "tap",
      "flip",
      "layout",
      "stagger",
      "staggerCap",
      "reposition",
    ] as const
  )
    .map((kind) => `--tcg-motion-${kind}:${cardMotionMs(kind, speed)}ms`)
    .join(";");
  return `:root{${durations};--tcg-motion-repeat:${speed === "off" ? 0 : "infinite"}}`;
}

/** Match preferences may further reduce motion, but cannot override the OS or Off. */
export function PresentationSettingsProvider({
  children,
  speed,
  audio,
}: {
  children: ReactNode;
  speed?: AnimationSpeed;
  audio?: Pick<PresentationSettings, "soundEnabled" | "setSoundEnabled">;
}) {
  const parent = useContext(Settings);
  const preference = speed ?? parent?.speed ?? defaultSettings.speed;
  const [localSound, setLocalSound] = useState(true);
  const soundEnabled = audio?.soundEnabled ?? parent?.soundEnabled ?? localSound;
  const setSoundEnabled = audio?.setSoundEnabled ?? parent?.setSoundEnabled ?? setLocalSound;
  const [reduceMotion, setReducedMotion] = useState(false);
  const systemReducedMotion = useSyncExternalStore(
    subscribe,
    readReducedMotion,
    serverReducedMotion,
  );
  const effective = reduceMotion || systemReducedMotion ? "off" : preference;
  const value = useMemo<PresentationSettings>(
    () => ({
      soundEnabled,
      speed: effective,
      reducedMotion: effective === "off",
      systemReducedMotion: systemReducedMotion || preference === "off",
      setSoundEnabled,
      setReducedMotion,
    }),
    [soundEnabled, setSoundEnabled, effective, preference, systemReducedMotion],
  );
  return (
    <Settings.Provider value={value}>
      {(speed !== undefined || effective !== parent?.speed) && (
        <style>{motionStyles(effective)}</style>
      )}
      {children}
    </Settings.Provider>
  );
}
export const usePresentationSettings = () => useContext(Settings) ?? defaultSettings;
